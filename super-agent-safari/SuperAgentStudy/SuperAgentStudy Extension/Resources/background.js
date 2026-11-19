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
  if (js && host === "mp.weixin.qq.com") {
    var by = document.querySelector("#meta_content, .rich_media_meta_text, .wx_byline, #js_name");
    if (by) out.byline = clean(by.textContent);
    var r1 = stripByline(collect(js));
    if (r1.byline && !out.byline) out.byline = r1.byline;
    out.text = r1.lines.join("\n\n");
    return out;
  }

  // 2) WorkBuddy 顶层：只取正文容器，取不到就返回空（让 pickBest 去 iframe 里找正文，不抓导航）
  if (/(^|\.)workbuddy\.cn$/.test(host)) {
    var wb = findWbContent();
    out.text = wb ? collect(wb).join("\n\n") : "";
    return out;
  }

  // 3) Generic pages: select a coherent content root, never import the whole body.
  var skipSelector = "nav,footer,aside,script,style,template,noscript,svg,iframe,form,button,select,input,textarea,label,[hidden],[inert],[aria-hidden='true'],[role='navigation'],[role='complementary'],[role='banner'],[role='contentinfo'],[role='search'],[role='dialog'],[role='menu'],[role='doc-toc'],[epub\\:type='toc']";
  var chromeName = /(?:^|[\s_-])(?:toc|table[-_ ]of[-_ ]contents|sidebar|breadcrumb[s]?|pagination|cookie[-_ ]banner|related[-_ ]posts|comments|feedback|share[-_ ](?:links|bar|tools)|site[-_ ]header|site[-_ ]footer)(?:$|[\s_-])/i;
  var allowedBlocks = /^(h[1-6]|p|blockquote|pre|ol|ul|table|figure|img)$/;
  function omitted(el) {
    if (el.matches(skipSelector) || chromeName.test((el.getAttribute("id") || "") + " " + (el.getAttribute("class") || ""))) return true;
    var style = window.getComputedStyle(el);
    return style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse";
  }
  function insideChrome(el) {
    for (var a = el; a && a !== document.body; a = a.parentElement) if (omitted(a)) return true;
    return false;
  }
  var budget = 0;
  function readText(el, preserve, linksOnly, depth) {
    if (!el || depth > 45 || ++budget > 18000) return "";
    if (el.nodeType === 3) return linksOnly ? "" : el.textContent.slice(0, 180000);
    if (el.nodeType !== 1 || omitted(el)) return "";
    var tag = el.localName;
    if (tag === "br") return "\n";
    if (linksOnly && tag === "a") return readText(el, false, false, depth + 1);
    var result = "";
    for (var n = el.firstChild; n && result.length < 180000 && budget < 18000; n = n.nextSibling) {
      var part = readText(n, preserve, linksOnly, depth + 1);
      if (part && !preserve && n.nodeType === 1 && /^(p|li|div|section|tr|td|th|h[1-6])$/.test(n.localName)) part = " " + part + " ";
      result += part;
    }
    return result.slice(0, 180000);
  }
  function textOf(el) { return clean(readText(el, false, false, 0)); }
  function safeImage(img, caption) {
    if (omitted(img)) return null;
    var width = Number(img.getAttribute("width")), height = Number(img.getAttribute("height"));
    if ((width > 0 && width <= 2) || (height > 0 && height <= 2)) return null;
    var raw = img.getAttribute("data-src") || img.getAttribute("data-original") || img.currentSrc || img.getAttribute("src");
    if (!raw || raw.length > 2048 || raw.charAt(0) === "#") return null;
    try {
      var u = new URL(raw, document.baseURI);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.href.length > 2048) return null;
      return { type: "image", src: u.href, alt: (img.getAttribute("alt") || "").slice(0, 300), caption: (caption || "").slice(0, 1000) };
    } catch (e) { return null; }
  }
  function collectBlocks(el, depth) {
    if (!el || depth > 45 || ++budget > 18000 || omitted(el)) return [];
    var tag = el.localName;
    if (tag === "img") { var one = safeImage(el); return one ? [one] : []; }
    if (tag === "figure") {
      var captionNode = el.querySelector("figcaption");
      var imgs = Array.from(el.querySelectorAll("img")).slice(0, 40).filter(function (x) { return !insideChrome(x); }).map(function (x, i) {
        return safeImage(x, !i && captionNode ? textOf(captionNode) : "");
      }).filter(Boolean);
      if (imgs.length) return imgs;
    }
    if (tag === "ol" || tag === "ul") {
      var items = getChildren(el).filter(function (n) { return n.localName === "li" && !omitted(n); }).map(function (li) {
        return { blocks: mixed(li, depth + 1, true) };
      }).filter(function (item) { return item.blocks.length; });
      var list = { type: "list", ordered: tag === "ol", items: items };
      var start = Number(el.getAttribute("start"));
      if (list.ordered && el.hasAttribute("start") && Number.isSafeInteger(start)) list.start = start;
      return items.length ? [list] : [];
    }
    if (tag === "table") {
      var rows = Array.from(el.rows || []).slice(0, 200).filter(function (r) { return !insideChrome(r); }).map(function (tr) {
        return Array.from(tr.cells).slice(0, 40).filter(function (td) { return !omitted(td); }).map(function (td) {
          return { text: textOf(td).slice(0, 8000), header: td.localName === "th", colspan: Math.min(td.colSpan || 1, 40), rowspan: Math.min(td.rowSpan || 1, 200) };
        });
      }).filter(function (row) { return row.length; });
      return rows.length ? [{ type: "table", caption: el.caption ? textOf(el.caption).slice(0, 1000) : "", rows: rows }] : [];
    }
    var heading = /^h([1-6])$/.exec(tag);
    if (heading || tag === "pre" || tag === "blockquote" || tag === "p") {
      var t = tag === "pre" ? readText(el, true, false, 0).replace(/^\n+|\n+$/g, "") : textOf(el);
      var type = heading ? "heading" : tag === "pre" ? "code" : tag === "blockquote" ? "quote" : "paragraph";
      var block = { type: type, text: t };
      if (heading) block.level = Number(heading[1]);
      if (tag === "p" && el.querySelector("img")) return mixed(el, depth, true);
      return t ? [block] : [];
    }
    return mixed(el, depth, true);
  }
  function getChildren(el) { return Array.from(el.children).slice(0, 3000); }
  function mixed(el, depth, allowText) {
    var blocks = [], buffer = "";
    function flush() { var p = clean(buffer); if (p) blocks.push({ type: "paragraph", text: p }); buffer = ""; }
    for (var n = el.firstChild; n && budget < 18000 && blocks.length < 3000; n = n.nextSibling) {
      if (n.nodeType === 3) { if (allowText) buffer = (buffer + n.textContent.slice(0, 180000)).slice(0, 180000); continue; }
      if (n.nodeType !== 1 || omitted(n)) continue;
      var tag = n.localName;
      if (allowedBlocks.test(tag) || /^(div|section|article|main|header|details|dl)$/.test(tag) || n.querySelector("img")) {
        flush();
        var children = collectBlocks(n, depth + 1);
        for (var i = 0; i < children.length && blocks.length < 3000; i++) blocks.push(children[i]);
      } else if (allowText) {
        buffer = (buffer + (tag === "br" ? "\n" : readText(n, false, false, 0))).slice(0, 180000);
      }
    }
    flush();
    return blocks;
  }
  var roots = Array.from(document.querySelectorAll("article,main,[role='main'],[itemprop='articleBody'],[role='article'],#content,#main,#article,#article-section,#doc-content,.article-body,.article-content,.post-content,.entry-content,.prose")).slice(0, 45);
  var best = null, bestScore = -1;
  roots.forEach(function (root) {
    if (insideChrome(root)) return;
    budget = 0;
    var full = textOf(root);
    var len = full.replace(/\s/g, "").length;
    budget = 0;
    var linked = clean(readText(root, false, true, 0)).replace(/\s/g, "").length;
    if (len < 45 || linked / len > 0.58) return;
    budget = 0;
    var blocks = collectBlocks(root, 0);
    var prose = blocks.filter(function (b) { return b.type === "paragraph" || b.type === "quote"; });
    var meaningful = prose.some(function (b) { return b.text.replace(/\s/g, "").length >= 45; }) ||
      (blocks.some(function (b) { return b.type === "heading"; }) && blocks.some(function (b) { return b.type === "list" || b.type === "table" || b.type === "code"; }));
    if (!meaningful) return;
    var score = Math.min(len, 4500) / 12 - linked / len * 180;
    if (root.matches("[itemprop='articleBody'],#article-section,#doc-content,.article-body")) score += 530;
    else if (root.matches("article,[role='article']")) score += 450;
    else if (root.matches("main,[role='main']")) score += 160;
    else score += 260;
    if (score > bestScore) { bestScore = score; best = blocks; }
  });
  if (!best) return out;
  var marker = "[[RB_WEB_V1]]\n", encoded = [], size = marker.length + 2;
  for (var i = 0; i < best.length; i++) {
    var blockJson = JSON.stringify(best[i]);
    if (size + blockJson.length + (encoded.length ? 1 : 0) > 180000) break;
    encoded.push(blockJson);
    size += blockJson.length + (encoded.length > 1 ? 1 : 0);
  }
  if (!encoded.length || (encoded.length < best.length && !best.slice(0, encoded.length).some(function (b) { return b.type !== "heading"; }))) return out;
  out.text = marker + "[" + encoded.join(",") + "]";
  out.captureStructured = true;
  out.captureTruncated = encoded.length < best.length;
  out.captureConfidence = bestScore;
  return out;
}

