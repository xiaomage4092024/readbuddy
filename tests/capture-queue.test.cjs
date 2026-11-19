const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");

function harness(path) {
  const state = {};
  const callbacks = [], tabs = [];
  const listeners = {};
  const event = name => ({ addListener: fn => { listeners[name] = fn; } });
  const chrome = {
    action: { onClicked: event("action"), setBadgeText() {} },
    contextMenus: { onClicked: event("selection") },
    runtime: { getURL: url => "test-extension://readbuddy/" + url, onMessage: event("message"), onInstalled: event("install") },
    storage: { local: {
      get: (defaults, callback) => callbacks.push(() => callback(structuredClone({ ...defaults, ...state }))),
      set: (items, callback) => callbacks.push(() => { Object.assign(state, structuredClone(items)); callback(); }),
      remove: (key, callback) => callbacks.push(() => { delete state[key]; callback(); })
    } },
    tabs: { create: (opts, callback) => callbacks.push(() => { tabs.push(opts); if (callback) callback({ id: tabs.length }); }) }
  };
  const context = vm.createContext({ chrome, crypto: webcrypto });
  vm.runInContext(readFileSync(path, "utf8"), context);
  return { context, state, tabs, listeners, flush: () => { while (callbacks.length) callbacks.shift()(); } };
}
for (const file of [
  "super-agent-extension/background.js",
  "super-agent-safari/SuperAgentStudy/SuperAgentStudy Extension/Resources/background.js"
]) {
  test(file + " stores each capture under its own destination", () => {
    const h = harness(file);
    for (const title of ["First", "Second", "Third"]) h.context.handleArticle({ title, text: title.repeat(50) });
    h.flush();
    const ids = h.tabs.map(tab => new URL(tab.url).searchParams.get("capture"));
    assert.equal(new Set(ids).size, 3);
    assert.deepEqual(ids.map(id => h.state["pendingArticle:" + id].article.title), ["First", "Second", "Third"]);
  });
  test(file + " orders inbox actions and clears only displayed rows", () => {
    const h = harness(file);
    const selection = text => h.listeners.selection({ menuItemId: "send-to-study", selectionText: text }, {});
    const sender = { url: "test-extension://readbuddy/study.html?capture=xyz" };
    selection("First");
    selection("Second");
    h.flush();
    assert.deepEqual(h.state.inbox.map(item => item.text), ["First", "Second"]);
    h.listeners.message({ type: "inboxRemove", entry: { id: h.state.inbox[0].id } }, sender, result => assert.equal(result.ok, true));
    const displayed = h.state.inbox.map(item => ({ id: item.id }));
    selection("Third");
    h.listeners.message({ type: "inboxClear", entries: displayed }, sender, result => assert.equal(result.ok, true));
    h.flush();
    assert.deepEqual(h.state.inbox.map(item => item.text), ["Third"]);
  });
}
