/* i18n：中英切换。中文原文作为 key，英文作为 value。
   英文模式下 t(s) 返回英译，中文模式返回原文（零成本）。 */
(function () {
  var DICT = {
    "隐私政策": "Privacy Policy",
    /* ---- 顶栏 ---- */
    "跟随模式": "Follow",
    "导出": "Export",
    "模型配置": "Model",
    "分析面板": "Analysis panel",
    "展开分析面板": "Expand analysis panel",
    "收起右栏": "Collapse panel",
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
    "已读": "Read",
    "分钟": "min",
    "本周阅读": "This week",
    "本周还没有阅读记录": "No reading this week yet",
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
    "填一下模型名": "Enter a model name",

    /* ---- 选择 / 批注 / 标注 提示 ---- */
    "请在同一段内选择": "Select within the same paragraph",
    "批注已更新": "Note updated",
    "批注已保存": "Note saved",
    "已划线": "Highlighted",
    "已存为脑图主题": "Saved as a mind-map topic",
    "已存入我的标注": "Saved to my annotations",
    "存入我的标注": "Save to annotations",
    "高亮 · 存入我的标注": "Highlight · save to annotations",
    "主题 · 进脑图": "Topic · into mind map",
    "写批注后存入": "Add a note, then save",
    "写一句批注": "Write a note",
    "已挂到该主题下": "Attached to this topic",
    "已升级为主题": "Promoted to topic",
    "已降级为高亮": "Demoted to highlight",
    "重命名标题": "Rename title",
    "本文": "This document",
    "还没有标注": "No annotations yet",
    "已经是空的": "Already empty",
    "清空全部": "Clear all",
    "条标注？不可恢复。": "annotations? This cannot be undone.",
    "已清空": "Cleared",
    "已导出 md": "Exported .md",

    /* ---- 时间 / 日期 ---- */
    "今天 ": "Today ",
    "昨天": "Yesterday",
    " 天前": " days ago",
    "日": "",

    /* ---- 回查库 ---- */
    "我": "Me",
    "带出处": "sourced",
    "% 相关": "% match",
    "与当前句对照": "Compare with current",
    "定位": "Locate",
    "未标注机构": "Unknown org",
    "链": "Link",
    "夹": "Folder",
    "文": "Doc",
    "页": "Page",
    "打开": "Open",
    "导入历史标注": "Import past annotations",
    "别的文章里的标注，粘进来就进入这个库": "Paste annotations from other articles into this library",
    "文档名，例如《Agent 系统设计笔记》": "Document name, e.g. \"Agent System Design Notes\"",
    "每行一条，格式随意：": "One per line, any format:",
    "「原文句子」批注：我的想法": "\"Quoted sentence\" note: my thought",
    "也支持 JSON 数组": "JSON arrays are also supported",
    "只存本机浏览器": "Stored locally only",
    "导入的标注": "Imported annotations",
    "还没有内容": "No content yet",
    "JSON 没解析成功": "Couldn't parse the JSON",
    "没认出可导入的句子": "No importable sentences found",

    /* ---- 关键词索引 ---- */
    "关键词索引": "Keyword index",
    "还没有标注，攒够几条就会出现": "No annotations yet — a few will populate this",
    " 等 ": " and ",
    "覆盖": "spanning",
    "关键词联想": "Suggested keywords",
    "条批注": "notes",
    "没有匹配的标注。": "No matching annotations.",
    "库还是空的。": "The library is empty.",
    "你在正文里划线、写批注，会自动汇进来；": "Highlights and notes you make flow in automatically;",
    "其他文章的研读台用的是同一个库。": "workspaces for other articles share the same library.",
    "本篇": "This article",
    "索引里没有匹配的文档。": "No matching documents in the index.",
    "整库全文检索要在资料库里做。": "Full-text search of the whole library is done in the Library.",

    /* ---- 对照分析 ---- */
    "在强调代价": "emphasizing cost",
    "在强调收益": "emphasizing gain",
    "在陈述机制": "stating mechanism",
    "印证": "corroborates",
    "转向": "shifts",
    "补充": "supplements",
    "外部关联": "external link",
    "共同的词": "Shared terms",
    "立场": "Stance",
    "两处都落在「": "Both land on \"",
    "」上——至少说明你在同一片区域停留过两次。": "\" — at least you've lingered in the same area twice.",
    "词面上几乎不重叠。这条对照的价值不在互相印证，而在检查：它们是同一问题的两个侧面，还是两件事。": "Almost no lexical overlap. The value here isn't corroboration but checking: are these two sides of one question, or two different things?",
    "旧的": "The old one is ",
    "，现在这句": ", this sentence is ",
    "。同一议题上，你的落点挪了位置。": ". On the same topic, your stance has moved.",
    "两处都没有明显的评价词，更像都在陈述事实。分歧大概不在褒贬上，而在「各自挑了哪个事实」。": "Neither has clear evaluative words — both seem to be stating facts. The divergence is less about approval than about \"which fact each one picked\".",
    "两处": "Both are ",
    "，方向一致——现在这句更像在给旧判断补证据。": ", same direction — this sentence reads like new evidence for the old judgment.",
    "一处": "One is ",
    "、一处": ", the other is ",
    "，构不成对立，更像是不同层次的话。": " — not opposition, more like statements on different levels.",
    "同一天的两处标记。短时间内的重复关注，通常意味着这里还没被真正想清楚。": "Two marks on the same day. Repeated attention in a short window usually means this hasn't been fully thought through yet.",
    "相隔": "A gap of ",
    " 天。跨时间的重复比同一天更值得看——它说明这个点一直在影响你。": " days. Repetition across time matters more than same-day — it means this point keeps affecting you.",
    "这个点": "this point",
    "两处都出现「": "Both mention \"",
    "」。如果它成立，会给你的判断加一条什么约束？": "\". If it holds, what constraint would it add to your judgment?",
    "旧的那次你更看重": "Last time you weighed the ",
    "代价": "cost",
    "收益": "gain",
    "，现在反过来。是语境变了，还是评价标准变了？": " more; now it's reversed. Did the context change, or your criteria?",
    "把这两句并排放，哪一句在时间上更早成立？另一句是加强，还是修正？": "Side by side, which one holds up earlier in time? Is the other a reinforcement or a correction?",
    "这条线还缺哪一环，才能从「注意到」变成「可以据以行动」？": "What link is still missing to turn \"noticed\" into \"actionable\"?",

    /* ---- 对照图 / 对照面板 ---- */
    "现在 · ": "Now · ",
    "比对": "Compare",
    "关系：": "Relation: ",
    "共同词 ": "Shared terms ",
    "现在": "Now",
    "那时": "Then",
    "无重叠": "no overlap",
    "← 回库": "← Back to library",
    "对照": "Compare",
    "本地规则比对": "Local rule-based comparison",
    "上下": "Stack",
    "左右": "Side-by-side",
    "我当时的批注": "My note then",
    "左边是两处原文，右边是规则算出来的关系。关系只是入口，判断还得你来下。": "Left: the two passages. Right: the rule-computed relation. The relation is only an entry point — the judgment is yours.",
    "比对结果": "Comparison result",
    "词面重叠 + 立场词 · 非大模型": "Lexical overlap + stance words · not an LLM",
    "三个追问": "Three follow-ups",
    "就现在这句：": "On this sentence: ",
    "重点": "Key point",
    "写一句批注，会连同这条出处（": "Write a note; it'll be saved with this source (",
    "）一起存进标注库": ") into the annotation library",
    "存为标注 · 带出处": "Save as annotation · with source",
    "AI 深析": "AI deep analysis",
    "页面不能直接调模型，所以这一步交给你手上的 AI": "The page can't call a model directly, so this step goes to your AI",
    "把 AI 的回复粘回这里，会存档到这条对照记录": "Paste the AI's reply here to archive it with this comparison",
    "已有存档": "Saved",
    "还没有存过": "Not saved yet",
    "复制提示词": "Copy prompt",
    "存 AI 结论": "Save AI conclusion",
    "先把 AI 的回复粘进来": "Paste the AI's reply first",
    "AI 结论已存档": "AI conclusion saved",
    "先在正文里选中一句话": "Select a sentence in the article first",
    "批注已保存 · 带出处": "Note saved · with source",
    "已划线 · 带出处": "Highlighted · with source",
    "这一段不在这篇里": "This passage isn't in this document",
    "已在新标签打开出处": "Opened the source in a new tab",

    /* ---- 帮助浮层 / 导航 / 文件 ---- */
    "怎么读": "How to read",
    "中间是": "The middle is the ",
    "原文全文": "full text",
    "；选中任何一句，右侧跳到对应分析。": "; select any sentence to jump to its analysis on the right.",
    "划线后按": "After highlighting, press ",
    "存批注。": " to save a note.",
    "选中后点": "After selecting, click ",
    "回查": "Recall",
    "（": " (",
    "）：抽屉顶上是": "): the drawer top is the ",
    "，点": ", tap ",
    "筛同类标注，也能「按关键词」分组看。": " to filter similar annotations, or group by keyword.",
    "成稿点": "When ready, click ",
    "导出": "Export",
    "）：md / docx / pdf / png / xlsx / xmind。": "): md / docx / pdf / png / xlsx / xmind.",
    "本节图 ↑": "Figures in this section ↑",
    "正文": "Body",
    "这个文件里没读到正文": "No text found in this file",
    "本地文件 · ": "Local file · ",
    "已打开": "Opened ",
    "未命名 · ": "Untitled · ",
    "复制失败，手动选一下吧": "Copy failed — select it manually",
    "左栏可跳章；": "Jump sections from the left; ",

    /* ---- 回查分组 chips ---- */
    "按时间": "By time",
    "分组": "Group",
    "不分组": "No grouping",
    "按文档": "By document",
    "按作者·机构": "By author · org",
    "按关键词": "By keyword",

    /* ---- 页面标题 ---- */
    "伴读：原文 · 逐段分析 · 跨篇回查": "Readbuddy · Full text · Paragraph analysis · Cross-article recall",
    "研读台：原文 · 逐段分析 · 跨篇回查": "Study Desk · Full text · Paragraph analysis · Cross-article recall",

    /* ---- 导出 md（右栏按钮生成的内容标签） ---- */
    "研读摘要": "Reading summary",
    "基于我在《": "Based on my annotations on \"",
    "》上的标注自动整理（": "\", auto-compiled (",
    " 条，其中批注 ": " items, ",
    "我的标注 · ": "My notes · ",
    "标注": "Notes",
    "对照出处：": "Compared source: ",

    /* ---- 脑图关系 toast / 对照图 ---- */
    "关系已设为「": "Relation set to \"",
    "」": "\"",
    "现在这句与过去那条标注的对照": "This sentence vs. that past annotation",
    "）": ")",

    /* ---- 复制给 AI 的对照提示词 ---- */
    "我在读《": "I'm reading \"",
    "》，需要你做一次跨时间对照。": "\" and need a cross-time comparison.",
    "【现在这句】": "[This sentence] ",
    "【我以前划过的】": "[What I highlighted before] ",
    "我当时的批注：": "My note then: ",
    "【请这样做】": "[Please do this]",
    "1. 一句话判断：这两处是互补、修正，还是互相矛盾；": "1. Judge in one sentence: are these complementary, corrective, or contradictory;",
    "2. 指出支撑判断的具体词句，不要泛泛而谈；": "2. Point to the specific wording that supports your judgment — no generalities;",
    "3. 给一个我能立刻检验的下一步（读哪一节、找哪个反例、算哪个数）；": "3. Give me a next step I can verify immediately (which section to read, which counterexample, which number);",
    "4. 指出一处我没看到的盲点；": "4. Point out one blind spot I missed;",
    "5. 中文，400 字内，不要复述原文。": "5. In English, under 400 words, don't restate the source.",

    /* ---- 链接模式提示词 ---- */
    "用研读台读这篇文章": "Read this article with the Study Desk",
    "请生成三栏研读台页面：左目录 / 中原文全文 / 右你的逐段分析与图示；支持划线批注、回查历史标注；读完后把标注汇总成图文摘要。": "Please generate a three-column Study Desk page: outline on the left / full text in the middle / your paragraph analysis with diagrams on the right; support highlighting and notes, recall of past annotations; compile notes into an illustrated summary when done.",
    "生成后把页面导入资料库。": "Import the page into the Library when done.",

    /* ---- 导出文件结构标签 ---- */
    "我在这一节的标注": "My annotations in this section",
    "对照：": "Compared: ",
    "由「Super-agent 研读台」导出": "Exported from Super-agent Study Desk",
    "关联文档": "Source doc",
    "这张图没画出来，换 PDF 试试": "Couldn't render the image — try PDF instead",
    "已导出 PNG": "Exported PNG",
    "已导出 Markdown": "Exported Markdown",
    "已导出 Word": "Exported Word",
    "已导出 TXT": "Exported TXT",
    "已导出 XMind": "Exported XMind",
    "已导出 Excel": "Exported Excel",
    "已导出 CSV": "Exported CSV",
    "已导出 JSON 备份": "Exported JSON backup",
    "在打印对话框里选「存储为 PDF」": "Choose \"Save as PDF\" in the print dialog",
    "我的标注（": "My notes (",

    /* ---- 工作台打开 / 回退 ---- */
    "已打开「": "Opened \"",
    "已切回原文": "Back to the original article",
    "这篇正文没留下来，重新打开一次文件吧": "The text wasn't saved — reopen the file",
    "已带入当前文章，划线就能批注": "Imported into the current article — highlight to annotate",
    "正在抓取并打开…": "Fetching and opening…",
    "未命名文档": "Untitled document",
    "网页文章": "Web article",
    "约": "~",

    /* ---- 采集箱 ---- */
    "未命名网页": "Untitled webpage",
    "点击导入为研读文档": "Click to import as a study document",
    "采集自：": "Captured from: ",

    /* ---- AI 分析错误 / 标签 ---- */
    "｜提示：这个 API Key 无效，请到平台控制台检查或重新生成": " | Tip: this API key is invalid — check or regenerate it in the platform console",
    "｜提示：账户余额可能不足，请充值后再试": " | Tip: the account may be out of balance — top up and retry",
    "｜提示：请求太频繁或额度超限，稍后再试": " | Tip: requests too frequent or quota exceeded — retry later",
    "模型返回为空": "The model returned empty",
    "核心观点": "Key insight",
    "关键细节": "Key details",
    "重点提示": "Important note",
    "图示": "Diagram",
    "值得注意": "Worth noting",
    "结论": "Conclusion",
    "注意": "Note",
    "未命名": "Untitled",

    /* ---- 导出文件（docx/xlsx/xmind/png） ---- */
    "导出于 ": "Exported on ",
    "　·　由「Super-agent 研读台」生成": " · generated by Super-agent Study Desk",
    "我在这一节的标注（": "My annotations in this section (",
    "段": "paragraphs",
    "标注导图": "Annotations mind map",
    "章": "chapters",
    "标注分布 · 在哪些节停下来过": "Annotation spread · where you stopped",
    "我划过的重点": "My highlighted key points",
    "还没有标注。先读，再划。": "No annotations yet. Read first, then highlight.",
    "由我的标注自动生成": "auto-generated from my annotations",
    "研读台": "Study Desk",
    "文章标题：《": "Article title: \"",
    "》": "\"",

    /* ---- 顶栏/侧栏 tooltip / aria ---- */
    "跟随模式：滚动正文时右侧分析自动跟随当前段落": "Follow: the right analysis auto-follows the current paragraph as you scroll",
    "导出 / 下载（⌘E）": "Export / Download (⌘E)",
    "模型配置：选模型 / 登录方式": "Model: choose a model / sign-in method",
    "切换语言": "Switch language",
    "#词": "#tag",

    /* ---- 新建弹窗说明 / AI 登录说明 ---- */
    "粘贴文章全文 → 立即能划线、批注、回查、导出。": "Paste the full text → highlight, note, recall, and export right away.",
    "或者只放一个链接 → 我帮你生成带 AI 逐段分析的精读台。": "Or just drop a link → I'll generate a Study Desk with AI paragraph analysis.",
    "粘贴文章全文 → 立即能划线、批注、回查、导出。\n\n或者只放一个链接 → 我帮你生成带 AI 逐段分析的精读台。": "Paste the full text → highlight, note, recall, and export right away.\n\nOr just drop a link → I'll generate a Study Desk with AI paragraph analysis.",
    "这是一个链接。": "This is a link.",
    "本地研读台不联网抓网页。带 AI 逐段分析 + 图示的精读台，需要 WorkBuddy 读一遍才能生成——点下面按钮，会复制好一段话，你切到 WorkBuddy 对话框粘贴发送就行。": "A local Study Desk doesn't fetch web pages. A Study Desk with AI paragraph analysis + diagrams needs WorkBuddy to read it once — click the button below to copy a message, then paste it into the WorkBuddy chat.",
    "✅ 已复制。切到": "✅ Copied. Switch to ",
    "，粘贴发送，我读完就帮你生成精读台并导回。": ", paste and send — I'll generate the Study Desk and import it back.",
    "以": "Lines starting with ",
    "开头的行会变成章节（进左侧目录），其余非空行按段落切。": " become sections (into the outline); other non-empty lines become paragraphs.",
    "账号登录需要所选提供商支持 OAuth 授权。目前 DeepSeek / OpenAI / 智谱 / 通义 / Kimi 的 API 访问均以": "Account login requires OAuth support from the provider. Currently DeepSeek / OpenAI / Zhipu / Qwen / Kimi all use ",
    "为主，暂未对第三方扩展开放账号授权；「账号登录」会在后续按需接入。现在请先用": " for API access and haven't opened account authorization to third-party extensions; \"Account login\" will be added later. For now, use ",
    "（各平台控制台免费创建，几块钱就能用很久）。": " (free to create in each platform's console, lasts a long time on a few dollars).",

    /* ---- 摘要 SVG aria-label ---- */
    "按章节的标注分布": "Annotation distribution by section",
    "机制链：按标注顺序串起的关注点": "Mechanism chain: focus points strung in annotation order",
    "取舍天平：标注被自动分成收益与代价两栏": "Trade-off scale: annotations split into gain and cost columns",
    "数据摘录": "Data excerpts"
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
    root.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      el.setAttribute("aria-label", window.t(el.getAttribute("data-i18n-aria")));
    });
  };
})();
