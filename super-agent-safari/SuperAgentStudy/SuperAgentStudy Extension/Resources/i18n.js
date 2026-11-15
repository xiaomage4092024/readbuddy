/* i18n：中英切换。中文原文作为 key，英文作为 value。
   英文模式下 t(s) 返回英译，中文模式返回原文（零成本）。 */
(function () {
  var DICT = {
    /* ---- 顶栏 ---- */
    "跟随模式": "Follow",
    "导出": "Export",
    "模型配置": "Model",
    "分析面板": "Analysis panel",
    "语言": "Language",

    /* ---- 右栏 tab ---- */
    "AI伴读": "AI Companion",
    "我的标注": "Annotations",
    "回查": "Recall",
    "摘要": "Summary",
    "收起右栏": "Collapse panel",

    /* ---- 侧栏 ---- */
    "本篇目录": "Outline",
    "搜索资料": "Search library",
    "新建研读台": "New workspace",
    "新建一篇研读台": "New workspace",
    "更多操作": "More",
    "打开 / 导出 / 说明": "Open / Export / Help",
    "打开本地文件…": "Open local file…",
    "使用说明与快捷键": "Help & shortcuts",
    "视觉主题": "Theme",
    "中性冷灰": "Neutral gray",
    "暖纸": "Warm paper",
    "深色": "Dark",
    "导出 / 下载": "Export / Download",
    "切换视觉主题": "Switch theme",
    "工作台资料": "Workspace library",
    "我的资料库": "My library",
    "资料库的 100 种用法": "100 ways to use the library",

    /* ---- 选中工具条 / 标注 ---- */
    "高亮": "Highlight",
    "主题": "Topic",
    "字典": "Dictionary",
    "批注": "Note",
    "写批注": "Add note",
    "划线": "Highlight",
    "添加标签": "Add tag",
    "标签": "Tags",
    "其他": "Other",
    "建议": "Suggestions",
    "添加": "Add",

    /* ---- 菜单 / 操作 ---- */
    "重命名": "Rename",
    "删除": "Delete",
    "升级为主题": "Promote to topic",
    "降级为高亮": "Demote to highlight",
    "关系": "Relation",
    "支撑": "Support",
    "因果": "Cause",
    "对比": "Contrast",
    "并列": "Parallel",
    "已删除": "Deleted",
    "已复制": "Copied",
    "已重命名": "Renamed",
    "已保存": "Saved",
    "标题已更新": "Title updated",
    "已移到未归类": "Moved to ungrouped",
    "重命名节点": "Rename node",
    "全文": "Full text",
    "分组": "Group",
    "未归类": "Ungrouped",
    "未归类高亮": "Ungrouped highlights",

    /* ---- 状态 / 提示 ---- */
    "分析已生成": "Analysis generated",
    "重新生成": "Regenerate",
    "已按段落切分": "Split into paragraphs",
    "选中正文里的一句话，这里会显示对应的分析": "Select a sentence in the article to see its analysis here",
    "本地文档": "Local document",
    "网页采集": "Web capture",
    "网页带入": "From webpage",
    "网页": "Web",
    "文档": "Document",

    /* ---- 导出列名 ---- */
    "序号": "No.",
    "段号": "Para",
    "类型": "Type",
    "原句": "Quote",
    "我的批注": "My note",
    "章节": "Section",
    "时间": "Time",
    "落点": "Anchor",

    /* ---- 单位 / 计数 ---- */
    "条": "items",
    "篇": "articles",
    "字": "words",
    "节": "sections",
    "月": "/",

    /* ---- 跟随/回查 ---- */
    "跟随阅读": "Follow",
    "跟随阅读：开": "Follow: on",
    "跟随阅读：关": "Follow: off",
    "回查以前的标注": "Recall previous annotations",
    "召回": "Recall",

    /* ---- 其他 ---- */
    "导入": "Import",
    "提示词已复制，贴给我就行": "Prompt copied — paste it to me",
    "生成 AI 分析": "Generate AI analysis",
    "逐段分析": "Paragraph analysis",
    "生成": "Generate",
    "取消": "Cancel",
    "确定": "OK",
    "保存": "Save",
    "关闭": "Close",
    "完成": "Done",
    "AI 逐段分析": "AI paragraph analysis",

    /* ---- 补充 ---- */
    "工作台": "Workspace",
    "说明": "Help",
    "疑问": "Question",
    "清空": "Clear",
    "还没有标注。": "No annotations yet.",
    "选中正文一句话，划线或写批注，": "Select a sentence, highlight or note it,",
    "它们会汇总在这里，并进入摘要。": "and they'll collect here, feeding into Summary.",
    "AI 伴读": "AI Companion",
    "关联": "Linked",
    "点击移除": "Click to remove",
    "为这条标注添加标签": "Add a tag to this annotation",
    "暂无建议，可在下方直接输入": "No suggestions — type one below",
    "其他关键词…": "Other keywords…",
    "复制": "Copy",
    "存为批注": "Save as note",
    "写下你的想法：为什么？如果反过来会怎样？": "Jot your thought: why? what if it were reversed?",
    "原文全文 · 逐段对照": "Full text · side-by-side",
    "列表": "List",
    "脑图": "Mind map",
    "导出标注 md": "Export notes (.md)",
    "导出摘要 md": "Export summary (.md)",
    "资料库": "Library",
    "全部": "All",
    "搜标注库 / 资料库：关键词、#标签、作者、机构、段号": "Search notes / library: keyword, #tag, author, org, para",
    "把我以前划过的，调到你眼前": "Bring back what I've highlighted before",
    "当前": "Current",
    "在正文里选中一句话，或点一下某个段落": "Select a sentence, or click a paragraph",
    "标注库": "Notes",
    "最相关": "Most relevant",
    "可搜标题": "searchable titles"
  };

  var saved = null;
  try { saved = localStorage.getItem("sa2_lang_v1"); } catch (e) {}

  var lang = "zh";
  if (saved === "en" || saved === "zh") {
    lang = saved;
  } else {
    var nav = (navigator.language || navigator.browserLanguage || "zh").toLowerCase();
    lang = nav.indexOf("zh") === 0 ? "zh" : "en";
  }

  window.__LANG__ = lang;
  window.__I18N__ = DICT;

  window.t = function (s) {
    if (s == null) return s;
    if (window.__LANG__ === "en" && DICT[s]) return DICT[s];
    return s;
  };

  window.setLang = function (l) {
    window.__LANG__ = l === "en" ? "en" : "zh";
    try { localStorage.setItem("sa2_lang_v1", window.__LANG__); } catch (e) {}
    if (window.__onLangChange__) window.__onLangChange__(window.__LANG__);
  };

  window.applyI18n = function (root) {
    root = root || document;
    root.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = window.t(el.getAttribute("data-i18n"));
    });
    root.querySelectorAll("[data-i18n-title]").forEach(function (el) {
      el.setAttribute("title", window.t(el.getAttribute("data-i18n-title")));
    });
    root.querySelectorAll("[data-i18n-ph]").forEach(function (el) {
      el.setAttribute("placeholder", window.t(el.getAttribute("data-i18n-ph")));
    });
  };
})();
