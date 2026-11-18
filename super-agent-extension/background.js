/* Super-agent 研读台 — 后台服务（MV3 service worker）
 * 核心：点击工具栏图标 → 抓取当前页正文 → 带入研读台并打开。
 * 兼容 Chrome 与 Safari（WebExtension）。 */

// 抓取当前标签页的正文（在页面上下文里执行，函数必须自包含、可序列化）
function extractArticle() {
  var out = { title: (document.title || "").trim(), url: location.href, text: "", byline: "" };
  var host = (location.hostname || "").toLowerCase();

  function clean(s) { return (s || "").replace(/\s+/g, " ").trim(); }

  // 行内：块元素内部 → markdown（链接 / 加粗 / 斜体 / 行内代码 / 高亮 / 图片）
  function inline(node) {
    var s = "";
    for (var i = 0; i < node.childNodes.length; i++) {
      var c = node.childNodes[i];
      if (c.nodeType === 3) { s += c.textContent; continue; }
      if (c.nodeType !== 1) continue;
      var tag = c.tagName.toLowerCase();
      if (tag === "br") { s += " "; continue; }
      if (tag === "img") {
        var isrc = c.getAttribute("data-src") || c.getAttribute("data-original") || c.getAttribute("src") || "";
        if (/^https?:/.test(isrc)) s += "[[IMG|" + isrc + "]]";
        continue;
      }
      var inner = inline(c);
      if (tag === "a") {
        var href = c.getAttribute("href") || "";
        var isImgLink = c.querySelector && c.querySelector("img");
        if (isImgLink) s += inner;                       // 图片链接：只留图，不包链接
        else if (href && inner.trim()) s += "[" + inner.trim() + "](" + href + ")";
        else s += inner;
      } else if (tag === "strong" || tag === "b") s += "**" + inner + "**";
      else if (tag === "em" || tag === "i") s += "*" + inner + "*";
      else if (tag === "code") s += "`" + (c.textContent || "") + "`";
      else if (tag === "mark") s += "==" + inner + "==";
      else s += inner; // span/u/del/sup 等按文本
    }
    return s;
  }

  // 检测元素内是否有「背景高亮」：重点句/强调块常用背景色突出（红底白字、黄底黑字等），
  // 而标题通常无背景。这里只看「有无背景」，不依赖具体颜色 —— 抽象成「高亮块 vs 标题」。
  function hasHighlightBg(root) {
    var els = root.querySelectorAll("[style]");
    for (var i = 0; i < els.length; i++) {
      var st = els[i].getAttribute("style") || "";
      var m = st.match(/background(?:-color)?\s*:\s*(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|[a-zA-Z]+)/i);
      if (!m) continue;
      var v = m[1].toLowerCase();
      if (v === "transparent" || v === "none" || v === "white" || v === "#fff" || v === "#ffffff") continue;
      if (/^rgba?\(0\s*,\s*0\s*,\s*0\s*,\s*0/.test(v)) continue; // 全透明
      return true;
    }
    return false;
  }

  // 检测块内文字字号是否「比正文大」：标题的字号层级通常高于正文（如 20px vs 18px）。
  // 从元素向上找第一个明确写了 font-size 的祖先，据此判断层级。
  function isLargerFont(root, base) {
    var n = root;
    while (n && n.getAttribute) {
      var st = n.getAttribute("style") || "";
      var m = st.match(/font-size\s*:\s*([\d.]+)px/i);
      if (m) return parseFloat(m[1]) > base;
      n = n.parentElement;
    }
    return false;
  }

  // 作者/图文署名行（文丨xx / 编辑丨xx / 图文丨xx / 作者：xx 等）——不应成为标题，
  // 应统一归为「byline（编辑团队署名）」。分隔符兼容微信的「丨」(U+4E28)、全角「｜」、半角「|」等。
  function isBylineText(t) {
    t = String(t == null ? "" : t).trim();
    t = t.replace(/^\s{0,3}#{1,6}\s+/, "");
    if (/^\*\*(.+?)\*\*$/.test(t)) t = t.slice(2, -2);
    if (!t || t.length > 40) return false;
    return /^(图文|编辑|记者|作者|文|撰文|写作|整理|翻译|校对|责任编辑|责编|摄影|图片|视觉|来源|出品|监制|策划|导演|主播|统筹|插画|制图|设计|录音|摄像|审核|终审|排版|美编|统稿)(\s*[丨｜|:：\/·、]|\s+)/.test(t);
  }

  // 从 markdown 行数组开头剥离署名行，合并为 byline（编辑团队）；其余保留为正文
  function stripByline(lines) {
    var body = [], bys = [];
    for (var i = 0; i < lines.length; i++) {
      var ln = (lines[i] || "").trim();
      if (bys.length < 4 && isBylineText(ln)) {
        bys.push(ln.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\*\*|\*\*$/g, "").trim());
        continue;
      }
      body.push(lines[i]);
    }
    return { byline: bys.join(" · "), lines: body };
  }

  // 容器 → markdown 行数组：用 querySelectorAll 收集块元素（可靠，不漏内容），行内用 inline 保留格式
  function collect(root) {
    var lines = [];
    var els = root.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,img");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], tag = el.tagName.toLowerCase();
      var par = el.parentElement, pt = par ? par.tagName.toLowerCase() : "";
      if (tag === "img") {
        if (el.closest && el.closest("p,li,blockquote,h1,h2,h3,h4,h5,h6,a")) continue; // 已由父块 inline 处理
        var src = el.getAttribute("data-src") || el.getAttribute("data-original") || el.getAttribute("src") || "";
        if (/^https?:/.test(src)) lines.push("[[IMG|" + src + "]]");
        continue;
      }
      // 嵌套在 li/blockquote 里的 p/标题/pre：由父块 inline 处理，避免重复
      if (tag !== "li" && tag !== "blockquote" && /^(li|blockquote)$/.test(pt)) continue;
      var t = clean(inline(el));
      if (!t) continue;
      if (/^h[1-6]$/.test(tag)) {
        var lv = parseInt(tag[1], 10);
        lines.push(new Array(lv + 1).join("#") + " " + t);
      } else if (tag === "li") {
        if (pt === "ol") {
          var po = 0, sibs = par.children;
          for (var k = 0; k < sibs.length; k++) { if (sibs[k] === el) { po = k + 1; break; } }
          lines.push(po + ". " + t);
        } else {
          lines.push("- " + t);
        }
      } else if (tag === "blockquote") {
        lines.push("> " + t);
      } else if (tag === "pre") {
        lines.push("```");
        lines.push(String(el.textContent || "").replace(/\s+$/, ""));
        lines.push("```");
      } else {
        // 整段加粗的短段：抽象识别「章节标题」——无背景高亮 + 字号比正文大 + 短语
        // 标题：<p><strong>短标题</strong></p>，字号层级更高、无高亮背景 → 转 ##
        // 重点句：带背景色的高亮块 → 去掉加粗标记作普通正文，避免被目录误判为标题
        if (/^\*\*(.+?)\*\*$/.test(t)) {
          var innerBold = t.replace(/^\*\*|\*\*$/g, "");
          var bareBold = innerBold.replace(/\s+/g, "");
          if (hasHighlightBg(el)) {
            lines.push(innerBold);
            continue;
          }
          if (bareBold.length >= 4 && bareBold.length <= 40 && isLargerFont(el, 18)) {
            lines.push("## " + innerBold);
            continue;
          }
        }
        lines.push(t); // p（普通段落 / 加粗重点句）
      }
    }
    return lines;
  }

  // 是否像导航/文件树文字（用于排除 WorkBuddy 左侧栏）
  function navLike(s) {
    return /(Library|New|Recent|My Materials|Team spaces|团队空间|我的资料|新建|最近|收藏|回收站|Used |Upgrade)/i.test(s);
  }

  // WorkBuddy 顶层：找正文容器，排除左侧导航；找不到/太小返回 null（不抓导航、不抓预览碎片）
  function findWbContent() {
    var direct = document.querySelector("main, [class*='main-layout-content'], [class*='doc-content'], [class*='article-content'], [class*='content-pc'], [class*='preview'], [class*='markdown'], [class*='prose']");
    if (direct) {
      var dt = (direct.innerText || "").replace(/\s+/g, "");
      if (dt.length > 200 && !navLike(dt.slice(0, 400))) return direct;
    }
    var best = null, bestLen = 0;
    var els = document.querySelectorAll("main, article, section, div");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var cls = (el.className && typeof el.className === "string" ? el.className : "") + " " + (el.id || "");
      if (/nav|sidebar|side-|menu|tree|aside|header|footer|toolbar|drawer/i.test(cls)) continue;
      var tx = (el.innerText || "").trim();
      if (tx.length < 200 || tx.length > 300000) continue;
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
    var r1 = stripByline(collect(js));
    if (r1.byline && !out.byline) out.byline = r1.byline;
    out.text = r1.lines.join("\n\n");
    return out;
  }

  // 2) WorkBuddy 顶层：只取正文容器，取不到就返回空（让 pickBest 去 iframe 里找正文，不抓导航）
  if (/workbuddy\.cn$/.test(host)) {
    var wb = findWbContent();
    out.text = wb ? collect(wb).join("\n\n") : "";
    return out;
  }

  // 3) 通用网页：优先 <article>
  var root = document.querySelector("article");
  if (root) {
    var r2 = stripByline(collect(root));
    if (r2.byline) out.byline = r2.byline;
    out.text = r2.lines.join("\n\n");
    if (out.text.replace(/\s+/g, "").length > 40) return out;
  }

  // 4) 兜底：整页 body（collect 只取块元素，天然排除 script/nav 里的散文本）
  var r3 = stripByline(collect(document.body));
  if (r3.byline) out.byline = r3.byline;
  out.text = r3.lines.join("\n\n");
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
  // 兜底：优先取「正文容器」，用结构化提取保留标题层级（避免纯文本导致目录 0 节）。
  // 说明：executeScript 注入的 func 必须自包含、可序列化，故此处内联一份 collect/inline，
  // 逻辑与 extractArticle 内的实现保持一致，修改时需两处同步。
  function clean(s) { return (s || "").replace(/\s+/g, " ").trim(); }
  function inline(node) {
    var s = "";
    for (var i = 0; i < node.childNodes.length; i++) {
      var c = node.childNodes[i];
      if (c.nodeType === 3) { s += c.textContent; continue; }
      if (c.nodeType !== 1) continue;
      var tag = c.tagName.toLowerCase();
      if (tag === "br") { s += " "; continue; }
      if (tag === "img") {
        var isrc = c.getAttribute("data-src") || c.getAttribute("data-original") || c.getAttribute("src") || "";
        if (/^https?:/.test(isrc)) s += "[[IMG|" + isrc + "]]";
        continue;
      }
      var inner = inline(c);
      if (tag === "a") {
        var href = c.getAttribute("href") || "";
        if (c.querySelector && c.querySelector("img")) s += inner;
        else if (href && inner.trim()) s += "[" + inner.trim() + "](" + href + ")";
        else s += inner;
      } else if (tag === "strong" || tag === "b") s += "**" + inner + "**";
      else if (tag === "em" || tag === "i") s += "*" + inner + "*";
      else if (tag === "code") s += "`" + (c.textContent || "") + "`";
      else if (tag === "mark") s += "==" + inner + "==";
      else s += inner;
    }
    return s;
  }
  function hasHighlightBg(root) {
    var els = root.querySelectorAll("[style]");
    for (var i = 0; i < els.length; i++) {
      var st = els[i].getAttribute("style") || "";
      var m = st.match(/background(?:-color)?\s*:\s*(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}|[a-zA-Z]+)/i);
      if (!m) continue;
      var v = m[1].toLowerCase();
      if (v === "transparent" || v === "none" || v === "white" || v === "#fff" || v === "#ffffff") continue;
      if (/^rgba?\(0\s*,\s*0\s*,\s*0\s*,\s*0/.test(v)) continue;
      return true;
    }
    return false;
  }
  function isLargerFont(root, base) {
    var n = root;
    while (n && n.getAttribute) {
      var st = n.getAttribute("style") || "";
      var m = st.match(/font-size\s*:\s*([\d.]+)px/i);
      if (m) return parseFloat(m[1]) > base;
      n = n.parentElement;
    }
    return false;
  }
  // 作者/图文署名行（与 extractArticle 内实现保持一致）
  function isBylineText(t) {
    t = String(t == null ? "" : t).trim();
    t = t.replace(/^\s{0,3}#{1,6}\s+/, "");
    if (/^\*\*(.+?)\*\*$/.test(t)) t = t.slice(2, -2);
    if (!t || t.length > 40) return false;
    return /^(图文|编辑|记者|作者|文|撰文|写作|整理|翻译|校对|责任编辑|责编|摄影|图片|视觉|来源|出品|监制|策划|导演|主播|统筹|插画|制图|设计|录音|摄像|审核|终审|排版|美编|统稿)(\s*[丨｜|:：\/·、]|\s+)/.test(t);
  }
  function stripByline(lines) {
    var body = [], bys = [];
    for (var i = 0; i < lines.length; i++) {
      var ln = (lines[i] || "").trim();
      if (bys.length < 4 && isBylineText(ln)) {
        bys.push(ln.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\*\*|\*\*$/g, "").trim());
        continue;
      }
      body.push(lines[i]);
    }
    return { byline: bys.join(" · "), lines: body };
  }
  function collect(root) {
    var lines = [];
    var els = root.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,img");
    for (var i = 0; i < els.length; i++) {
      var el = els[i], tag = el.tagName.toLowerCase();
      var par = el.parentElement, pt = par ? par.tagName.toLowerCase() : "";
      if (tag === "img") {
        if (el.closest && el.closest("p,li,blockquote,h1,h2,h3,h4,h5,h6,a")) continue;
        var src = el.getAttribute("data-src") || el.getAttribute("data-original") || el.getAttribute("src") || "";
        if (/^https?:/.test(src)) lines.push("[[IMG|" + src + "]]");
        continue;
      }
      if (tag !== "li" && tag !== "blockquote" && /^(li|blockquote)$/.test(pt)) continue;
      var t = clean(inline(el));
      if (!t) continue;
      if (/^h[1-6]$/.test(tag)) {
        var lv = parseInt(tag[1], 10);
        lines.push(new Array(lv + 1).join("#") + " " + t);
      } else if (tag === "li") {
        if (pt === "ol") {
          var po = 0, sibs = par.children;
          for (var k = 0; k < sibs.length; k++) { if (sibs[k] === el) { po = k + 1; break; } }
          lines.push(po + ". " + t);
        } else lines.push("- " + t);
      } else if (tag === "blockquote") {
        lines.push("> " + t);
      } else if (tag === "pre") {
        lines.push("```");
        lines.push(String(el.textContent || "").replace(/\s+$/, ""));
        lines.push("```");
      } else {
        if (/^\*\*(.+?)\*\*$/.test(t)) {
          var innerBold = t.replace(/^\*\*|\*\*$/g, "");
          var bareBold = innerBold.replace(/\s+/g, "");
          if (hasHighlightBg(el)) {
            lines.push(innerBold);
            continue;
          }
          if (bareBold.length >= 4 && bareBold.length <= 40 && isLargerFont(el, 18)) {
            lines.push("## " + innerBold);
            continue;
          }
        }
        lines.push(t);
      }
    }
    return lines;
  }

  var bestEl = null, bestLen = 0;
  var els = document.querySelectorAll("main, article, section, div");
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var tx = (el.innerText || "").trim();
    if (tx.length < 120 || tx.length > 300000) continue;
    var s = tx.slice(0, 300);
    if (/(Library|New|Recent|My Materials|Team spaces|团队空间|我的资料|新建|最近|收藏|回收站)/i.test(s) && tx.length < 4000) continue;
    if (tx.length > bestLen) { bestLen = tx.length; bestEl = el; }
  }
  var root = bestEl || document.body;
  var bodyLines = root ? collect(root) : [];
  var r4 = stripByline(bodyLines);
  var text = bodyLines.length ? r4.lines.join("\n\n") : (document.body ? (document.body.innerText || "") : "");
  return { title: document.title || "", url: location.href, text: text.replace(/\n{3,}/g, "\n\n").slice(0, 300000), byline: r4.byline || "" };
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
