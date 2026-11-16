/* Super-agent 研读台 — 后台服务（MV3 service worker）
 * 核心：点击工具栏图标 → 抓取当前页正文 → 带入研读台并打开。
 * 兼容 Chrome 与 Safari（WebExtension）。 */

// 抓取当前标签页的正文（在页面上下文里执行，函数必须自包含、可序列化）
function extractArticle() {
  var out = { title: (document.title || "").trim(), url: location.href, text: "", byline: "" };
  var lines = [];
  var seenImg = {};
  var startedBody = false; // 进入正文（首个长段落）后，不再把短行当作者署名
  var inSection = false;   // 是否已进入某个一级章节（遇到 h2/序号标题后为真）

  // 图注 / 交互提示语（不是正文内容，跳过，避免当假段落显示）
  function isHint(t) {
    return /^(左右滑动查看|左右滑动查看更多|请左右滑动|左右滑动|滑动查看|上下滑动查看|上下滑动|点击查看|点击查看大图|查看大图|点击图片|点击放大|长按识别|长按识别二维码|扫码|扫码查看|扫码识别)$/.test(t);
  }

  // 作者 / 来源署名行（编辑｜xxx、记者：xxx、文/xxx 等），不是正文也不是标题
  function isByline(t) {
    if (!t || t.length > 40) return false;
    return /^(编辑|记者|作者|文|撰文|写作|整理|翻译|校对|责任编辑|摄影|图片|视觉|来源|出品|监制|策划|导演|主播|统筹|插画|制图|设计|录音|摄像)(\s*[｜|:：\/·、]|\s+)/.test(t);
  }

  // 结尾标记（-FIN- / FIN / END / 全文完 等）
  function isEndMark(t) {
    if (!t || t.length > 16) return false;
    return /^[-—–_·\s]*(FIN|END|THE\s*END|完|全文完|全文结束|本文完|（完）|【完】|\/完\/|剧终)[-—–_·\s]*$/i.test(t);
  }

  function push(t, level) {
    t = (t || "").replace(/\s+/g, " ").trim();
    if (!t) return;
    if (isHint(t)) return;
    if (isEndMark(t)) return;                 // 结尾标记：跳过
    if (!startedBody && isByline(t)) {         // 文章开头的署名：归入 byline，不进正文
      if (out.byline) out.byline += "　";
      out.byline += t;
      return;
    }
    if (level >= 1) {
      lines.push((level >= 3 ? "### " : (level === 2 ? "## " : "# ")) + t);
    } else {
      lines.push(t);
    }
    if (level === 0 && t.length > 50) startedBody = true;
  }

  // 返回标题层级：0=段落 1=h1 2=章节 3=小节
  function headLevel(tag, t, isStrong) {
    // 图片说明 / 提示语黑名单
    if (/^(左右滑动查看|滑动查看|上下滑动|点击查看|查看大图|点击图片|长按识别|扫码|图片来源|图片说明)$/.test(t)) return 0;
    // 含"滑动/查看/扫码/识别/图片"等词的，不当标题
    if (/(滑动|查看大图|扫码|识别二维码|图片来源)/.test(t)) return 0;
    if (tag === "h1") return 1;
    if (tag === "h2") { inSection = true; return 2; }
    if (tag === "h3" || tag === "h4") return 3;
    // 无 h 标签 → 启发式：序号标题（一、/1./第X章）当章节；加粗短句按是否已进入章节决定层级
    if (/^(第[0-9一二三四五六七八九十百]+[章节部分篇]|[一二三四五六七八九十]+[、.．]|[0-9]{1,2}[、.．])/.test(t)) { inSection = true; return 2; }
    if (isStrong && t.length <= 40) return inSection ? 3 : 2;
    return 0;
  }

  function imgSrc(el) {
    return el.getAttribute("data-src") || el.getAttribute("data-original") || el.getAttribute("src") || "";
  }
  function addImg(src) {
    if (!/^https?:/.test(src)) return;
    // 去微信图片的缩放参数，尽量用原图
    if (seenImg[src]) return;
    seenImg[src] = 1;
    lines.push("[[IMG|" + src + "]]");
  }

  // 1) 微信公众号正文（#js_content）
  var js = document.querySelector("#js_content");
  if (js) {
    var blocks = js.querySelectorAll("p, h1, h2, h3, h4, li, img");
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i], tag = b.tagName.toLowerCase();
      if (tag === "img") { addImg(imgSrc(b)); continue; }
      var t = (b.innerText || b.textContent || "").replace(/\s+/g, " ").trim();
      if (!t) continue;
      var isStrong = !!(b.querySelector && b.querySelector("strong, b"));
      push(t, headLevel(tag, t, isStrong));
    }
    out.text = lines.join("\n\n");
    return out;
  }

  // 2) WorkBuddy 顶层页面（workbuddy.cn）：正文在中间内容容器，需排除左侧导航/文件树
  if (/workbuddy\.cn$/.test((location.hostname || "").toLowerCase())) {
    var wb = null;
    // 直接命中内容容器（class/id 含 content/doc/article/preview/main 等语义）
    var direct = document.querySelector("main, [class*='main-layout-content'], [class*='doc-content'], [class*='article-content'], [class*='content-pc'], [class*='preview']");
    if (direct && (direct.innerText || "").replace(/\s+/g, "").length > 80) wb = direct;
    if (!wb) {
      // 启发式：找含正文最多、且非导航/文件树的容器
      var bestLen = 0;
      var cand = document.querySelectorAll("main, article, section, div");
      for (var x = 0; x < cand.length; x++) {
        var el = cand[x];
        var tx = (el.innerText || "").trim();
        if (tx.length < 120 || tx.length > 300000) continue;
        var s = tx.slice(0, 300);
        if (/(Library|New|Recent|My Materials|Team spaces|团队空间|我的资料|新建|最近|收藏|回收站)/i.test(s) && tx.length < 4000) continue;
        if (tx.length > bestLen) { bestLen = tx.length; wb = el; }
      }
    }
    if (wb) {
      var wps = wb.querySelectorAll("h1, h2, h3, h4, p, li, img");
      for (var w = 0; w < wps.length; w++) {
        var we = wps[w], wtag = we.tagName.toLowerCase();
        if (wtag === "img") { addImg(imgSrc(we)); continue; }
        var wt = (we.innerText || we.textContent || "").replace(/\s+/g, " ").trim();
        if (!wt) continue;
        var ws = !!(we.querySelector && we.querySelector("strong, b"));
        push(wt, headLevel(wtag, wt, ws));
      }
      if (lines.length >= 3) { out.text = lines.join("\n\n"); return out; }
      lines = [];
    }
  }

  // 3) 通用网页：优先 <article>
  var root = document.querySelector("article");
  if (root) {
    var ps = root.querySelectorAll("h1, h2, h3, h4, p, li, img");
    for (var j = 0; j < ps.length; j++) {
      var q = ps[j], tag2 = q.tagName.toLowerCase();
      if (tag2 === "img") { addImg(imgSrc(q)); continue; }
      var t2 = (q.innerText || q.textContent || "").replace(/\s+/g, " ").trim();
      if (!t2) continue;
      // 短段落：跳过图注/碎片，但正文前的作者署名（编辑｜xx 等）放行给 push 提取 byline
      if (tag2 === "p" && t2.length < 20 && !(!startedBody && isByline(t2))) continue;
      var strong2 = !!(q.querySelector && q.querySelector("strong, b"));
      push(t2, headLevel(tag2, t2, strong2));
    }
    if (lines.length >= 3) { out.text = lines.join("\n\n"); return out; }
    lines = [];
  }

  // 3) 兜底：全文档 p 标签
  var all = document.querySelectorAll("p");
  for (var k = 0; k < all.length; k++) {
    var t3 = (all[k].innerText || all[k].textContent || "").replace(/\s+/g, " ").trim();
    if (t3.length >= 20) push(t3, 0);
  }
  out.text = lines.join("\n\n");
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

function openUrlInStudy(url) {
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
