# AI Prompt

> 轻量、开源、本地优先的 **AI Prompt & 上下文管理桌面工作台**（Tauri v2 + React + TypeScript + Tailwind CSS）。

## 核心特性

- **极速 Spotlight 启动器**：桌面端支持全局快捷键（默认 `Alt + Space`，可在设置中自定义）秒开悬浮窗，回车自动填入变量并直接粘贴到当前光标所在窗口（Cursor / VSCode / 浏览器等）。
- **智能动态变量引擎**：告别静态文本复制粘贴，呼出时自动捕获剪贴板：
  - `{{clipboard}}` — 自动读取系统剪贴板内容
  - `{{lang:TypeScript|Python|Go}}` — 交互式下拉/点选选项
  - `{{context:multiline}}` — 多行文本输入框
  - `{{role=架构师}}` — 带默认值的单行变量
- **纯本地 Markdown + Git 同步**：拒绝数据黑盒，每条 Prompt 均导出为标准 `YAML Frontmatter + Markdown` 文件，支持本地版本快照、行级 Diff 对比回滚与一键 Git 提交同步。
- **精选模板包 & 后台托盘**：内置开发者与写作模板包一键导入；关闭主窗口自动最小化到系统托盘后台常驻。

## 本地开发与打包

### 1. 前端预览（浏览器模式）

```bash
pnpm install
pnpm test
pnpm dev
```

访问 `http://localhost:5173/`（或 `http://localhost:5173/?mode=spotlight` 预览悬浮窗模式），按 `Ctrl + K` 可呼出 Spotlight。

### 2. 原生桌面端运行（Tauri v2）

Windows 需安装 Rust 工具链与 Visual Studio C++ Build Tools（包含 `VCTools`）：

```bash
pnpm tauri dev
# 打包桌面安装包
pnpm tauri build
```

## 赞助与开源协议

如果这个小工具对你的日常 AI 工作流有帮助，欢迎点个 **Star** 或请作者喝杯咖啡：

- **爱发电**：https://ifdian.net/a/Olivia404
- **微信赞赏码**：点击软件左下角「请作者喝杯咖啡」查看二维码（`public/sponsors/wechat.jpg`）

本项目基于 [MIT License](./LICENSE) 开源。
