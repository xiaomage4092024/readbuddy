const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const primary = "super-agent-extension/study.js";
const safari = "super-agent-safari/SuperAgentStudy/SuperAgentStudy Extension/Resources/study.js";
function load(file){
  const code = readFileSync(file, "utf8");
  const helpers = code.slice(code.indexOf("  var WEB_DOC_PREFIX"), code.indexOf("  function parseAny"));
  // A tiny DOM recorder: verifies generated tags, attributes/properties and text;
  // browser layout, selection, and actual image fetching need separate browser tests.
  const elem = (tagName, value) => ({
    tagName, ownText:value || "", dataset:{}, children:[],
    set textContent(text){ this.ownText = text; },
    get textContent(){ return this.ownText + this.children.map(n=>n.textContent).join(""); },
    appendChild(node){ this.children.push(node); return node; }
  });
  const document = { createElement:elem, createTextNode:text=>elem("#text",text), createDocumentFragment:()=>elem("#fragment") };
  const ctx = vm.createContext({ document, window:{ __LANG__:"en" }, pad2:n=>String(n).padStart(2,"0"), URL });
  vm.runInContext(helpers,ctx);
  return ctx;
}
const prefix = "[[RB_WEB_V1]]\n";
const capture = prefix + JSON.stringify([
  {type:"paragraph",text:"Opening <literal>"},
  {type:"heading",level:2,text:"Chapter"},
  {type:"heading",level:3,text:"Details"},
  {type:"list",ordered:true,start:5,items:[{blocks:[
    {type:"paragraph",text:"Ordered text"},{type:"list",items:[{blocks:[{type:"paragraph",text:"Nested text"}]}]}
  ]}]},
  {type:"quote",text:"Quoted"},
  {type:"table",caption:"Table name",rows:[[{text:"Units",header:true,colspan:2},{text:"Value"}]]},
  {type:"code",text:"line 1\n  line 2"},
  {type:"image",src:"https://example.test/img.png",alt:"Preview",caption:"Figure name"},
  {type:"ignored",text:"Do not render"},
]);
function find(node,tag){
  return [ ...(node.tagName === tag ? [node] : []), ...node.children.flatMap(child=>find(child,tag)) ];
}
function keys(node){
  return [ ...(node.dataset.k ? [node.dataset.k] : []), ...node.children.flatMap(keys) ];
}
for(const file of [primary,safari]){
  test(file+": structured captures render semantically with stable annotation keys",()=>{
    const ctx=load(file);
    const blocks=ctx.readWebBlocks(capture), doc=ctx.makeWebReading(blocks);
    assert.equal(find(doc,"section").length,2);
    assert.equal(find(doc,"h2")[0].textContent,"01Chapter");
    assert.equal(find(doc,"h3")[0].textContent,"Details");
    assert.equal(find(doc,"ol")[0].start,5);
    assert.equal(find(doc,"ul")[0].textContent,"Nested text");
    assert.equal(find(doc,"blockquote")[0].textContent,"Quoted");
    assert.equal(find(doc,"th")[0].colSpan,2);
    assert.equal(find(doc,"td")[0].children[0].textContent,"Value");
    assert.equal(find(doc,"pre")[0].textContent,"line 1\n  line 2");
    assert.equal(find(doc,"figcaption")[0].textContent,"Figure name");
    assert.equal(find(doc,"p")[0].textContent,"Opening <literal>");
    assert.equal(find(doc,"img")[0].referrerPolicy,"no-referrer");
    assert.match(ctx.webBlockText(blocks),/Units \| Value/);
    assert.doesNotMatch(doc.textContent,/Do not render/);
    assert.equal(new Set(keys(doc)).size,keys(doc).length);
    assert.deepEqual(keys(doc),keys(ctx.makeWebReading(ctx.readWebBlocks(capture))));
  });
  test(file+": bounded validation preserves legacy detection and recovers failed captures",()=>{
    const ctx=load(file);
    assert.equal(ctx.readWebBlocks("Legacy markdown"),null);
    for(const raw of ["{broken","{}",JSON.stringify("x".repeat(180001))]){
      const blocks=ctx.readWebBlocks(prefix+raw);
      assert.equal(blocks.length,0);
      assert.match(ctx.makeWebReading(blocks).textContent,/could not be read/);
    }
    assert.equal(ctx.webImageURL("file:///example"),"");
    assert.equal(ctx.webImageURL("https://user@example.test/photo"),"");
    const noisy=Array.from({length:2500},()=>({type:"paragraph",text:"x"}));
    assert.equal(ctx.readWebBlocks(prefix+JSON.stringify(noisy)).length,2400);
  });
}
