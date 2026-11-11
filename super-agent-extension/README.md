# Super-agent 研读台（浏览器扩展）

一个「边读边标注」的深度研读工作台，最初是单页应用，现已改造成 **Chrome / Safari 通用 WebExtension**，目标是上架 **App Store**（Safari 扩展）。

## 功能

- 三栏研读：左导航 / 中原文全文 / 右 AI 逐段分析（图示 + 梳理 + 解读）
- 选中任意一句，右侧联动跳到对应分析，像两人同读一段面对面交流
- 划线 / 高亮 / 批注，读完后自动汇总成「摘要」（图示 + 文字）
- 跨篇回查：抽屉式回查历史标注，关键词索引定位，选中内容与历史标注自动对照
- 工作台：多篇资料导航、新建 / 打开 / 导出
- 导出：Word / Markdown / PDF / TXT / PNG / XMind / Excel / CSV / JSON
- **扩展新增**：在任意网页选中文字 → 右键「送入研读台标注」，采集到左侧「网页采集箱」，一键导入为研读文档

## 目录结构

```
super-agent-extension/          # 扩展源码（Chrome / Safari 共用）
├── manifest.json               # MV3 清单
├── background.js               # 后台：点击图标打开研读台 + 右键采集
├── study.html                  # 研读台主页面
├── study.css                   # 样式（已外置，满足扩展 CSP）
├── study.js                    # 逻辑（数据 + 标注引擎 + 导出）
├── icon.svg                    # 图标源文件
└── icons/                      # 生成的 PNG 图标（16/32/48/128）

super-agent-safari/             # Safari 打包生成的 Xcode 工程（由命令生成）
```

## 在 Chrome 中加载（开发 / 个人使用）

1. 打开 `chrome://extensions`
2. 右上角开启「开发者模式」
3. 点「加载已解压的扩展程序」，选择 `super-agent-extension/` 目录
4. 工具栏点击「研读台」图标即可打开

> 数据保存在浏览器扩展的本地存储中，卸载扩展会丢失，导出 JSON 可备份。

## 在 Safari 中开发测试（免上架）

1. Safari → 设置 → 高级 → 勾选「在菜单栏中显示“开发”菜单」（Safari 17+ 勾选「显示 Web 开发者功能」）
2. 设置 → 开发者 → 勾选「允许未签名的扩展」
3. 用 Xcode 打开 `super-agent-safari/SuperAgentStudy.xcodeproj`，Run 即可把扩展装进 Safari

> 「允许未签名的扩展」在退出 Safari 后会重置，下次需重新勾选。

## 上架 App Store（最终目标）

### 一次性准备

1. **替换 Bundle Identifier**：把工程里 `com.superagentstudy.extension` 换成你自己的（如 `com.yourname.superagentstudy`）
2. **配置签名**：Xcode → Signing & Capabilities，选择你的 **Apple Developer 个人账号**，勾选「自动管理签名」
3. **完善 App 外壳**：`ViewController.swift` 里给这个「载体 App」加一句引导文案（告诉用户在 Safari 设置里启用扩展）
4. **准备图标**：App Store 需要 512×512 及 1024×1024 的 App 图标（扩展自身图标已提供）
5. **准备上架素材**：应用描述、至少一张扩展运行截图、隐私政策链接、支持网址

### 打包与提交

```
# 重新生成 / 刷新 Safari 工程（改了扩展源码后）
xcrun safari-web-extension-packager super-agent-extension \
  --project-location super-agent-safari \
  --app-name "SuperAgentStudy" \
  --bundle-identifier "com.yourname.superagentstudy" \
  --macos-only --copy-resources --swift
```

然后在 Xcode 中：`Product → Archive` → `Distribute App → App Store Connect` → 上传后在 App Store Connect 里提交审核。

### 审核要点

- 扩展只申请了 `storage`、`activeTab`、`contextMenus` 三个权限，不读取任意网站数据，审核风险低
- 若以后要支持 iPhone / iPad 的 Safari，需要把 `background.service_worker` 改为非持久后台脚本并重打包（当前为 macOS-only）

## 数据存储说明

- 标注、本地文档保存在扩展页面的 `localStorage` 中
- 网页采集内容保存在 `chrome.storage.local`
- Chrome 与 Safari 的扩展数据**互不共享**，可用「导出 JSON」做迁移备份

## 打包注意事项

- 改完 `super-agent-extension/` 里的文件后，Chrome 需在扩展页点「刷新」；Safari 需重新运行上面那条 `xcrun` 命令
- `super-agent-safari/` 是生成物，`.gitignore` 已忽略其中 Xcode 的构建与用户数据，但 `project.pbxproj` 建议保留在仓库中
