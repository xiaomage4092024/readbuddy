# 伴读 · App Store 上架指南

> 本文件包含上架所需的全部文案（可直接复制）和操作步骤。工程配置、图标、签名已完成，剩下的是账号操作。

---

## 一、App 基本信息（已配置到工程，无需修改）

| 项目           | 值                                          |
| ------------ | ------------------------------------------ |
| App 名称       | 伴读·Readbuddy                                |
| Bundle ID    | `com.bandu.reader`                         |
| 扩展 Bundle ID | `com.bandu.reader.Extension`               |
| 签名 Team ID   | `MHBKVQF9DB`（Apple Development）            |
| 主分类          | 生产力 / 效率（public.app-category.productivity） |
| 版权           | © 2026 伴读                                  |
| 版本号          | 1.0.0（MARKETING_VERSION 1.0 / BUILD 1）     |
| 最低系统         | macOS 13.0                                 |
| App 图标       | 已生成「书 + AI 星光」图形化图标，全套尺寸 + 1024px 无透明      |

---

## 二、App Store Connect 元数据（直接复制填写）

### 名称（Name）

```
伴读
```

### 副标题（Subtitle，≤30 字）

```
边读边标注的深度研读台
```

### 描述（Description）

```
伴读是一款把网页文章迁移到「AI辅助阅读工作台」的浏览器扩展。打开任意文章一键抓取正文，自动生成目录与章节；右侧 AI 逐段解读，帮你真正读懂、读透。

· 三栏研读：左侧目录、中间原文、右侧分析，边读边对照
· 划线批注：选中文字即可高亮、提炼主题、取词翻译，标注自动汇总
· 脑图梳理：把标注组织成逻辑图，一眼看清文章结构
· 接入大模型：DeepSeek / OpenAI / 智谱 / 通义 / Kimi，用自己的 API Key
· 一键导出：Word / Markdown / Excel / XMind / PNG，深度阅读有沉淀

所有数据保存在本机，不上传、不追踪。适合学生、研究者、产品与内容从业者做深度阅读。
```

### 关键词（Keywords，逗号分隔，≤100 字符）

```
研读,标注,批注,划词,笔记,脑图,阅读,AI,导出,思维导图,study,highlight,reader,mindmap
```

### 英文名称（English Name）

```
Readbuddy: AI Reading Companion
```

### 英文副标题（English Subtitle，≤30 字符）

```
Highlight, annotate & AI-read any webpage
```

### 英文描述（English Description）

```
Readbuddy turns any webpage into a study workspace. Grab the article in one click, get an auto-generated outline, and read it side-by-side with AI-powered, paragraph-by-paragraph explanations.

· Three-pane reading: outline on the left, original text in the center, AI analysis on the right
· Highlight & annotate: select any text to highlight, tag as a topic, or look up words — annotations auto-collect
· Mind-map your notes: organize highlights into a logic map to see the article's structure at a glance
· Bring your own AI: DeepSeek / OpenAI / Zhipu / Qwen / Kimi, using your own API key
· One-click export: Word / Markdown / Excel / XMind / PNG

All data stays on your device — no uploads, no tracking. Built for students, researchers, and content professionals doing deep reading.
```

### 英文关键词（English Keywords，≤100 字符）

```
reading,annotation,highlight,note,mindmap,AI,study,reader,research
```

### 支持网址（Support URL，可选，可先留空或填 GitHub 仓库地址）

### 隐私政策网址（Privacy Policy URL，必填）

```
https://xiaomage4092024.github.io/readbuddy/privacy.html
```

> ✅ 已发布（GitHub 仓库：https://github.com/xiaomage4092024/readbuddy ，Pages 已启用）。

---

## 三、隐私政策全文（发布用，含 HTML 版）

### 纯文本版（可放网页）

**伴读 隐私政策**

生效日期：2026 年 11 月 15 日

伴读（以下简称「本应用」）是一款浏览器扩展，帮助你在阅读网页文章时做标注、批注和 AI 解读。我们非常重视你的隐私。

**一、我们收集什么**

我们不收集任何个人信息。本应用没有服务器，不注册账号，不采集你的阅读内容、浏览记录或任何使用数据，也不包含广告或第三方追踪。

**二、数据存储在哪里**

你创建的所有标注、笔记、标签，以及你自行填写的 API Key，都只保存在你本机浏览器的本地存储（localStorage）中，不会上传到任何服务器，也无法被我们访问。

**三、AI 功能如何使用数据**

当你使用「AI 伴读」功能时，选中的文本会发送到你自行配置的第三方 AI 服务商（如 DeepSeek、OpenAI、智谱、通义、Kimi）进行处理。这些请求由你配置的 API Key 直接发起，我们不经手、不转发、不存储这些请求内容。相关数据如何处理，请参考各服务商自身的隐私政策。

**四、数据删除**

卸载扩展或清除浏览器数据，即可删除全部本地存储内容。

**五、联系我们**

如对本隐私政策有任何疑问，请联系：<xiaomage409@126.com>

---

