(function(){
  "use strict";
  var LS = "sa2_ann_v1";
  var anns = [], follow = true, activeKey = null, rendered = {};
  // 标注按文档隔离存储：内置文档用 LS（兼容旧数据），本地/网页文档用 LS:docId
  function annKey(doc){ doc = doc || curDoc; return (doc && doc.local) ? (LS + ":" + doc.id) : LS; }
  function loadAnns(doc){ try { var a = JSON.parse(localStorage.getItem((doc && doc.local) ? (LS + ":" + doc.id) : LS) || "[]"); return Array.isArray(a) ? a : []; } catch(e){ return []; } }
  try { var a0 = JSON.parse(localStorage.getItem(LS) || "[]"); if (Array.isArray(a0)) anns = a0; } catch(e){}
  function save(){ try { localStorage.setItem(annKey(), JSON.stringify(anns)); } catch(e){} if (libReady) syncLib(); }
  function $(s, r){ return (r || document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

  var toastEl = $("#toast"), toastT;
  function toast(m){ toastEl.textContent = t(m); toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function(){ toastEl.classList.remove("on"); }, 1700); }

  /* ---------------- blocks ---------------- */
  var blocks = [], byKey = {}, orig = {};
  function assignTitleKeys(){
    $$(".art").forEach(function(sec){
      var h2 = sec.querySelector("h2");
      if (h2 && !h2.dataset.k) h2.dataset.k = sec.id + "-t";
      $$("h3", sec).forEach(function(h3, i){
        if (!h3.dataset.k) h3.dataset.k = sec.id + "-h" + i;
      });
    });
  }
  assignTitleKeys();
  $$(".art p[data-k], .art li[data-k], .art h2[data-k], .art h3[data-k], .rb-web h4[data-k], .rb-web h5[data-k], .rb-web h6[data-k], .rb-web pre[data-k], .rb-web caption[data-k], .rb-web figcaption[data-k]").forEach(function(el){
    var k = el.dataset.k;
    blocks.push(el); byKey[k] = el; orig[k] = el.innerHTML;
  });
  var secs = $$(".sec, .art");

  /* ---------------- nav ---------------- */
  var nav = $("#nav");
  var secInfo = [];
  buildNav();

  /* ---------------- marks ---------------- */
  function numOf(id){
    var w = anns.filter(function(x){ return x.note; }).sort(function(p, q){ return p.ts - q.ts; });
    for (var i = 0; i < w.length; i++) if (w[i].id === id) return i + 1;
    return 0;
  }
  function makeMark(x){
    var mk = document.createElement("mark");
    mk.className = "hl k" + x.color;
    mk.dataset.aid = x.id;
    if (x.note) {
      var sup = document.createElement("sup");
      sup.className = "an"; sup.textContent = numOf(x.id);
      mk.appendChild(sup);
    }
    return mk;
  }
  function wrapRange(el, s, e, x){
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function(n){
        var p = n.parentNode;
        if (p && p.nodeType === 1 && p.classList && p.classList.contains("an")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var segs = [], pos = 0, n;
    while ((n = walker.nextNode())) { segs.push([n, pos, pos + n.length]); pos += n.length; }
    for (var i = segs.length - 1; i >= 0; i--) {
      var node = segs[i][0], ns = segs[i][1], ne = segs[i][2];
      if (ne <= s || ns >= e) continue;
      var a = Math.max(s, ns) - ns, b = Math.min(e, ne) - ns;
      if (a === 0 && b === node.length) {
        var mk = makeMark(x);
        node.parentNode.replaceChild(mk, node);
        mk.appendChild(node);
      } else {
        var mid = a > 0 ? node.splitText(a) : node;
        if (mid.length > b - a) mid.splitText(b - a);
        var mk2 = makeMark(x);
        mid.parentNode.replaceChild(mk2, mid);
        mk2.appendChild(mid);
      }
    }
  }
  function addNotes(el, k, list){
    var w = list.filter(function(x){ return x.note; });
    if (!w.length) return;
    w.sort(function(p, q){ return p.ts - q.ts; }).forEach(function(x){
      var d = document.createElement("div");
      d.className = "ann-note";
      d.innerHTML = '<span class="i">' + numOf(x.id) + '</span><span class="t"></span><span class="x" data-del="' + x.id + '">×</span>';
      d.querySelector(".t").textContent = x.note;
      var next = el.nextSibling;
      el.parentNode.insertBefore(d, next);
    });
  }
  function clearNotes(){ $$(".ann-note").forEach(function(n){ n.remove(); }); }

  function renderMarks(){
    Object.keys(rendered).forEach(function(k){ if (byKey[k]) byKey[k].innerHTML = orig[k]; });
    rendered = {};
    clearNotes();
    var g = {};
    anns.forEach(function(x){ (g[x.key] = g[x.key] || []).push(x); });
    Object.keys(g).forEach(function(k){
      var el = byKey[k]; if (!el) return;
      el.innerHTML = orig[k];
      g[k].slice().sort(function(p, q){ return q.start - p.start; }).forEach(function(x){
        wrapRange(el, x.start, x.end, x);
      });
      rendered[k] = 1;
      addNotes(el, k, g[k]);
    });
    $("#tabAnnCnt").textContent = anns.length;
    renderAnnList();
    if (mindView === "map") renderMindMap();
    renderWsStat();
  }

  /* ---------------- active / follow ---------------- */
  var cards = $("#acards"), anchorTx = $("#anchorTx"), anchorMk = $("#anchorbar .mk");
  function secOf(k){ return k.split("-")[0]; }
  function setActive(k, opts){
    opts = opts || {};
    if (!k) return;
    if (activeKey === k && !opts.force) { if (opts.open) openPanel(); return; }
    activeKey = k;
    blocks.forEach(function(b){ b.classList.toggle("on", b.dataset.k === k); });
    var el = byKey[k];
    anchorMk.textContent = k.replace("s", "").replace("-", "·");
    if (el) anchorTx.textContent = "「" + el.textContent.trim().slice(0, 90) + "」";
    var card = cards.querySelector('[data-for="' + k + '"]');
    if (!card) card = cards.querySelector('[data-for="' + secOf(k) + '"]');
    $$(".acard", cards).forEach(function(c){ c.classList.remove("on"); });
    if (card) {
      card.classList.add("on");
      if (opts.scroll !== false) {
        if (tabCur !== "ana") switchTab("ana");
        var top = card.offsetTop - cards.offsetTop - 6;
        cards.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }
    var secCard = cards.querySelector('[data-for="' + secOf(k) + '"]');
    var fj = $("#figjump");
    if (fj) fj.style.display = (secCard && card !== secCard) ? "inline-block" : "none";
    if (opts.open) openPanel();
  }

  var ticking = false;
  function pickActive(){
    if (libOpen) return;
    if (!follow || tabCur !== "ana") return;
    var line = window.innerHeight * 0.34, best = null;
    for (var i = 0; i < blocks.length; i++) {
      var r = blocks[i].getBoundingClientRect();
      if (r.top <= line) best = blocks[i]; else break;
    }
    if (best && best.dataset.k !== activeKey) setActive(best.dataset.k, { scroll: true });
  }
  window.addEventListener("scroll", function(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function(){ ticking = false; pickActive(); spy(); updateReadProgress(); });
  }, { passive: true });

  document.addEventListener("click", function(ev){
    var p = ev.target.closest(".art p[data-k], .art li[data-k], .art h2[data-k], .art h3[data-k], .rb-web h4[data-k], .rb-web h5[data-k], .rb-web h6[data-k], .rb-web pre[data-k], .rb-web caption[data-k], .rb-web figcaption[data-k]");
    if (p && !ev.target.closest("mark.hl")) setActive(p.dataset.k, { open: true });
  });

  /* ---------------- selection -> toolbar + active ---------------- */
  var selbar = $("#selbar"), notecard = $("#notecard"), pending = null;

  function blockOf(node){
    var el = node.nodeType === 1 ? node : node.parentElement;
    while (el && (!el.dataset || !el.dataset.k)) el = el.parentElement;
    return el;
  }
  function offsetIn(block, node, off){
    var r = document.createRange();
    r.selectNodeContents(block);
    try { r.setEnd(node, off); } catch(e){ return 0; }
    var skip = 0;
    try { r.cloneContents().querySelectorAll("sup.an").forEach(function(s){ skip += s.textContent.length; }); } catch(e){}
    return Math.max(0, r.toString().length - skip);
  }
  document.addEventListener("mouseup", function(ev){
    if (ev.target.closest("#selbar") || ev.target.closest("#notecard") || ev.target.closest("#dictcard") || ev.target.closest(".analysis")) return;
    setTimeout(function(){
      var sel = window.getSelection();
      if (!sel || sel.isCollapsed) { hideBar(); return; }
      var txt = sel.toString().trim();
      if (txt.length < 2) { hideBar(); return; }
      var b1 = blockOf(sel.anchorNode), b2 = blockOf(sel.focusNode);
      if (!b1 || b1 !== b2) { hideBar(); toast("请在同一段内选择"); return; }
      var s = offsetIn(b1, sel.anchorNode, sel.anchorOffset);
      var e = offsetIn(b1, sel.focusNode, sel.focusOffset);
      if (s > e) { var t = s; s = e; e = t; }
      if (e - s < 2) { hideBar(); return; }
      var rect = sel.getRangeAt(0).getBoundingClientRect();
      pending = { key: b1.dataset.k, start: s, end: e, text: txt, rect: rect };
      setActive(b1.dataset.k, { scroll: true });
      showBar(rect);
    }, 0);
  });
  function showBar(rect){
    selbar.classList.add("show");
    var w = selbar.offsetWidth;
    var left = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, rect.left + rect.width / 2));
    selbar.style.left = (left + window.scrollX) + "px";
    selbar.style.top = (rect.top + window.scrollY) + "px";
  }
  function hideBar(){ selbar.classList.remove("show"); }
  document.addEventListener("mousedown", function(ev){
    if (!ev.target.closest("#selbar") && !ev.target.closest("#notecard")) hideBar();
    if (!ev.target.closest("#dictcard")) $("#dictcard").classList.remove("show");
  });

  /* ---------------- note editor ---------------- */
  var editingId = null;
  function openNote(id, anchor){
    editingId = id || null;
    if (id) {
      var x = anns.filter(function(a){ return a.id === id; })[0];
      if (!x) return;
      pending = { key: x.key, start: x.start, end: x.end, text: x.text, rect: anchor || null };
      $("#ncText").value = x.note || "";
    } else {
      if (!pending) return;
      $("#ncText").value = "";
    }
    $("#ncQuote").textContent = pending.text;
    var r = pending.rect;
    notecard.classList.add("show");
    notecard.style.top = ((r ? r.bottom + window.scrollY + 10 : window.scrollY + 120)) + "px";
    var left = r ? r.left + Math.min(r.width / 2, 150) : window.innerWidth / 2;
    left = Math.max(150, Math.min(window.innerWidth - 150, left));
    notecard.style.left = (left + window.scrollX) + "px";
    setTimeout(function(){ $("#ncText").focus(); }, 50);
  }
  function closeNote(){ notecard.classList.remove("show"); editingId = null; }
  $("#ncCancel").addEventListener("click", closeNote);
  $("#ncSave").addEventListener("click", function(){
    var v = $("#ncText").value.trim();
    if (editingId) {
      anns.forEach(function(a){ if (a.id === editingId) a.note = v; });
      save(); renderMarks(); buildSummary(); toast("批注已更新");
    } else addAnn("1", v);
    closeNote(); hideBar();
    var s = window.getSelection(); if (s) s.removeAllRanges();
  });
  $("#ncText").addEventListener("keydown", function(ev){
    if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") { ev.preventDefault(); $("#ncSave").click(); }
  });
  selbar.addEventListener("click", function(ev){
    var b = ev.target.closest("button"); if (!b || !pending) return;
    if (b.dataset.k === "note") { openNote(null); return; }
    if (b.dataset.k === "recall") {
      openRecall({ key: pending.key, start: pending.start, end: pending.end, text: pending.text });
      hideBar();
      return;
    }
    if (b.dataset.k === "dict") { dictLookup(pending); hideBar(); return; }
    addAnn(b.dataset.k, ""); hideBar();
  });

  /* ---------------- 字典取词（AI 翻译 + 本地词典兜底） ---------------- */
  var DICT_LOCAL = {
    "agent": "智能体；能自主执行任务的 AI 实体",
    "super-agent": "超级智能体；跨会话保持上下文、并行推进多任务的连续实体",
    "router": "路由器/路由层；此处指统一承接交互与全局协调的常驻层",
    "worker": "工作进程；此处指上下文隔离、并发执行具体任务的会话",
    "session": "会话；一次对话或任务的上下文环境",
    "thread": "线程/话题；此处指同一事件流（同一 PR、同一话题）下的连续事件",
    "trigger": "触发器；驱动系统行动的环境事件",
    "context": "上下文；模型处理时可见的相关信息",
    "latency": "延迟；从请求到响应的时间",
    "throughput": "吞吐量；单位时间处理的任务量",
    "trade-off": "权衡；在相互制约的目标之间取舍",
    "batching": "批处理；把多条请求合并成一批处理",
    "sharding": "分片；把数据或任务水平切分到多个实例",
    "daemon": "守护进程；后台常驻、无状态的轻量进程",
    "watchdog": "看门狗；独立于主系统的监控与自愈回路",
    "recall": "召回；按需检索相关上下文",
    "memory": "记忆；长期保存的上下文",
    "inference": "推理；模型根据输入生成输出的过程",
    "model": "模型；此处指大语言模型",
    "智能体": "agent；能自主感知环境并执行任务的实体",
    "上下文": "context；模型处理时可见的相关信息",
    "会话": "session；一次对话或任务的上下文环境",
    "延迟": "latency；从请求到响应的时间",
    "吞吐": "throughput；单位时间处理的任务量",
    "权衡": "trade-off；在相互制约的目标之间取舍",
    "批处理": "batching；把多条请求合并成一批处理",
    "分片": "sharding；把数据或任务水平切分到多个实例",
    "召回": "recall；按需检索相关上下文",
    "推理": "inference；模型根据输入生成输出的过程"
  };
  var lastDict = null;
  var dictGeneration = 0;
  var aiRequests = Object.create(null);
  var aiDocumentGeneration = 0;
  var AI_TIMEOUT_MS = 90000;

  function dictLocalFind(word){
    var w = String(word || "").trim();
    if (DICT_LOCAL[w]) return DICT_LOCAL[w];
    var lw = w.toLowerCase().replace(/[^\w\u4e00-\u9fa5\s-]/g, "").trim();
    if (DICT_LOCAL[lw]) return DICT_LOCAL[lw];
    return null;
  }

  function dictLookup(sel){
    var word = (sel.text || "").trim();
    if (!word) return;
    if (word.length > 50) { toast("字典仅支持词/短语，请选中更短的内容"); return; }
    var lookupGeneration = ++dictGeneration;
    cancelAIRequest("lookup");
    var card = $("#dictcard");
    $("#dcWord").textContent = word;
    $("#dcBody").innerHTML = '<div class="loading">' + window.t("正在查询…") + '</div>';
    $("#dcSrc").textContent = "AI";
    $("#dcSrc").className = "src";
    var r = sel.rect;
    card.classList.add("show");
    card.style.top = ((r ? r.bottom + window.scrollY + 8 : window.scrollY + 120)) + "px";
    var left = r ? r.left + Math.min(r.width / 2, 150) : window.innerWidth / 2;
    left = Math.max(160, Math.min(window.innerWidth - 160, left));
    card.style.left = (left + window.scrollX) + "px";

    var localHit = dictLocalFind(word);
    var c = aiCfg();
    if (c && c.apiKey && c.provider) dictViaAI(word, localHit, lookupGeneration);
    else dictShowLocal(word, localHit);
  }

  function dictViaAI(word, localHit, lookupGeneration){
    var c = aiCfg();
    var prov = provOf(c.provider);
    if (!prov || !confirmAITransfer(prov, "lookup")) { dictShowLocal(word, localHit); return; }
    var isEn = /^[a-zA-Z]/.test(word);
    var sys = "你是词典助手。对用户给出的词或短语，只输出一个 JSON 对象：{\"trans\":\"译文\",\"def\":\"简要释义（含词性，1-2句）\"}。"
      + (isEn ? "这是英文，译成中文并解释。" : "这是中文，给出英文翻译并解释。")
      + "只输出 JSON，不要任何其他文字。";
    requestAI("lookup", prov, c.apiKey, { model: c.model, messages: [{ role: "system", content: sys }, { role: "user", content: word }], temperature: 0.2, stream: false }).then(function(j){
      if (lookupGeneration !== dictGeneration || !$("#dictcard").classList.contains("show")) return;
      var content = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
      var m = content.match(/\{[\s\S]*\}/), obj = null;
      if (m) { try { obj = JSON.parse(m[0]); } catch(e){} }
      if (obj && obj.trans) {
        lastDict = { word: word, trans: obj.trans, def: obj.def || "" };
        dictRender(false);
      } else {
        dictShowLocal(word, localHit);
      }
    }).catch(function(e){
      if (lookupGeneration !== dictGeneration || !$("#dictcard").classList.contains("show")) return;
      if (e.status === 429 || e.name === "AITimeout") toast(e.message);
      dictShowLocal(word, localHit);
    });
  }

  function dictRender(isLocal){
    var d = lastDict || { word: $("#dcWord").textContent, trans: "", def: "" };
    $("#dcSrc").textContent = isLocal ? window.t("本地词典") : "AI";
    $("#dcSrc").className = "src" + (isLocal ? " local" : "");
    var html = "";
    if (d.trans) html += '<div class="tr">' + esc(d.trans) + '</div>';
    if (d.def) html += '<div>' + esc(d.def) + '</div>';
    if (isLocal) html += '<div class="ex">' + window.t("未匹配到 AI 结果，已用本地词典兜底。配置模型后可获得完整翻译释义。") + '</div>';
    $("#dcBody").innerHTML = html;
  }

  function dictShowLocal(word, localHit){
    if (localHit) {
      lastDict = { word: word, trans: localHit, def: "" };
      dictRender(true);
    } else {
      lastDict = { word: word, trans: window.t("（本地词典未收录）"), def: "" };
      dictRender(true);
    }
  }

  $("#dcClose").addEventListener("click", function(){ $("#dictcard").classList.remove("show"); });
  $("#dcCopy").addEventListener("click", function(){
    var d = lastDict;
    if (!d) return;
    copyText(d.word + "：" + (d.trans || "") + (d.def ? "（" + d.def + "）" : ""), "已复制");
  });
  $("#dcSaveNote").addEventListener("click", function(){
    var d = lastDict;
    if (!d || !pending) return;
    var note = "【词典】" + d.word + " → " + (d.trans || "") + (d.def ? "｜" + d.def : "");
    addAnn("1", note);
    $("#dictcard").classList.remove("show");
  });
  function addAnn(color, note, ref, sel){
    var s0 = sel || pending;
    anns.push({
      id: "a" + Date.now() + Math.random().toString(36).slice(2, 6),
      key: s0.key, start: s0.start, end: s0.end, text: s0.text,
      color: color, note: note || "", ts: Date.now(), sec: secOf(s0.key), ref: ref || null,
      tags: []
    });
    save(); renderMarks(); buildSummary();
    toast(note ? "批注已保存" : "已划线");
  }

  /* ---------------- AI 伴读内容可标注（存入我的标注 / 脑图） ---------------- */
  function addAiAnn(forKey, text, color, note){
    anns.push({
      id: "a" + Date.now() + Math.random().toString(36).slice(2, 6),
      key: forKey, start: 0, end: 0, text: text,
      color: color, note: note || "", ts: Date.now(), sec: secOf(forKey), ref: null,
      tags: [], src: "ai"
    });
    save(); renderMarks(); buildSummary();
    toast(color === "2" ? "已存为脑图主题" : "已存入我的标注");
  }
  function bindAiAnnotate(){
    $$(".acard p, .acard .ab p, .acard .ab li, .acard .mine, .acard .qbox").forEach(function(el){
      if (el.dataset.aiHook) return;
      el.dataset.aiHook = "1";
      el.classList.add("ann-block");
      var b = document.createElement("button");
      b.className = "annsave"; b.type = "button"; b.title = window.t("存入我的标注");
      b.innerHTML = '<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg>';
      el.appendChild(b);
    });
  }
  function openAiSaveMenu(r, forKey, txt){
    closeAiSaveMenu();
    var menu = document.createElement("div");
    menu.className = "aisavemenu"; menu.id = "aisavemenu";
    menu.innerHTML =
      '<div class="it" data-c="1">' + window.t("高亮 · 存入我的标注") + '</div>' +
      '<div class="it" data-c="2">' + window.t("主题 · 进脑图") + '</div>' +
      '<div class="it" data-c="note">' + window.t("写批注后存入") + '</div>';
    document.body.appendChild(menu);
    menu.style.top = Math.min(r.bottom + 6, window.innerHeight - menu.offsetHeight - 8) + "px";
    menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 8) + "px";
    menu.addEventListener("click", function(e2){
      var it = e2.target.closest(".it");
      if (!it) return;
      var c = it.dataset.c;
      closeAiSaveMenu();
      if (c === "note") {
        var note = prompt(window.t("写一句批注"), "");
        if (note == null) return;
        addAiAnn(forKey, txt, "1", note.trim());
      } else {
        addAiAnn(forKey, txt, c, "");
      }
    });
  }
  function closeAiSaveMenu(){ var m = $("#aisavemenu"); if (m) m.remove(); }

  document.addEventListener("click", function(ev){
    var ab = ev.target.closest(".annsave");
    if (ab) {
      ev.stopPropagation();
      var block = ab.parentElement;
      var card = block.closest(".acard");
      var forKey = card ? (card.dataset.for || "s1") : "s1";
      var txt = (block.textContent || "").replace(/\s+/g, " ").trim();
      if (block.classList.contains("mine")) {
        var st = block.querySelector("strong");
        if (st) txt = txt.replace((st.textContent || "").trim(), "").trim();
      }
      if (!txt) return;
      openAiSaveMenu(ab.getBoundingClientRect(), forKey, txt);
      return;
    }
  });

  document.addEventListener("click", function(ev){
    var del = ev.target.closest("[data-del]");
    if (del) {
      var id = del.dataset.del;
      anns = anns.filter(function(a){ return a.id !== id; });
      save(); renderMarks(); buildSummary(); toast("已删除");
      return;
    }
    var mk = ev.target.closest("mark.hl");
    if (mk && mk.dataset.aid) {
      var x = anns.filter(function(a){ return a.id === mk.dataset.aid; })[0];
      if (x) { setActive(x.key, { scroll: true }); openNote(x.id, mk.getBoundingClientRect()); }
    }
  });

  /* ---------------- annotation list ---------------- */
  function renderAnnList(){
    var box = $("#alist");
    if (!anns.length) {
      box.innerHTML = '<div class="empty">' + t("还没有标注。") + '<br>' + t("选中正文一句话，划线或写批注，") + '<br>' + t("它们会汇总在这里，并进入摘要。") + '</div>';
      return;
    }

    var html = '';
    var items = anns.slice().sort(function(p, q){ return q.ts - p.ts; });

    items.forEach(function(x){
      var isAi = x.src === "ai";
      var secEl = document.getElementById(x.sec);
      var sectionHeading = secEl && secEl.querySelector("h2");
      var sectionNumber = sectionHeading && sectionHeading.querySelector(".sn");
      var nm = isAi ? t("AI 伴读") : sectionHeading ? (
        sectionNumber ? sectionNumber.textContent.trim() + " " + sectionHeading.textContent.slice(sectionNumber.textContent.length).trim()
        : sectionHeading.textContent.trim()) : "";
      var tag = t(TAGN[x.color] || "高亮");
      var tagCls = x.color === "2" ? "topic" : "";
      html += '<div class="aitem" data-id="' + x.id + '">'
        + '<div class="st"><b class="ty ' + tagCls + '">' + esc(tag) + '</b>' + esc(nm) + ((isAi || !x.key) ? '' : ' · ¶' + esc(x.key.replace("s", "").replace("-", "·")))
        + (x.ref ? ' <span style="color:#0e7c6b">↺ ' + t("关联") + '《' + esc(x.ref.docTitle) + '》</span>' : '') + '</div>'
        + '<div class="qtx">「' + esc(x.text) + '」</div>'
        + (x.note ? '<div class="nt">' + esc(x.note) + '</div>' : "")
        + '<div class="tags">'
        + (x.tags || []).map(function(t){ return '<i data-del-tag="' + x.id + '|' + esc(t) + '" title="' + window.t("点击移除") + '">' + esc(t) + '</i>'; }).join("")
        + '<i class="tadd" data-tadd="' + x.id + '">+ ' + t("标签") + '</i>'
        + '</div>'
        + '<span class="del" data-del="' + x.id + '">×</span>'
        + '</div>';
    });
    box.innerHTML = html;

    $$(".aitem", box).forEach(function(d){
      d.addEventListener("click", function(ev){
        if (ev.target.dataset.del) return;
        var tadd = ev.target.closest(".tadd");
        if (tadd) { openTagPopover(tadd.dataset.tadd, tadd); return; }
        var dtag = ev.target.closest("[data-del-tag]");
        if (dtag) { var sp = dtag.dataset.delTag.split("|"); delTag(sp[0], sp[1]); return; }
        if (ev.target.closest(".tags i")) { ev.stopPropagation(); return; }
        var x = anns.filter(function(a){ return a.id === d.dataset.id; })[0];
        if (!x) return;
        if (x.src === "ai") {
          switchTab("ana");
          var card2 = cards.querySelector('[data-for="' + x.sec + '"]');
          if (card2) { closePanel(); card2.scrollIntoView({ behavior: "smooth", block: "center" }); }
          return;
        }
        var el = byKey[x.key];
        if (!el) return;
        closePanel();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setActive(x.key, { force: true, scroll: true });
        var mk = el.querySelector('mark[data-aid="' + x.id + '"]');
        if (mk) {
          mk.style.outline = "2px solid #3d5afe"; mk.style.outlineOffset = "2px";
          setTimeout(function(){ mk.style.outline = "none"; }, 1400);
        }
      });
    });
  }

  /* ---------------- 标签（人工 + AI 建议协同） ---------------- */
  function delTag(id, tag){
    var a = anns.filter(function(x){ return x.id === id; })[0];
    if (!a) return;
    a.tags = (a.tags || []).filter(function(t){ return t !== tag; });
    save(); renderAnnList(); buildSummary();
  }
  function addTag(id, tag){
    tag = (tag || "").trim();
    if (!tag) return;
    var a = anns.filter(function(x){ return x.id === id; })[0];
    if (!a) return;
    a.tags = a.tags || [];
    if (a.tags.indexOf(tag) < 0) a.tags.push(tag);
    save(); renderAnnList(); buildSummary();
  }
  function tagPopClose(){ var p = $("#tagpop"); if (p) p.remove(); }
  function openTagPopover(id, anchor){
    tagPopClose();
    var a = anns.filter(function(x){ return x.id === id; })[0];
    if (!a) return;
    var sugg = keywords(a.text + " " + (a.note || "") + " " + (secTitleOf(a.key) || ""), 3)
      .filter(function(t){ return (a.tags || []).indexOf(t) < 0; });
    var pop = document.createElement("div");
    pop.id = "tagpop"; pop.className = "tagpop";
    pop.innerHTML = '<div class="tph">' + t("为这条标注添加标签") + '</div>'
      + (sugg.length
        ? '<div class="tpsugg">' + sugg.map(function(t){ return '<i data-sugg="' + esc(t) + '">' + esc(t) + '</i>'; }).join("") + '</div>'
        : '<div class="tpsugg empty">' + t("暂无建议，可在下方直接输入") + '</div>')
      + '<div class="tpin"><input id="tagInput" placeholder="' + t("其他关键词…") + '" maxlength="12"><button id="tagAdd" type="button">' + t("添加") + '</button></div>';
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect(), pw = 252;
    pop.style.top = Math.max(8, r.bottom + 6) + "px";
    pop.style.left = Math.min(r.left, Math.max(8, window.innerWidth - pw - 12)) + "px";
    $$("#tagpop [data-sugg]").forEach(function(el){
      el.addEventListener("click", function(){ addTag(id, el.dataset.sugg); tagPopClose(); });
    });
    $("#tagAdd").addEventListener("click", function(){ addTag(id, $("#tagInput").value); tagPopClose(); });
    $("#tagInput").addEventListener("keydown", function(ev){
      if (ev.key === "Enter") { addTag(id, ev.target.value); tagPopClose(); }
    });
    setTimeout(function(){ var i = $("#tagInput"); if (i) i.focus(); }, 40);
  }
  document.addEventListener("mousedown", function(ev){ if (!ev.target.closest("#tagpop")) tagPopClose(); });

  /* ---------------- 脑图（主题 × 高亮 手动/自动关联） ---------------- */
  var mindView = "list";
  var MM_KEY = "wb_mindmap_v1";
  var RELS = [
    { id: "support",  name: "支撑" },
    { id: "cause",    name: "因果" },
    { id: "contrast", name: "对比" },
    { id: "parallel", name: "并列" }
  ];
  function relName(id){ for (var i = 0; i < RELS.length; i++) if (RELS[i].id === id) return window.t(RELS[i].name); return window.t("支撑"); }
  // 脑图数据：rels(节点→父节点，含主题层级) + order(排序) + summaries(概要) + boundaries(外框)
  function mmStore(){
    var m = jload(MM_KEY, null) || {};
    return {
      rels: m.rels || {},
      order: m.order || {},
      summaries: m.summaries || {},
      boundaries: m.boundaries || {}
    };
  }
  function mmSave(m){ jsave(MM_KEY, m); }
  // 节点父关系：id 可为主题或高亮；返回父节点 id（null = 根级/未归类）
  function mmParent(id){ var s = mmStore(); var r = s.rels[id]; return (r && r.parent) ? r.parent : null; }
  function mmSetParent(id, parent){
    var s = mmStore();
    if (!parent) { delete s.rels[id]; }
    else { s.rels[id] = s.rels[id] || {}; s.rels[id].parent = parent; }
    mmSave(s);
  }
  function mmRelType(id){ var s = mmStore(); var r = s.rels[id]; return (r && r.rel) || "support"; }
  function mmSetRel(hid, parent, rel){
    var s = mmStore();
    if (parent == null && rel == null) { delete s.rels[hid]; }
    else { s.rels[hid] = { parent: parent, rel: rel || "support" }; }
    mmSave(s);
  }
  function mmRel(hid){ var s = mmStore(); return (s.rels && s.rels[hid]) || null; }
  // 排序：某父节点下子节点的顺序（id 数组）
  function mmOrder(parentId){ var s = mmStore(); return s.order[parentId] || null; }
  function mmSetOrder(parentId, ids){ var s = mmStore(); s.order[parentId] = ids; mmSave(s); }
  // 概要 / 外框
  function mmSummary(id){ var s = mmStore(); return s.summaries[id] || ""; }
  function mmSetSummary(id, text){ var s = mmStore(); if (text) s.summaries[id] = text; else delete s.summaries[id]; mmSave(s); }
  function mmBoundary(id){ var s = mmStore(); return !!s.boundaries[id]; }
  function mmSetBoundary(id, on){ var s = mmStore(); if (on) s.boundaries[id] = true; else delete s.boundaries[id]; mmSave(s); }

  function buildMindMap(){
    var topics = anns.filter(function(a){ return a.color === "2"; });
    var highlights = anns.filter(function(a){ return a.color !== "2"; });
    var s = mmStore();

    function parentOf(id){ var r = s.rels[id]; return (r && r.parent) ? r.parent : null; }

    // 自动关联：高亮未手动指定父节点时，挂到「同章节 + tag 重叠」的主题（取第一个）
    function autoParent(h){
      var cand = null;
      topics.forEach(function(t){
        if (cand) return;
        if (t.sec !== h.sec) return;
        var overlap = (t.tags || []).some(function(k){ return (h.tags || []).indexOf(k) >= 0; });
        if (overlap) cand = t.id;
      });
      return cand;
    }
    // 高亮有效父节点：手动指定(rels 有记录)优先，其次自动关联，最后 null(孤儿)
    function effParent(h){
      var r = s.rels[h.id];
      if (r) return r.parent || null;
      return autoParent(h) || null;
    }
    function sortKids(node){
      var od = s.order[node.id];
      if (!od || !od.length) return;
      node.kids.sort(function(a, b){
        var ia = od.indexOf(a.id), ib = od.indexOf(b.id);
        if (ia < 0) ia = 99999; if (ib < 0) ib = 99999;
        return ia - ib;
      });
    }
    // 递归构建主题节点：主题可嵌套子主题（多层），每层主题可挂高亮
    function buildTopic(t){
      var node = { id: t.id, type: "topic", label: t.text, note: t.note, kids: [] };
      topics.forEach(function(sub){
        if (sub.id !== t.id && parentOf(sub.id) === t.id) node.kids.push(buildTopic(sub));
      });
      highlights.forEach(function(h){
        if (effParent(h) === t.id) node.kids.push({ id: h.id, type: "kid", label: h.text, note: h.note, rel: mmRelType(h.id), follow: true, kids: [] });
      });
      sortKids(node);
      return node;
    }

    var map = [];
    topics.forEach(function(t){
      if (parentOf(t.id) === null) map.push(buildTopic(t));
    });
    var od = s.order["__root"];
    if (od && od.length) {
      map.sort(function(a, b){
        var ia = od.indexOf(a.id), ib = od.indexOf(b.id);
        if (ia < 0) ia = 99999; if (ib < 0) ib = 99999;
        return ia - ib;
      });
    }

    var orphans = [];
    highlights.forEach(function(h){
      if (effParent(h) === null) orphans.push({ ann: h, rel: mmRelType(h.id) });
    });

    return { map: map, orphans: orphans };
  }

  // 在脑图树中查找节点
  function mmFind(nodes, id){
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].id === id) return nodes[i];
      var f = mmFind(nodes[i].kids || [], id);
      if (f) return f;
    }
    return null;
  }
  // 找节点所在位置的父节点与索引（父节点为 null 表示在根级）
  function mmFindParent(nodes, id, parent){
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].id === id) return { parent: parent || null, index: i };
    }
    for (var j = 0; j < nodes.length; j++) {
      var f = mmFindParent(nodes[j].kids || [], id, nodes[j]);
      if (f) return f;
    }
    return null;
  }
  // 移动节点：srcId 成为 targetId 的子节点(child) 或插入 targetId 前(before)/后(after)
  function mmMove(srcId, targetId, mode){
    if (srcId === targetId) return;
    if (mode === "child") {
      if (targetId === "__orphan" || targetId === "__root") { mmSetParent(srcId, null); mmRefresh(); return; }
      var m = buildMindMap();
      var target = mmFind(m.map, targetId);
      if (!target || target.type !== "topic") return; // 高亮不能有子节点
      mmSetParent(srcId, targetId);
      var m2 = buildMindMap();
      var t2 = mmFind(m2.map, targetId);
      var sibs = (t2 ? t2.kids : []).map(function(k){ return k.id; }).filter(function(id){ return id !== srcId; });
      sibs.push(srcId);
      mmSetOrder(targetId, sibs);
    } else {
      // before / after：src 成为 target 的兄弟
      var mm = buildMindMap();
      var p = mmFindParent(mm.map, targetId);
      var parentId = p && p.parent ? p.parent.id : "__root";
      var newParent = (parentId === "__root") ? null : parentId;
      mmSetParent(srcId, newParent);
      var m3 = buildMindMap();
      var sibs;
      if (parentId === "__root") sibs = m3.map.map(function(k){ return k.id; });
      else { var pn = mmFind(m3.map, parentId); sibs = pn ? pn.kids.map(function(k){ return k.id; }) : []; }
      sibs = sibs.filter(function(id){ return id !== srcId; });
      var idx = sibs.indexOf(targetId);
      if (idx < 0) idx = sibs.length;
      if (mode === "after") idx = idx + 1;
      sibs.splice(idx, 0, srcId);
      mmSetOrder(parentId, sibs);
    }
    mmRefresh();
  }

  function renderMindMap(targetId){
    var box = $(targetId || "#mindmap");
    var m = buildMindMap();
    if (!m.map.length && !m.orphans.length) {
      box.innerHTML = '<div class="empty">' + window.t("还没有主题。") + '<br>' + window.t("选中一句论点，点「主题」建脑图骨架；") + '<br>' + window.t("同章节相关的「高亮」会自动挂到主题下。") + '</div>';
      return;
    }

    // 构建树：root → 主题树（可多层嵌套）→ 高亮；未归类作为灰色分组节点
    var root = { id: "__root", type: "root", label: curDoc.title || window.t("本文"), kids: [] };
    m.map.forEach(function(node){ root.kids.push(node); });
    if (m.orphans.length) {
      var on = { id: "__orphan", type: "orphan", label: window.t("未归类高亮"), kids: [] };
      m.orphans.forEach(function(h){ on.kids.push({ id: h.ann.id, type: "kid", label: h.ann.text, note: h.ann.note, rel: h.rel, kids: [] }); });
      root.kids.push(on);
    }

    // 标注层级深度（0=根，1=一级主题，2=二级主题…），用于主题按层级着色
    (function mark(n, lv){
      n.lv = lv;
      n.kids.forEach(function(c){ mark(c, lv + 1); });
    })(root, 0);

    // XMind「逻辑图」式布局：左→右三列，正交连线，父节点垂直居中于子节点块
    var NW = 150, NH = 38, GX = 44, GY = 10, PAD = 16;
    function maxDepth(n){ if (!n.kids.length) return 0; var d = 0; n.kids.forEach(function(c){ d = Math.max(d, maxDepth(c)); }); return d + 1; }
    var D = maxDepth(root);
    function xOf(lv){ return PAD + lv * (NW + GX); }
    function subH(n){
      if (!n.kids.length) return NH;
      var s = 0; n.kids.forEach(function(c){ s += subH(c); });
      s += GY * (n.kids.length - 1);
      return Math.max(NH, s);
    }
    var totalH = subH(root) + PAD * 2;
    function place(n, lv, top){
      var sh = subH(n);
      n.x = xOf(lv); n.y = top + (sh - NH) / 2;
      if (n.kids.length) {
        var kt = 0; n.kids.forEach(function(c){ kt += subH(c); });
        kt += GY * (n.kids.length - 1);
        var cy = top + (sh - kt) / 2;
        n.kids.forEach(function(c){ place(c, lv + 1, cy); cy += subH(c) + GY; });
      }
    }
    place(root, 0, PAD);

    var nodes = [];
    (function collect(n){ nodes.push(n); n.kids.forEach(collect); })(root);

    // 概要节点位置（父节点子节点块右侧）+ 外框包围盒（子树）
    var sumNodes = [];
    function layoutSummary(n){
      var txt = mmSummary(n.id);
      if (txt && n.kids.length) {
        var tp = n.kids[0].y, bt = n.kids[n.kids.length - 1].y + NH;
        var rx = 0;
        n.kids.forEach(function(c){ rx = Math.max(rx, c.x + NW); });
        sumNodes.push({ id: n.id, text: txt, x: rx + 8, y: (tp + bt) / 2 - NH / 2, top: tp, bottom: bt });
      }
      n.kids.forEach(layoutSummary);
    }
    layoutSummary(root);
    var bounds = [];
    function layoutBoundary(n){
      if (mmBoundary(n.id) && n.kids.length) {
        var minX = n.x, maxX = n.x + NW, minY = n.y, maxY = n.y + NH;
        (function span(c){
          minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x + NW);
          minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y + NH);
          c.kids.forEach(span);
        })(n);
        bounds.push({ x: minX - 6, y: minY - 6, w: maxX - minX + 12, h: maxY - minY + 12 });
      }
      n.kids.forEach(layoutBoundary);
    }
    layoutBoundary(root);

    var CW = xOf(D) + NW + PAD;
    var LINE = { topic: "#9a8cf0", topicKid: "#c9b7f4", kid: "#e0b347", orphan: "#b6bcc6" };

    // 正交肘型连线（XMind 逻辑图风格），关系类型标注在连线中点
    var svg = '<svg class="mmlines" xmlns="http://www.w3.org/2000/svg" width="' + CW + '" height="' + totalH + '">';
    function elbow(p, c, color, w, relLabel){
      var px = p.x + NW, py = p.y + NH / 2, cx = c.x, cy = c.y + NH / 2, mx = (px + cx) / 2;
      svg += '<path d="M' + px + ' ' + py + ' H' + mx + ' V' + cy + ' H' + cx + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linejoin="round"/>';
      if (relLabel) {
        svg += '<text x="' + mx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="9" font-weight="600" fill="#8a6a1a" stroke="#fff" stroke-width="3" paint-order="stroke">' + esc(relLabel) + '</text>';
      }
    }
    // 递归连线（任意层级），关系类型标注在连线中点
    (function drawEdges(n){
      n.kids.forEach(function(c){
        var color;
        if (n.type === "orphan") color = LINE.orphan;
        else if (c.type === "kid") color = c.follow ? LINE.topicKid : LINE.kid;
        else color = LINE.topic;
        var w = c.type === "kid" ? 1.4 : 1.8;
        elbow(n, c, color, w, c.type === "kid" ? relName(c.rel) : null);
        drawEdges(c);
      });
    })(root);
    // 概要花括号（父节点子节点块右侧）
    sumNodes.forEach(function(s){
      var x1 = s.x - 6, x2 = s.x;
      svg += '<path d="M' + x1 + ' ' + (s.top + 8) + ' H' + x2 + ' V' + (s.bottom - 8) + ' H' + x1 + '" fill="none" stroke="#e0b347" stroke-width="2"/>';
    });
    // 外框（子树虚线框）
    bounds.forEach(function(b){
      svg += '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="8" fill="none" stroke="#9a8cf0" stroke-width="1.5" stroke-dasharray="5,4"/>';
    });
    svg += '</svg>';

    var html = '<div class="mmcanvas" style="width:' + CW + 'px;height:' + totalH + 'px">' + svg;
    nodes.forEach(function(n){
      var cls = "mmn " + n.type;
      var lvAttr = "";
      if (n.type === "topic") lvAttr = ' data-lv="' + Math.min(n.lv, 4) + '"';
      else if (n.type === "kid" && n.follow) cls += " follow";
      var noteIc = n.note ? '<i class="nnote" title="' + esc(n.note) + '">✎</i>' : "";
      var draggable = (n.type === "topic" || n.type === "kid") ? ' draggable="true"' : "";
      var menuBtn = (n.type === "root" || n.type === "topic" || n.type === "kid") ? '<span class="mmbtn" data-mmbtn="' + esc(n.id) + '">⋯</span>' : "";
      html += '<div class="' + cls + '" data-id="' + esc(n.id) + '"' + lvAttr + draggable + ' style="left:' + n.x + 'px;top:' + n.y + 'px;width:' + NW + 'px;height:' + NH + 'px" title="' + esc((n.label || "").slice(0, 90)) + '">'
        + '<span class="txt">' + esc((n.label || "").slice(0, 64)) + '</span>' + noteIc + menuBtn + '</div>';
    });
    // 概要节点
    sumNodes.forEach(function(s){
      html += '<div class="mmn sum" style="left:' + s.x + 'px;top:' + s.y + 'px;width:' + NW + 'px;height:' + NH + 'px" title="' + esc(s.text.slice(0, 90)) + '"><span class="txt">' + esc(s.text.slice(0, 64)) + '</span></div>';
    });
    html += '</div>';
    box.innerHTML = html;

    var dragSrc = null;
    $$(".mmn[data-id]", box).forEach(function(el){
      el.addEventListener("click", function(ev){
        if (ev.target.closest("[data-mmbtn]")) { openMmMenu(el.dataset.id, ev); return; }
        var id = el.dataset.id;
        if (id === "__root" || id === "__orphan") return;
        var x = anns.filter(function(a){ return a.id === id; })[0];
        if (!x) return;
        var p = byKey[x.key];
        if (!p) return;
        closePanel();
        p.scrollIntoView({ behavior: "smooth", block: "center" });
        setActive(x.key, { force: true, scroll: true });
        var mk = p.querySelector('mark[data-aid="' + x.id + '"]');
        if (mk) { mk.style.outline = "2px solid #3d5afe"; mk.style.outlineOffset = "2px"; setTimeout(function(){ mk.style.outline = "none"; }, 1400); }
      });

      // 拖拽源：主题 / 高亮（root 与 orphan 不可拖）
      el.addEventListener("dragstart", function(ev){
        if (el.classList.contains("root") || el.classList.contains("orphan")) { ev.preventDefault(); return; }
        dragSrc = el.dataset.id;
        ev.dataTransfer.setData("text/plain", el.dataset.id);
        ev.dataTransfer.effectAllowed = "move";
        el.classList.add("dragging");
      });
      el.addEventListener("dragend", function(){
        dragSrc = null;
        el.classList.remove("dragging");
        $$(".mmn.drop-before, .mmn.drop-after, .mmn.drop-child", box).forEach(function(x){ x.classList.remove("drop-before", "drop-after", "drop-child"); });
      });

      // 拖拽目标：根据鼠标在节点上的垂直位置决定「插前/插后/成为子节点」
      el.addEventListener("dragover", function(ev){
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "move";
        var id = el.dataset.id;
        var rect = el.getBoundingClientRect();
        var relY = (ev.clientY - rect.top) / rect.height;
        var mode;
        if (id === "__orphan" || id === "__root") mode = "child";
        else if (el.classList.contains("topic")) mode = relY < 0.22 ? "before" : (relY > 0.78 ? "after" : "child");
        else mode = relY < 0.5 ? "before" : "after";
        el.classList.remove("drop-before", "drop-after", "drop-child");
        el.classList.add("drop-" + mode);
      });
      el.addEventListener("dragleave", function(ev){
        if (ev.relatedTarget && el.contains(ev.relatedTarget)) return;
        el.classList.remove("drop-before", "drop-after", "drop-child");
      });
      el.addEventListener("drop", function(ev){
        ev.preventDefault(); ev.stopPropagation();
        el.classList.remove("drop-before", "drop-after", "drop-child");
        var srcId = ev.dataTransfer.getData("text/plain") || dragSrc;
        if (!srcId || srcId === el.dataset.id) return;
        var id = el.dataset.id;
        var rect = el.getBoundingClientRect();
        var relY = (ev.clientY - rect.top) / rect.height;
        var mode;
        if (id === "__orphan" || id === "__root") mode = "child";
        else if (el.classList.contains("topic")) mode = relY < 0.22 ? "before" : (relY > 0.78 ? "after" : "child");
        else mode = relY < 0.5 ? "before" : "after";
        mmMove(srcId, id, mode);
      });
    });

    // 拖到画布空白处 → 移到未归类（高亮）/ 根级（主题）
    box.addEventListener("dragover", function(ev){ ev.preventDefault(); });
    box.addEventListener("drop", function(ev){
      if (ev.target.closest && ev.target.closest(".mmn")) return;
      ev.preventDefault();
      var srcId = ev.dataTransfer.getData("text/plain") || dragSrc;
      if (!srcId) return;
      mmSetParent(srcId, null);
      mmRefresh();
    });
  }

  /* ---- 脑图节点操作菜单（添加/升降级/概要/外框/关系/删除） ---- */
  function openMmMenu(id, ev){
    mmMenuClose();
    var isRoot = id === "__root";
    var ann = isRoot ? null : anns.filter(function(a){ return a.id === id; })[0];
    if (!isRoot && !ann) return;
    var isTopic = ann && ann.color === "2";
    var menu = document.createElement("div");
    menu.className = "mmmenu"; menu.id = "mmmenu";
    var items = [];
    if (isRoot) {
      items.push({ k: "addchild", t: "＋ " + t("添加主题") });
    } else {
      items.push({ k: "rename", t: "✏ " + t("重命名") });
      if (isTopic) {
        items.push({ k: "addchild", t: "＋ " + t("添加子主题") });
        items.push({ k: "addsib", t: "＋ " + t("添加同级主题") });
        if (mmParent(id)) items.push({ k: "uplevel", t: "⇧ " + t("上移层级") });
        items.push({ k: "summary", t: (mmSummary(id) ? "✎ " + t("修改概要") : "＋ " + t("添加概要")) });
        items.push({ k: "boundary", t: (mmBoundary(id) ? "▣ " + t("移除外框") : "▢ " + t("添加外框")) });
        items.push({ k: "demote", t: "⇩ " + t("降级为高亮") });
      } else {
        items.push({ k: "promote", t: "⇧ " + t("升级为主题") });
        var cur = mmRel(id) ? (mmRel(id).rel || "support") : "support";
        RELS.forEach(function(r){
          items.push({ k: "rel:" + r.id, t: (cur === r.id ? "● " : "○ ") + t("关系") + " · " + t(r.name) });
        });
      }
      items.push({ k: "del", t: "✕ " + t("删除") });
    }
    menu.innerHTML = items.map(function(it){ return '<div class="mmmi" data-k="' + esc(it.k) + '">' + it.t + '</div>'; }).join("");
    document.body.appendChild(menu);
    var r = ev.target.getBoundingClientRect();
    menu.style.top = Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 8) + "px";
    menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 8) + "px";
    menu.addEventListener("click", function(e2){
      var mi = e2.target.closest(".mmmi");
      if (!mi) return;
      var k = mi.dataset.k;
      mmMenuClose();
      if (k === "rename") mmRename(id);
      else if (k === "addchild") mmAddTopic(id === "__root" ? null : id);
      else if (k === "addsib") mmAddSibling(id);
      else if (k === "uplevel") mmPromote(id);
      else if (k === "summary") mmToggleSummary(id);
      else if (k === "boundary") mmToggleBoundary(id);
      else if (k === "promote") mmSetColor(id, "2");
      else if (k === "demote") mmSetColor(id, "1");
      else if (k === "del") mmDel(id);
      else if (k.indexOf("rel:") === 0) mmChangeRel(id, k.slice(4));
    });
  }
  // 新建主题（parentId 为 null 表示根级）
  function mmAddTopic(parentId){
    var v = prompt(window.t("主题名"), "");
    if (v == null) return;
    v = v.trim(); if (!v) return;
    var id = "a" + Date.now() + Math.random().toString(36).slice(2, 6);
    anns.push({ id: id, key: null, start: 0, end: 0, text: v, color: "2", note: "", ts: Date.now(), sec: "", ref: null, tags: [], src: "map" });
    if (parentId) mmSetParent(id, parentId);
    save(); buildSummary();
    mmRefresh();
    toast(window.t("已添加主题"));
  }
  // 在 id 同级之后新建主题
  function mmAddSibling(id){
    var v = prompt(window.t("主题名"), "");
    if (v == null) return;
    v = v.trim(); if (!v) return;
    var pid = mmParent(id);
    var nid = "a" + Date.now() + Math.random().toString(36).slice(2, 6);
    anns.push({ id: nid, key: null, start: 0, end: 0, text: v, color: "2", note: "", ts: Date.now(), sec: "", ref: null, tags: [], src: "map" });
    mmSetParent(nid, pid);
    mmMove(nid, id, "after");
    save(); buildSummary();
    toast(window.t("已添加同级主题"));
  }
  // 上移层级：成为父主题的同级
  function mmPromote(id){
    var pid = mmParent(id);
    if (!pid) { toast(window.t("已在最顶层")); return; }
    mmMove(id, pid, "after");
    toast(window.t("已上移层级"));
  }
  function mmToggleSummary(id){
    var cur = mmSummary(id);
    var v = prompt(window.t("概要文字（留空删除）"), cur);
    if (v == null) return;
    v = v.trim();
    mmSetSummary(id, v);
    mmRefresh();
    toast(v ? window.t("已添加概要") : window.t("已删除概要"));
  }
  function mmToggleBoundary(id){
    var on = !mmBoundary(id);
    mmSetBoundary(id, on);
    mmRefresh();
    toast(on ? window.t("已添加外框") : window.t("已删除外框"));
  }
  function mmMenuClose(){ var m = $("#mmmenu"); if (m) m.remove(); }
  // 统一刷新脑图：主脑图视图（标注 tab）与整理空间脑图（若打开且处于脑图模式）按需刷新
  function mmRefresh(){
    if (tabCur === "ann" && mindView === "map") renderMindMap("#mindmap");
    var org = $("#organizer");
    if (org && org.classList.contains("on") && orgMode === "map") renderMindMap("#orgMapPane");
  }
  function mmRename(id){
    if (id === "__root") {
      var rv = prompt(window.t("重命名标题"), curDoc.title || "");
      if (rv == null) return;
      rv = rv.trim(); if (!rv) return;
      curDoc.title = rv;
      saveTitleOverride();
      var h1 = document.querySelector(".doc-head h1");
      if (h1) h1.textContent = rv;
      syncDocTitleUI();
      mmRefresh();
      toast("标题已更新");
      return;
    }
    var ann = anns.filter(function(a){ return a.id === id; })[0];
    if (!ann) return;
    var v = prompt(window.t("重命名节点"), ann.text || "");
    if (v == null) return;
    v = v.trim(); if (!v) return;
    ann.text = v;
    save(); renderMarks(); buildSummary(); mmRefresh();
    toast("已重命名");
  }
  function mmSetColor(id, color){
    var ann = anns.filter(function(a){ return a.id === id; })[0];
    if (!ann) return;
    ann.color = color;
    save(); renderMarks(); buildSummary(); mmRefresh();
    toast(color === "2" ? "已升级为主题" : "已降级为高亮");
  }
  function mmDel(id){
    anns = anns.filter(function(a){ return a.id !== id; });
    mmSetRel(id, null, null);
    save(); renderMarks(); buildSummary(); mmRefresh();
    toast("已删除");
  }
  function mmChangeRel(id, rel){
    var m = buildMindMap();
    var p = mmFindParent(m.map, id);
    var parent = p && p.parent ? p.parent.id : null;
    mmSetRel(id, parent, rel);
    mmRefresh();
    toast(window.t("关系已设为「") + relName(rel) + window.t("」"));
  }
  document.addEventListener("mousedown", function(ev){ if (!ev.target.closest("#mmmenu")) mmMenuClose(); });
  document.addEventListener("mousedown", function(ev){ if (!ev.target.closest("#aisavemenu")) closeAiSaveMenu(); });

  // 脑图模式：右栏扩宽为「脑图画布」（原文列收缩但不被覆盖）
  function syncMmWide(){
    var on = tabCur === "ann" && mindView === "map";
    var sh = $(".shell");
    if (sh) sh.classList.toggle("mm-wide", on);
  }

  function setMindView(v){
    mindView = v;
    $("#viewList").classList.toggle("on", v === "list");
    $("#viewMap").classList.toggle("on", v === "map");
    if (tabCur === "ann") {
      $("#alist").style.display = v === "list" ? "block" : "none";
      $("#mindmap").style.display = v === "map" ? "block" : "none";
      if (v === "map") renderMindMap(); else renderAnnList();
    }
    syncMmWide();
  }
  $("#viewList").addEventListener("click", function(){ setMindView("list"); });
  $("#viewMap").addEventListener("click", function(){ setMindView("map"); });

  /* ---------------- summary ---------------- */
  var COST = ["代价","但","然而","瓶颈","风险","隐患","问题","牺牲","难以","泄露","攻击","限制","长尾","过高","遗漏","不足","崩"];
  var GAIN = ["提升","节省","更快","降低","减少","稳定","避免","复用","收敛","高效","下降","缓解","保障","自愈"];
  var MECH = ["机制","实现","通过","采用","构成","结构","链路","层","策略","订阅","批注","注入","召回"];
  var DATUM = /([0-9]+(\.[0-9]+)?\s*(分钟|秒|条|万|%|词|次|个|倍))/g;

  function score(text, arr){ var n = 0; arr.forEach(function(w){ if (text.indexOf(w) >= 0) n++; }); return n; }

  function buildSummary(){
    var box = $("#summary");
    if (!anns.length) {
      box.innerHTML = '<div class="sumempty">' + window.t("读完全文后，这里会自动把你的划线、批注整理成摘要。") + '<br><br>' + window.t("现在还没有标注——先在中间正文里选中一句话试试。") + '</div>';
      return;
    }
    var groups = {};
    anns.forEach(function(x){ (groups[x.sec] = groups[x.sec] || []).push(x); });
    var secIds = secInfo.map(function(s){ return s.id; });
    var counts = secIds.map(function(id){ return (groups[id] || []).length; });
    var total = anns.length, notes = anns.filter(function(x){ return x.note; }).length;

    var allText = anns.map(function(x){ return x.text + " " + (x.note || ""); }).join(" ");
    var cCost = score(allText, COST), cGain = score(allText, GAIN), cMech = score(allText, MECH);
    var nums = (allText.match(DATUM) || []).slice(0, 6);

    var kcnt = {}, klist = [];
    lib.filter(function(x){ return x.doc === curDoc.id; }).forEach(function(x){
      (x.tags || []).forEach(function(t){ kcnt[t] = (kcnt[t] || 0) + 1; });
    });
    klist = Object.keys(kcnt).sort(function(a, b){ return kcnt[b] - kcnt[a]; }).slice(0, 8);

    var html = '<div class="sumhead"><h4>' + window.t("我的研读摘要") + '</h4>'
      + '<div class="meta">' + window.t("共") + ' <b>' + total + '</b> ' + window.t("条标注（其中") + ' ' + notes + ' ' + window.t("条批注）· 覆盖") + ' ' + counts.filter(function(c){ return c > 0; }).length + ' ' + window.t("个章节") + '<br>'
      + window.t("图示由标注内容自动匹配：") + (cCost >= cGain ? window.t("偏「代价/风险」视角") : window.t("偏「收益/机制」视角")) + '</div></div>';

    /* figure A: distribution */
    var rows = secIds.filter(function(id, i){ return counts[i] > 0; });
    var maxC = Math.max.apply(null, counts.concat([1]));
    var H = 20 + rows.length * 20;
    var svgA = '<svg viewBox="0 0 400 ' + (H + 14) + '" role="img" aria-label="' + window.t("按章节的标注分布") + '">';
    svgA += '<text x="4" y="11" font-size="8.5" font-weight="700" fill="#8a8f98">' + window.t("标注分布：你在哪些地方停下来过") + '</text>';
    rows.forEach(function(id, i){
      var idx = secIds.indexOf(id);
      var c = counts[idx];
      var si = secInfo[idx];
      var y = 20 + i * 20;
      var w = Math.max(3, Math.round(c / maxC * 250));
      svgA += '<text x="4" y="' + (y + 9) + '" font-size="8" fill="#4a4f57">' + esc(si.num) + ' ' + esc(si.title.slice(0, 10)) + '</text>';
      svgA += '<rect x="112" y="' + (y + 1) + '" width="' + w + '" height="11" rx="3" fill="#3d5afe" opacity=".82"/>';
      svgA += '<text x="' + (112 + w + 5) + '" y="' + (y + 10) + '" font-size="8" fill="#3d5afe" font-weight="700">' + c + '</text>';
    });
    svgA += '</svg>';

    /* figure B: matched form */
    var svgB = "";
    if (cMech >= cCost && cMech >= cGain) {
      var items = anns.slice(0, 4);
      svgB = '<svg viewBox="0 0 400 ' + (30 + items.length * 34) + '" role="img" aria-label="' + window.t("机制链：按标注顺序串起的关注点") + '">'
        + '<text x="4" y="12" font-size="8.5" font-weight="700" fill="#8a8f98">' + window.t("关注路径：你的标注连成了一条机制链") + '</text>';
      items.forEach(function(x, i){
        var y = 22 + i * 34;
        svgB += '<rect x="10" y="' + y + '" width="368" height="26" rx="6" fill="#f1f8f5" stroke="#bcd8d1"/>';
        svgB += '<text x="18" y="' + (y + 16) + '" font-size="8.5" fill="#0b6357">' + esc(("§" + x.sec.replace("s","") + " · " + x.text).slice(0, 44)) + '</text>';
        if (i < items.length - 1) svgB += '<line x1="194" y1="' + (y + 26) + '" x2="194" y2="' + (y + 33) + '" stroke="#8a8f98" stroke-width="1"/>';
      });
      svgB += '</svg>';
    } else if (cCost > 0 && cGain > 0) {
      var pros = anns.filter(function(x){ return score(x.text + (x.note || ""), GAIN) >= score(x.text + (x.note || ""), COST); }).slice(0, 3);
      var cons = anns.filter(function(x){ return score(x.text + (x.note || ""), COST) > score(x.text + (x.note || ""), GAIN); }).slice(0, 3);
      var hh = 34 + Math.max(pros.length, cons.length) * 32;
      svgB = '<svg viewBox="0 0 400 ' + hh + '" role="img" aria-label="' + window.t("取舍天平：标注被自动分成收益与代价两栏") + '">'
        + '<text x="4" y="12" font-size="8.5" font-weight="700" fill="#8a8f98">' + window.t("取舍天平：你的标注自动分成两栏") + '</text>'
        + '<rect x="6" y="20" width="188" height="' + (hh - 30) + '" rx="7" fill="#f1f8f5" stroke="#bcd8d1"/>'
        + '<rect x="206" y="20" width="188" height="' + (hh - 30) + '" rx="7" fill="#fdf7ee" stroke="#e8d6ba"/>'
        + '<text x="14" y="36" font-size="8.5" font-weight="700" fill="#0b6357">' + window.t("它换来了什么") + '</text>'
        + '<text x="214" y="36" font-size="8.5" font-weight="700" fill="#8a5a10">' + window.t("它付出了什么") + '</text>';
      pros.forEach(function(x, i){
        var y = 46 + i * 32;
        svgB += '<text x="14" y="' + y + '" font-size="8" fill="#48584f">· ' + esc(x.text.slice(0, 17)) + '</text>';
      });
      cons.forEach(function(x, i){
        var y = 46 + i * 32;
        svgB += '<text x="214" y="' + y + '" font-size="8" fill="#6b5a3a">· ' + esc(x.text.slice(0, 17)) + '</text>';
      });
      svgB += '</svg>';
    } else if (nums.length) {
      svgB = '<svg viewBox="0 0 400 96" role="img" aria-label="' + window.t("数据摘录") + '">'
        + '<text x="4" y="12" font-size="8.5" font-weight="700" fill="#8a8f98">' + window.t("你划到的关键数字") + '</text>';
      nums.forEach(function(nm, i){
        var x = 6 + (i % 3) * 130, y = 22 + Math.floor(i / 3) * 34;
        svgB += '<rect x="' + x + '" y="' + y + '" width="122" height="28" rx="6" fill="#fff" stroke="#d9d3c7"/>';
        svgB += '<text x="' + (x + 61) + '" y="' + (y + 18) + '" font-size="10" font-weight="700" fill="#b4690e" text-anchor="middle">' + esc(nm) + '</text>';
      });
      svgB += '</svg>';
    }

    if (klist.length) {
      html += '<div class="sumkw"><b class="h">' + window.t("关键词") + '</b>' + klist.map(function(t){
        return '<span class="kw" data-kwjump="' + esc(t) + '">#' + esc(t) + ' <b>' + kcnt[t] + '</b></span>';
      }).join("") + '</div>';
    }

    html += '<div class="figbox sumfig">' + svgA + '<div class="cap">' + window.t("越长的条，说明你在这个章节停留越久、标记越多。") + '</div></div>';
    if (svgB) html += '<div class="figbox sumfig">' + svgB + '<div class="cap">' + window.t("形式由内容决定：机制偏多 → 路径链；正反都有 → 取舍天平；数字偏多 → 数据卡。") + '</div></div>';

    secIds.forEach(function(id, i){
      var list = groups[id]; if (!list || !list.length) return;
      var si = secInfo[i];
      html += '<div class="sumsec"><h5><span class="n">' + esc(si.num) + '</span>' + esc(si.title) + '<span class="c">' + list.length + ' ' + window.t("条") + '</span></h5><ul>';
      list.sort(function(p, q){ return p.start - q.start; }).forEach(function(x){
        html += '<li class="k' + x.color + '" data-jump="' + esc(x.key) + '">「' + esc(x.text.slice(0, 72)) + (x.text.length > 72 ? "…" : "") + '」'
          + (x.note ? '<em>' + esc(x.note) + '</em>' : "") + '</li>';
      });
      html += '</ul></div>';
    });

    html += '<div class="sumnote">' + window.t("这是按你的标注自动拼出的摘要，不是全文概括——它只包含你停下来过的地方。点任意一条可跳回原文。") + '</div>';
    box.innerHTML = html;
    $$('[data-kwjump]', box).forEach(function(el){
      el.addEventListener("click", function(){
        if (!libOpen) openRecall(null);
        rQ = "#" + el.dataset.kwjump;
        $("#rInput").value = rQ;
        rGroup = "none";
        $$(".rrow .rchip[data-group]").forEach(function(x){ x.classList.toggle("on", x.dataset.group === "none"); });
        renderList();
      });
    });
    $$('[data-jump]', box).forEach(function(li){
      li.addEventListener("click", function(){
        var k = li.dataset.jump, el = byKey[k];
        if (!el) return;
        closePanel();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setActive(k, { force: true, scroll: true });
      });
    });
  }

  /* ---------------- tabs ---------------- */
  var tabCur = "ana";
  function switchTab(t){
    tabCur = t;
    $("#tabAna").classList.toggle("on", t === "ana");
    $("#tabAnn").classList.toggle("on", t === "ann");
    $("#tabSum").classList.toggle("on", t === "sum");
    cards.classList.toggle("hide", t !== "ana");
    $("#alist").classList.toggle("on", t === "ann");
    $("#summary").classList.toggle("on", t === "sum");
    $("#anchorbar").style.display = t === "ana" ? "flex" : "none";
    $("#afoot").classList.toggle("hide", t === "ana");
    $("#viewbar").style.display = t === "ann" ? "flex" : "none";
    if (t === "ann") {
      var map = mindView === "map";
      $("#alist").style.display = map ? "none" : "block";
      $("#mindmap").style.display = map ? "block" : "none";
      if (map) renderMindMap(); else renderAnnList();
    } else {
      $("#mindmap").style.display = "none";
      $("#alist").style.display = "";
    }
    syncMmWide();
    $("#exportBtn").textContent = window.t(t === "sum" ? "导出摘要 md" : "导出标注 md");
  }
  $("#tabAna").addEventListener("click", function(){ switchTab("ana"); });
  $("#tabAnn").addEventListener("click", function(){ switchTab("ann"); });
  $("#tabSum").addEventListener("click", function(){ switchTab("sum"); buildSummary(); });

  /* ---------------- panel (mobile) ---------------- */
  var panel = $("#analysis");
  function openPanel(){ if (libOpen) return; if (window.innerWidth <= 1220) panel.classList.add("on"); }
  function closePanel(){ panel.classList.remove("on"); }
  // 收起右栏：窄屏关闭 overlay，宽屏切 body.panel-off 真正收起右栏
  function toggleRightPanel(){
    if (window.innerWidth <= 1220) closePanel();
    else document.body.classList.toggle("panel-off");
  }
  $("#mobAnaBtn").addEventListener("click", function(){
    if (window.innerWidth <= 1220) panel.classList.toggle("on");
    else document.body.classList.remove("panel-off");
  });
  $("#tabClose").addEventListener("click", toggleRightPanel);
  $("#panelReopen").addEventListener("click", function(){ document.body.classList.remove("panel-off"); });
  $("#figjump").addEventListener("click", function(){
    var secCard = cards.querySelector('[data-for="' + secOf(activeKey || "s1-1") + '"]');
    if (!secCard) return;
    if (tabCur !== "ana") switchTab("ana");
    cards.scrollTo({ top: Math.max(0, secCard.offsetTop - cards.offsetTop - 6), behavior: "smooth" });
    secCard.classList.add("on");
    setTimeout(function(){
      var c = cards.querySelector('[data-for="' + activeKey + '"]');
      if (c && c !== secCard) secCard.classList.remove("on");
    }, 1600);
  });

  /* ---------------- follow toggle ---------------- */
  var fbtn = $("#followBtn");
  fbtn.addEventListener("click", function(){
    follow = !follow;
    fbtn.classList.toggle("off", !follow);
    toast(follow ? "跟随模式：开" : "跟随模式：关");
    if (follow) pickActive();
  });

  /* ---------------- expand figure ---------------- */
  var lb = $("#lightbox");
  document.addEventListener("click", function(ev){
    var z = ev.target.closest(".zoom");
    if (!z) return;
    var fig = z.closest(".figbox");
    var svg = fig.querySelector("svg");
    if (!svg) return;
    $("#lbBody").innerHTML = svg.outerHTML;
    var cap = fig.querySelector(".cap");
    $("#lbCap").textContent = cap ? cap.textContent : "";
    lb.classList.add("on");
  });
  $("#lbClose").addEventListener("click", function(){ lb.classList.remove("on"); });
  lb.addEventListener("click", function(ev){ if (ev.target === lb) lb.classList.remove("on"); });

  /* ---------------- export ---------------- */
  $("#exportBtn").addEventListener("click", function(){
    if (!anns.length) { toast("还没有标注"); return; }
    var out = [];
    if (tabCur === "sum") {
      out.push("# Super-agent " + window.t("研读摘要"), "");
      out.push("> " + window.t("基于我在《") + "Super-agent：一种面向持续在线的 Agent 架构" + window.t("》上的标注自动整理（") + anns.length + window.t(" 条，其中批注 ") + anns.filter(function(x){ return x.note; }).length + " " + window.t("条") + window.t("）"), "");
      secInfo.forEach(function(si){
        var list = anns.filter(function(x){ return x.sec === si.id; });
        if (!list.length) return;
        out.push("## " + si.num + " " + si.title);
        list.sort(function(p, q){ return p.start - q.start; }).forEach(function(x){
          out.push("- 「" + x.text + "」");
          if (x.note) out.push("  - **" + window.t("批注") + "**：" + x.note);
        });
        out.push("");
      });
    } else {
      out.push("# " + window.t("我的标注 · ") + "Super-agent", "");
      anns.slice().sort(function(p, q){ return q.ts - p.ts; }).forEach(function(x){
        out.push("- **§" + x.sec.replace("s", "") + "** 「" + x.text + "」");
        if (x.note) out.push("  - " + window.t("批注") + "：" + x.note);
        if (x.ref) out.push("  - " + window.t("对照出处：") + x.ref.docTitle + " " + (x.ref.para || "") + " 「" + x.ref.quote.slice(0, 40) + "」");
      });
    }
    var blob = new Blob([out.join("\n")], { type: "text/markdown;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = tabCur === "sum" ? "super-agent-" + window.t("摘要") + ".md" : "super-agent-" + window.t("标注") + ".md";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1200);
    toast("已导出 md");
  });
  $("#clearBtn").addEventListener("click", function(){
    if (!anns.length) { toast("已经是空的"); return; }
    if (!confirm(window.t("清空全部") + " " + anns.length + " " + window.t("条标注？不可恢复。"))) return;
    anns = []; save(); renderMarks(); buildSummary(); toast("已清空");
  });

  /* ---------------- scroll spy nav ---------------- */
  function spy(){
    var y = window.scrollY + 120, cur = secInfo[0];
    secInfo.forEach(function(s){ if (s.el.offsetTop <= y) cur = s; });
    $$("#nav .tsec").forEach(function(a){ a.classList.toggle("on", a.dataset.id === cur.id); });
    $$("#nav .navsubs").forEach(function(b){ b.classList.toggle("open", b.dataset.for === cur.id); });
    if (window.innerWidth <= 1220 && panel.classList.contains("on") && tabCur === "ana" && follow) pickActive();
  }

  /* ============================================================
     回查 · 标注库（跨文档）＋ 对照分析
     ============================================================ */
  var DOC = {
    id: "sa-superagent",
    title: "Super-agent",
    url: (location.href || "").split("#")[0],
    author: "DeepSeek Harness 团队",
    org: "DeepSeek 产品部"
  };
  var LIB_KEY = "wb_annolib_v1", CMP_KEY = "wb_annocmp_v1";
  var DOCIDX = [
    { t: "deepseek harness.papers", k: "link", s: "我的资料库", u: "https://www.workbuddy.cn/space/d/9pVftPf7wqPaiz93z31R3m" },
    { t: "super-agent-study", k: "web", s: "我的资料库", u: "https://www.workbuddy.cn/space/d/nWWSMVm5GZcS2BCCrc4Qv6" },
    { t: "😁🤖和 Agent 一起用资料库", k: "doc", s: "我的资料库", u: "https://www.workbuddy.cn/space/d/jyXu4ZMcdiD1eYeVcyXEW2" },
    { t: "资料库新手教程.html", k: "web", s: "资料库的 100 种用法", u: "https://www.workbuddy.cn/space/d/guTORrnry3ajlXZ275LEgI" },
    { t: "😁🤖一分钟玩转资料库", k: "doc", s: "资料库的 100 种用法", u: "https://www.workbuddy.cn/space/d/af5ArEWGR0c0JRIUYkTyr7" },
    { t: "WorkBuddy 资料库介绍", k: "web", s: "资料库的 100 种用法", u: "https://www.workbuddy.cn/space/d/o0KWYeynteVv06UnAZqIFm" },
    { t: "💗使用资料库搭建个人和团队工作台", k: "doc", s: "资料库的 100 种用法", u: "https://www.workbuddy.cn/space/d/MFIIY4nQkybtYnVL0W7SIt" },
    { t: "孙北北面包店同款-如何用资料库打造超级团队", k: "folder", s: "资料库的 100 种用法", u: "https://www.workbuddy.cn/space/d/DZmnLyzRuyKYvnfHD5WniJ" },
    { t: "WorkBuddy 实践案例与客户指南", k: "web", s: "资料库的 100 种用法", u: "https://www.workbuddy.cn/space/d/ZljbYQzFpALFLcPwKPlct1" }
  ];

  var lib = [], cmps = [], libReady = false;
  var libOpen = false, cmpOpen = false, curSel = null, curItem = null;
  var rScope = "all", rSort = "rel", rQ = "", rGroup = "none";
  var layMode = jload("wb_cmplay", "row");
  if (layMode !== "cols") layMode = "row";

  var drawer = $("#recall"), rbody = $("#rbody"), rcmp = $("#rcmp"), rcurQ = $("#rcurQ");

  function jload(k, d){ try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch(e){ return d; } }
  function jsave(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  function fmtDate(ts){ var d = new Date(ts); return (d.getMonth() + 1) + window.t("月") + d.getDate() + window.t("日") + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  function ago(ts){
    var d = new Date(ts), n = new Date();
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var n0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    var days = Math.round((n0 - d0) / 86400000);
    if (days <= 0) return window.t("今天 ") + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    if (days === 1) return window.t("昨天");
    if (days < 7) return days + window.t(" 天前");
    return (d.getMonth() + 1) + window.t("月") + d.getDate() + window.t("日");
  }
  function paraOf(k){ return "¶" + String(k || "").replace(/^s/, "").replace("-", "·"); }
  function markColor(c){ return c === "2" ? "#ffd3da" : (c === "3" ? "#c9e7ff" : "#ffe9a3"); }

  /* ---------------- keywords ---------------- */
  var STOP = ("的 了 和 是 在 也 就 都 而 及 与 或 等 这 那 我 你 他 它 我们 你们 他们 一个 一种 一些 这个 那个 这些 那些 " +
    "什么 怎么 为什么 因为 所以 但是 如果 虽然 可以 能够 需要 必须 应该 已经 正在 没有 不是 就是 还是 而是 以及 并且 而且 " +
    "或者 从而 因此 然而 由于 对于 关于 通过 进行 使得 这种 那样 这样 自己 现在 时候 问题 其中 同时 之后 之前 之间 不同 " +
    "相同 非常 很多 每个 各种 一方面 另一方面 也就是说 也就是 实际上 事实上 并不 不会 可能 一般 通常 始终 直接 全部 所有 之后 之前 里面").split(" ");
  var STOPM = {}; STOP.forEach(function(w){ STOPM[w] = 1; });
  var BAD = "的了和是在与及或就都而也有被把让从对为以等这那其之并但却很更最将会能可要想你我们一个种些";

  function cjkRuns(s){
    var out = [], cur = "", i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (/[\u4e00-\u9fa5]/.test(c)) cur += c;
      else { if (cur) { out.push(cur); cur = ""; } }
    }
    if (cur) out.push(cur);
    return out;
  }

  /* 术语表：从全文里统计反复出现的 2~4 字片段，作为「这篇自己的词」 */
  var TERMS = [];
  function buildTerms(){
    var txt = "", i;
    for (i = 0; i < blocks.length; i++) txt += (blocks[i].textContent || "") + "。";
    var runs = cjkRuns(txt), df = {}, len, w, seen;
    runs.forEach(function(run){
      seen = {};
      for (len = 2; len <= 4; len++)
        for (i = 0; i + len <= run.length; i++) {
          w = run.substr(i, len);
          if (STOPM[w]) continue;
          if (BAD.indexOf(w.charAt(0)) >= 0 || BAD.indexOf(w.charAt(w.length - 1)) >= 0) continue;
          seen[w] = 1;
        }
      Object.keys(seen).forEach(function(x){ df[x] = (df[x] || 0) + 1; });
    });
    var lat = txt.match(/[A-Za-z][A-Za-z\-]{2,}/g) || [], lc = {};
    lat.forEach(function(x){ if (!/^(the|and|for|with|that|this|from|are|was|not|but|can|has|have|its)$/i.test(x)) lc[x] = (lc[x] || 0) + 1; });
    var allW = Object.keys(df);
    /* 碎片判定：若存在多一个字、且同样高频的长词，短词多半是切断的半个词 */
    function isFrag(w){
      var d = df[w], i, x;
      for (i = 0; i < allW.length; i++) {
        x = allW[i];
        if (x.length !== w.length + 1) continue;
        if (x.indexOf(w) < 0) continue;
        if (df[x] >= d * 0.8) return true;
      }
      return false;
    }
    var arr = allW.filter(function(x){ return !isFrag(x); })
      .map(function(x){ return { w: x, d: df[x], s: df[x] * (1 + 0.38 * x.length) }; });
    Object.keys(lc).forEach(function(x){ if (lc[x] >= 2) arr.push({ w: x, d: lc[x], s: lc[x] * 2.2 }); });
    arr.sort(function(p, q){ return q.s - p.s; });
    var out = [];
    for (i = 0; i < arr.length && out.length < 60; i++) {
      if (arr[i].d < 2) break;
      var skip = false;
      for (var j = 0; j < out.length; j++) {
        if (out[j].indexOf(arr[i].w) >= 0 || arr[i].w.indexOf(out[j]) >= 0) { skip = true; break; }
      }
      if (!skip) out.push(arr[i].w);
    }
    TERMS = out;
  }

  function commonLen(a, b){
    var best = 0, i, j, k;
    for (i = 0; i < a.length; i++) {
      for (j = 0; j < b.length; j++) {
        k = 0;
        while (i + k < a.length && j + k < b.length && a.charAt(i + k) === b.charAt(j + k)) k++;
        if (k > best) best = k;
      }
    }
    return best;
  }

  function commonLen(a, b){
    var best = 0, i, j, k;
    for (i = 0; i < a.length; i++) {
      for (j = 0; j < b.length; j++) {
        k = 0;
        while (i + k < a.length && j + k < b.length && a.charAt(i + k) === b.charAt(j + k)) k++;
        if (k > best) best = k;
      }
    }
    return best;
  }

  /* 兜底候选必须贴近术语表，避免切出「双层架」这种碎片 */
  function nearTerm(w){
    if (!TERMS.length) return w.length >= 4;
    for (var i = 0; i < TERMS.length; i++) {
      if (commonLen(w, TERMS[i]) >= 3) return true;
    }
    return false;
  }

  function grams(text, n){
    var src = String(text || ""), out = [], runs = cjkRuns(src), r, run, L, mask, k, pick, len, q, best, bi, bl, free, w2;
    for (r = 0; r < runs.length && out.length < n; r++) {
      run = runs[r]; L = run.length; mask = [];
      for (k = 0; k < L; k++) mask.push(0);
      for (pick = 0; pick < 2 && out.length < n; pick++) {
        var tb = "", tbi = 0, tbl = 0, fb = "", fbi = 0, fbl = 0;
        for (len = 4; len >= 2 && !tb; len--)
          for (k = 0; k + len <= L; k++) {
            free = 1;
            for (q = 0; q < len; q++) if (mask[k + q]) { free = 0; break; }
            if (!free) continue;
            w2 = run.substr(k, len);
            if (STOPM[w2]) continue;
            if (BAD.indexOf(w2.charAt(0)) >= 0 || BAD.indexOf(w2.charAt(w2.length - 1)) >= 0) continue;
            if (TERMS.indexOf(w2) >= 0) { tb = w2; tbi = k; tbl = len; break; }
            if (!fb && len === 4 && nearTerm(w2)) { fb = w2; fbi = k; fbl = len; }
          }
        best = tb || fb; bi = tb ? tbi : fbi; bl = tb ? tbl : fbl;
        if (!best) break;
        for (q = 0; q < bl; q++) mask[bi + q] = 1;
        if (out.indexOf(best) < 0) out.push(best);
      }
    }
    return out;
  }

  function keywords(text, n){
    n = n || 3;
    var src = String(text || ""), out = [], i;
    for (i = 0; i < TERMS.length && out.length < n; i++) {
      if (src.indexOf(TERMS[i]) >= 0) out.push(TERMS[i]);
    }
    if (!out.length) {
      var g = grams(src, n);
      for (i = 0; i < g.length && out.length < n; i++) if (out.indexOf(g[i]) < 0) out.push(g[i]);
    }
    out = out.filter(function(w){
      return !out.some(function(x){ return x.length > w.length && x.indexOf(w) >= 0; });
    });
    return out.slice(0, n);
  }

  function ovCount(a, b){
    var ka = keywords(a, 6), kb = keywords(b, 6), n = 0;
    for (var i = 0; i < ka.length; i++) if (kb.indexOf(ka[i]) >= 0) n++;
    return n;
  }

  /* ---------------- library ---------------- */
  function syncLib(){
    if (!libReady) return;
    var cd = curDoc || DOC;
    lib = lib.filter(function(x){ return x.doc !== cd.id; });
    anns.filter(function(a){ return inCur(a); }).forEach(function(a){
      lib.push({
        id: cd.id + ":" + a.id, doc: cd.id, docTitle: cd.title, docUrl: cd.url || "",
        docAuthor: cd.local ? window.t("我") : DOC.author, docOrg: cd.local ? window.t("本地文档") : DOC.org,
        key: a.key, para: paraOf(a.key), quote: a.text, note: a.note || "",
        color: a.color, ts: a.ts,
        tags: (a.tags && a.tags.length) ? a.tags : keywords(a.text + " " + (a.note || "") + " " + secTitleOf(a.key), 4),
        ref: a.ref || null
      });
    });
    lib.sort(function(p, q){ return q.ts - p.ts; });
    jsave(LIB_KEY, lib.slice(0, 900));
  }

  function relScore(it, q, selT){
    var s = 0, ql = q.toLowerCase();
    if (q) {
      if (it.quote.toLowerCase().indexOf(ql) >= 0) s += 8;
      if ((it.note || "").toLowerCase().indexOf(ql) >= 0) s += 5;
      if (it.docTitle.toLowerCase().indexOf(ql) >= 0) s += 3;
      if ((it.docAuthor || "").indexOf(q) >= 0) s += 3;
      if ((it.docOrg || "").indexOf(q) >= 0) s += 3;
      if ((it.tags || []).some(function(t){ return t.toLowerCase().indexOf(ql) >= 0; })) s += 4;
      if (it.para.indexOf(q) >= 0) s += 2;
    }
    if (selT) {
      var ov = ovCount(it.quote + " " + (it.note || ""), selT);
      it._ov = ov; s += ov * 2.6;
    }
    return s;
  }

  function itemHTML(it){
    var rel = it._ov ? Math.min(96, 38 + it._ov * 15) : 0;
    var tags = (it.tags || []).slice(0, 3).map(function(t){
      return '<span data-tag="' + esc(t) + '">#' + esc(t) + '</span>';
    }).join("");
    return '<div class="rit" data-id="' + esc(it.id) + '">'
      + '<div class="rtop"><span class="rdoc">' + esc(it.docTitle) + '</span>'
      + '<span class="rpara">' + esc(it.para) + '</span>'
      + (it.ref ? '<span class="rref">↺ ' + window.t("带出处") + '</span>' : "")
      + (rel ? '<span class="rrel">' + rel + window.t("% 相关") + '</span>' : "")
      + '<span class="rtime">' + esc(ago(it.ts)) + '</span></div>'
      + '<div class="rq" style="border-left-color:' + markColor(it.color) + '">「' + esc(it.quote) + '」</div>'
      + (it.note ? '<div class="rn">' + esc(it.note) + '</div>' : "")
      + (tags ? '<div class="rtags">' + tags + '</div>' : "")
      + '<div class="ract"><button data-cmp="' + esc(it.id) + '">' + window.t("与当前句对照") + '</button>'
      + '<button data-loc="' + esc(it.id) + '">' + window.t("定位") + '</button></div>'
      + '</div>';
  }

  function groupRender(items){
    if (rGroup === "none") return items.map(itemHTML).join("");
    if (rGroup === "kw") {
      var kg = {}, ko = [];
      items.forEach(function(it){
        var t = (it.tags && it.tags[0]) || window.t("未归类");
        if (!kg[t]) { kg[t] = []; ko.push(t); }
        kg[t].push(it);
      });
      ko.sort(function(a, b){ return kg[b].length - kg[a].length; });
      return ko.map(function(t){
        var dn = {};
        kg[t].forEach(function(x){ dn[x.doc] = 1; });
        return '<div class="rgroup">#' + esc(t) + '<span>' + kg[t].length + ' ' + window.t("条") + ' · ' + Object.keys(dn).length + ' ' + window.t("篇") + '</span></div>'
          + kg[t].map(itemHTML).join("");
      }).join("");
    }
    var g = {}, order = [];
    items.forEach(function(it){
      var k = rGroup === "doc" ? it.docTitle
        : ((it.docOrg || window.t("未标注机构")) + (it.docAuthor ? " · " + it.docAuthor : ""));
      if (!g[k]) { g[k] = []; order.push(k); }
      g[k].push(it);
    });
    return order.map(function(k){
      return '<div class="rgroup">' + esc(k) + '<span>' + g[k].length + ' ' + window.t("条") + '</span></div>'
        + g[k].map(itemHTML).join("");
    }).join("");
  }

  function docHTML(d){
    var kk = d.k === "link" ? window.t("链") : (d.k === "folder" ? window.t("夹") : (d.k === "doc" ? window.t("文") : window.t("页")));
    return '<div class="rdoc-card" data-url="' + esc(d.u) + '">'
      + '<span class="k ' + esc(d.k) + '">' + kk + '</span>'
      + '<div class="t">' + esc(d.t) + '</div>'
      + '<span class="s">' + esc(window.t(d.s)) + '</span>'
      + '<span class="go">' + window.t("打开") + ' ↗</span></div>';
  }

  function importHTML(){
    return '<div class="rimp">'
      + '<div class="h">' + window.t("导入历史标注") + ' <span>' + window.t("别的文章里的标注，粘进来就进入这个库") + '</span></div>'
      + '<input id="impDoc" placeholder="' + window.t("文档名，例如《Agent 系统设计笔记》") + '">'
      + '<textarea id="impText" placeholder="' + window.t("每行一条，格式随意：") + '&#10;' + window.t("「原文句子」批注：我的想法") + '&#10;' + window.t("也支持 JSON 数组") + '"></textarea>'
      + '<div class="row"><span class="h2">' + window.t("只存本机浏览器") + '</span><button id="impGo">' + window.t("导入") + '</button></div>'
      + '</div>';
  }

  /* ---------------- 关键词索引（回查的抓手） ---------------- */
  var TAGIDX = { tags: [], byKw: {}, docs: 0 };

  function secTitleOf(key){
    var id = String(key || "").split("-")[0];
    for (var i = 0; i < secInfo.length; i++) if (secInfo[i].id === id) return secInfo[i].title;
    return "";
  }

  function cleanTags(list){
    var out = [];
    (list || []).forEach(function(t){
      t = String(t || "").trim();
      if (!t || t.length < 2 || /^\d+$/.test(t)) return;
      for (var i = 0; i < out.length; i++) {
        if (out[i] === t || out[i].indexOf(t) >= 0 || t.indexOf(out[i]) >= 0) return;
      }
      out.push(t);
    });
    return out.slice(0, 5);
  }

  function buildTagIndex(){
    var map = {}, docSet = {};
    lib.forEach(function(it){
      if (!it.tags || !it.tags.length) {
        it.tags = keywords((it.quote || "") + " " + (it.note || ""), 4);
      }
      it.tags = cleanTags(it.tags);
      it.tags.forEach(function(t){
        var o = map[t] || (map[t] = { t: t, n: 0, docs: {}, last: 0 });
        o.n++;
        o.docs[it.doc] = it.docTitle || window.t("未命名");
        if ((it.ts || 0) > o.last) o.last = it.ts;
      });
      docSet[it.doc] = 1;
    });
    var arr = Object.keys(map).map(function(k){ return map[k]; });
    arr.sort(function(a, b){ return b.n - a.n || b.t.length - a.t.length || b.last - a.last; });
    var out = [];
    arr.forEach(function(x){
      var dup = false;
      for (var i = 0; i < out.length; i++) {
        if (out[i].t === x.t || (out[i].t.indexOf(x.t) >= 0 && out[i].n >= x.n)) { dup = true; break; }
      }
      if (!dup) out.push(x);
    });
    TAGIDX = { tags: out, byKw: {}, docs: Object.keys(docSet).length };
    out.forEach(function(x){ TAGIDX.byKw[x.t] = x; });
    return out;
  }

  function kwChip(x){
    var dn = Object.keys(x.docs).length;
    return '<span class="kw" data-tag="' + esc(x.t) + '" title="'
      + esc(Object.keys(x.docs).slice(0, 4).join(" / ") + (dn > 4 ? window.t(" 等 ") + dn + " " + window.t("篇") : "")) + '">#'
      + esc(x.t) + ' <b>' + x.n + '</b></span>';
  }

  function kwIndexHTML(){
    var tags = buildTagIndex();
    if (!tags.length) {
      return '<div class="kwpanel"><div class="kwhead"><b>' + window.t("关键词索引") + '</b><span>' + window.t("还没有标注，攒够几条就会出现") + '</span></div></div>';
    }
    var top = tags.slice(0, 12);
    var rest = tags.slice(12);
    var html = '<div class="kwpanel">'
      + '<div class="kwhead"><b>' + window.t("关键词索引") + '</b>'
      + '<span>' + tags.length + ' ' + window.t("个") + ' · ' + window.t("覆盖") + ' ' + TAGIDX.docs + ' ' + window.t("篇") + ' · ' + lib.length + ' ' + window.t("条") + '</span>'
      + (rest.length ? '<i class="kwx" id="kwMoreBtn">+ ' + rest.length + '</i>' : '')
      + '</div>'
      + '<div class="kwrow">' + top.map(kwChip).join("") + '</div>'
      + (rest.length ? '<div class="kwrow kwmore" id="kwMore" style="display:none">' + rest.map(kwChip).join("") + '</div>' : '')
      + '</div>';
    return html;
  }

  function kwsOf(items){
    var cnt = {}, out = [];
    items.forEach(function(it){
      (it.tags || []).forEach(function(t){ cnt[t] = (cnt[t] || 0) + 1; });
    });
    Object.keys(cnt).sort(function(a, b){ return cnt[b] - cnt[a]; }).slice(0, 8).forEach(function(t){
      out.push('<span class="kw" data-tag="' + esc(t) + '">#' + esc(t) + ' <b style="color:#b0b5bd;font-weight:600">' + cnt[t] + '</b></span>');
    });
    return out.length ? '<div class="rsec">' + window.t("关键词联想") + '</div><div class="kwrow">' + out.join("") + '</div>' : "";
  }

  function syncKwChips(){
    var sel = ($("#rInput").value || "").replace(/^#/, "");
    $$("#rbody .kwpanel .kw").forEach(function(el){
      el.classList.toggle("on", !!sel && el.dataset.tag === sel);
    });
    var btn = $("#kwMoreBtn");
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = "1";
      btn.addEventListener("click", function(){
        var more = $("#kwMore");
        if (!more) return;
        var on = more.style.display !== "none";
        more.style.display = on ? "none" : "flex";
        btn.textContent = on ? "+ " + more.children.length : window.t("收起");
      });
    }
  }

  function curSelChip(){
    if (!curSel) { rcurQ.innerHTML = window.t("在正文里选中一句话，或点一下某个段落"); return; }
    rcurQ.innerHTML = '「' + esc(curSel.text.length > 110 ? curSel.text.slice(0, 110) + "…" : curSel.text) + '」'
      + '<i>' + esc(paraOf(curSel.key)) + '</i>';
  }

  function renderList(){
    if (cmpOpen) return;
    rbody.style.display = "block";
    rcmp.style.display = "none";
    var q = rQ.trim(), qTag = q.charAt(0) === "#" ? q.slice(1) : "", qq = qTag || q;
    var selT = curSel ? curSel.text : "";
    var items = lib.map(function(x){ return x; });
    items.forEach(function(it){ it._s = relScore(it, qq, selT); });
    if (qTag) items = items.filter(function(it){ return (it.tags || []).join(" ").toLowerCase().indexOf(qTag.toLowerCase()) >= 0; });
    else if (q) items = items.filter(function(it){ return it._s > 0; });
    if (rSort === "time") items.sort(function(a, b){ return b.ts - a.ts; });
    else items.sort(function(a, b){ return (b._s - a._s) || (b.ts - a.ts); });

    var docs = DOCIDX.filter(function(d){
      if (qTag) return rScope !== "ann";
      if (!q) return rScope !== "ann";
      return (d.t + d.s).toLowerCase().indexOf(qq.toLowerCase()) >= 0;
    });

    var html = "";
    var notes = lib.filter(function(x){ return x.note; }).length;
    var docN = {};
    lib.forEach(function(x){ docN[x.doc] = 1; });

    if (!q) html += kwIndexHTML();
    if (rScope !== "doc") {
      html += '<div class="rsec">' + window.t("标注库") + '<span class="c">' + lib.length + ' ' + window.t("条") + ' · ' + Object.keys(docN).length + ' ' + window.t("篇") + ' · ' + notes + ' ' + window.t("条批注") + '</span></div>';
      if (!items.length) {
        html += '<div class="rempty">' + (q ? window.t("没有匹配的标注。") : window.t("库还是空的。")) +
          '<br>' + window.t("你在正文里划线、写批注，会自动汇进来；") + '<br>' + window.t("其他文章的研读台用的是同一个库。") +
          '<br><br><span style="font-size:10.5px">' + window.t("本篇") + ' <b>' + anns.length + '</b> ' + window.t("条") + '</span></div>';
      } else {
        html += groupRender(items);
      }
    }

    if (rScope !== "ann") {
      html += '<div class="rsec">' + t("资料库") + '<span class="c">' + docs.length + ' ' + t("篇") + ' · ' + t("可搜标题") + '</span></div>';
      html += docs.length ? docs.map(docHTML).join("")
        : '<div class="rempty" style="padding:14px 8px">' + window.t("索引里没有匹配的文档。") + '<br>' + window.t("整库全文检索要在资料库里做。") + '</div>';
    }

    html += importHTML();
    rbody.innerHTML = html;
    curSelChip();
    syncKwChips();
  }

  /* ---------------- compare ---------------- */
  function stanceTxt(k){ return window.t({ cost: "在强调代价", gain: "在强调收益", flat: "在陈述机制" }[k] || ""); }
  function stanceOf(t){
    var c = score(t, COST), g = score(t, GAIN);
    return c > g ? "cost" : (g > c ? "gain" : "flat");
  }
  function wrap2(t, n){
    t = String(t || "").replace(/\s+/g, " ").trim();
    return [t.slice(0, n), t.slice(n, n * 2) + (t.length > n * 2 ? "…" : "")];
  }

  function analyze(aText, bText, it){
    var ka = keywords(aText, 5), kb = keywords(bText, 5);
    var shared = ka.filter(function(k){ return kb.indexOf(k) >= 0; });
    var sa = stanceOf(aText), sb = stanceOf(bText);
    var rel = shared.length >= 3 ? window.t("印证") : (shared.length >= 1 ? (sa !== sb ? window.t("转向") : window.t("补充")) : window.t("外部关联"));
    var lines = [];

    if (shared.length) {
      lines.push({ h: window.t("共同的词"), t: window.t("两处都落在「") + shared.slice(0, 3).join("」「") + window.t("」上——至少说明你在同一片区域停留过两次。") });
    } else {
      lines.push({ h: window.t("共同的词"), t: window.t("词面上几乎不重叠。这条对照的价值不在互相印证，而在检查：它们是同一问题的两个侧面，还是两件事。") });
    }
    if (sa !== sb && sa !== "flat" && sb !== "flat") {
      lines.push({ h: window.t("立场"), t: window.t("旧的") + stanceTxt(sb) + window.t("，现在这句") + stanceTxt(sa) + window.t("。同一议题上，你的落点挪了位置。") });
    } else if (sa === "flat" && sb === "flat") {
      lines.push({ h: window.t("立场"), t: window.t("两处都没有明显的评价词，更像都在陈述事实。分歧大概不在褒贬上，而在「各自挑了哪个事实」。") });
    } else if (sa === sb) {
      lines.push({ h: window.t("立场"), t: window.t("两处") + stanceTxt(sa) + window.t("，方向一致——现在这句更像在给旧判断补证据。") });
    } else {
      lines.push({ h: window.t("立场"), t: window.t("一处") + stanceTxt(sa) + window.t("、一处") + stanceTxt(sb) + window.t("，构不成对立，更像是不同层次的话。") });
    }
    var gap = Math.round((Date.now() - it.ts) / 86400000);
    lines.push({ h: window.t("时间"), t: gap <= 0
      ? window.t("同一天的两处标记。短时间内的重复关注，通常意味着这里还没被真正想清楚。")
      : window.t("相隔") + gap + window.t(" 天。跨时间的重复比同一天更值得看——它说明这个点一直在影响你。") });

    var k0 = shared[0] || window.t("这个点");
    var qs = [window.t("两处都出现「") + k0 + window.t("」。如果它成立，会给你的判断加一条什么约束？")];
    if (sa !== sb && sa !== "flat" && sb !== "flat") {
      qs.push(window.t("旧的那次你更看重") + (sb === "cost" ? window.t("代价") : window.t("收益")) + window.t("，现在反过来。是语境变了，还是评价标准变了？"));
    } else {
      qs.push(window.t("把这两句并排放，哪一句在时间上更早成立？另一句是加强，还是修正？"));
    }
    qs.push(window.t("这条线还缺哪一环，才能从「注意到」变成「可以据以行动」？"));

    return { shared: shared, sa: sa, sb: sb, rel: rel, lines: lines, qs: qs };
  }

  function cmpFig(d){
    var W = 520, H = 158;
    var nowL = wrap2(curSel.text, 21), oldL = wrap2(curItem.quote, 21);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + window.t("现在这句与过去那条标注的对照") + '">';
    s += '<rect x="2" y="6" width="336" height="58" rx="9" fill="#f4f7ff" stroke="#c7d0ff"/>';
    s += '<text x="12" y="21" font-size="8" font-weight="700" fill="#3d5afe">' + window.t("现在 · ") + esc(paraOf(curSel.key)) + '</text>';
    s += '<text x="12" y="38" font-size="8.5" fill="#2b3550">' + esc(nowL[0]) + '</text>';
    s += '<text x="12" y="53" font-size="8.5" fill="#2b3550">' + esc(nowL[1]) + '</text>';
    s += '<rect x="2" y="72" width="336" height="58" rx="9" fill="#f1f8f5" stroke="#bcd8d1"/>';
    s += '<text x="12" y="87" font-size="8" font-weight="700" fill="#0e7c6b">' + esc(ago(curItem.ts) + " · " + curItem.para) + '</text>';
    s += '<text x="12" y="104" font-size="8.5" fill="#21403a">' + esc(oldL[0]) + '</text>';
    s += '<text x="12" y="119" font-size="8.5" fill="#21403a">' + esc(oldL[1]) + '</text>';
    s += '<line x1="338" y1="38" x2="350" y2="50" stroke="#a9b0bd" stroke-width="1.2"/>';
    s += '<line x1="338" y1="100" x2="350" y2="84" stroke="#a9b0bd" stroke-width="1.2"/>';
    s += '<rect x="350" y="6" width="168" height="124" rx="9" fill="#fffdf6" stroke="#e8d6ba"/>';
    s += '<text x="360" y="22" font-size="8" font-weight="700" fill="#b4690e">' + window.t("比对") + '</text>';
    s += '<text x="360" y="42" font-size="8.5" fill="#4a4f57">' + window.t("关系：") + esc(d.rel) + '</text>';
    s += '<text x="360" y="58" font-size="8.5" fill="#4a4f57">' + window.t("共同词 ") + d.shared.length + ' ' + window.t("个") + '</text>';
    s += '<text x="360" y="76" font-size="8" fill="#0e7c6b">' + window.t("现在") + ' ' + esc(stanceTxt(d.sa)) + '</text>';
    s += '<text x="360" y="92" font-size="8" fill="#8a5a10">' + window.t("那时") + ' ' + esc(stanceTxt(d.sb)) + '</text>';
    s += '<line x1="360" y1="102" x2="508" y2="102" stroke="#e8d6ba" stroke-width="1" stroke-dasharray="3 3"/>';
    s += '<text x="360" y="118" font-size="7.5" fill="#8a8f98">' + esc(d.shared.slice(0, 2).join(" / ") || window.t("无重叠")) + '</text>';
    s += '</svg>';
    return s;
  }

  function cmpRecId(){ return (curItem ? curItem.id : "") + "|" + (curSel ? (curSel.start + "-" + curSel.end) : ""); }
  function getCmpRec(){
    var id = cmpRecId();
    for (var i = 0; i < cmps.length; i++) if (cmps[i].id === id) return cmps[i];
    return null;
  }

  function renderCmp(){
    if (!curSel || !curItem) return;
    var it = curItem, a = curSel, d = analyze(a.text, it.quote, it);
    var rec = getCmpRec();
    var html = '<div class="cmp">'
      + '<div class="cmphead"><span class="bk" id="cmpBack">' + window.t("← 回库") + '</span><h4>' + window.t("对照") + '</h4>'
      + '<span class="tag">' + window.t("本地规则比对") + '</span>'
      + '<span class="lay"><b data-lay="row" class="' + (layMode === "row" ? "on" : "") + '">' + window.t("上下") + '</b>'
      + '<b data-lay="cols" class="' + (layMode === "cols" ? "on" : "") + '">' + window.t("左右") + '</b></span></div>'
      + '<div class="cmpwrap ' + (layMode === "cols" ? "cols" : "") + '">'
      + '<div class="cmpcol now"><div class="cl"><span class="d">' + window.t("现在") + '</span>' + esc(paraOf(a.key)) + ' · ' + window.t("本文") + '</div>'
      + '<blockquote>' + esc(a.text) + '</blockquote></div>'
      + '<div class="cmpcol past"><div class="cl"><span class="d">' + window.t("那时") + '</span>' + esc(fmtDate(it.ts)) + ' · ' + esc(it.docTitle) + ' ' + esc(it.para) + '</div>'
      + '<blockquote>' + esc(it.quote) + '</blockquote>'
      + (it.note ? '<div class="nn"><b>' + window.t("我当时的批注") + '</b>' + esc(it.note) + '</div>' : '')
      + '</div></div>'
      + '<div class="figbox cmpfig">' + cmpFig(d)
      + '<div class="cap">' + window.t("左边是两处原文，右边是规则算出来的关系。关系只是入口，判断还得你来下。") + '</div></div>'
      + '<div class="cmpana"><h5>' + window.t("比对结果") + ' <span class="tag2">' + window.t("词面重叠 + 立场词 · 非大模型") + '</span></h5>'
      + d.lines.map(function(l){ return '<div class="cline"><b>' + esc(l.h) + '</b><div>' + esc(l.t) + '</div></div>'; }).join("")
      + '<div class="cmpq"><b>' + window.t("三个追问") + '</b><ol>'
      + d.qs.map(function(q){ return '<li>' + esc(q) + '</li>'; }).join("")
      + '</ol></div></div>'
      + '<div class="cmpact"><span class="lb">' + window.t("就现在这句：") + '</span>'
      + '<button data-hl="1"><i class="sw" style="background:#ffe9a3"></i>' + window.t("高亮") + '</button>'
      + '<button data-hl="2"><i class="sw" style="background:#ffd3da"></i>' + window.t("重点") + '</button>'
      + '<button data-hl="3"><i class="sw" style="background:#c9e7ff"></i>' + window.t("疑问") + '</button></div>'
      + '<div class="cmpnote"><textarea id="cmpNote" placeholder="' + window.t("写一句批注，会连同这条出处（") + esc(it.docTitle) + ' ' + esc(it.para) + window.t("）一起存进标注库") + '"></textarea>'
      + '<div class="row"><button id="cmpSaveNote" class="pri">' + window.t("存为标注 · 带出处") + '</button></div></div>'
      + '<div class="cmpai"><div class="h">' + window.t("AI 深析") + ' <span>' + window.t("页面不能直接调模型，所以这一步交给你手上的 AI") + '</span></div>'
      + '<textarea id="cmpAI" placeholder="' + window.t("把 AI 的回复粘回这里，会存档到这条对照记录") + '">' + esc(rec && rec.ai ? rec.ai : "") + '</textarea>'
      + '<div class="row"><span class="h2">' + (rec && rec.ai ? window.t("已有存档") : window.t("还没有存过")) + '</span>'
      + '<button id="cmpCopy">' + window.t("复制提示词") + '</button><button id="cmpAISave" class="pri">' + window.t("存 AI 结论") + '</button></div></div>'
      + '</div>';
    rbody.style.display = "none";
    rcmp.style.display = "block";
    rcmp.innerHTML = html;
    rcmp.scrollTop = 0;
    cmpOpen = true;
  }

  function buildPrompt(){
    var a = curSel, it = curItem, L = [];
    L.push(window.t("我在读《") + DOC.title + window.t("》，需要你做一次跨时间对照。"));
    L.push("");
    L.push(window.t("【现在这句】") + paraOf(a.key) + window.t("（") + DOC.title + window.t("）"));
    L.push("> " + a.text);
    L.push("");
    L.push(window.t("【我以前划过的】") + fmtDate(it.ts) + "　《" + it.docTitle + "》" + it.para);
    L.push("> " + it.quote);
    if (it.note) L.push(window.t("我当时的批注：") + it.note);
    L.push("");
    L.push(window.t("【请这样做】"));
    L.push(window.t("1. 一句话判断：这两处是互补、修正，还是互相矛盾；"));
    L.push(window.t("2. 指出支撑判断的具体词句，不要泛泛而谈；"));
    L.push(window.t("3. 给一个我能立刻检验的下一步（读哪一节、找哪个反例、算哪个数）；"));
    L.push(window.t("4. 指出一处我没看到的盲点；"));
    L.push(window.t("5. 中文，400 字内，不要复述原文。"));
    return L.join("\n");
  }

  function copyText(t){
    function fb(){
      var ta = document.createElement("textarea");
      ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch(e){}
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function(){ toast("提示词已复制，贴给我就行"); }, function(){ fb(); toast("提示词已复制，贴给我就行"); });
    } else { fb(); toast("提示词已复制，贴给我就行"); }
  }

  /* ---------------- open / close ---------------- */
  function openRecall(sel){
    if (sel) curSel = sel;
    if (!curSel && activeKey && byKey[activeKey]) {
      curSel = { key: activeKey, start: 0, end: byKey[activeKey].textContent.length, text: byKey[activeKey].textContent.trim() };
    }
    libOpen = true; cmpOpen = false;
    drawer.classList.add("on");
    $("#tabAna").classList.remove("on");
    $("#tabAnn").classList.remove("on");
    $("#tabSum").classList.remove("on");
    $("#tabRecall").classList.add("on");
    syncLib();
    renderList();
    setTimeout(function(){ var i = $("#rInput"); if (i) i.focus(); }, 140);
  }
  function closeRecall(){
    libOpen = false; cmpOpen = false;
    drawer.classList.remove("on");
    rcmp.style.display = "none";
    rbody.style.display = "block";
    $("#tabRecall").classList.remove("on");
    $("#tabAna").classList.toggle("on", tabCur === "ana");
    $("#tabAnn").classList.toggle("on", tabCur === "ann");
    $("#tabSum").classList.toggle("on", tabCur === "sum");
    if (follow) pickActive();
  }
  function backToLib(){ cmpOpen = false; renderList(); }

  function locate(it){
    if (it.doc === DOC.id) {
      var el = byKey[it.key];
      if (!el) { toast("这一段不在这篇里"); return; }
      closeRecall();
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setActive(it.key, { force: true, scroll: true });
      var aid = it.id.split(":").pop();
      var mk = el.querySelector('mark[data-aid="' + aid + '"]');
      if (mk) {
        mk.style.outline = "2px solid #3d5afe"; mk.style.outlineOffset = "2px";
        setTimeout(function(){ mk.style.outline = "none"; }, 1500);
      }
    } else {
      window.open(it.docUrl, "_blank");
      toast("已在新标签打开出处");
    }
  }

  function saveCmpAnn(color, note){
    if (!curSel || !curItem) return;
    addAnn(color, note, {
      doc: curItem.doc, docTitle: curItem.docTitle, key: curItem.key,
      para: curItem.para, quote: curItem.quote
    }, curSel);
    syncLib();
    toast(note ? "批注已保存 · 带出处" : "已划线 · 带出处");
  }

  /* ---------------- events ---------------- */
  function initRecall(){
    lib = jload(LIB_KEY, []);
    if (!Array.isArray(lib)) lib = [];
    cmps = jload(CMP_KEY, []);
    if (!Array.isArray(cmps)) cmps = [];
    libReady = true;
    buildTerms();
    syncLib();

    $("#rClose").addEventListener("click", closeRecall);
    $("#rInput").addEventListener("input", function(){ rQ = this.value; renderList(); });

    $$(".rrow .rchip").forEach(function(c){
      c.addEventListener("click", function(){
        if (c.dataset.scope) {
          rScope = c.dataset.scope;
          $$(".rrow .rchip[data-scope]").forEach(function(x){ x.classList.toggle("on", x === c); });
        } else if (c.dataset.sort) {
          rSort = c.dataset.sort;
          $$(".rrow .rchip[data-sort]").forEach(function(x){ x.classList.toggle("on", x === c); });
        } else if (c.dataset.group) {
          rGroup = c.dataset.group;
          $$(".rrow .rchip[data-group]").forEach(function(x){ x.classList.toggle("on", x === c); });
        }
        renderList();
      });
    });

    rbody.addEventListener("click", function(ev){
      var tag = ev.target.closest("[data-tag]");
      if (tag) { rQ = "#" + tag.dataset.tag; $("#rInput").value = rQ; renderList(); return; }
      var cmp = ev.target.closest("[data-cmp]");
      if (cmp) { var it0 = lib.filter(function(x){ return x.id === cmp.dataset.cmp; })[0]; if (it0) openCmp(it0); return; }
      var loc = ev.target.closest("[data-loc]");
      if (loc) { var it1 = lib.filter(function(x){ return x.id === loc.dataset.loc; })[0]; if (it1) locate(it1); return; }
      var dc = ev.target.closest("[data-url]");
      if (dc) { window.open(dc.dataset.url, "_blank"); return; }
      if (ev.target.id === "impGo") { doImport(); }
    });

    rcmp.addEventListener("click", function(ev){
      if (ev.target.closest("#cmpBack")) { backToLib(); return; }
      var lay = ev.target.closest("[data-lay]");
      if (lay) { layMode = lay.dataset.lay; jsave("wb_cmplay", layMode); renderCmp(); return; }
      var hl = ev.target.closest("[data-hl]");
      if (hl) { saveCmpAnn(hl.dataset.hl, ""); return; }
      if (ev.target.closest("#cmpSaveNote")) {
        var note = $("#cmpNote").value.trim();
        saveCmpAnn("1", note);
        $("#cmpNote").value = "";
        return;
      }
      if (ev.target.closest("#cmpCopy")) { copyText(buildPrompt()); return; }
      if (ev.target.closest("#cmpAISave")) {
        var ai = $("#cmpAI").value.trim();
        if (!ai) { toast("先把 AI 的回复粘进来"); return; }
        var rec = getCmpRec();
        if (!rec) {
          rec = { id: cmpRecId(), ts: Date.now(), sel: { key: curSel.key, text: curSel.text },
            item: { id: curItem.id, docTitle: curItem.docTitle, para: curItem.para, quote: curItem.quote }, ai: "" };
          cmps.push(rec);
        }
        rec.ai = ai; rec.updated = Date.now();
        jsave(CMP_KEY, cmps.slice(-200));
        toast("AI 结论已存档");
        return;
      }
    });

    $("#tabRecall").addEventListener("click", function(){ libOpen ? closeRecall() : openRecall(null); });

    document.addEventListener("keydown", function(ev){
      if ((ev.metaKey || ev.ctrlKey) && (ev.key === "k" || ev.key === "K")) {
        ev.preventDefault();
        libOpen ? closeRecall() : openRecall(null);
      } else if ((ev.metaKey || ev.ctrlKey) && (ev.key === "e" || ev.key === "E")) {
        ev.preventDefault(); openExport();
      } else if (ev.key === "Escape") {
        var mo = $$(".modal.on");
        if (mo.length) { mo.forEach(function(m){ m.classList.remove("on"); }); return; }
        if ($("#wsMenu").classList.contains("on")) { menuClose(); return; }
        if ($("#helpBox").classList.contains("on")) { helpToggle(false); return; }
        if ($("#dictcard").classList.contains("show")) { $("#dictcard").classList.remove("show"); return; }
        if ($("#notecard").classList.contains("show")) { closeNote(); return; }
        if ($("#mmmenu")) { mmMenuClose(); return; }
        if (cmpOpen) backToLib(); else if (libOpen) closeRecall();
      }
    });

    /* 抽屉打开时，正文里换一句 → 当前句跟着换 */
    document.addEventListener("mouseup", function(ev){
      if (!libOpen) return;
      if (ev.target.closest("#recall") || ev.target.closest("#selbar")) return;
      setTimeout(function(){
        var s = window.getSelection();
        if (!s || s.isCollapsed) return;
        var txt = s.toString().trim();
        if (txt.length < 2) return;
        var b = blockOf(s.anchorNode);
        if (!b || b !== blockOf(s.focusNode)) return;
        var st = offsetIn(b, s.anchorNode, s.anchorOffset);
        var en = offsetIn(b, s.focusNode, s.focusOffset);
        if (st > en) { var t2 = st; st = en; en = t2; }
        curSel = { key: b.dataset.k, start: st, end: en, text: txt };
        curSelChip();
        if (cmpOpen && curItem) renderCmp(); else renderList();
      }, 10);
    });
  }

  function openCmp(it){
    if (!curSel) { toast("先在正文里选中一句话"); return; }
    curItem = it;
    renderCmp();
    curSelChip();
  }

  function doImport(){
    var name = ($("#impDoc").value || "").trim();
    var raw = ($("#impText").value || "").trim();
    if (!raw) { toast("还没有内容"); return; }
    var docTitle = name || window.t("导入的标注");
    var docId = "imp-" + docTitle.replace(/\s/g, "").slice(0, 12);
    var rows = [];
    if (raw.charAt(0) === "[" || raw.charAt(0) === "{") {
      try {
        var arr = JSON.parse(raw);
        if (!Array.isArray(arr)) arr = [arr];
        arr.forEach(function(o){
          if (!o || !o.quote) return;
          rows.push({ quote: o.quote, note: o.note || "", docTitle: o.docTitle || docTitle });
        });
      } catch(e){ toast("JSON 没解析成功"); return; }
    } else {
      raw.split(/\n+/).forEach(function(line){
        var m = line.match(/[「"“]([^」"”]{4,})[」"”]/);
        if (!m) return;
        var rest = line.slice(line.indexOf(m[0]) + m[0].length).replace(/^[\s:：,，\-—]*/, "").replace(/^批注[:：]?/, "").trim();
        rows.push({ quote: m[1], note: rest, docTitle: docTitle });
      });
    }
    if (!rows.length) { toast("没认出可导入的句子"); return; }
    rows.forEach(function(r, i){
      lib.push({
        id: docId + ":imp" + Date.now() + "-" + i, doc: docId, docTitle: r.docTitle, docUrl: "",
        docAuthor: "", docOrg: window.t("导入"), key: "", para: window.t("导入"), quote: r.quote, note: r.note,
        color: "1", ts: Date.now() - i * 1000, tags: keywords(r.quote + " " + r.note, 3)
      });
    });
    jsave(LIB_KEY, lib);
    $("#impText").value = ""; $("#impDoc").value = "";
    renderList();
    toast(window.t("导入") + " " + rows.length + " " + window.t("条"));
  }

  /* ============================================================
     工作台 · 资料导航 / 新建 / 打开
     ============================================================ */
  var WSD = "wb_wsdocs_v1", WSTXT = "wb_wsdoc_txt_";
  var NOWSPACE = "https://www.workbuddy.cn/space/d/nWWSMVm5GZcS2BCCrc4Qv6";
  var KIND = { link: "链接", web: "网页", doc: "文档", folder: "文件夹" };
  var localDocs = jload(WSD, []);
  if (!Array.isArray(localDocs)) localDocs = [];
  var curDoc = { id: DOC.id, title: DOC.title, sub: "DeepSeek 产品部 · DeepSeek Harness 团队　｜　2026-10-31　｜　全文约 9,000 字", local: false, url: DOC.url };
  var homeSnap = null, cardsSnap = null, homeDoc = null;

  /* 标题/副标题的本地覆盖（用户手动编辑后持久化，刷新不丢） */
  var TITLE_OV = "sa2_doctitle_v1";
  function titleOvMap(){ try { return JSON.parse(localStorage.getItem(TITLE_OV) || "{}"); } catch(e){ return {}; } }
  function applyTitleOverride(){
    var ov = titleOvMap()[curDoc.id];
    if (!ov) return;
    if (ov.title) curDoc.title = ov.title;
    if (ov.sub) curDoc.sub = ov.sub;
  }
  function saveTitleOverride(){
    var ov = titleOvMap();
    ov[curDoc.id] = { title: curDoc.title, sub: curDoc.sub };
    try { localStorage.setItem(TITLE_OV, JSON.stringify(ov)); } catch(e){}
  }
  applyTitleOverride();

  function inCur(a){ return curDoc.local ? /^L/.test(a.key || "") : !/^L/.test(a.key || ""); }
  function cleanText(el){
    var c = el.cloneNode(true);
    $$("sup.an", c).forEach(function(s){ s.remove(); });
    return (c.textContent || "").replace(/\s+/g, " ").trim();
  }
  function docWords(){
    var n = 0;
    blocks.forEach(function(b){ n += cleanText(b).length; });
    return n;
  }
  function cntOf(id, isCur){
    if (isCur) return anns.filter(inCur).length;
    return lib.filter(function(x){ return x.doc === id; }).length;
  }

  // 本篇阅读统计（设计稿「左下角统计数据」：字数 + 已读进度条 + 标注/主题/批注）
  function fmtWords(n){
    n = n || 0;
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  // 阅读时长记录（设计稿「本周阅读时长」数据基础）
  var RT_KEY = "wb_readtime_v1";
  var rtTimer = null;
  function rtStore(){ return jload(RT_KEY, { total: 0, days: {} }) || { total: 0, days: {} }; }
  function rtDay(d){
    d = d || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function rtAdd(secs){
    var s = rtStore();
    s.total = (s.total || 0) + secs;
    var k = rtDay();
    s.days[k] = (s.days[k] || 0) + secs;
    jsave(RT_KEY, s);
  }
  function rtStart(){
    if (rtTimer) return;
    rtTimer = setInterval(function(){ rtAdd(30); }, 30000);
  }
  function rtWeekMin(){
    var s = rtStore(), sum = 0, now = new Date();
    for (var i = 0; i < 7; i++) {
      var d = new Date(now.getTime() - i * 86400000);
      sum += (s.days[rtDay(d)] || 0);
    }
    return Math.round(sum / 60);
  }
  function renderWsStat(){
    var w = $("#wsStatWords");
    if (w) w.textContent = window.t("全文") + " " + fmtWords(docWords()) + " " + window.t("字");
    var topicCnt = anns.filter(function(a){ return a.color === "2"; }).length;
    var noteCnt = anns.filter(function(a){ return a.note; }).length;
    var grid = $("#wsStatGrid");
    if (grid) grid.innerHTML =
      '<div class="wsstat-item"><b>' + anns.length + '</b><span>' + window.t("标注") + '</span></div>'
      + '<div class="wsstat-item"><b>' + topicCnt + '</b><span>' + window.t("主题") + '</span></div>'
      + '<div class="wsstat-item"><b>' + noteCnt + '</b><span>' + window.t("批注") + '</span></div>';
    var t = $("#wsStatTime");
    if (t) {
      var min = rtWeekMin();
      t.textContent = min > 0 ? window.t("本周阅读") + " " + min + " " + window.t("分钟") : window.t("本周还没有阅读记录");
    }
    updateReadProgress();
  }
  function updateReadProgress(){
    var doc = document.documentElement;
    var total = doc.scrollHeight - window.innerHeight;
    var pct = total > 1 ? Math.min(100, Math.round(window.scrollY / total * 100)) : 0;
    var fill = $("#wsStatFill");
    if (fill) fill.style.width = pct + "%";
    var p = $("#wsStatPct");
    if (p) p.textContent = window.t("已读") + " " + pct + "%";
  }

  var WS_FOLD = "wb_wsfold_v1";
  var wsFold = jload(WS_FOLD, { recent: false, lib: false });
  var LIB_SHOW = 5, libExp = jload("wb_wslib_v1", false) === true;

  function wsData(){
    var out = [];
    out.push({ key: "cur", g: "", items: [{ id: curDoc.id, title: curDoc.title, sub: curDoc.sub || "", local: curDoc.local, cur: true }] });

    var loc = [];
    localDocs.forEach(function(d){
      if (d.id === curDoc.id) return;
      loc.push({ id: d.id, title: d.title, sub: window.t("本地 · ") + ago(d.ts), local: true });
    });
    if (loc.length) out.push({ key: "recent", g: window.t("最近打开"), items: loc });

    // 【v1 隐藏】资料库板块本版不提供：隐藏左侧导航「资料库」分组。
    // 数据 DOCIDX 与后台抓取(openInStudy)逻辑均保留，后续恢复时把下面几行取消注释即可。
    // var libr = [];
    // DOCIDX.forEach(function(d){
    //   if (d.u === curDoc.id || d.u === NOWSPACE) return;
    //   libr.push({ id: d.u, title: d.t, sub: window.t(d.s) + " · " + window.t(KIND[d.k] || "文档"), kind: d.k, local: false });
    // });
    // if (libr.length) out.push({ key: "lib", g: t("资料库"), items: libr });
    return out;
  }

  function wsItem(it){
    var c = cntOf(it.id, it.cur);
    return '<div class="wsc' + (it.cur ? " cur" : "") + '" data-id="' + esc(it.id) + '" data-local="' + (it.local ? "1" : "") + '" data-cur="' + (it.cur ? "1" : "") + '" data-kind="' + esc(it.kind || "") + '"'
      + ' title="' + esc((it.sub ? it.sub + "　|　" : "") + it.title) + '">'
      + '<span class="t">' + esc(it.title) + '</span>'
      + (c ? '<span class="nb">' + c + '</span>' : '')
      + '</div>';
  }

  var CHEV = '<svg class="cv" viewBox="0 0 12 12" width="10" height="10"><path d="M3 4.6 6 7.4 9 4.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

  function wsRender(){
    var q = ($("#wsQ") && $("#wsQ").value || "").trim().toLowerCase();
    var html = "", shown = 0, tot = 0;
    wsData().forEach(function(g){
      tot += g.items.length;
      var items = g.items.filter(function(it){
        return !q || (it.title + " " + (it.sub || "")).toLowerCase().indexOf(q) >= 0;
      });
      if (!items.length) return;
      shown += items.length;
      if (!g.g) { html += items.map(wsItem).join(""); return; }

      var fold = !q && !!wsFold[g.key];
      var limit = (g.key === "lib" && !libExp && !q) ? LIB_SHOW : items.length;
      var vis = items.slice(0, limit);
      var more = "";
      if (items.length > limit) more = '<button class="wsmore" data-more="1">' + window.t("全部") + ' ' + items.length + ' ' + window.t("篇") + '</button>';
      else if (g.key === "lib" && libExp && items.length > LIB_SHOW && !q) more = '<button class="wsmore" data-more="0">' + window.t("收起") + '</button>';

      html += '<div class="wsgrp' + (fold ? " fold" : "") + '">'
        + '<button class="sbgh" data-fold="' + esc(g.key) + '" aria-expanded="' + (fold ? "false" : "true") + '">'
        + CHEV + esc(g.g) + '<span class="cnt">' + items.length + '</span></button>'
        + '<div class="sblist">' + vis.map(wsItem).join("") + more + '</div></div>';
    });
    if (!shown) html = '<div class="wempty">' + window.t("没有匹配的资料") + '</div>';
    var box = $("#wsDocs");
    box.innerHTML = html;

    $("#wsMeta").title = window.t("工作台共") + " " + tot + " " + window.t("篇资料") + (localDocs.length ? ", " + localDocs.length + " " + window.t("篇") : "");

    $$(".wsc", box).forEach(function(el){
      el.setAttribute("role", "button");
      el.tabIndex = 0;
      el.addEventListener("click", function(){ wsOpenItem(el.dataset.id, el.dataset.local === "1", el.dataset.cur === "1", el.dataset.kind || ""); });
      el.addEventListener("keydown", function(ev){
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.click(); }
      });
    });
    $$("[data-fold]", box).forEach(function(b){
      b.addEventListener("click", function(){
        var k = b.dataset.fold;
        wsFold[k] = !wsFold[k];
        jsave(WS_FOLD, wsFold);
        wsRender();
      });
    });
    $$("[data-more]", box).forEach(function(b){
      b.addEventListener("click", function(){ libExp = b.dataset.more === "1"; jsave("wb_wslib_v1", libExp); wsRender(); });
    });
  }

  function wsOpenItem(id, isLocal, isCur, kind){
    if (isCur) {
      if (curDoc.local) { goHome(); toast("已切回原文"); }
      else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (isLocal) {
      var t = jload(WSTXT + id, null);
      if (t && t.text) { openText(id, t.title, t.text, t.meta); toast(window.t("已打开「") + t.title + window.t("」")); }
      else toast("这篇正文没留下来，重新打开一次文件吧");
      return;
    }
    // 文件夹类型：本身是文件列表，没有文章正文可抓，直接打开 workbuddy 查看
    if (kind === "folder") {
      window.open(id, "_blank", "noopener");
      return;
    }
    // 文档 / 网页类型 → 后台抓取后在伴读内打开（复用浏览器登录态，不跳外站）
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage) {
      toast(window.t("正在抓取并打开…"));
      chrome.runtime.sendMessage({ type: "openInStudy", url: id }, function () {
        var err = chrome.runtime.lastError; // 消费 lastError，避免 Unchecked 报错
      });
    } else {
      window.open(id, "_blank", "noopener");
    }
  }

  /* ---------------- 文本 → 章节 ---------------- */
  // 结尾标记（-FIN- / END / 全文完 等），不应成为章节或正文段落
  function isJunkLine(t){
    if (!t || t.length > 16) return false;
    return /^[-—–_·\s]*(FIN|END|THE\s*END|完|全文完|全文结束|本文完|（完）|【完】|\/完\/|剧终)[-—–_·\s]*$/i.test(t);
  }
  // 作者/来源署名（文丨xx、编辑丨xx、图文丨xx、记者：xx 等），不应成为章节标题
  // 分隔符兼容微信的「丨」(U+4E28)、全角「｜」(U+FF5C)、半角「|」等（与 background.js 的 isBylineText 保持一致）
  function isBylineLine(t){
    if (!t || t.length > 40) return false;
    return /^(图文|编辑|记者|作者|文|撰文|写作|整理|翻译|校对|责任编辑|责编|摄影|图片|视觉|来源|出品|监制|策划|导演|主播|统筹|插画|制图|设计|录音|摄像|审核|终审|排版|美编|统稿)(\s*[丨｜|:：\/·、]|\s+)/.test(t);
  }
  // 小数编号标题（如 "3.1 小节"、"3.1.1"）→ 二级小节；"03." 整数编号不在此列
  function isSubNumber(t){
    if (!t || t.length > 40) return false;
    return /^\d{1,3}\.\d{1,3}(?:[.\s、．、）)]|$)/.test(t);
  }
  // 整行加粗的短标题（微信/富文本常见：**一、背景** / **注入模型的一条数据如何诞生**）
  // 这类在原文是加粗小标题，抓取后变 **加粗**，需识别为章节标题，否则目录为空（0 节）
  // 注意：要与「加粗重点句」区分——重点句是完整句子（含逗号/数字/百分号，或较长），不是标题
  function isBoldHeading(t){
    var m = t.match(/^\*\*(.+?)\*\*$/);
    if (!m) return false;
    var inner = m[1].trim();
    var bare = inner.replace(/\s+/g, "");
    if (bare.length < 4 || bare.length > 20) return false;        // 标题都很短
    if (/[。！？；，、：""''）】」…]$/.test(inner)) return false;   // 句末标点结尾 → 句子而非标题
    if (/[0-9%]/.test(inner)) return false;                        // 含数字/百分号 → 数据型重点句
    if (/[，、：；]/.test(inner)) return false;                     // 含逗号/顿号/冒号 → 完整句子
    return true;
  }
  // 中文公文/合同编号标题：一、二、…（一级）；（一）（二）…（二级）；第一章/第一条… → 返回层级(1=章,2=节)，非标题返回 0
  function cnHeadLevel(t){
    if (!t) return 0;
    var b = String(t).trim();
    if (b.length > 30) return 0;
    if (/^第[一二三四五六七八九十百零\d]+[章节]/.test(b)) return 1;
    if (/^第[一二三四五六七八九十百零\d]+[条节]/.test(b)) return 2;
    if (/^[一二三四五六七八九十百]+[、．.]\s*/.test(b)) return 1;
    if (/^[（(][一二三四五六七八九十百]+[)）]\s*/.test(b)) return 2;
    if (/^[（(]\d{1,2}[)）]\s*/.test(b)) return 2;
    return 0;
  }
  // 合并「假分段」：前一段不以句末标点结尾、后一段非编号标题/列表开头时，视为同段被误拆（PDF 转 Word 的换行），拼回一句
  function mergeParas(list){
    var out = [];
    list.forEach(function(p){
      var last = out[out.length - 1];
      var isImgP = /^\[\[IMG\|/.test(p);
      var isImgLast = last ? /^\[\[IMG\|/.test(last) : false;
      var tailOk = last ? !/[。！？；：…"」）】]$/.test(last.replace(/\s+$/, "")) : false;
      var nextHead = /^\s*[-*+>]/.test(p) || cnHeadLevel(p) > 0 || /^第[一二三四五六七八九十百零\d]+[章节条]/.test(p);
      if (last && !isImgP && !isImgLast && tailOk && !nextHead) {
        var ca = last.charCodeAt(last.length - 1);
        var cb = p.charCodeAt(0);
        var alnum = function(c){ return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122); };
        out[out.length - 1] = (alnum(ca) && alnum(cb)) ? last + " " + p : last + p;
      } else {
        out.push(p);
      }
    });
    return out;
  }
  function parseDoc(text){
    var lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    var secs = [], cur = { title: "", paras: [], subs: [] }, sub = null;
    function endSec(){
      if (cur.title || cur.paras.length || cur.subs.length) {
        cur.paras = mergeParas(cur.paras);
        (cur.subs || []).forEach(function(sb){ sb.paras = mergeParas(sb.paras); });
        secs.push(cur);
      }
      cur = { title: "", paras: [], subs: [] }; sub = null;
    }
    lines.forEach(function(ln){
      var t = ln.replace(/\s+$/, "");
      if (isBoldHeading(t)) {
        var hb = t.replace(/^\*\*|\*\*$/g, "").trim();
        if (isJunkLine(hb) || isBylineLine(hb)) return;
        if (isSubNumber(hb)) {                      // **3.1 小节** → 二级小节
          sub = { title: hb, paras: [] };
          cur.subs.push(sub);
        } else {                                    // 其余加粗短标题 → 一级章节
          endSec();
          cur = { title: hb, paras: [], subs: [] };
          sub = null;
        }
        return;
      }
      var m = t.match(/^\s{0,3}(#{1,4})\s+(.+)$/);
      if (m) {
        var level = m[1].length, h = m[2].trim();
        if (isJunkLine(h) || isBylineLine(h)) return;   // 伪标题（FIN/署名）跳过
        if (level >= 3 || (level === 2 && isSubNumber(h))) {  // ### / #### 或 ## 3.1 → 二级小节
          sub = { title: h, paras: [] };
          cur.subs.push(sub);
        } else {                                        // # / ## → 一级章节
          endSec();
          cur = { title: h, paras: [], subs: [] };
          sub = null;
        }
      } else if (t.trim()) {
        var p = t.trim();
        var bare = p.replace(/^\s*[-*+]\s+/, "").replace(/^\s*\d+[.)]\s+/, "").replace(/^>\s*/, "");
        if (isJunkLine(bare)) return;                     // 结尾标记跳过
        var cl = cnHeadLevel(p);
        if (cl === 1) {                                    // 「一、」「第一章」→ 一级章节
          endSec();
          cur = { title: p.slice(0, 90), paras: [], subs: [] };
          sub = null;
        } else if (cl === 2) {                             // 「（一）」「第一条」→ 二级小节
          sub = { title: p.slice(0, 90), paras: [] };
          cur.subs.push(sub);
        } else {
          (sub || cur).paras.push(p);
        }
      }
    });
    endSec();
    if (!secs.length) secs.push({ title: "", paras: [], subs: [] });
    return secs;
  }
  function parseHtmlDoc(h){
    var doc = new DOMParser().parseFromString(String(h), "text/html");
    $$("script,style,noscript,nav,footer", doc).forEach(function(e){ e.remove(); });
    var secs = [], cur = { title: "", paras: [], subs: [] }, sub = null;
    function endSec(){
      if (cur.title || cur.paras.length || cur.subs.length) {
        cur.paras = mergeParas(cur.paras);
        (cur.subs || []).forEach(function(sb){ sb.paras = mergeParas(sb.paras); });
        secs.push(cur);
      }
      cur = { title: "", paras: [], subs: [] }; sub = null;
    }
    $$("h1,h2,h3,p,li,blockquote", doc.body || doc.documentElement).forEach(function(el){
      var t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!t) return;
      var tag = el.tagName;
      if (tag === "H1" || (tag === "H2" && !isSubNumber(t))) {
        if (isJunkLine(t) || isBylineLine(t)) return;      // 伪标题跳过
        endSec();
        cur = { title: t.slice(0, 90), paras: [], subs: [] };
        sub = null;
      } else if (tag === "H3" || (tag === "H2" && isSubNumber(t))) {
        if (isJunkLine(t) || isBylineLine(t)) return;
        sub = { title: t.slice(0, 90), paras: [] };
        cur.subs.push(sub);
      } else if (tag === "P") {
        var cl = cnHeadLevel(t);
        // 整段加粗的短标题（Word 手动加粗小标题，如「第一章 总则」）→ 识别为章节
        var wrapped = /^<(strong|b)(?:\s[^>]*)?>[\s\S]*<\/\1>$/i.test((el.innerHTML || "").trim());
        if (cl === 1) {                                   // 「一、」「第一章」→ 一级章节
          if (isJunkLine(t) || isBylineLine(t)) return;
          endSec();
          cur = { title: t.slice(0, 90), paras: [], subs: [] };
          sub = null;
        } else if (cl === 2) {                            // 「（一）」「第一条」→ 二级小节
          if (isJunkLine(t) || isBylineLine(t)) return;
          sub = { title: t.slice(0, 90), paras: [] };
          cur.subs.push(sub);
        } else if (wrapped && isBoldHeading("**" + t + "**")) {
          if (isJunkLine(t) || isBylineLine(t)) return;
          endSec();
          cur = { title: t.slice(0, 90), paras: [], subs: [] };
          sub = null;
        } else if (t.length > 10) {
          if (isJunkLine(t)) return;
          (sub || cur).paras.push(t);
        }
      } else if (t.length > 10) {
        if (isJunkLine(t)) return;
        (sub || cur).paras.push(t);
      }
    });
    endSec();
    if (!secs.length) secs.push({ title: "", paras: [], subs: [] });
    return secs;
  }

  // 自动识别内容类型：含 HTML 块级标签则按 HTML 解析（Word/网页导入），否则按 Markdown/纯文本
  var WEB_DOC_PREFIX = "[[RB_WEB_V1]]\n";
  function webImageURL(value){
    if (typeof value !== "string" || value.length > 2048) return "";
    try {
      var u = new URL(value);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password) return "";
      return u.href;
    } catch(e){ return ""; }
  }

  // Null means a legacy document. An empty array means an unreadable structured document.
  function readWebBlocks(value){
    if (typeof value !== "string" || value.indexOf(WEB_DOC_PREFIX) !== 0) return null;
    if (value.length > 180000 + WEB_DOC_PREFIX.length) return [];
    var data;
    try { data = JSON.parse(value.slice(WEB_DOC_PREFIX.length)); } catch(e){ return []; }
    var nodes = 0;
    function str(x, max){ return typeof x === "string" ? x.slice(0, max) : ""; }
    function int(x, lo, hi, fallback){ return Number.isInteger(x) && x >= lo && x <= hi ? x : fallback; }
    function blocks(xs, depth){
      if (!Array.isArray(xs) || depth > 8) return [];
      var out = [];
      for (var i = 0; i < xs.length && nodes < 2400; i++){
        var b = xs[i]; nodes++;
        if (!b || typeof b !== "object" || Array.isArray(b)) continue;
        var type = b.type, t = str(b.text, 180000);
        if (type === "heading" && t.trim()){
          out.push({ type:type, level:int(b.level, 1, 6, 2), text:t.trim() });
        } else if ((type === "paragraph" || type === "quote" || type === "code") && t.trim()){
          out.push({ type:type, text:t });
        } else if (type === "image"){
          var src = webImageURL(b.src);
          if (src) out.push({ type:type, src:src, alt:str(b.alt, 1000), caption:str(b.caption, 1000) });
        } else if (type === "list" && Array.isArray(b.items)){
          var items = [];
          for (var j = 0; j < b.items.length && nodes < 2400; j++){
            nodes++;
            var item = blocks(b.items[j] && b.items[j].blocks, depth + 1);
            if (item.length) items.push(item);
          }
          if (items.length) out.push({ type:type, ordered:b.ordered === true, start:int(b.start, -1000000, 1000000, 1), items:items });
        } else if (type === "table" && Array.isArray(b.rows)){
          var rows = [];
          for (var y = 0; y < b.rows.length && nodes < 2400; y++){
            nodes++;
            if (!Array.isArray(b.rows[y])) continue;
            var row = [];
            for (var x = 0; x < b.rows[y].length && nodes < 2400; x++){
              nodes++;
              var c = b.rows[y][x];
              if (!c || typeof c !== "object" || Array.isArray(c)) continue;
              row.push({ text:str(c.text, 180000), header:c.header === true,
                colspan:int(c.colspan, 1, 30, 1), rowspan:int(c.rowspan, 1, 30, 1) });
            }
            if (row.length) rows.push(row);
          }
          if (rows.length) out.push({ type:type, caption:str(b.caption, 1000), rows:rows });
        }
      }
      return out;
    }
    return blocks(data, 0);
  }

  function webBlockText(blocks){
    return blocks.map(function(b){
      if (b.type === "image") return b.caption || b.alt;
      if (b.type === "list") return b.items.map(function(item, i){
        return (b.ordered ? (b.start + i) + ". " : "- ") + webBlockText(item);
      }).join("\n");
      if (b.type === "table") return [b.caption].concat(b.rows.map(function(row){
        return row.map(function(cell){ return cell.text; }).join(" | ");
      })).filter(Boolean).join("\n");
      if (b.type === "heading") return "#".repeat(Math.max(2, b.level)) + " " + b.text;
      return b.text;
    }).filter(Boolean).join("\n\n");
  }

  function makeWebReading(blocks){
    var frag = document.createDocumentFragment(), sec, si = 0, k = 0, headings = 0;
    var mainLevel = blocks.reduce(function(n, b){ return b.type === "heading" ? Math.min(n, b.level) : n; }, 7);
    function add(parent, tag, value){
      var node = document.createElement(tag);
      if (value !== undefined) node.textContent = value;
      parent.appendChild(node);
      return node;
    }
    function key(node){ node.dataset.k = sec.id + "-" + (++k); return node; }
    function section(){
      sec = add(frag, "section");
      sec.className = "art rb-web";
      sec.id = "L" + (++si); k = 0;
    }
    function emit(parent, b, nested){
      var node;
      if (b.type === "heading"){
        if (!nested && b.level === mainLevel){
          var heading = add(sec, "h2");
          heading.dataset.k = sec.id + "-t";
          add(heading, "span", pad2(++headings)).className = "sn";
          heading.appendChild(document.createTextNode(b.text));
        } else {
          node = key(add(parent, nested ? "p" : "h" + Math.min(6, 2 + b.level - mainLevel), b.text));
          if (nested) node.className = "rb-nested-heading";
        }
      } else if (b.type === "paragraph"){
        key(add(parent, "p", b.text));
      } else if (b.type === "quote"){
        key(add(add(parent, "blockquote"), "p", b.text));
      } else if (b.type === "code"){
        node = key(add(parent, "pre")); node.className = "rb-code-scroll";
        node.tabIndex = 0;
        add(node, "code", b.text);
      } else if (b.type === "list"){
        node = add(parent, b.ordered ? "ol" : "ul");
        if (b.ordered && b.start !== 1) node.start = b.start;
        b.items.forEach(function(item){
          var li = add(node, "li");
          item.forEach(function(child){ emit(li, child, true); });
        });
      } else if (b.type === "table"){
        node = add(parent, "div"); node.className = "rb-table-scroll"; node.tabIndex = 0;
        var table = add(node, "table");
        if (b.caption) key(add(table, "caption", b.caption));
        var body = add(table, "tbody");
        b.rows.forEach(function(row){
          var tr = add(body, "tr");
          row.forEach(function(c){
            var cell = add(tr, c.header ? "th" : "td");
            if (c.colspan > 1) cell.colSpan = c.colspan;
            if (c.rowspan > 1) cell.rowSpan = c.rowspan;
            key(add(cell, "p", c.text));
          });
        });
      } else if (b.type === "image"){
        node = add(parent, "figure"); node.className = "figimg";
        var img = add(node, "img");
        img.alt = b.alt; img.loading = "lazy"; img.referrerPolicy = "no-referrer";
        img.src = b.src;
        if (b.caption) key(add(node, "figcaption", b.caption));
      }
    }
    blocks.forEach(function(b){
      if (!sec || (b.type === "heading" && b.level === mainLevel)) section();
      emit(sec, b, false);
    });
    if (!sec){
      section();
      add(sec, "p", window.__LANG__ === "en" ? "This captured article could not be read. Try capturing the original page again." : "无法读取这次抓取的正文，请重新抓取原网页。");
    }
    return frag;
  }

  function parseAny(text){
    var web = readWebBlocks(text);
    if (web !== null) return parseDoc(webBlockText(web));
    var s = String(text || "");
    if (/<\/?(p|h[1-6]|li|ul|ol|blockquote|strong|b|div|table|tr|td)[\s>]/i.test(s)) return parseHtmlDoc(s);
    return parseDoc(s);
  }

  /* ---------------- 目录 · 只展开当前章的小节 ---------------- */
  function buildNav(){
    secInfo = [];
    nav.innerHTML = "";
    $$(".art").forEach(function(sec){
      var h2 = sec.querySelector("h2");
      var sn = h2 && h2.querySelector(".sn") ? h2.querySelector(".sn").textContent.trim() : "";
      var ti = h2 ? h2.textContent.replace(sn, "").trim() : window.t("正文");
      secInfo.push({ id: sec.id, num: sn, title: ti, el: sec, noHead: !h2 });
      if (!h2) return;                    // 无标题章节（文章开头）不进目录
      var a = document.createElement("a");
      a.href = "#" + sec.id; a.dataset.id = sec.id; a.className = "tsec";
      a.title = ti;
      a.innerHTML = '<span class="n">' + esc(sn) + '</span><span class="tt">' + esc(ti) + '</span>';
      nav.appendChild(a);
      var h3s = $$(sec.classList.contains("rb-web") ? "h3,h4,h5,h6" : "h3", sec);
      if (!h3s.length) return;
      var box = document.createElement("div");
      box.className = "navsubs"; box.dataset.for = sec.id;
      h3s.forEach(function(h3, i){
        var id = sec.id + "-h" + i;
        h3.id = id;
        var s2 = document.createElement("a");
        s2.href = "#" + id;
        if (sec.classList.contains("rb-web")) s2.dataset.level = h3.tagName.slice(1);
        s2.textContent = h3.textContent.trim().replace(/^(\d+(?:\.\d+)?)\s*/, "$1 ");
        box.appendChild(s2);
      });
      nav.appendChild(box);
    });
    var tc = $("#tocCnt");
    var titled = secInfo.filter(function(s){ return !s.noHead; }).length;
    if (tc) tc.textContent = pad2(titled) + " " + window.t("节");
  }

  /* ---------------- 渲染一篇文档 ---------------- */
  function rebindDoc(){
    aiDocumentGeneration++;
    dictGeneration++;
    cancelAIRequest("lookup");
    cancelAIRequest("analysis");
    cancelAIRequest("editor");
    blocks = []; byKey = {}; orig = {};
    assignTitleKeys();
    $$(".art p[data-k], .art li[data-k], .art h2[data-k], .art h3[data-k], .rb-web h4[data-k], .rb-web h5[data-k], .rb-web h6[data-k], .rb-web pre[data-k], .rb-web caption[data-k], .rb-web figcaption[data-k]").forEach(function(el){
      var k = el.dataset.k;
      blocks.push(el); byKey[k] = el; orig[k] = el.innerHTML;
    });
    buildNav();
    spy();
  }

  function snapHome(){
    if (homeSnap) return;
    var cp = $(".reader").cloneNode(true);
    $$(".ann-note", cp).forEach(function(n){ n.remove(); });
    $$("mark.hl", cp).forEach(function(m){
      var p = m.parentNode;
      while (m.firstChild) p.insertBefore(m.firstChild, m);
      p.removeChild(m);
    });
    homeSnap = cp.innerHTML;
    cardsSnap = cards.innerHTML;
    homeDoc = { id: curDoc.id, title: curDoc.title, sub: curDoc.sub, local: false, url: curDoc.url };
  }

  // 一组段落 → HTML：识别引用块(>)、无序列表(-)、有序列表(1.)、普通段落，行内走 inlineRich
  function renderParaGroup(paras, startIdx, secIdx, kBase){
    var html = "", i = startIdx;
    var t = (paras[i] || "").trim();
    if (/^>\s?/.test(t)) {
      html += '<blockquote data-k="L' + secIdx + '-' + kBase + '">' + inlineRich(t.replace(/^>\s?/, "")) + '</blockquote>';
      return { html: html, n: 1 };
    }
    if (/^[-*+]\s+/.test(t)) {
      html += '<ul>';
      var o = 0;
      while (i < paras.length && /^[-*+]\s+/.test((paras[i] || "").trim())) {
        html += '<li data-k="L' + secIdx + '-' + (kBase + o) + '">' + inlineRich(paras[i].trim().replace(/^[-*+]\s+/, "")) + '</li>';
        i++; o++;
      }
      html += '</ul>';
      return { html: html, n: o };
    }
    if (/^\d+[.)]\s+/.test(t)) {
      html += '<ol>';
      var o2 = 0;
      while (i < paras.length && /^\d+[.)]\s+/.test((paras[i] || "").trim())) {
        html += '<li data-k="L' + secIdx + '-' + (kBase + o2) + '">' + inlineRich(paras[i].trim().replace(/^\d+[.)]\s+/, "")) + '</li>';
        i++; o2++;
      }
      html += '</ol>';
      return { html: html, n: o2 };
    }
    html += '<p data-k="L' + secIdx + '-' + kBase + '">' + inlineRich(t) + '</p>';
    return { html: html, n: 1 };
  }

  function openText(id, title, text, meta, url, byline){
    snapHome();
    save(); // 保存上一文档的标注（annKey 用旧 curDoc）
    var web = readWebBlocks(text);
    var secs = web === null ? parseAny(text) : parseDoc(webBlockText(web)), words = 0;
    secs.forEach(function(s){ s.paras.forEach(function(p){ words += p.length; }); (s.subs || []).forEach(function(sb){ sb.paras.forEach(function(p){ words += p.length; }); }); });
    var titled = secs.filter(function(s){ return s.title; }).length;
    var secCnt = titled > 0 ? titled : (secs.length || 1);
    curDoc = { id: id, title: title || window.t("未命名文档"), local: true,
      url: url || "",
      sub: (meta ? window.t(meta) + "　" : "") + secCnt + " " + window.t("节") + "　｜　" + window.t("约") + " " + words + " " + window.t("字") };
    anns = loadAnns(curDoc); // 加载本文档的标注（按文档隔离）
    applyTitleOverride();

    var html = '<div class="doc-head"><div class="kick" data-i18n="本地文档 · 可划线批注">' + window.t("本地文档 · 可划线批注") + '</div>'
      + '<h1>' + esc(curDoc.title) + '</h1>'
      + (byline ? '<div class="byline">' + esc(byline) + '</div>' : '')
      + '<p class="docmeta">' + esc(curDoc.sub) + '</p>'
      + '<div class="lead" data-i18n="选中正文任意一句即可划线、批注、回查，标注会实时汇总到右侧；读完后自动整理成图文摘要。需要逐段解读时，点击右侧「生成 AI 分析」。">' + window.t("选中正文任意一句即可划线、批注、回查，标注会实时汇总到右侧；读完后自动整理成图文摘要。需要逐段解读时，点击右侧「生成 AI 分析」。") + '</div></div>';
    var IMG_RE = /^\[\[IMG\|(https?:[^\]]+)\]\]$/;
    var secNo = 0;
    if (web === null) secs.forEach(function(s, i){
      var hasHead = !!s.title;
      if (hasHead) secNo++;
      html += '<section class="art" id="L' + (i + 1) + '">'
        + (hasHead ? '<h2><span class="sn">' + pad2(secNo) + '</span>' + inlineRich(s.title) + '</h2>' : '');
      var k = 0; // 章节内段落序号（主段落 + 二级小节段落 统一计数）
      function emit(list){
        var idx = 0;
        while (idx < list.length) {
          var p = list[idx];
          var m = p.match(IMG_RE);
          if (m) {
            // 收集连续图片：多张 → 左右滑动轮播；单张 → 居中显示
            var imgs = [];
            while (idx < list.length && (m = list[idx].match(IMG_RE))) {
              imgs.push(m[1]);
              idx++;
            }
            k += imgs.length;
            if (imgs.length > 1) {
              html += '<figure class="gal"><div class="galbar"><span>' + window.t("← 左右滑动查看 →") + '</span></div>'
                + '<div class="galscroll">'
                + imgs.map(function(src, z){ return '<img src="' + esc(src) + '" referrerpolicy="no-referrer" loading="lazy" alt="' + window.t("配图") + ' ' + (z + 1) + '">'; }).join("")
                + '</div><figcaption>' + window.t("原文配图") + ' · ' + imgs.length + ' ' + window.t("张") + '</figcaption></figure>';
            } else {
              html += '<figure class="figimg"><img src="' + esc(imgs[0]) + '" referrerpolicy="no-referrer" loading="lazy" alt="' + window.t("原文配图") + '"><figcaption>' + window.t("原文配图") + '</figcaption></figure>';
            }
          } else {
            var g = renderParaGroup(list, idx, i + 1, k + 1);
            html += g.html;
            idx += g.n;
            k += g.n;
          }
        }
      }
      emit(s.paras);
      (s.subs || []).forEach(function(sb){
        html += '<h3>' + inlineRich(sb.title) + '</h3>';
        emit(sb.paras);
      });
      html += '</section>';
    });
    $(".reader").innerHTML = html;
    if (web !== null) $(".reader").appendChild(makeWebReading(web));

    renderLocalCard();

    rebindDoc();
    renderMarks(); buildTerms(); buildSummary(); switchTab("ana");
    var atx = $("#anchorTx");
    if (atx) atx.textContent = window.t("选中正文里的一句话，这里会显示对应的分析");
    $("#anchorbar .mk").textContent = "¶";
    wsRender();
    window.scrollTo({ top: 0 });
    bindDocHeadEdit();
  }

  // 本地文档右侧占位卡（「生成 AI 分析」），语言切换时可重渲染
  function renderLocalCard(){
    var genBtn = '<button class="genana" data-url="' + esc(webImageURL(curDoc.url)).replace(/"/g, "&quot;") + '">' + window.t("生成 AI 分析") + '</button>';
    cards.innerHTML = '<div class="asec" data-for="L1"><div class="acard on">'
      + '<div class="ah">' + window.t("这篇是带入的") + '</div>'
      + '<div class="ab"><p>' + window.t("正文已就位，可以划线、批注、回查、导出。右侧") + '<b>' + window.t("逐段分析 + 图示") + '</b>' + window.t("需要 WorkBuddy 读一遍才能生成。") + '</p>'
      + '<ul><li>' + window.t("划线 / 重点 / 疑问 / 批注，全部可用，也会进标注库与回查") + '</li>'
      + '<li>' + window.t("选中任意句 →「↺ 回查」，和以前划过的对照") + '</li></ul>'
      + genBtn
      + '</div></div></div>';
  }

  /* ---------------- 标题 / 副标题点击编辑（同步脑图根节点、持久化） ---------------- */
  function syncDocTitleUI(){
    if (tabCur === "ann" && mindView === "map") renderMindMap();
    wsRender();
  }
  function bindDocHeadEdit(){
    var head = document.querySelector(".doc-head");
    if (!head) return;
    var h1 = head.querySelector("h1");
    var meta = head.querySelector(".docmeta");
    // 先同步 DOM：把（可能被覆盖过的）curDoc 标题/副标题写回，保证一致
    if (h1 && !h1.isContentEditable && (h1.textContent || "").trim() !== (curDoc.title || "")) h1.textContent = curDoc.title || "";
    if (meta && !meta.isContentEditable && (meta.textContent || "").trim() !== (curDoc.sub || "")) meta.textContent = curDoc.sub || "";
    var fields = [
      { el: h1, key: "title" },
      { el: meta, key: "sub" }
    ];
    fields.forEach(function(f){
      var el = f.el;
      if (!el || el.dataset.editable) return;
      el.dataset.editable = "1";
      el.classList.add("canedit");
      el.setAttribute("title", window.t("点击编辑"));
      el.addEventListener("click", function(){
        if (el.isContentEditable) return;
        el.contentEditable = "true";
        el.setAttribute("spellcheck", "false");
        el.focus();
        var r = document.createRange(); r.selectNodeContents(el);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      });
      el.addEventListener("keydown", function(ev){
        if (ev.key === "Enter") { ev.preventDefault(); el.blur(); }
        else if (ev.key === "Escape") { el.textContent = curDoc[f.key] || ""; el.blur(); }
      });
      el.addEventListener("blur", function(){
        if (!el.isContentEditable) return;
        el.contentEditable = "false";
        var v = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (!v) { el.textContent = curDoc[f.key] || ""; return; }
        curDoc[f.key] = v;
        saveTitleOverride();
        syncDocTitleUI();
        toast(f.key === "title" ? "标题已更新" : "副标题已更新");
      });
    });
  }

  function goHome(){
    if (!homeSnap) return;
    save(); // 保存当前 openText 文档的标注
    $(".reader").innerHTML = homeSnap;
    cards.innerHTML = cardsSnap;
    curDoc = homeDoc || { id: DOC.id, title: DOC.title, sub: "DeepSeek 产品部 · DeepSeek Harness 团队　｜　2026-10-31　｜　全文约 9,000 字", local: false, url: DOC.url };
    anns = loadAnns(curDoc); // 加载内置文档的标注（按文档隔离）
    applyTitleOverride();
    rebindDoc();
    renderMarks(); buildTerms(); buildSummary(); switchTab("ana");
    setActive(blocks.length ? blocks[0].dataset.k : null, { scroll: false, force: true });
    var atx2 = $("#anchorTx");
    if (atx2) atx2.textContent = window.t("选中正文里的一句话，这里会显示对应的分析");
    $(".brand b").textContent = "伴读";
    $(".brand span").textContent = "Readbuddy";
    wsRender();
    window.scrollTo({ top: 0 });
    bindDocHeadEdit();
  }

  function saveLocal(id, title, text){
    var secs = parseAny(text), words = 0;
    secs.forEach(function(s){ s.paras.forEach(function(p){ words += p.length; }); (s.subs || []).forEach(function(sb){ sb.paras.forEach(function(p){ words += p.length; }); }); });
    localDocs = localDocs.filter(function(d){ return d.id !== id; });
    localDocs.unshift({ id: id, title: title, ts: Date.now(), secs: secs.length, words: words });
    localDocs = localDocs.slice(0, 12);
    jsave(WSD, localDocs);
    try { localStorage.setItem(WSTXT + id, JSON.stringify({ title: title, text: text.slice(0, 400000), meta: "本地文档" })); } catch(e){}
  }

  /* ---------------- 弹层 ---------------- */
  function openModal(id){ $("#" + id).classList.add("on"); }
  function closeModal(id){ $("#" + id).classList.remove("on"); }
  $$(".modal").forEach(function(m){
    m.addEventListener("click", function(ev){
      if (ev.target === m || (ev.target.dataset && ev.target.dataset.close)) m.classList.remove("on");
    });
  });

  $("#wsNew").addEventListener("click", function(){ openModal("newModal"); syncNewMode(); setTimeout(function(){ $("#newTitle").focus(); }, 60); });
  $("#wsExport").addEventListener("click", function(){ openExport(); });
  $("#wsQ").addEventListener("input", wsRender);
  $("#wsQ").addEventListener("keydown", function(ev){
    if (ev.key === "Escape" && this.value) {
      this.value = ""; wsRender(); ev.stopPropagation(); this.blur();
    }
  });

  /* ⋯ 菜单 */
  var wsMenu = $("#wsMenu"), wsMore = $("#wsMore");
  function menuClose(){ wsMenu.classList.remove("on"); wsMore.setAttribute("aria-expanded", "false"); }
  wsMore.addEventListener("click", function(ev){
    ev.stopPropagation();
    var on = wsMenu.classList.toggle("on");
    wsMore.setAttribute("aria-expanded", on ? "true" : "false");
  });
  document.addEventListener("click", function(ev){
    if (!wsMenu.classList.contains("on")) return;
    if (ev.target.closest("#wsMenu") || ev.target.closest("#wsMore")) return;
    menuClose();
  });
  $$("#wsMenu button").forEach(function(b){
    b.addEventListener("click", function(){
      var act = b.dataset.act;
      menuClose();
      if (act === "open") $("#fileIn").click();
      else if (act === "export") openExport();
      else if (act === "help") helpToggle(true);
    });
  });

  /* 主题切换（视觉单元 theme.css：cold / warm / dark） */
  var themeMenu = $("#themeMenu"), themeBtn = $("#themeBtn");
  var THEME_LS = "sa2_theme_v1", THEMES = ["cold", "warm", "dark"];
  function curTheme(){ return document.documentElement.getAttribute("data-theme") || "warm"; }
  function themeSync(){
    var t = curTheme();
    $$("#themeMenu button").forEach(function(b){
      var on = b.dataset.theme === t;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }
  function themeSet(t){
    if (THEMES.indexOf(t) < 0) return;
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_LS, t); } catch(e){}
    themeSync(); themeClose();
  }
  function themeClose(){ themeMenu.classList.remove("on"); themeBtn.setAttribute("aria-expanded", "false"); }
  themeBtn.addEventListener("click", function(ev){
    ev.stopPropagation();
    var on = themeMenu.classList.toggle("on");
    themeBtn.setAttribute("aria-expanded", on ? "true" : "false");
  });
  document.addEventListener("click", function(ev){
    if (!themeMenu.classList.contains("on")) return;
    if (ev.target.closest("#themeMenu") || ev.target.closest("#themeBtn")) return;
    themeClose();
  });
  $$("#themeMenu button").forEach(function(b){
    b.addEventListener("click", function(){ themeSet(b.dataset.theme); });
  });
  themeSync();

  /* 说明浮层 */
  var helpBox = $("#helpBox");
  function helpToggle(on){
    helpBox.classList.toggle("on", on === undefined ? !helpBox.classList.contains("on") : !!on);
  }
  $("#helpBtn").addEventListener("click", function(ev){ ev.stopPropagation(); helpToggle(); });
  document.addEventListener("click", function(ev){
    if (!helpBox.classList.contains("on")) return;
    if (ev.target.closest("#helpBox") || ev.target.closest("#helpBtn")) return;
    helpToggle(false);
  });

  /* 目录折叠 */
  $("#tocTog").addEventListener("click", function(){
    var f = $("#sbtoc").classList.toggle("fold");
    $("#tocTog").setAttribute("aria-expanded", f ? "false" : "true");
  });

  // Both modules ship in the extension. Supply a dedicated port so PDF.js never
  // constructs a blob/CDN fallback for extension-origin URLs.
  async function openPdfTask(arrayBuffer){
    var pdfjs = await import("./lib/pdf.min.mjs");
    var workerURL = new URL("lib/pdf.worker.min.mjs", window.location.href);
    var port = new Worker(workerURL.href, { type: "module" });
    var pdfWorker, onError;
    try {
      pdfWorker = new pdfjs.PDFWorker({ port: port });
      var task = pdfjs.getDocument({ data: arrayBuffer, worker: pdfWorker, isEvalSupported: false, disableFontFace: true });
      var failure = new Promise(function(_, reject){
        onError = function(){
          reject(new Error(window.__LANG__ === "en" ? "The bundled PDF parser could not start." : "内置 PDF 解析组件无法启动。"));
        };
        port.addEventListener("error", onError);
      });
      return { promise: Promise.race([task.promise, failure]), destroy: async function(){
        port.removeEventListener("error", onError);
        var cleanupTimer;
        try {
          // A dead worker cannot answer PDF.js' termination message.
          await Promise.race([task.destroy(), new Promise(function(resolve){ cleanupTimer = setTimeout(resolve, 1000); })]);
        } finally {
          clearTimeout(cleanupTimer);
          try { pdfWorker.destroy(); } finally { port.terminate(); }
        }
      }};
    } catch(e){
      if (onError) port.removeEventListener("error", onError);
      try { if (pdfWorker) pdfWorker.destroy(); } finally { port.terminate(); }
      throw e;
    }
  }
  // PDF → 纯文本（逐页提取，页与页之间空行分隔）
  // 中英文智能拼接：两端都是英文/数字时补空格，否则直接拼接（中文无需空格）
  function pdfSmartJoin(a, b){
    if (!a) return b;
    if (!b) return a;
    var ca = a.charCodeAt(a.length - 1), cb = b.charCodeAt(0);
    function isAlnum(c){ return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122); }
    // Keep Latin sentence boundaries when a PDF wraps right after punctuation.
    // CJK joining and line-end hyphenation keep the existing behavior.
    var latinPunctuation = /[A-Za-z0-9][.!?,;:]["')\]]?$/.test(a);
    return (isAlnum(cb) && (isAlnum(ca) || latinPunctuation)) ? a + " " + b : a + b;
  }
  // 单页文本 → 按坐标还原「行」再按行距切「段」，得到带换行的纯文本
  function pdfPageText(items){
    var rows = [];
    items.forEach(function(it){
      var s = (it.str || "");
      if (!s.trim()) return;
      var x = it.transform ? it.transform[4] : 0;
      var y = it.transform ? it.transform[5] : 0;
      var row = null;
      for (var i = 0; i < rows.length; i++) if (Math.abs(rows[i].y - y) < 2.5) { row = rows[i]; break; }
      if (!row) { row = { y: y, spans: [] }; rows.push(row); }
      row.spans.push({ x: x, s: s });
    });
    if (!rows.length) return "";
    rows.sort(function(a, b){ return b.y - a.y; });   // PDF y 轴向上，从页顶排到页底
    rows.forEach(function(r){
      r.spans.sort(function(a, b){ return a.x - b.x; });
      r.text = r.spans.map(function(sp){ return sp.s; }).join("");
    });
    var gaps = [];
    for (var i = 1; i < rows.length; i++) gaps.push(Math.abs(rows[i - 1].y - rows[i].y));
    gaps.sort(function(a, b){ return a - b; });
    var lineH = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 12;
    if (!lineH) lineH = 12;
    var paras = [rows[0].text];
    var prevIsHead = cnHeadLevel(rows[0].text) > 0;
    for (var j = 1; j < rows.length; j++) {
      var d = Math.abs(rows[j - 1].y - rows[j].y);
      var curIsHead = cnHeadLevel(rows[j].text) > 0;
      // 行距明显大 / 当前是编号标题 / 上一行是标题（标题后的正文另起段，不与标题粘连）→ 换段
      if (d > lineH * 1.6 || curIsHead || prevIsHead) paras.push(rows[j].text);
      else paras[paras.length - 1] = pdfSmartJoin(paras[paras.length - 1], rows[j].text);
      prevIsHead = curIsHead;
    }
    return paras.join("\n");
  }

  var IMPORT_MAX_BYTES = 20 * 1024 * 1024;
  var PDF_MAX_PAGES = 300;
  var PDF_MAX_TEXT = 1000000;
  var PDF_TIMEOUT_MS = 30000;
  async function extractPdfText(arrayBuffer){
    var loading = await openPdfTask(arrayBuffer);
    var timeout;
    var cancelled = false;
    var parse = loading.promise.then(async function(pdf){
      if (pdf.numPages > PDF_MAX_PAGES) throw new Error(
        window.__LANG__ === "en" ? "PDF exceeds 300 pages; split it before importing." : "PDF 超过 300 页，请拆分后导入。");
      var texts = [], total = 0;
      for (var pageNumber = 1; pageNumber <= pdf.numPages && !cancelled; pageNumber++) {
        var page = await pdf.getPage(pageNumber);
        try {
          var text = pdfPageText((await page.getTextContent()).items);
          total += text.length + 2;
          if (total > PDF_MAX_TEXT) throw new Error(
            window.__LANG__ === "en" ? "PDF text exceeds the import limit; split the file." : "PDF 正文过长，请拆分后导入。");
          texts.push(text);
        } finally {
          page.cleanup();
        }
      }
      return texts.join("\n\n");
    });
    var deadline = new Promise(function(_, reject){
      timeout = setTimeout(function(){
        cancelled = true;
        reject(new Error(window.__LANG__ === "en" ? "PDF import timed out; try a smaller file." : "PDF 导入超时，请尝试较小的文件。"));
      }, PDF_TIMEOUT_MS);
    });
    return Promise.race([parse, deadline]).finally(function(){
      clearTimeout(timeout);
      // Destroy the per-import transport and worker on success, failure, or timeout.
      Promise.resolve().then(function(){ return loading.destroy(); }).catch(function(){});
    });
  }

  $("#fileIn").addEventListener("change", function(ev){
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    if (f.size > IMPORT_MAX_BYTES) {
      toast(window.__LANG__ === "en" ? "File exceeds 20 MB; split it before importing." : "文件超过 20 MB，请拆分后导入。");
      return;
    }
    var name = f.name.replace(/\.[^.]+$/, "");
    var ext = (f.name.match(/\.([^.]+)$/) || [,""])[1].toLowerCase();

    function finish(raw, secs){
      var words = 0;
      secs.forEach(function(s){ s.paras.forEach(function(p){ words += p.length; }); (s.subs || []).forEach(function(sb){ sb.paras.forEach(function(p){ words += p.length; }); }); });
      if (!words) { toast("这个文件里没读到正文"); return; }
      var id = "local-" + Date.now().toString(36);
      var meta = window.t("本地文件 · ") + f.name;
      saveLocal(id, name, raw);
      openText(id, name, raw, meta);
      toast(window.t("已打开") + name + window.t("（") + secs.length + " " + window.t("节") + window.t("）"));
    }

    if (ext === "md" || ext === "markdown" || ext === "txt") {
      var fr = new FileReader();
      fr.onload = function(){ finish(String(fr.result || ""), parseDoc(String(fr.result || ""))); };
      fr.readAsText(f);
      return;
    }
    if (ext === "html" || ext === "htm") {
      var fr2 = new FileReader();
      fr2.onload = function(){ finish(String(fr2.result || ""), parseHtmlDoc(String(fr2.result || ""))); };
      fr2.readAsText(f);
      return;
    }
    if (ext === "docx") {
      var fr3 = new FileReader();
      fr3.onload = function(){
        var ab = fr3.result;
        if (typeof mammoth === "undefined") { toast("Word 组件未加载"); return; }
        mammoth.convertToHtml({ arrayBuffer: ab }).then(function(r){
          finish(r.value || "", parseAny(r.value || ""));
        }).catch(function(e){ toast("Word 解析失败：" + String(e.message || e)); });
      };
      fr3.readAsArrayBuffer(f);
      return;
    }
    if (ext === "pdf") {
      var fr4 = new FileReader();
      fr4.onload = function(){
        extractPdfText(fr4.result).then(function(txt){
          finish(txt, parseDoc(txt));
        }).catch(function(e){ toast("PDF 解析失败：" + String(e.message || e)); });
      };
      fr4.readAsArrayBuffer(f);
      return;
    }
    toast("暂不支持该格式，请用 Markdown / TXT / HTML / Word(.docx) / PDF");
  });

  function linkOf(body){
    var m = body.match(/https?:\/\/\S+/);
    return m ? m[0] : "";
  }
  function isOnlyLink(body){
    return /^\s*https?:\/\/\S+\s*$/.test(body);
  }
  function syncNewMode(){
    var body = $("#newText").value.trim();
    var link = isOnlyLink(body);
    $("#newGo").textContent = link ? window.t("生成研读台") : window.t("开始读");
    $("#linkZone").style.display = link ? "block" : "none";
    $("#doneZone").style.display = "none";
  }
  $("#newText").addEventListener("input", syncNewMode);

  $("#newGo").addEventListener("click", function(){
    var t = $("#newTitle").value.trim(), body = $("#newText").value.trim();
    if (!body) { toast("把正文或链接粘进来就能开始"); return; }
    if (isOnlyLink(body)) {
      var link = linkOf(body);
      var txt = window.t("用研读台读这篇文章") + (t ? "《" + t + "》" : "") + "：" + link + "\n"
        + window.t("请生成三栏研读台页面：左目录 / 中原文全文 / 右你的逐段分析与图示；支持划线批注、回查历史标注；读完后把标注汇总成图文摘要。") + "\n"
        + window.t("生成后把页面导入资料库。");
      copyText(txt, null);
      $("#linkZone").style.display = "none";
      $("#doneZone").style.display = "block";
      $("#newGo").textContent = window.t("已复制，去 WorkBuddy 粘贴");
      return;
    }
    var id = "local-" + Date.now().toString(36);
    var name = t || (window.t("未命名 · ") + fmtDate(Date.now()));
    saveLocal(id, name, body);
    $("#newTitle").value = ""; $("#newText").value = "";
    syncNewMode();
    closeModal("newModal");
    openText(id, name, body, null);
    toast("开始读吧，划线就能批注");
  });

  function copyText(txt, okMsg){
    function ok(){ if (okMsg !== null) toast(okMsg || "已复制"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(ok, function(){ fallback(); });
    } else fallback();
    function fallback(){
      var ta = document.createElement("textarea");
      ta.value = txt; ta.style.position = "fixed"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); ok(); } catch(e){ toast("复制失败，手动选一下吧"); }
      ta.remove();
    }
  }

  /* ============================================================
     AI 分析（自带大模型 · 选模型 + API Key）
     ============================================================ */
  var AI_PROVIDERS = [
    { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com/v1", model: "deepseek-v4-pro", models: ["deepseek-v4-pro", "deepseek-flash"] },
    { id: "openai", name: "OpenAI", base: "https://api.openai.com/v1", model: "gpt-4o-mini", models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "o3-mini"] },
    { id: "zhipu", name: "智谱 GLM", base: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash", models: ["glm-4-flash", "glm-4-plus", "glm-4-air"] },
    { id: "qwen", name: "通义千问", base: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-turbo", models: ["qwen-turbo", "qwen-plus", "qwen-max"] },
    { id: "moonshot", name: "Kimi", base: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k", models: ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"] }
  ];
  var AICFG = "sa2_ai_cfg_v1";
  function aiCfg(){ return jload(AICFG, null); }
  function aiSaveCfg(c){ jsave(AICFG, c); }
  function cancelAIRequest(lane){
    if (aiRequests && aiRequests[lane]) aiRequests[lane].abort();
  }
  function requestAI(lane, provider, key, body){
    var controller = new AbortController();
    var timedOut = false;
    aiRequests[lane] = controller;
    var timer = setTimeout(function(){ timedOut = true; controller.abort(); }, AI_TIMEOUT_MS);
    return Promise.resolve().then(function(){
      return fetch(provider.base + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
        body: JSON.stringify(body),
        signal: controller.signal,
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer"
      });
    }).then(function(response){
      if (response.ok) return response.json();
      var message = response.status === 429 ? window.t("请求太频繁或额度超限，稍后再试")
        : response.status === 401 ? window.t("API Key 无效或未经授权")
        : response.status === 402 ? window.t("账户余额可能不足")
        : "HTTP " + response.status;
      var error = new Error(message);
      error.status = response.status;
      throw error;
    }).catch(function(error){
      if (!timedOut) throw error;
      var timeout = new Error(window.t("AI 请求超时，请稍后再试"));
      timeout.name = "AITimeout";
      throw timeout;
    }).finally(function(){
      clearTimeout(timer);
      if (aiRequests[lane] === controller) delete aiRequests[lane];
    });
  }
  function aiMessage(error){
    if (error && (error.status || error.name === "AITimeout")) return error.message;
    return window.t("AI 调用失败，请检查网络和模型设置");
  }
  // Browser site access and saving a key do not authorize data disclosure.
  function confirmAITransfer(provider, operation){
    var scope = {
      lookup: ["所选词语或短语", "the selected word or phrase"],
      analysis: ["标题及最多 60,000 个字符的正文", "the title and up to 60,000 characters of text"],
      organize: ["标题、标注和批注", "the title, highlights and notes"],
      revise: ["整理编辑器当前内容及你的指令", "the current editor content and your instructions"]
    }[operation];
    if (!provider || !scope) return false;
    var english = window.__LANG__ === "en";
    return window.confirm(english
      ? "Send " + scope[1] + " directly to " + provider.name + " for AI processing? Its data-use and retention policies apply. Cancel keeps this content from being sent."
      : "将" + scope[0] + "直接发送给 " + provider.name + " 做 AI 处理？数据使用和保留由该服务商的政策决定。取消则不发送。");
  }
  function provOf(id){ return AI_PROVIDERS.filter(function(p){ return p.id === id; })[0]; }
  // 旧模型名 → 新默认值（DeepSeek 已把 deepseek-chat/deepseek 改为 deepseek-v4-pro / deepseek-flash）
  function fixModel(provId, model){
    var p = provOf(provId);
    if (p && provId === "deepseek" && (model === "deepseek" || model === "deepseek-chat")) return p.model;
    return model;
  }

  function renderAiProv(){
    var c = aiCfg() || {};
    var host = $("#aiProv");
    host.innerHTML = AI_PROVIDERS.map(function(p){
      return '<button class="aipbtn' + (c.provider === p.id ? " on" : "") + '" data-p="' + p.id + '">' + esc(p.name) + '</button>';
    }).join("");
    $$(".aipbtn", host).forEach(function(b){
      b.addEventListener("click", function(){
        $$(".aipbtn", host).forEach(function(x){ x.classList.remove("on"); });
        b.classList.add("on");
        var p = AI_PROVIDERS.filter(function(x){ return x.id === b.dataset.p; })[0];
        var m = $("#aiModel");
        var cur = (m.value || "").trim();
        // 当前值若是空、或是任一提供商的默认值（用户没手动改过）→ 跟随新提供商默认值
        var isDefault = !cur || AI_PROVIDERS.some(function(x){ return x.model === cur; });
        if (isDefault) m.value = p.model;
        fillModelList(p.id);
      });
    });
    fillModelList(c.provider || "deepseek");
  }

  // 用当前提供商的候选模型填充 datalist
  function fillModelList(provId){
    var p = provOf(provId);
    var dl = $("#aiModelList");
    if (!dl) return;
    dl.innerHTML = (p && p.models ? p.models : []).map(function(md){
      return '<option value="' + esc(md) + '">' + esc(md) + '</option>';
    }).join("");
  }

  function openAiSettings(){
    var c = aiCfg() || {};
    if (c.apiKey) $("#aiKey").value = c.apiKey;
    // 修正旧模型名（如 deepseek-chat / deepseek → 新默认值）
    var model = fixModel(c.provider || "", c.model || "");
    if (model) $("#aiModel").value = model;
    renderAiProv();
    // 默认切回「API Key」登录方式
    $$("#aiTabs button").forEach(function(x){ x.classList.toggle("on", x.dataset.tab === "key"); });
    $("#aiKeyPane").style.display = "";
    $("#aiLoginPane").style.display = "none";
    openModal("aiModal");
  }

  function buildArticleText(){
    var d = grab();
    var out = [];
    d.secs.forEach(function(s){
      out.push("## " + s.title);
      s.paras.forEach(function(p){ out.push(p.text); });
    });
    return out.join("\n\n");
  }

  function runAiAnalysis(){
    if (aiRequests.analysis) return;
    var c = aiCfg() || {};
    // 若当前在「账号登录」页，提示先切回 API Key
    var loginPane = $("#aiLoginPane");
    if (loginPane && loginPane.style.display !== "none") {
      toast("账号登录暂未开放，请切到「API Key」");
      $$("#aiTabs button").forEach(function(x){ if (x.dataset.tab === "key") x.click(); });
      return;
    }
    var onBtn = $("#aiProv .aipbtn.on");
    var provId = onBtn ? onBtn.dataset.p : (c.provider || "");
    var key = ($("#aiKey").value || "").trim() || c.apiKey || "";
    var model = fixModel(provId, ($("#aiModel").value || "").trim() || c.model || "");
    var prov = AI_PROVIDERS.filter(function(p){ return p.id === provId; })[0];
    if (!prov) { toast("先选一个模型提供商"); openAiSettings(); return; }
    if (!key) { toast("填一下 API Key"); openAiSettings(); setTimeout(function(){ $("#aiKey").focus(); }, 60); return; }
    if (!model) { toast("填一下模型名"); openAiSettings(); setTimeout(function(){ $("#aiModel").focus(); }, 60); return; }

    if (!confirmAITransfer(prov, "analysis")) return;
    aiSaveCfg({ provider: provId, apiKey: key, model: model });
    closeModal("aiModal");

    var text = buildArticleText();
    var title = curDoc.title || "";

    cards.innerHTML = '<div class="asec" data-for="L1"><div class="acard on">'
      + '<div class="ah">' + window.t("AI 分析中…") + '</div>'
      + '<div class="ab"><p>' + window.t("正在调用") + ' ' + esc(prov.name) + ' / ' + esc(model) + ' ' + window.t("，请稍候") + '</p></div></div></div>';

    var sys = window.__LANG__ === "en"
      ? "You are a deep-reading assistant. The user will give you a full article (sections marked with ##). Produce a \"paragraph-by-paragraph deep analysis\" strictly in this Markdown format:\n"
        + "## Main idea\n"
        + "Summarize the article's core point in 1-2 sentences.\n\n"
        + "Then use this structure for every section:\n"
        + "## <section name>\n"
        + "**Key insight**: what this section says, and the author's stance and judgment.\n"
        + "**Key details**:\n"
        + "- point one\n"
        + "- point two\n"
        + "**Important note**: the one thing readers should most notice, most easily miss, or find most inspiring.\n"
        + "**Diagram**: if this section truly has a flow / layers / contrast / cause, write it as an arrow chain like \"A → B → C\"; otherwise skip this line.\n\n"
        + "Requirements: concise and conversational but not empty; only based on the source, never fabricate; every section must have \"Key insight\" and \"Important note\"; use bold labels like \"**Key insight**\" \"**Key details**\" \"**Important note**\" \"**Diagram**\"."
      : "你是深度阅读助手。用户会给你一篇文章全文（用 ## 标记章节）。请做「逐段深度分析」，严格按下面的 Markdown 格式返回：\n"
        + "## 全文主旨\n"
        + "用 1-2 句概括全文最核心的观点。\n\n"
        + "然后每个章节都用这个结构：\n"
        + "## <章节名>\n"
        + "**核心观点**：这一章在讲什么、作者的立场与判断。\n"
        + "**关键细节**：\n"
        + "- 要点一\n"
        + "- 要点二\n"
        + "**重点提示**：读者最该注意、最容易忽略、或最有启发性的一点。\n"
        + "**图示**：若本章确有流程/层次/对比/因果，用箭头链写，例如「A → B → C」；没有就跳过这一行。\n\n"
        + "要求：精炼、口语化但不空话；只基于原文不编造；每个章节都要有「核心观点」和「重点提示」；标签用加粗的「**核心观点**」「**关键细节**」「**重点提示**」「**图示**」这样的形式。";

    var documentGeneration = aiDocumentGeneration;
    requestAI("analysis", prov, key, {
      model: model,
      messages: [
        { role: "system", content: sys },
        { role: "user", content: window.t("文章标题：《") + title + window.t("》") + "\n\n" + text.slice(0, 60000) }
      ],
      stream: false,
      temperature: 0.4
    }).then(function(j){
      if (documentGeneration !== aiDocumentGeneration) return;
      var content = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
      if (!content) throw new Error(window.t("模型返回为空"));
      renderAiResult(content);
    }).catch(function(e){
      if (documentGeneration !== aiDocumentGeneration) return;
      cards.innerHTML = '<div class="asec" data-for="L1"><div class="acard on">'
        + '<div class="ah">' + window.t("分析失败") + '</div>'
        + '<div class="ab"><p>' + esc(aiMessage(e)) + '</p>'
        + '<button class="genana">' + window.t("重新生成") + '</button></div></div></div>';
      toast(aiMessage(e));
    });
  }

  function inlineRich(s){
    // 行内富文本：链接 [t](url)、加粗 **t**、行内代码 `t`、高亮 ==t==（可嵌套）
    var src = String(s), out = "", i = 0;
    while (i < src.length) {
      var ch = src[i];
      if (ch === "[") {
        var close = src.indexOf("](", i + 1);
        var end = close >= 0 ? src.indexOf(")", close + 2) : -1;
        if (close > i && end > close) {
          var label = inlineRich(src.slice(i + 1, close));
          var url = null;
          try { url = new URL(src.slice(close + 2, end)); } catch (e) {}
          if (url && url.protocol === "https:" && !url.username && !url.password) {
            out += '<a href="' + esc(url.href).replace(/"/g, "&quot;") + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
          } else {
            out += label;
          }
          i = end + 1;
          continue;
        }
      }
      if (src.substr(i, 2) === "**") {
        var e2 = src.indexOf("**", i + 2);
        if (e2 > i) { out += "<b>" + inlineRich(src.slice(i + 2, e2)) + "</b>"; i = e2 + 2; continue; }
      }
      if (src.substr(i, 2) === "==") {
        var e4 = src.indexOf("==", i + 2);
        if (e4 > i) { out += "<mark>" + inlineRich(src.slice(i + 2, e4)) + "</mark>"; i = e4 + 2; continue; }
      }
      if (ch === "`") {
        var e3 = src.indexOf("`", i + 1);
        if (e3 > i) { out += "<code>" + esc(src.slice(i + 1, e3)) + "</code>"; i = e3 + 1; continue; }
      }
      out += esc(ch);
      i++;
    }
    return out;
  }

  // 把「A → B → C」箭头链渲染成横向流程节点
  function renderFlow(txt){
    var parts = String(txt).split(/\s*(?:→|⟶|⇒|->|=>)\s*/).map(function(x){ return x.replace(/\s+/g, " ").trim(); }).filter(function(x){ return x; });
    if (parts.length < 2) return '<p>' + inlineRich(txt) + '</p>';
    var nodes = parts.map(function(p, k){
      return '<span class="fnode">' + inlineRich(p) + '</span>'
        + (k < parts.length - 1 ? '<span class="farr">→</span>' : '');
    }).join("");
    return '<div class="flowrow">' + nodes + '</div>';
  }

  // 富文本渲染：标签（核心观点/关键细节/重点提示/图示）→ 彩色卡片 + 图示流程
  function mdRich(md){
    var lines = String(md).split("\n");
    var html = "", i = 0;
    var TAG = [[window.t("核心观点"), "core"], [window.t("关键细节"), "detail"], [window.t("重点提示"), "key"], [window.t("图示"), "flow"], [window.t("值得注意"), "key"], [window.t("结论"), "core"], [window.t("注意"), "key"]];
    function tagOf(t){
      for (var k = 0; k < TAG.length; k++) if (t.indexOf(TAG[k][0]) === 0) return TAG[k];
      return null;
    }
    while (i < lines.length) {
      var t = lines[i].trim();
      if (!t) { i++; continue; }
      var m;
      if ((m = t.match(/^###\s+(.+)$/))) { html += '<h4 class="aih4">' + esc(m[1]) + '</h4>'; i++; continue; }
      if ((m = t.match(/^##\s+(.+)$/))) { html += '<h3 class="aih3">' + esc(m[1]) + '</h3>'; i++; continue; }
      if ((m = t.match(/^#\s+(.+)$/))) { html += '<h3 class="aih3">' + esc(m[1]) + '</h3>'; i++; continue; }
      var mt = t.match(/^\*\*(.+?)\*\*[：:]\s*(.*)$/);
      if (mt) {
        var lab = tagOf(mt[1]);
        if (lab) {
          var name = lab[0], kind = lab[1], body = mt[2];
          var items = [];
          if (body) items.push(body);
          i++;
          while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i].trim())) {
            items.push(lines[i].trim().replace(/^\s*[-*•]\s+/, ""));
            i++;
          }
          if (kind === "flow") {
            html += '<div class="aibox flow"><span class="aitag">' + esc(name) + '</span>' + renderFlow(items.join(" ")) + '</div>';
          } else if (kind === "detail" && items.length > 1) {
            html += '<div class="aibox detail"><span class="aitag">' + esc(name) + '</span><ul class="ailist">'
              + items.map(function(x){ return '<li>' + inlineRich(x) + '</li>'; }).join("") + '</ul></div>';
          } else {
            html += '<div class="aibox ' + kind + '"><span class="aitag">' + esc(name) + '</span><p>' + inlineRich(items.join("")) + '</p></div>';
          }
          continue;
        }
        html += '<p>' + inlineRich(t) + '</p>'; i++; continue;
      }
      if (/^\s*[-*•]\s+/.test(t)) {
        html += '<ul class="ailist">';
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i].trim())) {
          html += '<li>' + inlineRich(lines[i].trim().replace(/^\s*[-*•]\s+/, "")) + '</li>';
          i++;
        }
        html += '</ul>';
        continue;
      }
      html += '<p>' + inlineRich(t) + '</p>';
      i++;
    }
    return html;
  }

  function renderAiResult(md){
    cards.innerHTML = '<div class="asec" data-for="L1"><div class="acard on">'
      + '<div class="ah">' + window.t("AI 逐段分析") + '</div>'
      + '<div class="ab">' + mdRich(md) + '</div>'
      + '<div class="ab" style="margin-top:12px"><button class="genana">' + window.t("重新生成") + '</button></div>'
      + '</div></div>';
    bindAiAnnotate();
    toast("分析已生成");
  }

  // 「生成 AI 分析」按钮：已配置则直接生成，否则先打开设置
  document.addEventListener("click", function(ev){
    var g = ev.target.closest && ev.target.closest(".genana");
    if (!g) return;
    var c = aiCfg();
    if (c && c.apiKey && c.provider) runAiAnalysis();
    else openAiSettings();
  });

  // AI 设置弹窗：登录方式切换（API Key / 账号登录）
  var aiTabs = $("#aiTabs");
  if (aiTabs) $$("button", aiTabs).forEach(function(b){
    b.addEventListener("click", function(){
      $$("button", aiTabs).forEach(function(x){ x.classList.remove("on"); });
      b.classList.add("on");
      var isKey = b.dataset.tab === "key";
      $("#aiKeyPane").style.display = isKey ? "" : "none";
      $("#aiLoginPane").style.display = isKey ? "none" : "";
    });
  });

  // 侧栏固定入口：随时打开 AI 设置
  $("#aiSetBtn").addEventListener("click", function(){ openAiSettings(); });

  // 仅保存配置（不生成分析）
  $("#aiSaveOnly").addEventListener("click", function(){
    var c = aiCfg() || {};
    var onBtn = $("#aiProv .aipbtn.on");
    var provId = onBtn ? onBtn.dataset.p : (c.provider || "");
    var key = ($("#aiKey").value || "").trim() || c.apiKey || "";
    var model = ($("#aiModel").value || "").trim() || c.model || "";
    aiSaveCfg({ provider: provId, apiKey: key, model: model });
    closeModal("aiModal");
    toast("AI 设置已保存");
  });

  $("#aiSave").addEventListener("click", runAiAnalysis);

  /* ============================================================
     导出 / 下载
     ============================================================ */
  var TAGN = { "1": "高亮", "2": "主题", "3": "疑问" };
  var FONT = "-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif";

  function grab(){
    var secs = secInfo.map(function(si){
      var secEl = document.getElementById(si.id);
      var paras = [];
      if (secEl) {
        var selector = secEl.classList.contains("rb-web")
          ? "p[data-k], h3[data-k], h4[data-k], h5[data-k], h6[data-k], pre[data-k], caption[data-k], figcaption[data-k]"
          : "p[data-k], li[data-k]";
        $$(selector, secEl).forEach(function(p){
          paras.push({ k: p.dataset.k, text: p.tagName === "PRE" ? p.textContent : cleanText(p) });
        });
      }
      return { id: si.id, num: si.num, title: si.title, paras: paras };
    });
    var list = anns.filter(inCur).slice().sort(function(a, b){ return a.ts - b.ts; });
    var title = curDoc.local ? curDoc.title : "Super-agent：一种面向持续在线的 Agent 架构";
    var meta = curDoc.local ? (curDoc.sub || "本地文档") : "DeepSeek 产品部 · DeepSeek Harness 团队｜2026-10-31";
    return { title: title, meta: meta, secs: secs, anns: list, words: docWords() };
  }

  function safeName(s){
    return String(s).replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "研读台";
  }
  function saveBlob(name, blob){
    var a = document.createElement("a"), u = URL.createObjectURL(blob);
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(u); }, 2000);
  }
  function saveText(name, text, mime){
    saveBlob(name, new Blob([text], { type: (mime || "text/plain") + ";charset=utf-8" }));
  }

  /* ---------------- markdown / txt / csv / json ---------------- */
  function toMarkdown(){
    var d = grab(), out = [];
    out.push("# " + d.title, "");
    out.push("> " + d.meta + "　｜　" + d.secs.length + " " + window.t("节") + "　｜　" + d.words + " " + window.t("字") + "　｜　" + d.anns.length + " " + window.t("条标注") + "（" + window.t("批注") + " " + d.anns.filter(function(a){ return a.note; }).length + " " + window.t("条") + "）", "");
    d.secs.forEach(function(s){
      out.push("## " + s.num + " " + s.title, "");
      s.paras.forEach(function(p){ out.push(p.text, ""); });
      var list = d.anns.filter(function(a){ return String(a.key).split("-")[0] === s.id; });
      if (list.length) {
        out.push("**" + window.t("我在这一节的标注") + "**", "");
        list.forEach(function(a){
          out.push("- `" + window.t(TAGN[a.color] || "高亮") + "` 「" + a.text + "」");
          if (a.note) out.push("  - " + window.t("批注") + "：" + a.note);
          if (a.ref) out.push("  - " + window.t("对照：") + a.ref.docTitle + " " + (a.ref.para || ""));
        });
        out.push("");
      }
    });
    out.push("---", "", "_" + window.t("由「Super-agent 研读台」导出") + " · " + fmtDate(Date.now()) + "_");
    return out.join("\n");
  }

  function toPlain(){
    var d = grab(), out = [];
    out.push(d.title, "=".repeat(Math.min(60, d.title.length * 2)), "", d.meta, "", "");
    d.secs.forEach(function(s){
      out.push("[" + s.num + "] " + s.title, "");
      s.paras.forEach(function(p){ out.push(p.text, ""); });
    });
    return out.join("\n");
  }

  function toCsv(){
    var d = grab(), rows = [[window.t("序号"), window.t("章节"), window.t("段号"), window.t("类型"), window.t("原句"), window.t("我的批注"), window.t("关联文档"), window.t("时间")]];
    d.anns.forEach(function(a, i){
      var si = secInfo.filter(function(s){ return s.id === String(a.key).split("-")[0]; })[0];
      rows.push([
        String(i + 1),
        si ? (si.num + " " + si.title) : String(a.sec || ""),
        paraOf(a.key),
        window.t(TAGN[a.color] || "高亮"),
        a.text || "",
        a.note || "",
        a.ref ? (a.ref.docTitle + " " + (a.ref.para || "")) : "",
        fmtDate(a.ts)
      ]);
    });
    return rows.map(function(r){
      return r.map(function(c){
        c = String(c == null ? "" : c);
        return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
      }).join(",");
    }).join("\r\n");
  }

  function toJson(){
    var d = grab();
    return JSON.stringify({
      app: "super-agent-study", exportedAt: new Date().toISOString(),
      doc: { id: curDoc.id, title: d.title, meta: d.meta, secs: d.secs.length, words: d.words },
      annotations: d.anns
    }, null, 2);
  }

  /* ---------------- zip（store，无压缩） ---------------- */
  var CRCT = (function(){
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8){
    var c = 0xFFFFFFFF, i;
    for (i = 0; i < u8.length; i++) c = CRCT[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function u8s(str){ return new TextEncoder().encode(str); }
  function zipBlob(files){
    var parts = [], cen = [], off = 0, i;
    var dTime = (9 << 11) | (0 << 5) | 0, dDate = ((2026 - 1980) << 9) | (11 << 5) | 11;
    for (i = 0; i < files.length; i++) {
      var f = files[i], nm = u8s(f.name), data = f.data, crc = crc32(data), len = data.length;
      var lh = new Uint8Array(30 + nm.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, dTime, true); lv.setUint16(12, dDate, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, len, true); lv.setUint32(22, len, true);
      lv.setUint16(26, nm.length, true); lv.setUint16(28, 0, true);
      lh.set(nm, 30);
      parts.push(lh, data);

      var ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint16(12, dTime, true); cv.setUint16(14, dDate, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, len, true); cv.setUint32(24, len, true);
      cv.setUint16(28, nm.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true);
      cv.setUint32(42, off, true); ch.set(nm, 46);
      cen.push(ch);
      off += lh.length + len;
    }
    var cenSize = 0;
    cen.forEach(function(c){ cenSize += c.length; });
    var end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cenSize, true); ev.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [end]), { type: "application/octet-stream" });
  }

  /* ---------------- docx ---------------- */
  function xesc(s){
    return String(s == null ? "" : s)
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function wP(text, style, o){
    o = o || {};
    var rpr = "";
    if (o.bold || o.italic || o.color || o.size) {
      rpr = "<w:rPr>" + (o.bold ? "<w:b/>" : "") + (o.italic ? "<w:i/>" : "")
        + (o.color ? '<w:color w:val="' + o.color + '"/>' : "")
        + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : "") + "</w:rPr>";
    }
    return '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : "") + '</w:pPr>'
      + '<w:r>' + rpr + '<w:t xml:space="preserve">' + xesc(text) + "</w:t></w:r></w:p>";
  }

  function toDocx(){
    var d = grab();
    var body = [];
    body.push(wP(d.title, "Title"));
    body.push(wP(d.meta + "　｜　" + d.secs.length + " " + window.t("节") + "　｜　" + window.t("约") + " " + d.words + " " + window.t("字") + "　｜　" + d.anns.length + " " + window.t("条标注"), "Normal", { color: "666666", size: 20 }));
    body.push(wP(window.t("导出于 ") + fmtDate(Date.now()) + window.t("　·　由「Super-agent 研读台」生成"), "Normal", { color: "999999", size: 18 }));

    d.secs.forEach(function(s){
      body.push(wP(s.num + "　" + s.title, "Heading1"));
      s.paras.forEach(function(p){ body.push(wP(p.text)); });
      var list = d.anns.filter(function(a){ return String(a.key).split("-")[0] === s.id; });
      if (list.length) {
        body.push(wP(window.t("我在这一节的标注（") + list.length + window.t("）"), "Heading2"));
        list.forEach(function(a){
          body.push(wP("[" + window.t(TAGN[a.color] || "高亮") + "] 「" + a.text + "」", "Quote"));
          if (a.note) body.push(wP(window.t("批注") + "：" + a.note, "Normal", { italic: true, color: "444444" }));
          if (a.ref) body.push(wP(window.t("对照：") + a.ref.docTitle + " " + (a.ref.para || ""), "Normal", { size: 18, color: "888888" }));
        });
      }
    });

    var docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
      + body.join("")
      + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
      + '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>'
      + "</w:sectPr></w:body></w:document>";

    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="宋体" w:cs="Calibri"/>'
      + '<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault>'
      + '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
      + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'
      + '<w:pPr><w:spacing w:before="0" w:after="200"/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/><w:szCs w:val="48"/></w:rPr></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'
      + '<w:pPr><w:keepNext/><w:spacing w:before="360" w:after="140"/><w:outlineLvl w:val="0"/></w:pPr>'
      + '<w:rPr><w:b/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'
      + '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr>'
      + '<w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/>'
      + '<w:pPr><w:ind w:left="420"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="D0D0D0"/></w:pBdr></w:pPr>'
      + '<w:rPr><w:color w:val="555555"/></w:rPr></w:style>'
      + "</w:styles>";

    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
      + "</Types>";
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
      + "</Relationships>";
    var drels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + "</Relationships>";

    return zipBlob([
      { name: "[Content_Types].xml", data: u8s(ct) },
      { name: "_rels/.rels", data: u8s(rels) },
      { name: "word/document.xml", data: u8s(docXml) },
      { name: "word/styles.xml", data: u8s(styles) },
      { name: "word/_rels/document.xml.rels", data: u8s(drels) }
    ]);
  }

  /* ---------------- xlsx ---------------- */
  function colName(n){
    var s = "";
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function toXlsx(){
    var d = grab();
    var head = [window.t("序号"), window.t("章节"), window.t("段号"), window.t("类型"), window.t("原句"), window.t("我的批注"), window.t("关联文档"), window.t("时间")];
    var rows = [head];
    if (d.anns.length) {
      d.anns.forEach(function(a, i){
        var si = secInfo.filter(function(s){ return s.id === String(a.key).split("-")[0]; })[0];
        rows.push([String(i + 1), si ? si.num + " " + si.title : String(a.sec || ""), paraOf(a.key),
          window.t(TAGN[a.color] || "高亮"), a.text || "", a.note || "",
          a.ref ? a.ref.docTitle + " " + (a.ref.para || "") : "", fmtDate(a.ts)]);
      });
    } else {
      d.secs.forEach(function(s, i){ rows.push([String(i + 1), s.num + " " + s.title, "", window.t("章节"), s.paras.length + " " + window.t("段"), "", "", ""]); });
    }

    var widths = [6, 26, 8, 8, 62, 42, 26, 18];
    var cols = widths.map(function(w, i){ return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("");
    var body = rows.map(function(r, ri){
      return '<row r="' + (ri + 1) + '">' + r.map(function(c, ci){
        var ref = colName(ci + 1) + (ri + 1);
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(c) + "</t></is></c>";
      }).join("") + "</row>";
    }).join("");

    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/></sheetPr>'
      + "<cols>" + cols + "</cols>"
      + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      + "<sheetData>" + body + "</sheetData></worksheet>";

    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<sheets><sheet name="' + window.t("标注") + '" sheetId="1" r:id="rId1"/></sheets></workbook>';
    var wbrels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + "</Relationships>";
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + "</Types>";
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + "</Relationships>";

    return zipBlob([
      { name: "[Content_Types].xml", data: u8s(ct) },
      { name: "_rels/.rels", data: u8s(rels) },
      { name: "xl/workbook.xml", data: u8s(wb) },
      { name: "xl/_rels/workbook.xml.rels", data: u8s(wbrels) },
      { name: "xl/worksheets/sheet1.xml", data: u8s(sheet) }
    ]);
  }

  /* ---------------- xmind ---------------- */
  function toXmind(){
    var d = grab(), i = 0;
    function nid(){ i++; return "tp" + i.toString(36) + Math.random().toString(36).slice(2, 6); }
    function topic(title, notes, kids){
      var t = { id: nid(), "class": "topic", title: title };
      if (notes) t.notes = { plain: { content: notes } };
      if (kids && kids.length) t.children = { attached: kids };
      return t;
    }
    var secTopics;
    var mind = buildMindMap();
    // 递归：脑图节点树（可多层）→ XMind topic；备注只放有意义信息（高亮/关系/批注），不暴露内部编码
    function toXmNode(node){
      var kids = (node.kids || []).map(toXmNode);
      var notes = "";
      if (node.type === "topic") {
        notes = node.note ? (window.t("批注") + "：" + node.note) : "";
      } else if (node.type === "kid") {
        var parts = [window.t("高亮")];
        if (node.rel && node.rel !== "support") parts.push("〔" + relName(node.rel) + "〕");
        if (node.note) parts.push(window.t("批注") + "：" + node.note);
        notes = parts.join(" · ");
      }
      return topic((node.label || "").slice(0, 40), notes || null, kids.length ? kids : null);
    }
    if (mind.map.length) {
      // 有主题 → 导出脑图层级（多层主题树 + 关联高亮）
      secTopics = mind.map.map(toXmNode);
      if (mind.orphans.length) {
        secTopics.push(topic(window.t("未归类高亮"), null, mind.orphans.map(function(h){
          return topic((h.ann.text || "").slice(0, 40), window.t("高亮") + (h.rel !== "support" ? "〔" + relName(h.rel) + "〕" : "") + (h.ann.note ? "\n" + window.t("批注") + "：" + h.ann.note : ""), null);
        })));
      }
    } else {
      // 无主题 → 退回章节结构
      secTopics = d.secs.map(function(s){
        var list = d.anns.filter(function(a){ return String(a.key).split("-")[0] === s.id; });
        var kids = list.map(function(a){
          var note = window.t(TAGN[a.color] || "高亮") + "　" + paraOf(a.key) + (a.note ? "\n" + window.t("批注") + "：" + a.note : "");
          return topic((a.text || "").slice(0, 40), note, null);
        });
        return topic(s.num + " " + s.title, null, kids);
      });
    }

    var root = {
      id: "root", "class": "topic", title: d.title,
      structureClass: "org.xmind.ui.map.unbalanced",
      children: { attached: secTopics }
    };
    var content = [{
      id: "sheet1", "class": "sheet", title: window.t("标注导图"),
      rootTopic: root, topicPositioning: "fixed", theme: { id: "colorful" }
    }];
    var meta = { creator: { name: "Super-agent " + window.t("研读台"), version: "1.0" }, activeSheetId: "sheet1", layoutEngineVersion: "2" };
    var manifest = { "file-entries": { "content.json": {}, "metadata.json": {} } };

    return zipBlob([
      { name: "content.json", data: u8s(JSON.stringify(content)) },
      { name: "metadata.json", data: u8s(JSON.stringify(meta)) },
      { name: "manifest.json", data: u8s(JSON.stringify(manifest)) }
    ]);
  }

  /* ---------------- png 阅读卡片 ---------------- */
  function wrapLines(ctx, text, maxW){
    var out = [], line = "", i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text.charAt(i);
      if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; }
      else line += ch;
    }
    if (line) out.push(line);
    return out;
  }

  function drawPng(ctx, W, d, dry){
    var pad = 54, maxW = W - pad * 2, y = pad + 6;
    function T(text, font, color, lh, max) {
      ctx.font = font;
      if (color && !dry) ctx.fillStyle = color;
      var lines = wrapLines(ctx, text, max || maxW);
      if (!dry) lines.forEach(function(l, i){ ctx.fillText(l, pad, y + lh * 0.78 + i * lh); });
      y += lines.length * lh;
      return lines.length;
    }
    /* 顶部色条 */
    if (!dry) {
      var g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, "#3d5afe"); g.addColorStop(.62, "#7b5bff"); g.addColorStop(1, "#0e7c6b");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 6);
    }
    T(d.title, "700 33px " + FONT, "#17191d", 46);
    y += 6;
    T(d.meta, "400 15px " + FONT, "#6b7078", 24);
    y += 22;

    /* 统计 */
    var stats = [
      [String(d.secs.length), window.t("章")],
      [String(d.anns.length), window.t("标注")],
      [String(d.anns.filter(function(a){ return a.note; }).length), window.t("批注")],
      [d.words > 999 ? (Math.round(d.words / 1000) + "k") : String(d.words), window.t("字")]
    ];
    var bw = (maxW - 3 * 12) / 4, bx = pad, by = y;
    stats.forEach(function(s, i){
      var x = bx + i * (bw + 12);
      if (!dry) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#e7e2d8"; ctx.lineWidth = 1;
        roundRect(ctx, x, by, bw, 66, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#17191d"; ctx.font = "700 25px " + FONT;
        ctx.fillText(s[0], x + 14, by + 32);
        ctx.fillStyle = "#8b9099"; ctx.font = "400 12px " + FONT;
        ctx.fillText(s[1], x + 14, by + 52);
      }
    });
    y = by + 66 + 30;

    /* 分布 */
    if (!dry) { ctx.fillStyle = "#8b9099"; ctx.font = "700 12px " + FONT; ctx.fillText(window.t("标注分布 · 在哪些节停下来过"), pad, y); }
    y += 20;
    var withAnn = d.secs.filter(function(s){ return d.anns.some(function(a){ return String(a.key).split("-")[0] === s.id; }); });
    var maxC = 1;
    withAnn.forEach(function(s){ var c = d.anns.filter(function(a){ return String(a.key).split("-")[0] === s.id; }).length; if (c > maxC) maxC = c; });
    withAnn.forEach(function(s){
      var c = d.anns.filter(function(a){ return String(a.key).split("-")[0] === s.id; }).length;
      var barMax = maxW - 190, w = Math.max(6, Math.round(c / maxC * barMax));
      if (!dry) {
        ctx.fillStyle = "#4a4f57"; ctx.font = "400 12px " + FONT;
        ctx.fillText((s.num + " " + s.title).slice(0, 13), pad, y + 12);
        ctx.fillStyle = "#3d5afe"; roundRect(ctx, pad + 160, y + 2, w, 13, 4); ctx.fill();
        ctx.fillStyle = "#3d5afe"; ctx.font = "700 12px " + FONT;
        ctx.fillText(String(c), pad + 160 + w + 6, y + 13);
      }
      y += 24;
    });
    y += 14;

    /* 重点引文 */
    if (!dry) { ctx.fillStyle = "#8b9099"; ctx.font = "700 12px " + FONT; ctx.fillText(window.t("我划过的重点"), pad, y); }
    y += 18;
    var picks = d.anns.slice(0, 7);
    if (!picks.length) {
      T(window.t("还没有标注。先读，再划。"), "400 14px " + FONT, "#8b9099", 24);
    }
    picks.forEach(function(a){
      var col = a.color === "2" ? "#e0526b" : (a.color === "3" ? "#2f7fd4" : "#c99a1a");
      if (!dry) {
        ctx.fillStyle = col; roundRect(ctx, pad, y + 4, 4, 15, 2); ctx.fill();
        ctx.fillStyle = "#17191d"; ctx.font = "400 15px " + FONT;
      }
      ctx.font = "400 15px " + FONT;
      var lines = wrapLines(ctx, "「" + (a.text || "").slice(0, 90) + "」", maxW - 22);
      if (!dry) lines.forEach(function(l, i){ ctx.fillText(l, pad + 15, y + 17 + i * 24); });
      y += lines.length * 24;
      if (a.note) {
        ctx.font = "400 13px " + FONT;
        var nl = wrapLines(ctx, window.t("批注") + "：" + a.note, maxW - 26);
        if (!dry) { ctx.fillStyle = "#6b7078"; nl.forEach(function(l, i){ ctx.fillText(l, pad + 20, y + 4 + i * 21); }); }
        y += nl.length * 21;
      }
      y += 14;
    });

    y += 8;
    if (!dry) {
      ctx.fillStyle = "#d8d2c5"; ctx.fillRect(pad, y, maxW, 1);
      ctx.fillStyle = "#8b9099"; ctx.font = "400 12px " + FONT;
      ctx.fillText("Super-agent " + window.t("研读台") + " · " + window.t("由我的标注自动生成") + " · " + fmtDate(Date.now()), pad, y + 24);
    }
    return y + 46;
  }
  function roundRect(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function toPng(){
    var d = grab(), W = 1120, S = 2;
    var probe = document.createElement("canvas").getContext("2d");
    var H = Math.ceil(drawPng(probe, W, d, true)) + 20;
    var cv = document.createElement("canvas");
    cv.width = W * S; cv.height = H * S;
    var ctx = cv.getContext("2d");
    ctx.scale(S, S);
    ctx.fillStyle = "#f7f5f0"; ctx.fillRect(0, 0, W, H);
    drawPng(ctx, W, d, false);
    cv.toBlob(function(b){
      if (!b) { toast("这张图没画出来，换 PDF 试试"); return; }
      saveBlob(safeName(d.title) + "-" + window.t("阅读卡片") + ".png", b);
      toast("已导出 PNG");
    }, "image/png");
  }

  /* ---------------- pdf（浏览器打印） ---------------- */
  // 简易 Markdown → HTML（标题/列表/段落），用于打印导出
  // HTML 片段 → Markdown（导出 md 用；颜色/高亮等样式降级为纯文本）
  function htmlToMd(html){
    var s = String(html || "");
    s = s.replace(/<br\s*\/?>/gi, "\n");
    s = s.replace(/<\/(h1|h2|h3|h4|h5|h6|p|div|ul|ol|li|blockquote|tr)>/gi, "\n");
    s = s.replace(/<\/?(span|font|mark|u|s|small|sup|sub)[^>]*>/gi, "");
    s = s.replace(/<(strong|b)>/gi, "**").replace(/<\/(strong|b)>/gi, "**");
    s = s.replace(/<(em|i)>/gi, "*").replace(/<\/(em|i)>/gi, "*");
    s = s.replace(/<li[^>]*>/gi, "- ");
    s = s.replace(/<h1[^>]*>/gi, "# ").replace(/<h2[^>]*>/gi, "## ").replace(/<h3[^>]*>/gi, "### ").replace(/<h4[^>]*>/gi, "#### ").replace(/<h5[^>]*>/gi, "##### ").replace(/<h6[^>]*>/gi, "###### ");
    s = s.replace(/<\/?(ul|ol|p|div|blockquote|section|table|thead|tbody|tr|td|th)[^>]*>/gi, "");
    s = s.replace(/<[^>]+>/g, "");
    var d = document.createElement("div");
    d.innerHTML = s;
    s = d.textContent || "";
    s = s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    return s;
  }

  // HTML → Word（.doc，用 Word 兼容 HTML 包裹，保留颜色/字号/加粗等富文本样式）
  function htmlToDoc(html, title){
    var full = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">'
      + '<head><meta charset="utf-8"><title>' + esc(title || "") + '</title>'
      + '<style>body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:11pt;line-height:1.7}h1{font-size:20pt}h2{font-size:15pt}h3{font-size:13pt}li{margin:3pt 0}</style></head>'
      + '<body>' + html + '</body></html>';
    return new Blob(["\ufeff" + full], { type: "application/msword" });
  }

  function toPdf(){
    var d = grab();
    var editor = $("#orgEditor");
    // 优先导出当前富文本编辑内容（含颜色/高亮等样式），否则用默认大纲
    var content = (editor && editor.innerHTML && editor.innerHTML.trim()) ? editor.innerHTML : orgTextContent(orgMode);
    var old = document.getElementById("printAnn");
    if (old) old.remove();
    var box = document.createElement("div");
    box.id = "printAnn";
    box.innerHTML = content;
    $(".reader").appendChild(box);
    toast(window.t("在打印对话框里选「存储为 PDF」"));
    setTimeout(function(){
      window.print();
      setTimeout(function(){ var b = document.getElementById("printAnn"); if (b) b.remove(); }, 800);
    }, 420);
  }

  /* ---------------- 导出面板 ---------------- */
  var FMT = [
    { id: "md", g: "doc", tag: "MD", c: "#3d5afe", t: "Markdown", d: "原文 + 分节标注，纯文本" },
    { id: "docx", g: "doc", tag: "W", c: "#2b579a", t: "Word", d: ".docx，标题层级可改" },
    { id: "pdf", g: "doc", tag: "PDF", c: "#c0392b", t: "PDF", d: "走浏览器打印，排版稳定" },
    { id: "txt", g: "doc", tag: "TXT", c: "#6b7078", t: "纯文本", d: "只要正文，不要样式" },
    { id: "png", g: "doc", tag: "PNG", c: "#7b5bff", t: "阅读卡片", d: "统计 + 重点句，贴笔记" },
    { id: "xmind", g: "doc", tag: "XM", c: "#d2691e", t: "XMind", d: "按章节 + 标注生成导图" },
    { id: "xlsx", g: "ann", tag: "XLS", c: "#1e7a4f", t: "Excel", d: "标注清单，可筛选排序" },
    { id: "csv", g: "ann", tag: "CSV", c: "#5b8a72", t: "CSV", d: "最通用的表格格式" },
    { id: "json", g: "ann", tag: "{ }", c: "#7b6a58", t: "JSON", d: "备份，可再导入回查库" }
  ];

  function expRender(){
    var d = grab();
    $("#expSub").textContent = d.title + " · " + d.secs.length + " " + window.t("节") + " · " + d.anns.length
      + " " + window.t("条标注") + " (" + window.t("批注") + " " + d.anns.filter(function(a){ return a.note; }).length + ")";
    ["doc", "ann"].forEach(function(g){
      var host = g === "doc" ? $("#expDoc") : $("#expAnn");
      host.innerHTML = FMT.filter(function(f){ return f.g === g; }).map(function(f){
        var dis = (g === "ann" && !d.anns.length) ? " disabled" : "";
        return '<button class="fcard" data-f="' + f.id + '"' + dis + '>'
          + '<span class="fi" style="background:' + f.c + '">' + f.tag + "</span>"
          + "<div><b>" + window.t(f.t) + "</b><span>" + window.t(f.d) + "</span></div></button>";
      }).join("");
    });
  }
  function openExport(){ expRender(); openModal("exportModal"); }

  document.addEventListener("click", function(ev){
    var b = ev.target.closest && ev.target.closest("#expDoc .fcard, #expAnn .fcard");
    if (!b) return;
    var d = grab(), nm = safeName(d.title);
    switch (b.dataset.f) {
      case "md": saveText(nm + ".md", toMarkdown(), "text/markdown"); toast("已导出 Markdown"); break;
      case "docx": saveBlob(nm + ".docx", toDocx()); toast("已导出 Word"); break;
      case "pdf": toPdf(); break;
      case "txt": saveText(nm + ".txt", toPlain(), "text/plain"); toast("已导出 TXT"); break;
      case "png": toPng(); break;
      case "xmind": saveBlob(nm + ".xmind", toXmind()); toast("已导出 XMind"); break;
      case "xlsx": saveBlob(nm + ".xlsx", toXlsx()); toast("已导出 Excel"); break;
      case "csv": saveText(nm + ".csv", "\ufeff" + toCsv(), "text/csv"); toast("已导出 CSV"); break;
      case "json": saveText(nm + ".json", toJson(), "application/json"); toast("已导出 JSON 备份"); break;
    }
    closeModal("exportModal");
  });


  /* ---------------- 整理空间（全屏沉浸式工作台） ---------------- */
  var orgMode = "text";
  var orgCache = { text: "", sec: "" }; // 文本/章节两种模式的富文本缓存（避免切换丢失编辑）
  var ORG_EXP = [
    { id: "md", t: "Markdown" },
    { id: "docx", t: "Word" },
    { id: "pdf", t: "PDF" },
    { id: "xlsx", t: "Excel" },
    { id: "xmind", t: "XMind" },
    { id: "png", t: "卡片" }
  ];

  // 生成整理内容（文本 / 章节两种组织方式）
  function orgTextContent(mode){
    var d = grab(), html = "";
    html += "<h1>" + esc(d.title) + "</h1>";
    if (mode === "sec") {
      d.secs.forEach(function(s){
        var list = d.anns.filter(function(a){ return String(a.key).split("-")[0] === s.id; });
        if (!list.length) return;
        html += "<h2>" + esc(s.num + " " + s.title) + "</h2><ul>";
        list.forEach(function(a){
          html += "<li><b>" + esc(window.t(TAGN[a.color] || "高亮")) + "</b>　" + esc(a.text) + (a.note ? "　—　" + esc(a.note) : "") + "</li>";
        });
        html += "</ul>";
      });
    } else {
      // 文本模式：递归输出脑图树（主题 h2/h3 标题，高亮 ul/li）
      var m = buildMindMap();
      function emitNode(node, lv){
        var h = lv === 1 ? "h2" : "h3";
        html += "<" + h + ">" + esc(node.label) + "</" + h + ">";
        var kids = node.kids.filter(function(k){ return k.type === "kid"; });
        if (kids.length) {
          html += "<ul>";
          kids.forEach(function(k){ html += "<li>「" + esc(k.label) + "」" + (k.note ? "　—　" + esc(k.note) : "") + "</li>"; });
          html += "</ul>";
        }
        node.kids.filter(function(k){ return k.type === "topic"; }).forEach(function(sub){ emitNode(sub, lv + 1); });
      }
      m.map.forEach(function(n){ emitNode(n, 1); });
      if (m.orphans.length) {
        html += "<h2>" + esc(window.t("未归类")) + "</h2><ul>";
        m.orphans.forEach(function(o){
          html += "<li>「" + esc(o.ann.text) + "」" + (o.ann.note ? "　—　" + esc(o.ann.note) : "") + "</li>";
        });
        html += "</ul>";
      }
    }
    if (!d.anns.length) return "<h1>" + esc(d.title) + "</h1><p>" + window.t("还没有标注。选中正文划线后，这里会生成可整理的大纲。") + "</p>";
    return html;
  }

  // 脑图预览（只读 SVG 树，复用脑图数据）
  function renderOrgMap(){
    var box = $("#orgMapPane");
    var m = buildMindMap();
    if (!m.map.length && !m.orphans.length) {
      box.innerHTML = '<div class="orgempty">' + window.t("还没有主题。选中一句论点点「主题」，或用右上角「AI 一键整理」生成结构。") + '</div>';
      return;
    }
    // 复用可交互脑图渲染（拖拽排序/层级、概要、外框），全屏展示
    renderMindMap("#orgMapPane");
  }

  function renderOrganizer(){
    var d = grab();
    $("#orgSub").textContent = d.title + " · " + d.secs.length + " " + window.t("节") + " · " + d.anns.length + " " + window.t("条标注");
    $$("#orgModes button").forEach(function(b){ b.classList.toggle("on", b.dataset.m === orgMode); });
    $("#orgTextPane").classList.toggle("hide", orgMode === "map");
    $("#orgMapPane").classList.toggle("hide", orgMode !== "map");
    if (orgMode === "map") renderOrgMap();
    else {
      // 有缓存用缓存（保留手动编辑/AI 结果），首次才生成
      if (!orgCache[orgMode]) orgCache[orgMode] = orgTextContent(orgMode);
      $("#orgEditor").innerHTML = orgCache[orgMode];
    }
  }

  function openOrganizer(){ renderOrganizer(); $("#organizer").classList.add("on"); }
  function closeOrganizer(){ $("#organizer").classList.remove("on"); }

  function renderOrgExp(){
    $("#orgExp").innerHTML = ORG_EXP.map(function(f){
      return '<button data-oe="' + f.id + '">' + f.t + '</button>';
    }).join("");
  }

  // Treat model output as untrusted. Parse inertly and rebuild only safe formatting.
  function sanitizeAiHtml(content){
    content = String(content || "").trim();
    content = content.replace(/^```[a-zA-Z]*\s*/, "").replace(/```\s*$/, "").trim();
    var input = document.createElement("template");
    input.innerHTML = content;
    var output = document.createElement("template");
    var allowed = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li",
      "b", "strong", "i", "em", "u", "mark", "span", "br", "hr", "blockquote", "pre", "code"]);
    var wrappers = new Set(["article", "section", "div", "main", "body", "html"]);
    function appendSafe(node, parent, depth){
      if (depth > 64) return;
      if (node.nodeType === 3) { parent.appendChild(document.createTextNode(node.nodeValue)); return; }
      if (node.nodeType !== 1 || node.namespaceURI !== "http://www.w3.org/1999/xhtml") return;
      var tag = node.localName;
      if (!allowed.has(tag) && !wrappers.has(tag)) return;
      var target = parent;
      if (allowed.has(tag)) {
        target = document.createElement(tag);
        if (tag === "span") {
          var color = node.style.color;
          if (/^(?:#[0-9a-f]{3,8}|[a-z]{1,30}|rgba?\([0-9 .,%]+\))$/i.test(color)) target.style.color = color;
        }
        parent.appendChild(target);
      }
      Array.prototype.forEach.call(node.childNodes, function(child){ appendSafe(child, target, depth + 1); });
    }
    Array.prototype.forEach.call(input.content.childNodes, function(node){ appendSafe(node, output.content, 0); });
    return output.innerHTML.trim();
  }

  // AI 一键归类 + 提炼大纲
  function aiOrganize(){
    if (aiRequests.editor) return;
    var c = aiCfg() || {};
    var provId = c.provider || "deepseek";
    var key = c.apiKey || "";
    var model = fixModel(provId, c.model || "");
    var prov = AI_PROVIDERS.filter(function(p){ return p.id === provId; })[0];
    if (!prov || !key || !model) { toast(window.t("先配置模型 API Key")); openAiSettings(); return; }
    var d = grab();
    var lines = d.anns.map(function(a){
      var tag = a.color === "2" ? "【主题】" : "【高亮】";
      return tag + " " + a.text + (a.note ? "（批注：" + a.note + "）" : "");
    });
    if (!lines.length) { toast(window.t("还没有标注，先在正文里划线")); return; }
    if (!confirmAITransfer(prov, "organize")) return;
    var btn = $("#orgAiBtn");
    btn.classList.add("busy");
    var lbl = btn.querySelector("span");
    if (lbl) lbl.textContent = window.t("整理中…");
    var sys = window.__LANG__ === "en"
      ? "You are a note-organizing assistant. The user gives you annotations of an article in two types:\n- 【主题】(topic): core thesis/section heading → use as <h2> heading.\n- 【高亮】(highlight): supporting detail → list under the matching topic as <li>.\n\nProduce a structured HTML fragment for a rich-text editor (colors/highlight/font-size supported):\n- Start with <h1>title</h1>\n- Each 【主题】 becomes one <h2> heading (keep original wording)\n- Put 【高亮】 under the most relevant topic as <ul><li> points (merge similar, rephrase ok, but NEVER repeat the topic wording as a point)\n- If a topic has no 【高亮】, keep only its <h2>, do not invent points\n- Only use the given annotations, never fabricate; keep concise\n- Output ONLY the HTML fragment (<h1>/<h2>/<ul>/<li>/<p>), no <html>/<head>/<body>, no code fences."
      : "你是内容整理助手。用户会给出一篇文章的标注，标注分两类：\n- 【主题】：文章的核心论点/小节标题，应作为 <h2> 标题。\n- 【高亮】：支持论点的具体内容（论据/细节），应作为 <li> 要点归到对应的主题下。\n\n请整理成一个结构化的 HTML 片段（用于富文本编辑器，支持颜色/高亮/字号）：\n- 用 <h1>文章标题</h1> 开头\n- 每个【主题】作为一个 <h2>主题名</h2>（标题直接用主题原文，不要改写、不要展开）\n- 把【高亮】归到最相关的主题下，用 <ul><li>要点</li></ul> 列出（可合并相近高亮、提炼语言，但绝不要把主题原文重复成要点）\n- 若某主题下没有【高亮】，只保留 <h2>标题</h2>，不要凭空生成要点\n- 只基于给出的标注，不要编造；语言简洁\n- 只输出 HTML 片段（<h1>/<h2>/<ul>/<li>/<p>），不要输出 <html>/<head>/<body> 等外层标签，不要输出代码块围栏。";
    var user = window.t("文章标题：《") + d.title + window.t("》") + "\n\n" + lines.join("\n");
    var documentGeneration = aiDocumentGeneration;
    var originalEditor = $("#orgEditor").innerHTML;
    requestAI("editor", prov, key, { model: model, messages: [{ role: "system", content: sys }, { role: "user", content: user }], stream: false, temperature: 0.4 }).then(function(j){
      if (documentGeneration !== aiDocumentGeneration) return;
      if ($("#orgEditor").innerHTML !== originalEditor) {
        toast(window.t("编辑内容已变化，未覆盖现有内容"));
        return;
      }
      var content = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
      if (!content) throw new Error(window.t("模型返回为空"));
      orgMode = "text";
      $$("#orgModes button").forEach(function(b){ b.classList.toggle("on", b.dataset.m === orgMode); });
      $("#orgTextPane").classList.remove("hide");
      $("#orgMapPane").classList.add("hide");
      var html0 = sanitizeAiHtml(content);
      if (!html0) throw new Error(window.t("模型返回为空"));
      $("#orgEditor").innerHTML = html0;
      orgCache["text"] = html0;
      toast(window.t("AI 整理完成，不满意可点「AI 助手」继续调整"));
    }).catch(function(e){
      if (documentGeneration === aiDocumentGeneration) toast(window.t("整理失败：") + aiMessage(e));
    }).then(function(){
      btn.classList.remove("busy");
      var lbl2 = btn.querySelector("span");
      if (lbl2) lbl2.textContent = window.t("AI 一键整理");
    });
  }

  /* ---------------- AI 助手对话（整理空间内指挥 AI） ---------------- */
  var orgChat = [];
  var orgUndoStack = [];
  var orgAiBusyFlag = false;
  function openOrgAi(){ $("#orgAiPanel").classList.add("on"); renderOrgChat(); }
  function closeOrgAi(){ $("#orgAiPanel").classList.remove("on"); }
  function updateOrgUndo(){ var u = $("#orgAiUndo"); if (u) u.disabled = !orgUndoStack.length; }
  function renderOrgChat(){
    var log = $("#orgAiLog");
    if (!log) return;
    if (!orgChat.length) {
      log.innerHTML = '<div class="orgai-msg ai">' + window.t("我是你的整理助手。直接告诉我你想怎么改，例如：「把主题合并成三大类」「润色这段语言」「给每个主题加一句总结」。每次修改都保留历史，可点「撤销」。") + '</div>';
      return;
    }
    log.innerHTML = orgChat.map(function(m){
      if (m.role === "user") return '<div class="orgai-msg user">' + esc(m.text) + '</div>';
      if (m.role === "err") return '<div class="orgai-msg err">' + esc(m.text) + '</div>';
      return '<div class="orgai-msg ai">' + esc(m.text) + (m.hint ? '<span class="hint">' + esc(m.hint) + '</span>' : '') + '</div>';
    }).join("");
    log.scrollTop = log.scrollHeight;
  }
  function orgAiBusy(on){
    var send = $("#orgAiSend");
    if (send) { send.disabled = on; send.textContent = on ? window.t("整理中…") : window.t("发送"); }
  }
  function sendOrgChat(){
    var input = $("#orgAiInput");
    var text = (input.value || "").trim();
    if (!text || orgAiBusyFlag) return;
    aiOrganizeChat(text, input);
  }
  function aiOrganizeChat(userMsg, input){
    if (aiRequests.editor) return;
    var c = aiCfg() || {};
    var provId = c.provider || "deepseek";
    var key = c.apiKey || "";
    var model = fixModel(provId, c.model || "");
    var prov = AI_PROVIDERS.filter(function(p){ return p.id === provId; })[0];
    if (!prov || !key || !model) { orgChat.push({ role: "err", text: window.t("请先配置模型 API Key") }); renderOrgChat(); openAiSettings(); return; }
    if (!confirmAITransfer(prov, "revise")) return;
    orgChat.push({ role: "user", text: userMsg });
    input.value = "";
    renderOrgChat();
    var current = (($("#orgEditor").innerHTML || "").trim()) || orgTextContent(orgMode);
    orgUndoStack.push(current);
    updateOrgUndo();
    orgAiBusyFlag = true; orgAiBusy(true);
    var sys = window.__LANG__ === "en"
      ? "You are a document-organizing assistant. The user gives you an HTML fragment (a rich-text outline) and a request. Return the FULL revised HTML fragment only.\nRules:\n1. Keep the existing structure (<h1>/<h2>/<ul>/<li>/<p>). You MAY use <b>, <i>, <u>, <mark>, or <span style=\"color:...\"> to satisfy styling requests (color/highlight/bold/size).\n2. Output ONLY the HTML fragment — no <html>/<head>/<body>, no code fences.\n3. No preamble, no extra text — only the HTML body."
      : "你是文档整理助手。用户会给出一份富文本 HTML 文档（正文片段），并提出修改要求。请直接返回修改后的完整 HTML 片段。\n硬性规则：\n1. 保留原有 HTML 结构（<h1>/<h2>/<ul>/<li>/<p>），可在文字上加 <b>、<i>、<u>、<mark> 或 <span style=\"color:...\"> 来满足颜色/高亮/加粗/字号等样式需求。\n2. 只输出 HTML 片段，不要输出 <html>/<head>/<body> 等外层标签，不要输出代码块围栏。\n3. 不要输出任何解释、前缀或后缀，只返回 HTML 正文本身。";
    var user = window.t("当前文档：") + "\n" + current + "\n\n" + window.t("要求：") + userMsg;
    var documentGeneration = aiDocumentGeneration;
    var originalEditor = $("#orgEditor").innerHTML;
    requestAI("editor", prov, key, { model: model, messages: [{ role: "system", content: sys }, { role: "user", content: user }], stream: false, temperature: 0.4 }).then(function(j){
      if (documentGeneration !== aiDocumentGeneration) return;
      if ($("#orgEditor").innerHTML !== originalEditor) {
        toast(window.t("编辑内容已变化，未覆盖现有内容"));
        return;
      }
      var content = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
      if (!content) throw new Error(window.t("模型返回为空"));
      content = sanitizeAiHtml(content);
      if (!content) throw new Error(window.t("模型返回为空"));
      $("#orgEditor").innerHTML = content;
      orgCache["text"] = content;
      orgMode = "text";
      $$("#orgModes button").forEach(function(b){ b.classList.toggle("on", b.dataset.m === orgMode); });
      $("#orgTextPane").classList.remove("hide");
      $("#orgMapPane").classList.add("hide");
      orgChat.push({ role: "ai", text: window.t("已按你的要求整理完成，可继续提出要求，或直接导出。") });
      renderOrgChat();
      toast(window.t("整理完成"));
    }).catch(function(e){
      if (documentGeneration !== aiDocumentGeneration) return;
      orgChat.push({ role: "err", text: window.t("整理失败：") + aiMessage(e) });
      renderOrgChat();
    }).then(function(){
      orgAiBusyFlag = false; orgAiBusy(false);
    });
  }
  function undoOrgAi(){
    if (!orgUndoStack.length) { toast(window.t("没有可撤销的操作")); return; }
    var prev = orgUndoStack.pop();
    $("#orgEditor").innerHTML = prev;
    orgCache["text"] = prev;
    orgMode = "text";
    $$("#orgModes button").forEach(function(b){ b.classList.toggle("on", b.dataset.m === orgMode); });
    $("#orgTextPane").classList.remove("hide");
    $("#orgMapPane").classList.add("hide");
    orgChat.push({ role: "ai", text: window.t("已撤销上一次改动。") });
    renderOrgChat();
    updateOrgUndo();
    toast(window.t("已撤销"));
  }

  function bindOrganizer(){
    $$("#orgModes button").forEach(function(b){
      b.addEventListener("click", function(){ orgMode = b.dataset.m; renderOrganizer(); });
    });
    $("#orgClose").addEventListener("click", closeOrganizer);
    $("#orgAiBtn").addEventListener("click", aiOrganize);
    // AI 助手对话抽屉
    $("#orgAiChatBtn").addEventListener("click", openOrgAi);
    $("#orgAiClose").addEventListener("click", closeOrgAi);
    $("#orgAiUndo").addEventListener("click", undoOrgAi);
    $("#orgAiSend").addEventListener("click", sendOrgChat);
    $("#orgAiInput").addEventListener("keydown", function(ev){
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); sendOrgChat(); }
    });
    updateOrgUndo();
    // 富文本格式工具栏（execCommand）
    function syncOrgFmt(){
      $$("#orgFmt button[data-cmd]").forEach(function(btn){
        var c = btn.dataset.cmd;
        if (c === "bold" || c === "italic" || c === "underline" || c === "strikeThrough") {
          try { btn.classList.toggle("on", document.queryCommandState(c)); } catch(e){}
        }
      });
    }
    function execCmd(cmd, val){
      $("#orgEditor").focus();
      document.execCommand(cmd, false, val);
      syncOrgFmt();
    }
    $$("#orgFmt button[data-cmd]").forEach(function(btn){
      btn.addEventListener("click", function(){ execCmd(btn.dataset.cmd, btn.dataset.val || null); });
    });
    // 基础色板：点按钮弹出固定基础色，点颜色块直接应用（不做深浅渐变/高级取色）
    var ORG_COLORS = ["#333333", "#888888", "#d64545", "#e8862e", "#c99800", "#3fa66a", "#3d5afe", "#8a63d2", "#e05a8a"];
    var ORG_HILITES = ["#ffe08a", "#c8f0c0", "#cfe0ff", "#ffd0d0", "#ffe0c0", "#e8d8ff", "#ffffff"];
    var orgPalType = "color";
    function closeOrgPal(){ var p = $("#orgPal"); if (p) p.remove(); }
    function openOrgPal(type, btn){
      closeOrgPal();
      orgPalType = type;
      var colors = type === "color" ? ORG_COLORS : ORG_HILITES;
      var pal = document.createElement("div");
      pal.id = "orgPal"; pal.className = "orgpal";
      var row = document.createElement("div"); row.className = "orgpal-row";
      colors.forEach(function(c){
        var s = document.createElement("span");
        s.className = "orgpal-c"; s.style.background = c; s.title = c;
        s.addEventListener("mousedown", function(ev){ ev.preventDefault(); }); // 保持编辑器选区不失焦
        s.addEventListener("click", function(){
          var cmd = orgPalType === "color" ? "foreColor" : "hiliteColor";
          execCmd(cmd, c);
          var sw = $(orgPalType === "color" ? "#orgColorSwatch" : "#orgHiliteSwatch");
          if (sw) sw.style.background = c;
          closeOrgPal();
        });
        row.appendChild(s);
      });
      pal.appendChild(row);
      document.body.appendChild(pal);
      var r = btn.getBoundingClientRect();
      pal.style.top = Math.min(r.bottom + 6, window.innerHeight - 60) + "px";
      pal.style.left = Math.min(r.left, window.innerWidth - 220) + "px";
    }
    var ocb = $("#orgColorBtn"); if (ocb) ocb.addEventListener("click", function(ev){ ev.stopPropagation(); openOrgPal("color", ocb); });
    var ohb = $("#orgHiliteBtn"); if (ohb) ohb.addEventListener("click", function(ev){ ev.stopPropagation(); openOrgPal("hilite", ohb); });
    document.addEventListener("mousedown", function(ev){
      if (!ev.target.closest("#orgPal") && !ev.target.closest("#orgColorBtn") && !ev.target.closest("#orgHiliteBtn")) closeOrgPal();
    });
    var os = $("#orgSize"); if (os) os.addEventListener("change", function(){ execCmd("fontSize", this.value); });
    var oe2 = $("#orgEditor"); if (oe2) {
      oe2.addEventListener("keyup", syncOrgFmt);
      oe2.addEventListener("mouseup", syncOrgFmt);
      oe2.addEventListener("input", function(){ if (orgMode !== "map") orgCache[orgMode] = oe2.innerHTML; });
    }
    renderOrgExp();
    document.addEventListener("click", function(ev){
      var b = ev.target.closest && ev.target.closest("[data-oe]");
      if (!b) return;
      closeOrgAi(); // 导出时自动收起 AI 抽屉
      var d = grab(), nm = safeName(d.title);
      var ed = $("#orgEditor"), html = ed ? ed.innerHTML : "";
      switch (b.dataset.oe) {
        case "md": saveText(nm + ".md", htmlToMd(html) || toMarkdown(), "text/markdown"); toast(window.t("已导出 Markdown")); break;
        case "docx": saveBlob(nm + ".doc", htmlToDoc(html, d.title)); toast(window.t("已导出 Word")); break;
        case "pdf": toPdf(); break;
        case "xlsx": saveBlob(nm + ".xlsx", toXlsx()); toast(window.t("已导出 Excel")); break;
        case "xmind": saveBlob(nm + ".xmind", toXmind()); toast(window.t("已导出 XMind")); break;
        case "png": toPng(); break;
      }
    });
  }

  /* ---------------- init ---------------- */
  initRecall();
  renderMarks();
  wsRender();
  buildSummary();
  switchTab("ana");
  bindDocHeadEdit();
  bindAiAnnotate();
  bindOrganizer();
  $("#expBtn").addEventListener("click", openOrganizer);
  setActive("s1-1", { scroll: false });
  spy();
  window.addEventListener("resize", function(){ if (window.innerWidth > 1220) closePanel(); });

  /* ---------------- 语言切换 ---------------- */
  function applyLang(){
    var label = $("#langLabel");
    if (label) label.textContent = (window.__LANG__ === "en") ? "中文" : "EN";
    if (window.applyI18n) window.applyI18n(document);
  }
  window.__onLangChange__ = function(){
    applyLang();
    renderMarks();
    renderAnnList();
    buildSummary();
    if (mindView === "map") renderMindMap();
    wsRender();
    buildTerms();
    // 本地文档：重渲染右侧占位卡（「生成 AI 分析」按钮等动态内容）
    if (curDoc && curDoc.local) renderLocalCard();
    if (tabCur === "ana") pickActive();
  };
  $("#langBtn").addEventListener("click", function(){
    window.setLang(window.__LANG__ === "en" ? "zh" : "en");
  });
  applyLang();
  rtStart();

  /* ---------------- 网页采集箱（扩展特性） ---------------- */
  (function(){
    if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) return;
    var host = document.querySelector("#wsDocs");
    if (!host) return;
    var box = document.createElement("div");
    box.id = "captBox"; box.className = "captbox"; box.style.display = "none";
    host.parentNode.insertBefore(box, host);
    function entryRef(it){
      return it.id ? { id: it.id } : { ts: it.ts, title: it.title, url: it.url, text: it.text };
    }
    function mutateInbox(msg){
      chrome.runtime.sendMessage(msg, function(result){
        if (chrome.runtime.lastError || !result || !result.ok) toast(window.t("采集箱更新失败，请重试"));
        render();
      });
    }
    function render(){
      chrome.storage.local.get({ inbox: [] }, function(r){
        if (chrome.runtime.lastError) return;
        var inbox = Array.isArray(r.inbox) ? r.inbox : [];
        box.innerHTML = "";
        if (!inbox.length){ box.style.display = "none"; return; }
        box.style.display = "block";
        var head = document.createElement("div"); head.className = "capthead";
        var b = document.createElement("b"); b.textContent = window.t("网页采集");
        var n = document.createElement("span"); n.textContent = inbox.length + " " + window.t("条");
        var clr = document.createElement("button"); clr.textContent = window.t("清空");
        head.appendChild(b); head.appendChild(n); head.appendChild(clr);
        box.appendChild(head);
        clr.addEventListener("click", function(){ mutateInbox({ type: "inboxClear", entries: inbox.map(entryRef) }); });
        inbox.slice().reverse().forEach(function(it){
          var row = document.createElement("div"); row.className = "captrow";
          var t = document.createElement("b"); t.textContent = (it.title || window.t("未命名网页")).slice(0, 30);
          var structured = typeof it.text === "string" && it.text.indexOf(WEB_DOC_PREFIX) === 0;
          var preview = structured ? webBlockText(readWebBlocks(it.text) || []) : (it.text || "");
          var s = document.createElement("span"); s.textContent = preview.replace(/\s+/g, " ").slice(0, 48);
          row.appendChild(t); row.appendChild(s);
          row.title = window.t("点击导入为研读文档");
          row.addEventListener("click", function(){
            var md = (it.title ? "# " + it.title + "\n\n" : "") + "> " + window.t("采集自：") + (it.url || window.t("网页")) + "\n\n" + it.text;
            var id = "cap-" + (it.id || it.ts);
            openText(id, it.title || window.t("网页采集"), structured ? it.text : md, window.t("网页采集"),
              structured ? it.url : "", structured ? it.byline : "");
            mutateInbox({ type: "inboxRemove", entry: entryRef(it) });
          });
          box.appendChild(row);
        });
      });
    }
    render();
    chrome.storage.onChanged.addListener(function(changes, area){
      if (area === "local" && changes.inbox) render();
    });
  })();

  /* ---------------- 将捕获的文档路由到指定研读页 ---------------- */
  function consumePendingArticle(){
    var params = new URLSearchParams(location.search);
    if (params.has("captureError")) toast(window.t("未能保存采集内容，请检查空间后重试"));
    if (params.has("captureNoArticle")) {
      var hint = document.createElement("div");
      hint.className = "lead";
      hint.setAttribute("role", "status");
      hint.textContent = window.__LANG__ === "en"
        ? "No article was imported. Select the text in the source tab and use the Readbuddy context menu. The selection will appear under Web Captures."
        : "未导入网页正文。请回到原网页，选中文字，右键点「送入〈研读台〉标注」，再从左栏「网页采集」打开。";
      var intro = $(".reader .doc-head");
      if (intro) intro.prepend(hint);
      else toast(hint.textContent);
      return;
    }
    var id = params.get("capture") || "";
    if (!/^[a-f0-9]{32}$/.test(id)) return;
    var key = "pendingArticle:" + id;
    chrome.storage.local.get(key, function(r){
      if (chrome.runtime.lastError || !r || !r[key] || !r[key].article) return;
      var a = r[key].article;
      var title = a.title || window.t("网页文章");
      openText("web-" + id, title, a.text, window.t("网页带入"), a.url || "", a.byline || "");
      chrome.storage.local.remove(key, function(){ void chrome.runtime.lastError; });
      if (a.captureTruncated) {
        var hint = document.createElement("div");
        hint.className = "lead";
        hint.setAttribute("role", "status");
        hint.textContent = window.__LANG__ === "en"
          ? "This page exceeds the import limit. Only the first part was imported; use the original page for the rest."
          : "这篇文章超过导入上限，只带入了前一部分。其余内容请查看原网页。";
        $(".reader .doc-head").appendChild(hint);
      } else {
        toast(window.t("已带入当前文章，划线就能批注"));
      }
    });
  }
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    consumePendingArticle();
    // 诊断：后台抓取失败/抓到导航时 background 存了 fetchDiag，这里读取展示，帮助定位原因
    chrome.storage.local.get({ fetchDiag: null }, function(r){
      var d = r.fetchDiag;
      if (!d) return;
      chrome.storage.local.remove("fetchDiag", function(){});
      var lines = [
        "伴读 · 抓取诊断",
        "页面：" + (d.title || d.url || ""),
        "iframe 数量：" + (d.iframeCount || 0) + "　|　body 文本长度：" + (d.bodyTextLen || 0),
        "iframe 域名：",
        (d.iframes && d.iframes.length ? d.iframes.map(function(f){ return "  · " + f; }).join("\n") : "  (无)"),
        "长文本容器：",
        (d.longContainers && d.longContainers.length ? d.longContainers.map(function(c){ return "  · " + c.tag + (c.id ? "#" + c.id : "") + (c.cls ? "." + c.cls : "") + " = " + c.len + " 字"; }).join("\n") : "  (无)")
      ];
      alert(lines.join("\n"));
    });
  }
})();
