// Offline regression tests against the shipped extension helper (no API key or network).
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const code = readFileSync(path.join(__dirname, '../super-agent-extension/study.js'), 'utf8');
const helpers = code.slice(code.indexOf('  function cancelAIRequest('), code.indexOf('  // Browser site access'));
function load(fetch) {
  const context = vm.createContext({fetch, AbortController, setTimeout, clearTimeout, window: {t: s => s}, aiRequests: Object.create(null), AI_TIMEOUT_MS: 20});
  vm.runInContext(helpers, context);
  return context;
}
const send = (c, lane = 'analysis') => c.requestAI(lane, {base: 'https://example.invalid'}, 'test-key', {model: 'test'});
const pending = signal => new Promise((resolve, reject) => {
  if (signal.aborted) return reject(new Error('mock aborted'));
  signal.addEventListener('abort', () => reject(new Error('mock aborted')), {once:true});
});
test('sends only to chosen provider with credentials isolation; releases lane on success', async () => {
  const c = load(async (url, options) => {
    assert.equal(url, 'https://example.invalid/chat/completions');
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    return {ok:true, json: async () => ({result:'ok'})};
  });
  const task = send(c);
  assert(c.aiRequests.analysis);
  assert.equal((await task).result, 'ok');
  assert.equal(c.aiRequests.analysis, undefined);
});
test('429 returns friendly error without exposing provider response or retrying', async () => {
  let requests = 0;
  const c = load(async () => {requests++; return {ok:false, status:429};});
  await assert.rejects(send(c), {status:429, message:/额度超限/});
  assert.equal(requests, 1);
  assert.equal(c.aiRequests.analysis, undefined);
});
test('timeout remains active while reading body', async () => {
  const c = load(async (url, options) => ({ok:true, json: () => pending(options.signal)}));
  await assert.rejects(send(c), {name:'AITimeout'});
  assert.equal(c.aiRequests.analysis, undefined);
});
test('canceling an old lookup does not free the next lookup slot', async () => {
  const c = load((url, options) => pending(options.signal));
  const old = send(c, 'lookup');
  const checkOld = assert.rejects(old, /mock aborted/);
  c.cancelAIRequest('lookup');
  const current = send(c, 'lookup');
  const checkCurrent = assert.rejects(current, /mock aborted/);
  const active = c.aiRequests.lookup;
  await checkOld;
  assert.equal(c.aiRequests.lookup, active);
  c.cancelAIRequest('lookup');
  await checkCurrent;
  assert.equal(c.aiRequests.lookup, undefined);
});
