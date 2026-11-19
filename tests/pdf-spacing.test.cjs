const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const source=fs.readFileSync(path.join(__dirname,'../super-agent-extension/study.js'),'utf8');
const join=vm.runInNewContext(source.slice(source.indexOf('  function pdfSmartJoin('),source.indexOf('  // 单页文本'))+'\npdfSmartJoin');
test('PDF line joins preserve Latin sentence gaps without spacing CJK or hyphenated terms',()=>{
  assert.equal(join('testing.','The blue notebook'),'testing. The blue notebook');
  assert.equal(join('She said "yes."','Then left'),'She said "yes." Then left');
  assert.equal(join('two','words'),'two words');
  assert.equal(join('跨行正文','继续读取'),'跨行正文继续读取');
  assert.equal(join('分段结束。','开始下一句'),'分段结束。开始下一句');
  assert.equal(join('long-','term'),'long-term');
});