### HTML 版（发布到 GitHub Pages 用，另存为 `privacy.html`）

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>伴读 · 隐私政策</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Helvetica Neue",sans-serif;max-width:720px;margin:40px auto;padding:0 24px;line-height:1.8;color:#1a1a1a}
h1{font-size:26px}h2{font-size:18px;margin-top:28px}p{margin:12px 0}
</style>
</head>
<body>
<h1>伴读 · 隐私政策</h1>
<p>生效日期：2026 年 11 月 15 日</p>
<p>伴读（以下简称「本应用」）是一款浏览器扩展，帮助你在阅读网页文章时做标注、批注和 AI 解读。我们非常重视你的隐私。</p>

<h2>一、我们收集什么</h2>
<p>我们不收集任何个人信息。本应用没有服务器，不注册账号，不采集你的阅读内容、浏览记录或任何使用数据，也不包含广告或第三方追踪。</p>

<h2>二、数据存储在哪里</h2>
<p>你创建的所有标注、笔记、标签，以及你自行填写的 API Key，都只保存在你本机浏览器的本地存储（localStorage）中，不会上传到任何服务器，也无法被我们访问。</p>

<h2>三、AI 功能如何使用数据</h2>
<p>当你使用「AI 伴读」功能时，选中的文本会发送到你自行配置的第三方 AI 服务商（如 DeepSeek、OpenAI、智谱、通义、Kimi）进行处理。这些请求由你配置的 API Key 直接发起，我们不经手、不转发、不存储这些请求内容。相关数据如何处理，请参考各服务商自身的隐私政策。</p>

<h2>四、数据删除</h2>
<p>卸载扩展或清除浏览器数据，即可删除全部本地存储内容。</p>

<h2>五、联系我们</h2>
<p>如对本隐私政策有任何疑问，请联系：xiaomage409@126.com</p>
</body>
</html>
```

---

## 四、隐私政策 URL 发布方案（用 GitHub Pages，免费）

1. 登录 GitHub，新建一个公开仓库，例如 `readbuddy`；
2. 把上面的 `privacy.html` 上传到仓库根目录；
3. 进入仓库 **Settings → Pages**，在「Build and deployment」里 Source 选 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`，保存；
4. 等待 1–2 分钟，隐私政策地址即为：`https://<你的用户名>.github.io/readbuddy/privacy.html`；
5. 把这个 URL 填到 App Store Connect 的「隐私政策网址」。

---

## 五、Xcode 归档与上传步骤

1. 用 Xcode 打开 `SuperAgentStudy.xcodeproj`；
2. 顶部 Scheme 选 **SuperAgentStudy**，设备选 **Any Mac (Apple Silicon / Intel)**；
3. 菜单 **Product → Archive**（或 `xcodebuild archive`）；
4. 归档完成后会自动打开 **Organizer**，找到刚才的归档；
5. 点 **Distribute App → App Store Connect → Upload**；
6. Xcode 会自动用你的 Apple 账号签名（Team `MHBKVQF9DB`），生成分发证书并上传；
7. 上传成功后，构建会出现在 App Store Connect 的「TestFlight / App Store」里，状态为「处理中」，几分钟后变为可用。

> 注：首次上传前，Xcode 可能提示「没有 Apple Distribution 证书」，让它自动创建即可；个人开发者账号支持 Mac App 上架。

---

## 六、App Store Connect 提交流程

1. 登录 <https://appstoreconnect.apple.com> ；
2. **我的 App → ＋ → 新建 App**：
   - 平台：macOS；
   - 名称：伴读；
   - 主语言：简体中文；
   - Bundle ID：选择 `com.bandu.reader`（若下拉里没有，先到开发者后台 **Certificates, Identifiers & Profiles → Identifiers** 注册一个 App ID `com.bandu.reader`）；
   - SKU：填 `bandu-reader` 即可；
3. 进入 App 详情，逐项填写：
   - 名称 / 副标题 / 描述 / 关键词（用「第二节」文案）；
   - 隐私政策网址（第四节生成的 URL）；
   - 分类：生产力；
   - 年龄分级：填写问卷（本应用无广告、无用户生成内容，通常为 4+）；
   - 版本 1.0.0 的「App 信息」：上传 Mac App 截图（1280×800、1440×900、2560×1600 等尺寸，至少 1–3 张）；
4. 在「构建」栏选择刚上传的构建版本；
5. 点「提交审核」；
6. 等待审核（通常 1–3 个工作日），审核通过即上架。

---

## 七、上架检查清单

- [ ] 工程 Bundle ID = `com.bandu.reader` ✅（已改）
- [ ] 签名 Team = `MHBKVQF9DB` ✅（已配）
- [ ] App 名称 = 伴读 ✅（已改）
- [ ] 图标 = 书 + AI 星光，1024px 无透明 ✅（已生成）
- [ ] 扩展 Bundle ID 一致 = `com.bandu.reader.Extension` ✅（已改，含 ViewController.swift）
- [ ] 分类 / 版权 ✅（已配）
- [ ] 隐私政策 URL ✅（已发布 https://xiaomage4092024.github.io/readbuddy/privacy.html）
- [ ] App Store Connect 创建 App 记录 ✅（Xcode 上传时已自动创建，名称「伴读·Readbuddy」）
- [ ] Xcode 归档上传 ✅（2026-11-16 已 Upload 成功）
- [ ] 截图（待准备，可先在 Mac 上运行扩展后截取）
- [ ] 提交审核（待操作）