function openStudy(noArticle) {
  chrome.tabs.create({ url: chrome.runtime.getURL(noArticle ? "study.html?captureNoArticle=1" : "study.html") });
}

// Each capture is addressed to one new reading tab, never broadcast to every open study page.
function storeArticleAndOpen(article, fallbackUrl) {
  var id = newCaptureId();
  var key = "pendingArticle:" + id;
  if (!article.captureStructured && article.text.length > 180000) article.text = article.text.slice(0, 180000);
  var data = {};
  data[key] = { article: article, createdAt: Date.now() };
  chrome.storage.local.set(data, function () {
    if (chrome.runtime.lastError) {
      if (fallbackUrl) chrome.tabs.create({ url: fallbackUrl });
      else chrome.tabs.create({ url: chrome.runtime.getURL("study.html?captureError=1") });
      return;
    }
    chrome.tabs.create({ url: chrome.runtime.getURL("study.html?capture=" + id) }, function (tab) {
      if (chrome.runtime.lastError || !tab) chrome.storage.local.remove(key, function () { void chrome.runtime.lastError; });
    });
  });
}

// Reclaim handoffs left by an interrupted tab launch on the next browser startup.
function clearExpiredCaptures() {
  chrome.storage.local.get(null, function (items) {
    if (chrome.runtime.lastError || !items) return;
    var cutoff = Date.now() - 86400000;
    var keys = Object.keys(items).filter(function (key) {
      return /^pendingArticle:[a-f0-9]{32}$/.test(key) && items[key] && items[key].createdAt < cutoff;
    });
    if (keys.length) chrome.storage.local.remove(keys, function () { void chrome.runtime.lastError; });
  });
}
if (chrome.runtime.onStartup) chrome.runtime.onStartup.addListener(clearExpiredCaptures);

