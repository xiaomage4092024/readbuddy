const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../super-agent-extension/study.js'), 'utf8');
const helper = code.slice(code.indexOf('  var IMPORT_MAX_BYTES'), code.indexOf('  $("#fileIn").addEventListener'));
function load(pdfPromise) {
  let destroyed = 0;
  const ctx = vm.createContext({
    window:{__LANG__:'en',t:s=>s}, setTimeout, clearTimeout, pdfWorkerSrc:()=> 'test-worker',
    pdfPageText:items=>items.join(' '),
    pdfjsLib:{GlobalWorkerOptions:{},getDocument(options){
      assert.equal(options.isEvalSupported,false);
      return {promise:pdfPromise,destroy:async()=>{destroyed++;}};
    }}
  });
  vm.runInContext(helper,ctx);
  ctx.PDF_TIMEOUT_MS=15;
  return {parse:()=>ctx.extractPdfText(new ArrayBuffer(0)),destroyed:()=>destroyed,budget:ctx.IMPORT_MAX_BYTES};
}
test('PDF text and cleanup on success',async()=>{
  let clean=0;
  const h=load(Promise.resolve({numPages:2,getPage:async n=>({getTextContent:async()=>({items:['page',String(n)]}),cleanup(){clean++;}})}));
  assert.equal(h.budget,20*1024*1024);
  assert.equal(await h.parse(),'page 1\n\npage 2');
  assert.equal(clean,2);
  assert.equal(h.destroyed(),1);
});
test('page cap checked before decoding',async()=>{
  const h=load(Promise.resolve({numPages:301,getPage(){assert.fail('decoded despite cap');}}));
  await assert.rejects(h.parse(),/300 pages/);
  assert.equal(h.destroyed(),1);
});
test('timeout destroys stalled parser',async()=>{
  const h=load(new Promise(()=>{}));
  await assert.rejects(h.parse(),/timed out/);
  assert.equal(h.destroyed(),1);
});
