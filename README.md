# 伴读 · Readbuddy

边读边标注的深度研读台 —— 一个本地优先的浏览器扩展，帮你把任意网页文章变成可研读、可标注、可整理、可导出的深度阅读空间。

## 特性

- **抓取正文**：一键抓取任意网页 / 微信文章，自动提取标题、目录与正文（本地解析，支持 Word / PDF 导入）。
- **三栏研读**：左侧目录、中间正文、右侧 AI 分析，边读边记。
- **标注系统**：主题标注（紫色系）、高亮（黄色）、批注，按文档隔离存储。
- **思维导图**：多层主题树，拖拽排序 / 调层级，概要花括号、外框，主题按层级着色。
- **整理空间**：富文本编辑器 + AI 一键整理 + AI 助手对话抽屉，直接改内容可撤销。
- **多格式导出**：Markdown / Word / PDF / Excel / XMind / 卡片。
- **阅读统计**：字数、已读进度、标注统计、本周阅读时长。

## 数据与隐私

标注、笔记和阅读资料默认保存在本机浏览器，无需注册。选择使用 AI 功能并确认后，对应内容会直接发给你选择的服务商，不经过 Readbuddy 自营服务器。打开第三方文档、图片或加载字体时，浏览器也可能与相应网站通信。

- [隐私政策](https://xiaomage4092024.github.io/readbuddy/privacy.html)

## 目录结构

```
super-agent-extension/   Chrome MV3 扩展
super-agent-safari/      Safari Xcode 工程（App 名「伴读·Readbuddy」）
privacy.html             隐私政策（GitHub Pages）
```

## 技术栈

- Chrome Extension Manifest V3
- Safari Web Extension（Xcode 工程）
- 原生 HTML / CSS / JS，无构建依赖，数据本地存储