function newCaptureId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (n) {
    return n.toString(16).padStart(2, "0");
  }).join("");
}

function handleArticle(a) {
  if (a && a.text && a.text.replace(/\s+/g, "").length > 40) storeArticleAndOpen(a);
  else openStudy(true);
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

// The background is the only writer. Wait for each storage write before starting the next.
var inboxQueue = [];
var inboxActive = false;
function changeInbox(change, done) {
  inboxQueue.push({ change: change, done: done });
  drainInbox();
}
function drainInbox() {
  if (inboxActive || !inboxQueue.length) return;
  inboxActive = true;
  var job = inboxQueue.shift();
  function finish(ok) {
    inboxActive = false;
    try { if (job.done) job.done({ ok: ok }); } finally { drainInbox(); }
  }
  chrome.storage.local.get({ inbox: [] }, function (r) {
    if (chrome.runtime.lastError) { finish(false); return; }
    var inbox = Array.isArray(r.inbox) ? r.inbox : [];
    inbox = job.change(inbox);
    chrome.storage.local.set({ inbox: inbox }, function () {
      if (chrome.runtime.lastError) { finish(false); return; }
      try { chrome.action.setBadgeText({ text: inbox.length ? String(inbox.length) : "" }, function () { void chrome.runtime.lastError; }); } catch (e) {}
      finish(true);
    });
  });
}

chrome.contextMenus.onClicked.addListener(function (info, tab) {
  if (info.menuItemId !== "send-to-study" || !info.selectionText) return;
  var payload = {
    id: newCaptureId(),
    title: (tab && tab.title) || "",
    url: (tab && tab.url) || "",
    text: String(info.selectionText).slice(0, 20000),
    ts: Date.now()
  };
  changeInbox(function (inbox) {
    inbox.push(payload);
    return inbox.slice(-200);
  }, function (result) {
    if (!result.ok) chrome.tabs.create({ url: chrome.runtime.getURL("study.html?captureError=1") });
  });
});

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
    if (!a.captureStructured && isCodeLike(text)) return; // 排除 JS 源码
    var url = String(a.url || "").toLowerCase();
    if (/open\.weixin\.qq\.com|openpdf|\.js($|\?)|wxopensdk|\bsdk\b/.test(url)) return; // 排除微信 SDK/PDF iframe
    var score = a.captureStructured ? 5000 + a.captureConfidence : len;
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
        var link = !a.captureStructured && clean.length < 300 ? extractUrl(a.text) : null;
        if (link && depth < 2 && !/workbuddy\.cn|codebuddy\.work/.test(link)) {
          openUrlInStudy(link, depth + 1);
          return;
        }
        storeArticleAndOpen(a, url);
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
          if (a && (a.captureStructured || !looksLikeNav(a.text))) { finish(a); return; }
          if (attempts < 8) { setTimeout(grab, 3000); return; }
          finish(null);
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
  if (msg && (msg.type === "inboxRemove" || msg.type === "inboxClear")) {
    var studyUrl = chrome.runtime.getURL("study.html");
    if (!sender || typeof sender.url !== "string" || sender.url.split(/[?#]/)[0] !== studyUrl) {
      sendResponse({ ok: false });
      return false;
    }
    changeInbox(function (inbox) {
      if (msg.type === "inboxClear") {
        var seen = Array.isArray(msg.entries) ? msg.entries : [];
        return inbox.filter(function (entry) { return !seen.some(function (item) { return matchesInboxEntry(entry, item); }); });
      }
      var index = inbox.findIndex(function (entry) { return matchesInboxEntry(entry, msg.entry); });
      if (index >= 0) inbox.splice(index, 1);
      return inbox;
    }, sendResponse);
    return true;
  }
  // 同步回执，关闭消息端口，避免发送端「The message port closed before a response」报错
  try { sendResponse({ ok: true }); } catch (e) {}
  return false;
});

function matchesInboxEntry(entry, item) {
  if (!entry || !item) return false;
  if (entry.id || item.id) return Boolean(entry.id && entry.id === item.id);
  return entry.ts === item.ts && entry.title === item.title && entry.url === item.url && entry.text === item.text;
}
