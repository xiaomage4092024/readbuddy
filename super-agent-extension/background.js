/* Super-agent 研读台 — 后台服务（MV3 service worker）
 * 核心：点击工具栏图标 → 抓取当前页正文 → 带入研读台并打开。
 * 兼容 Chrome 与 Safari（WebExtension）。 */

// 抓取当前标签页的正文（在页面上下文里执行，函数必须自包含、可序列化）
function extractArticle() {
  var out = { title: (document.title || "").trim(), url: location.href, text: "", byline: "" };
  var host = (location.hostname || "").toLowerCase();

  function clean(s) { return (s || "").replace(/\s+/g, " ").trim(); }

  // 行内：DOM → markdown（保留链接 / 加粗 / 斜体 / 行内代码 / 高亮 / 图片）
  function inline(node) {
    var s = "";
    for (var i = 0; i < node.childNodes.length; i++) {
      var c = node.childNodes[i];
      if (c.nodeType === 3) { s += c.textContent; continue; }
      if (c.nodeType !== 1) continue;
      var tag = c.tagName.toLowerCase();
      if (tag === "br") { s += "\n"; continue; }
      if (tag === "img") {
        var isrc = c.getAttribute("data-src") || c.getAttribute("data-original") || c.getAttribute("src") || "";
        if (/^https?:/.test(isrc)) s += "[[IMG|" + isrc + "]]";
        continue;
      }
      var inner = inline(c);
      if (tag === "a") {
        var href = c.getAttribute("href") || "";
        if (href && inner.trim()) s += "[" + inner.trim() + "](" + href + ")";
        else s += inner;
      } else if (tag === "strong" || tag === "b") s += "**" + inner + "**";
      else if (tag === "em" || tag === "i") s += "*" + inner + "*";
      else if (tag === "code") s += "`" + (c.textContent || "") + "`";
      else if (tag === "mark") s += "==" + inner + "==";
      else s += inner; // span/u/del/sup 等按文本
    }
    return s;
  }

  // 块级：DOM → markdown 行数组（保留标题层级 / 列表 / 引用块 / 代码块）
  function blocks(node) {
    var out = [];
    function walk(n) {
      for (var i = 0; i < n.childNodes.length; i++) {
        var c = n.childNodes[i];
        if (c.nodeType === 3) {
          var t = clean(c.textContent);
          if (t) out.push(t);
          continue;
        }
        if (c.nodeType !== 1) continue;
        var tag = c.tagName.toLowerCase();
        if (tag === "script" || tag === "style" || tag === "noscript" || tag === "nav" || tag === "aside" || tag === "header" || tag === "footer" || tag === "iframe" || tag === "svg" || tag === "button" || tag === "form") continue;
        if (/^h[1-6]$/.test(tag)) {
          var lv = parseInt(tag[1], 10);
          var t = clean(inline(c));
          if (t) out.push(new Array(lv + 1).join("#") + " " + t);
        } else if (tag === "p") {
          var t = clean(inline(c));
          if (t) out.push(t);
        } else if (tag === "ul" || tag === "ol") {
          var n2 = 0;
          for (var k = 0; k < c.children.length; k++) {
            var li = c.children[k];
            if (li.tagName && li.tagName.toLowerCase() === "li") {
              var lt = clean(inline(li));
              if (lt) { n2++; out.push((tag === "ol" ? n2 + ". " : "- ") + lt); }
            }
          }
        } else if (tag === "blockquote") {
          var t = clean(inline(c));
          if (t) out.push("> " + t);
        } else if (tag === "pre") {
          out.push("```");
          out.push(String(c.textContent || "").replace(/\s+$/, ""));
          out.push("```");
        } else if (tag === "img") {
          var isrc = c.getAttribute("data-src") || c.getAttribute("data-original") || c.getAttribute("src") || "";
          if (/^https?:/.test(isrc)) out.push("[[IMG|" + isrc + "]]");
        } else if (tag === "div" || tag === "section") {
          // 高亮块/卡片：class 含 highlight/callout/tip/note 或 inline style 有 background/border → 引用块
          var cls = (c.className && typeof c.className === "string" ? c.className : "");
          var st = c.getAttribute("style") || "";
          var isCallout = /highlight|callout|tip|note|info|warning|alert|notice|blockquote/i.test(cls) || /background|border|bg-/.test(cls + " " + st);
          if (isCallout) {
            var t = clean(inline(c));
            if (t) out.push("> " + t);
          } else {
            walk(c);
          }
        } else {
          walk(c);
        }
      }
    }
    walk(node);
    return out;
  }

  // 是否像导航/文件树文字（用于排除 WorkBuddy 左侧栏）
  function navLike(s) {
    return /(Library|New|Recent|My Materials|Team spaces|团队空间|我的资料|新建|最近|收藏|回收站|Used |Upgrade)/i.test(s);
  }

  // WorkBuddy 顶层：找正文容器，排除左侧导航；找不到返回 null（不抓导航）
  function findWbContent() {
    var direct = document.querySelector("main, [class*='main-layout-content'], [class*='doc-content'], [class*='article-content'], [class*='content-pc'], [class*='preview'], [class*='markdown'], [class*='prose']");
    if (direct) {
      var dt = (direct.innerText || "").replace(/\s+/g, "");
      if (dt.length > 80 && !navLike(dt.slice(0, 400))) return direct;
    }
    var best = null, bestLen = 0;
    var els = document.querySelectorAll("main, article, section, div");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var cls = (el.className && typeof el.className === "string" ? el.className : "") + " " + (el.id || "");
      if (/nav|sidebar|side-|menu|tree|aside|header|footer|toolbar|drawer/i.test(cls)) continue;
      var tx = (el.innerText || "").trim();
      if (tx.length < 120 || tx.length > 300000) continue;
      if (navLike(tx.slice(0, 400)) && tx.length < 4000) continue;
      if (tx.length > bestLen) { bestLen = tx.length; best = el; }
    }
    return best;
  }

  // 1) 微信公众号正文（#js_content）
  var js = document.querySelector("#js_content");
  if (js) {
    var by = document.querySelector("#meta_content, .rich_media_meta_text, .wx_byline, #js_name");
    if (by) out.byline = clean(by.textContent);
    out.text = blocks(js).join("\n\n");
    return out;
  }

  // 2) WorkBuddy 顶层：只取正文容器，取不到就返回空（让 pickBest 去 iframe 里找正文，不抓导航）
  if (/workbuddy\.cn$/.test(host)) {
    var wb = findWbContent();
    out.text = wb ? blocks(wb).join("\n\n") : "";
    return out;
  }

  // 3) 通用网页：优先 <article>
  var root = document.querySelector("article");
  if (root) {
    out.text = blocks(root).join("\n\n");
    if (out.text.replace(/\s+/g, "").length > 40) return out;
  }

  // 4) 兜底：整页 body（blocks 内已排除 script/nav/aside 等）
  out.text = blocks(document.body).join("\n\n");
  return out;
}

