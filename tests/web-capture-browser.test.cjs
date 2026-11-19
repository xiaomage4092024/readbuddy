// Opt in with READBUDDY_BROWSER_TEST=1 node --test tests/web-capture-browser.test.cjs (Playwright + Chromium).
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");

const background = readFileSync("super-agent-extension/background.js", "utf8");
const safari = readFileSync("super-agent-safari/SuperAgentStudy/SuperAgentStudy Extension/Resources/background.js", "utf8");
const source = background.slice(background.indexOf("function extractArticle()"), background.indexOf("function openStudy("));

test("structured browser web capture", { skip: process.env.READBUDDY_BROWSER_TEST !== "1" }, async t => {
  const { chromium } = require("playwright");
  assert.equal(safari, background);
  const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ["--disable-background-networking"] });
  t.after(() => browser.close());
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  async function extract(html) {
    await page.setContent(html);
    const result = await page.evaluate(src => (0, eval)(src + "\nextractArticle()"), source);
    assert.ok(result.text.length <= 180000);
    return result;
  }
  const result = await extract(`<base href="https://docs.example.test/guide/"><title>Example reference</title>
    <nav>GLOBAL NAVIGATION</nav><main role="main"><article>
    <h1>Example Reference</h1><div class="toc"><h2>Navigation in this article</h2><a href="#instructions">Instructions</a></div>
    <p>A detailed reference article explains how to use the browser's native reading workflow safely.</p>
    <p hidden>HIDDEN DRAFT</p>
    <ol start="3"><li>Open the settings<ul><li>Choose the reader theme</li></ul></li></ol>
    <blockquote>A quotation belongs inside the content.</blockquote>
    <pre>line1
  line2</pre>
    <table><caption>Reference values</caption><tr><th colspan="2">Value</th></tr><tr><td>A</td><td>B</td></tr></table>
    <figure><img src="../example.png" alt="Example"><figcaption>Example figure</figcaption></figure>
    <img src="data:image/png;base64," alt="Do not import"><footer>ARTICLE FOOTER</footer>
    </article></main>`);
  assert.ok(result.text.startsWith("[[RB_WEB_V1]]\n"));
  const blocks = JSON.parse(result.text.split("\n").slice(1).join("\n"));
  assert.deepEqual(blocks.map(b => b.type), ["heading", "paragraph", "list", "quote", "code", "table", "image"]);
  assert.equal(blocks[2].start, 3);
  assert.equal(blocks[2].items[0].blocks[1].items[0].blocks[0].text, "Choose the reader theme");
  assert.equal(blocks[4].text, "line1\n  line2");
  assert.equal(blocks[5].rows[0][0].colspan, 2);
  assert.equal(blocks[6].src, "https://docs.example.test/example.png");
  assert.equal(blocks[6].caption, "Example figure");
  assert.doesNotMatch(result.text, /GLOBAL NAVIGATION|Navigation in this article|ARTICLE FOOTER|HIDDEN DRAFT/);
  const navOnly = await extract(`<main><h1>Directory</h1><ul>${Array.from({length:80}, (_,i) => '<li><a href="#">Browse menu topic number '+i+'</a></li>').join('')}</ul></main>`);
  assert.equal(navOnly.text, "");
  assert.equal((await extract("<p>" + "This is long narrative text. ".repeat(80) + "</p>")).text, "");
  const long = await extract("<article><h1>Large article</h1>" + ("<p>" + "Repeatable documentation content. ".repeat(250) + "</p>").repeat(45) + "</article>");
  assert.ok(JSON.parse(long.text.slice("[[RB_WEB_V1]]\n".length)).length > 2);
});
