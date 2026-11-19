// Uses the actual bundled PDF.js API and a dedicated worker thread with an
// EventTarget adapter. This checks the port protocol, not Safari extension CSP.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { Worker } = require("node:worker_threads");

function simplePdf(count){
  const objs = [], push = text => (objs.push(text), objs.length);
  push("<< /Type /Catalog /Pages 2 0 R >>");
  push("<< /Type /Pages /Count "+count+" /Kids ["+Array.from({length:count},(_,i)=>(4+i*2)+" 0 R").join(" ")+"] >>");
  push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  for(let i=0;i<count;i++){
    push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(5+i*2)+" 0 R >>");
    const stream="BT /F1 18 Tf 40 700 Td (Readbuddy PDF page "+(i+1)+") Tj ET\n";
    push("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");
  }
  let file="%PDF-1.4\n", offsets=[0];
  objs.forEach((obj,i)=>{offsets.push(file.length);file+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});
  const xref=file.length;
  file+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"
    +offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")
    +"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
  return Uint8Array.from(Buffer.from(file,"ascii")).buffer;
}

class BrowserWorker extends EventTarget {
  constructor(file, options){
    super();
    assert.equal(options.type,"module");
    assert.equal(new URL(file).protocol,"file:");
    BrowserWorker.started++;
    this.worker=new Worker(
      "const { workerData, parentPort } = require('node:worker_threads'); import(workerData).then(mod => mod.WorkerMessageHandler.initializeFromPort(parentPort)).catch(error=>{throw error});",
      {eval:true,workerData:file}
    );
    this.worker.on("message", data=>this.dispatchEvent(new MessageEvent("message",{data})));
    this.worker.on("error", () => this.dispatchEvent(new Event("error")));
  }
  postMessage(msg, transfers){ this.worker.postMessage(msg,transfers); }
  terminate(){
    BrowserWorker.stopped++;
    BrowserWorker.terminations.push(this.worker.terminate());
  }
}
BrowserWorker.started=0;
BrowserWorker.stopped=0;
BrowserWorker.terminations=[];

for(const dir of [
  "super-agent-extension",
  "super-agent-safari/SuperAgentStudy/SuperAgentStudy Extension/Resources"
]){
  test(dir+": bundled module and actual worker process benign PDFs", {timeout:10000}, async()=>{
    const read = name=>fs.readFileSync(path.join(dir,name));
    assert.equal(fs.existsSync(path.join(dir,"lib/pdf.min.js")),false);
    assert.equal(fs.existsSync(path.join(dir,"lib/pdf.worker.min.js")),false);
    assert.doesNotMatch(read("study.html").toString(),/lib\/pdf\.min\.js/);
    const src=read("study.js").toString();
    const c=src.indexOf("  function cnHeadLevel(");
    const moduleURL=pathToFileURL(path.resolve(dir,"lib/pdf.min.mjs")).href;
    const bundled=await import(moduleURL);
    assert.equal(bundled.version,"4.2.67");
    const helper=src.slice(c,src.indexOf("\n  }",c)+4)+"\n"+
      src.slice(src.indexOf("  async function openPdfTask("),src.indexOf('  $("#fileIn").addEventListener'))
      .replace('import("./lib/pdf.min.mjs")','import('+JSON.stringify(moduleURL)+')');
    const window={__LANG__:"en",t:x=>x,location:{href:pathToFileURL(path.resolve(dir,"study.html")).href}};
    const extract=new Function("Worker","window",helper+"\nreturn extractPdfText;")(BrowserWorker,window);
    const started=BrowserWorker.started, stopped=BrowserWorker.stopped;
    assert.equal(await extract(simplePdf(2)),"Readbuddy PDF page 1\n\nReadbuddy PDF page 2");
    await assert.rejects(extract(simplePdf(301)),/300 pages/);
    for(let i=0;i<200 && BrowserWorker.stopped-stopped<2;i++) await new Promise(r=>setTimeout(r,10));
    assert.equal(BrowserWorker.started-started,2);
    assert.equal(BrowserWorker.stopped-stopped,2);
    await Promise.all(BrowserWorker.terminations.splice(0));
  });
}