function openStudy() {
  chrome.tabs.create({ url: chrome.runtime.getURL("study.html") });
}

// 把抓取结果带入研读台；空结果/失败都直接打开研读台
function handleArticle(a) {
  if (a && a.text && a.text.replace(/\s+/g, "").length > 40) {
    chrome.storage.local.set({ pendingArticle: a }, openStudy);
  } else {
    openStudy();
  }
}

// 点击扩展图标：先抓正文，再打开研读台
chrome.action.onClicked.addListener(function (tab) {
  if (!tab || tab.id == null) { openStudy(); return; }
  // 受保护页面（chrome://、file://、扩展页等）无法注入脚本，直接打开研读台
  var u = (tab.url || "") || "";
  if (!/^https?:\/\//.test(u)) { openStudy(); return; }

  // 优先用 Promise 形式（Chrome MV3 标准写法），用 .catch 兜底注入失败，
  // 不产生「Unchecked runtime.lastError」报错
  var p = null;
  try {
    p = chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractArticle });
  } catch (e) {
    openStudy(); return;
  }
  if (p && typeof p.then === "function") {
    p.then(function (results) {
      handleArticle(results && results[0] && results[0].result);
    }).catch(function () {
      // 注入失败（如 Chrome 应用商店等受保护 https 页面）→ 静默降级
      openStudy();
    });
  } else {
    // 回退：callback 形式（旧版 Safari），显式读取 lastError 避免 Unchecked 报错
    chrome.scripting.executeScript(
      { target: { tabId: tab.id }, func: extractArticle },
      function (results) {
        var err = chrome.runtime.lastError; // 读取即消费
        if (err) { openStudy(); return; }
        handleArticle(results && results[0] && results[0].result);
      }
    );
  }
});

// 右键菜单：把选中文字送入研读台采集箱
chrome.runtime.onInstalled.addListener(function () {
  try {
    chrome.contextMenus.removeAll(function () {
      var e1 = chrome.runtime.lastError; // 消费
      try {
        chrome.contextMenus.create({
          id: "send-to-study",
          title: "送入「研读台」标注",
          contexts: ["selection"]
        }, function () {
          var e2 = chrome.runtime.lastError; // 消费（重复 id 等）
        });
      } catch (e) {}
    });
  } catch (e) {}
});

