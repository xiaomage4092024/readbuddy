/* Super-agent 研读台 — 后台服务（MV3 service worker）
 * 职责：点击工具栏图标打开研读台；右键菜单把网页选中文字送入研读台采集箱。
 * 兼容 Chrome 与 Safari（WebExtension）。 */

// 点击扩展图标 -> 打开独立研读台标签页
chrome.action.onClicked.addListener(function () {
  chrome.tabs.create({ url: chrome.runtime.getURL("study.html") });
});

// 安装/更新时注册右键菜单
chrome.runtime.onInstalled.addListener(function () {
  try {
    chrome.contextMenus.removeAll(function () {
      chrome.contextMenus.create({
        id: "send-to-study",
        title: "送入「研读台」标注",
        contexts: ["selection"]
      });
    });
  } catch (e) {
    // Safari 等环境若无 contextMenus 则静默忽略
  }
});

// 点击右键菜单 -> 采集选中文字（标题 + 链接 + 正文 + 时间）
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
