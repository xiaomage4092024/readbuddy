/* Super-agent 研读台 — 后台服务（MV3 service worker）
 * 核心：点击工具栏图标 → 抓取当前页正文 → 带入研读台并打开。
 * 兼容 Chrome 与 Safari（WebExtension）。 */

// 抓取当前标签页的正文（在页面上下文里执行，函数必须自包含、可序列化）
function extractArticle() {
  var out = { title: (document.title || "").trim(), url: location.href, text: "" };
  var lines = [];

  function push(t, isHead) {
    t = (t || "").replace(/\s+/g, " ").trim();
    if (!t) return;
    lines.push(isHead ? "# " + t : t);
  }

  // 识别「小标题」：序号开头 / 加粗短句 / 极短无结尾标点
  function looksLikeHead(t, tag, isStrong) {
    if (/^(第[0-9一二三四五六七八九十百]+[章节部分篇]|[一二三四五六七八九十]+[、.．]|[0-9]{1,2}[、.．])/.test(t)) return true;
    if (isStrong && t.length <= 40) return true;
    if (tag === "p" && t.length <= 16 && !/[。；，！？]$/.test(t)) return true;
    return false;
  }

  // 1) 微信公众号正文（#js_content）
  var js = document.querySelector("#js_content");
  if (js) {
    var blocks = js.querySelectorAll("h1, h2, h3, h4, p, li");
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i], tag = b.tagName.toLowerCase();
      var t = (b.innerText || b.textContent || "").replace(/\s+/g, " ").trim();
      if (!t) continue;
      var isStrong = !!(b.querySelector && b.querySelector("strong, b"));
      push(t, tag.charAt(0) === "h" || looksLikeHead(t, tag, isStrong));
    }
    out.text = lines.join("\n\n");
    return out;
  }

  // 2) 通用网页：优先 <article>
  var root = document.querySelector("article");
  if (root) {
    var ps = root.querySelectorAll("h1, h2, h3, h4, p, li");
    for (var j = 0; j < ps.length; j++) {
      var q = ps[j], tag2 = q.tagName.toLowerCase();
      var t2 = (q.innerText || q.textContent || "").replace(/\s+/g, " ").trim();
      if (!t2 || (tag2 === "p" && t2.length < 20)) continue;
      var strong2 = !!(q.querySelector && q.querySelector("strong, b"));
      push(t2, tag2.charAt(0) === "h" || looksLikeHead(t2, tag2, strong2));
    }
    if (lines.length >= 3) { out.text = lines.join("\n\n"); return out; }
    lines = [];
  }

  // 3) 兜底：全文档 p 标签
  var all = document.querySelectorAll("p");
  for (var k = 0; k < all.length; k++) {
    var t3 = (all[k].innerText || all[k].textContent || "").replace(/\s+/g, " ").trim();
    if (t3.length >= 20) push(t3, false);
  }
  out.text = lines.join("\n\n");
  return out;
}

function openStudy() {
  chrome.tabs.create({ url: chrome.runtime.getURL("study.html") });
}

// 点击扩展图标：先抓正文，再打开研读台
chrome.action.onClicked.addListener(function (tab) {
  if (!tab || tab.id == null) { openStudy(); return; }
  try {
    chrome.scripting.executeScript(
      { target: { tabId: tab.id }, func: extractArticle },
      function (results) {
        var a = results && results[0] && results[0].result;
        if (a && a.text && a.text.replace(/\s+/g, "").length > 40) {
          chrome.storage.local.set({ pendingArticle: a }, function () { openStudy(); });
        } else {
          openStudy();
        }
      }
    );
  } catch (e) {
    openStudy();
  }
});

// 右键菜单：把选中文字送入研读台采集箱
chrome.runtime.onInstalled.addListener(function () {
  try {
    chrome.contextMenus.removeAll(function () {
      chrome.contextMenus.create({
        id: "send-to-study",
        title: "送入「研读台」标注",
        contexts: ["selection"]
      });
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