chrome.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId !== "send-to-study") return;
  if (!info.selectionText) return;
  var payload = {
    title: (tab && tab.title) || "",
    url: (tab && tab.url) || "",
    text: String(info.selectionText).slice(0, 20000),
    ts: Date.now()
  };
  chrome.storage.local.get({ inbox: [] }, function (r) {
    var inbox = Array.isArray(r.inbox) ? r.inbox : [];
    inbox.push(payload);
    if (inbox.length > 200) inbox = inbox.slice(-200);
    chrome.storage.local.set({ inbox: inbox }, function () {
      try { chrome.action.setBadgeText({ text: String(inbox.length) }); } catch (e) {}
    });
  });
});

/* ---------------- 侧栏资料库：后台抓取指定 URL → 伴读内打开 ----------------
 * 场景：侧栏「资料库」点击一条文档，不再 window.open 跳外站，
 * 而是后台开标签页（复用浏览器登录态）→ 注入抓取脚本 → 抓正文 →
 * 关掉后台标签 → 存 pendingArticle → 焦点回到伴读页打开。 */
function focusStudy() {
  var studyUrl = chrome.runtime.getURL("study.html");
  chrome.tabs.query({}, function (tabs) {
    var hit = null;
    (tabs || []).forEach(function (t) {
      if (!hit && t.url && t.url.split("#")[0] === studyUrl) hit = t;
    });
    if (hit) chrome.tabs.update(hit.id, { active: true });
    else openStudy();
  });
}

function grabBodyText() {
  // 兜底：优先取「正文容器」文本（排除左侧导航/文件树），避免整页 body 混入导航文字
  var t = "";
  var best = null, bestLen = 0;
  var els = document.querySelectorAll("main, article, section, div");
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var tx = (el.innerText || "").trim();
    if (tx.length < 120 || tx.length > 300000) continue;
    var s = tx.slice(0, 300);
    if (/(Library|New|Recent|My Materials|Team spaces|团队空间|我的资料|新建|最近|收藏|回收站)/i.test(s) && tx.length < 4000) continue;
    if (tx.length > bestLen) { bestLen = tx.length; best = tx; }
  }
  if (best) t = best;
  else t = document.body ? (document.body.innerText || document.body.textContent || "") : "";
  return { title: document.title || "", url: location.href, text: t.replace(/\n{3,}/g, "\n\n").slice(0, 300000), byline: "" };
}

function grabDiagnostic() {
  // 诊断：iframe 域名 + 长文本容器，定位正文到底在哪
  var nodes = document.querySelectorAll("iframe");
  var iframes = [];
  for (var i = 0; i < nodes.length && i < 10; i++) {
    iframes.push((nodes[i].src || ("#" + (nodes[i].id || "无id"))).slice(0, 260));
  }
  var containers = [];
  var all = document.querySelectorAll("div,section,main,article");
  for (var j = 0; j < all.length && containers.length < 12; j++) {
    var el = all[j];
    var t = (el.innerText || "").trim();
    if (t.length > 400) {
      containers.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && typeof el.className === "string" ? el.className : "").split(/\s+/).slice(0, 3).join("."),
        id: el.id || "",
        len: t.length
      });
    }
  }
  var bt = document.body ? (document.body.innerText || "").replace(/\s+/g, " ") : "";
  return {
    title: document.title || "", url: location.href,
    iframeCount: nodes.length, iframes: iframes,
    bodyTextLen: bt.length,
    longContainers: containers
  };
}

function looksLikeNav(text) {
  // 识别"导航/文件树/骨架"：大量极短行 + 导航词 + 无长段落
  if (!text) return false;
  var lines = String(text).split(/\n+/).filter(function (l) { return l.trim().length > 0; });
  if (lines.length < 4) return false;
  var short = 0, hasLong = false;
  lines.forEach(function (l) {
    var len = l.trim().length;
    if (len < 20) short++;
    if (len > 50) hasLong = true; // 真正的正文一定有长句
  });
  var ratio = short / lines.length;
  var kw = /(Library|New|Recent|My Materials|Team spaces|团队空间|我的资料|新建|最近|收藏|回收站)/i.test(text);
  return ratio > 0.7 && kw && !hasLong;
}

function isCodeLike(text) {
  // 识别 JS/代码内容（微信 SDK 等 iframe 里的源码），不应作为正文
  var t = String(text || "");
  var braces = (t.match(/[{}]/g) || []).length;
  var semis = (t.match(/;/g) || []).length;
  return t.length > 800 && braces > 20 && semis > 30;
}

