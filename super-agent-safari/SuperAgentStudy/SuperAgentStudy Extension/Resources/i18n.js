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
    "链接": "Link",
    "文件夹": "Folder",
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
    "可搜标题": "searchable titles",

    /* ---- 本地文档阅读区 ---- */
    "本地文档 · 可划线批注": "Local document · highlight & annotate",
    "选中正文任意一句即可划线、批注、回查，标注会实时汇总到右侧；读完后自动整理成图文摘要。需要逐段解读时，点击右侧「生成 AI 分析」。": "Select any sentence to highlight, annotate, or recall — notes collect on the right in real time and auto-compile into an illustrated summary when you finish. For a close paragraph-by-paragraph read, click \"Generate AI analysis\" on the right.",
    "← 左右滑动查看 →": "← Swipe to browse →",
    "配图": "Image",
    "原文配图": "Article image",
    "张": "images",
    "这篇是带入的": "Imported content",
    "正文已就位，可以划线、批注、回查、导出。右侧": "The text is ready — highlight, note, recall, and export. The ",
    "逐段分析 + 图示": "paragraph analysis + diagram",
    "需要 WorkBuddy 读一遍才能生成。": " needs WorkBuddy to read it once to generate.",
    "划线 / 重点 / 疑问 / 批注，全部可用，也会进标注库与回查": "Highlight / key point / question / note are all available and flow into Notes and Recall.",
    "选中任意句 →「↺ 回查」，和以前划过的对照": "Select any sentence → \"↺ Recall\" to compare with your past highlights.",
    "点击编辑": "Click to edit",
    "副标题已更新": "Subtitle updated",

    /* ---- AI 分析状态 ---- */
    "AI 分析中…": "Analyzing with AI…",
    "正在调用": "Calling",
    "，请稍候": ", please wait",
    "分析失败": "Analysis failed",
    "调用失败，检查 Key 与网络": "Call failed — check your key and network",
    "AI 设置已保存": "AI settings saved",

    /* ---- 词典 ---- */
    "字典仅支持词/短语，请选中更短的内容": "Dictionary works with words/phrases — select something shorter",
    "正在查询…": "Looking up…",
    "本地词典": "Local dictionary",
    "未匹配到 AI 结果，已用本地词典兜底。配置模型后可获得完整翻译释义。": "No AI result; fell back to the local dictionary. Configure a model for full translation and definitions.",
    "（本地词典未收录）": "(not in local dictionary)",

    /* ---- 脑图 ---- */
    "还没有主题。": "No topics yet.",
    "选中一句论点，点「主题」建脑图骨架；": "Select a claim and tap \"Topic\" to build the map skeleton;",
    "同章节相关的「高亮」会自动挂到主题下。": "related \"Highlights\" in the same section auto-attach under the topic.",

    /* ---- 摘要 ---- */
    "读完全文后，这里会自动把你的划线、批注整理成摘要。": "When you finish reading, your highlights and notes auto-compile into a summary here.",
    "现在还没有标注——先在中间正文里选中一句话试试。": "No annotations yet — select a sentence in the article to start.",
    "我的研读摘要": "My reading summary",
    "共": "Total",
    "条标注（其中": "annotations (",
    "条批注）· 覆盖": "notes) · spanning",
    "个章节": "sections",
    "图示由标注内容自动匹配：": "Diagram auto-matched from your annotations: ",
    "偏「代价/风险」视角": "cost/risk leaning",
    "偏「收益/机制」视角": "benefit/mechanism leaning",
    "标注分布：你在哪些地方停下来过": "Annotation spread — where you stopped",
    "关注路径：你的标注连成了一条机制链": "Attention path — your annotations form a mechanism chain",
    "取舍天平：你的标注自动分成两栏": "Trade-off scale — your annotations split into two columns",
    "它换来了什么": "What it gained",
    "它付出了什么": "What it cost",
    "你划到的关键数字": "Key numbers you highlighted",
    "关键词": "Keywords",
    "越长的条，说明你在这个章节停留越久、标记越多。": "A longer bar means you lingered and marked more in that section.",
    "形式由内容决定：机制偏多 → 路径链；正反都有 → 取舍天平；数字偏多 → 数据卡。": "The form follows the content: mechanisms → path chain; pros & cons → trade-off scale; numbers → data card.",
    "这是按你的标注自动拼出的摘要，不是全文概括——它只包含你停下来过的地方。点任意一条可跳回原文。": "This summary is auto-built from your annotations, not a full-text recap — it only covers where you stopped. Click any item to jump back to the source.",

    /* ---- 侧栏动态 ---- */
    "本地 · ": "Local · ",
    "最近打开": "Recent",
    "收起": "Collapse",
    "没有匹配的资料": "No matching items",
    "工作台共": "Workspace: ",
    "篇资料": " items",
    "个": "items",

    /* ---- 导出面板 ---- */
    "条标注": "annotations",
    "整套文档 · 原文 + 我的标注": "Full document · text + my notes",
    "只要标注 · 便于二次加工": "Notes only · for further processing",
    "纯文本": "Plain text",
    "阅读卡片": "Reading card",
    "原文 + 分节标注，纯文本": "Full text + section notes, plain text",
    ".docx，标题层级可改": ".docx, editable heading levels",
    "走浏览器打印，排版稳定": "Browser print, stable layout",
    "只要正文，不要样式": "Text only, no styling",
    "统计 + 重点句，贴笔记": "Stats + key sentences, for notes",
    "按章节 + 标注生成导图": "Mind map from sections + notes",
    "标注清单，可筛选排序": "Annotation list, sortable / filterable",
    "最通用的表格格式": "Most universal table format",
    "备份，可再导入回查库": "Backup, re-importable into Recall",

    /* ---- 弹窗（AI 设置 / 新建 / 导出） ---- */
    "AI 分析设置": "AI analysis settings",
    "选模型 + 选登录方式，之后可随时从这里修改": "Pick a model and sign-in method — change anytime from here",
    "模型提供商": "Model provider",
    "模型名（下拉可选，也可手输）": "Model name (pick or type)",
    "点击选择或输入模型名": "Click to choose or type a model name",
    "登录方式": "Sign-in method",
    "账号登录": "Account login",
    "sk-…（只保存在本地浏览器，不上传）": "sk-… (stored locally only, never uploaded)",
    "Key 只存本地浏览器，直接调用所选大模型，不经过任何第三方服务器。": "The key stays in your browser and calls the model directly — no third-party server involved.",
    "保存并生成分析": "Save & generate analysis",
    "仅保存": "Save only",
    "Key 仅存本地": "Key stored locally",
    "几点说明": "Notes",
    "当前这篇": "current document",
    "粘正文立即开读，放链接我来生成": "Paste text to read now, or drop a link and I'll generate it",
    "标题（可选）": "Title (optional)",
    "正文，或一个链接": "Text, or a link",
    "开始读": "Start reading",
    "生成研读台": "Generate workspace",
    "纯本地 · 不上传": "Fully local · nothing uploaded",
    "已复制，去 WorkBuddy 粘贴": "Copied — paste into WorkBuddy",
    "把正文或链接粘进来就能开始": "Paste text or a link to begin",
    "开始读吧，划线就能批注": "Start reading — highlight to annotate",
    "账号登录暂未开放，请切到「API Key」": "Account login isn't open yet — switch to API Key",
    "先选一个模型提供商": "Pick a model provider first",
    "填一下 API Key": "Enter your API Key",
    "填一下模型名": "Enter a model name"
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