function pickBest(results) {
  // 从多 frame 抓取结果中选「正文」：排除代码/脚本，优先文档正文 iframe，取最长
  var best = null, bestScore = -1;
  (results || []).forEach(function (r) {
    var a = r && r.result;
    if (!a || !a.text) return;
    var text = a.text;
    var len = String(text).replace(/\s+/g, "").length;
    if (len < 40) return;
    if (isCodeLike(text)) return; // 排除 JS 源码
    var url = String(a.url || "").toLowerCase();
    if (/open\.weixin\.qq\.com|openpdf|\.js($|\?)|wxopensdk|\bsdk\b/.test(url)) return; // 排除微信 SDK/PDF iframe
    var score = len;
    if (/codebuddy\.work|workbuddy\.cn/.test(url)) score += 1000000; // 文档正文 iframe 强优先
    if (score > bestScore) { bestScore = score; best = a; }
  });
  return best;
}

// 从文本（markdown [t](url) 或纯文本）里提取第一个外链
function extractUrl(text) {
  var s = String(text || "");
  var m = s.match(/\]\((https?:\/\/[^)\s]+)\)/);
  if (m) return m[1];
  m = s.match(/https?:\/\/[^\s)\]]+/);
  return m ? m[0] : null;
}

function openUrlInStudy(url, depth) {
  depth = depth || 0;
  chrome.tabs.create({ url: url, active: false }, function (tab) {
    if (chrome.runtime.lastError || !tab || tab.id == null) {
      // 后台开标签失败 → 降级前台打开
      chrome.tabs.create({ url: url });
      return;
    }
    var tabId = tab.id, attempts = 0, done = false;

    function finish(a) {
      if (done) return;
      done = true;
      chrome.tabs.remove(tabId, function () { var e = chrome.runtime.lastError; }); // 消费 lastError（tab 可能已被关/丢弃）
      if (a && a.text && a.text.replace(/\s+/g, "").length > 40) {
        // 链接卡片（内容很短且含外部链接，如 workbuddy 里的「链接」类型文档指向微信公众号）→ 跟随链接再抓
        var clean = a.text.replace(/\s+/g, "");
        var link = clean.length < 300 ? extractUrl(a.text) : null;
        if (link && depth < 2 && !/workbuddy\.cn|codebuddy\.work/.test(link)) {
          openUrlInStudy(link, depth + 1);
          return;
        }
        chrome.storage.local.set({ pendingArticle: a }, focusStudy);
      } else {
        // 抓不到正文（登录墙 / 反爬 / 渲染异常 / 文件夹列表）→ 降级前台打开原链接
        chrome.tabs.create({ url: url });
      }
    }

    function grab() {
      if (done) return;
      attempts++;
      var target = { tabId: tabId, allFrames: true }; // 覆盖 iframe 内嵌正文
      try {
        chrome.scripting.executeScript({ target: target, func: extractArticle }, function (results) {
          var err = chrome.runtime.lastError; // 消费：No tab with id 等
          if (err) { finish(null); return; } // 标签页已失效 → 降级
          var a = pickBest(results);
          var len = a && a.text ? a.text.replace(/\s+/g, "").length : 0;
          if (len > 40 && !looksLikeNav(a.text)) { finish(a); return; }
          // 抓到导航/空 → 兜底抓整页可见文本
          chrome.scripting.executeScript({ target: target, func: grabBodyText }, function (results2) {
            var err2 = chrome.runtime.lastError;
            if (err2) { finish(null); return; }
            var b = pickBest(results2);
            var len2 = b && b.text ? b.text.replace(/\s+/g, "").length : 0;
            if (len2 > 40 && !looksLikeNav(b.text)) { finish(b); return; }
            if (attempts < 8) { setTimeout(grab, 3000); return; } // 正文渲染慢 → 更久重试
            // 仍失败/仍导航 → 存诊断信息后降级
            chrome.scripting.executeScript({ target: target, func: grabDiagnostic }, function (results3) {
              var d = results3 && results3[0] && results3[0].result;
              if (d) chrome.storage.local.set({ fetchDiag: d });
              finish(null);
            });
          });
        });
      } catch (e) {
        if (attempts < 8) setTimeout(grab, 3000);
        else finish(null);
      }
    }

    chrome.tabs.onUpdated.addListener(function listener(tid, info) {
      if (tid !== tabId || info.status !== "complete") return;
      chrome.tabs.onUpdated.removeListener(listener);
      setTimeout(grab, 4000); // 等 SPA/腾讯文档首屏渲染
    });
    // 兜底：总时长上限，避免后台标签一直挂着
    setTimeout(function () { if (!done) finish(null); }, 40000);
  });
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === "openInStudy" && msg.url && /^https?:\/\//.test(msg.url)) {
    openUrlInStudy(String(msg.url));
  }
  // 同步回执，关闭消息端口，避免发送端「The message port closed before a response」报错
  try { sendResponse({ ok: true }); } catch (e) {}
  return false;
});
