import type { PromptItem } from '../types/prompt';

const now = '2026-12-01T12:00:00.000Z';

const REFACTOR_CONTENT = `请作为资深 {{lang:TypeScript|Python|Go|Rust|Java}} 架构师，帮我重构下面这段代码。

优化目标：
1. 风格偏向：**{{style:简洁可读|高性能低开销|函数式纯函数}}**
2. 消除重复逻辑，提取清晰的小函数，完善边界情况与错误处理
3. 保留原有公共接口签名与核心行为

待重构代码：
\`\`\`
{{clipboard}}
\`\`\`

请直接给出重构后的完整代码，并用简短要点说明关键改动与原因。`;

const COMMIT_CONTENT = `请根据以下变更内容，生成符合 Conventional Commits 规范的 Git Commit Message（{{lang:中文|English}}）。

要求：
- 格式：\`{{type:feat|fix|refactor|perf|docs|chore}}({{scope=core}}): <简短摘要>\`
- 摘要不超过 50 字，动词开头
- 如有必要，空一行后附带 2~4 条简洁的 bullet points 说明核心修改点

变更内容 / Diff：
\`\`\`diff
{{clipboard}}
\`\`\``;

const DEBUG_CONTENT = `我在 **{{env:Node.js / TypeScript|Rust / Tauri|React / Vite|Docker / Linux}}** 环境中遇到了以下报错。请帮我：
1. 用一句话解释最可能的根本原因
2. 给出 1~2 个最直接的修复方案及命令/代码
3. 如果信息不足，指出我下一步应该检查哪个文件或日志

报错堆栈 / 日志：
\`\`\`
{{clipboard}}
\`\`\``;

const REPORT_CONTENT = `请帮我把下面零散的工作记录整理成一份 **{{tone:专业精炼（向领导汇报）|结构化团队同步|量化成果复盘}}** 风格的汇报。

要求：
- 按「核心进展 / 遇到问题与解决 / 下步计划」分模块输出
- 突出结果、交付物与效率提升，去掉口水话

原始记录：
{{clipboard}}`;

const TRANSLATE_CONTENT = `请将以下内容翻译为地道自然的 **{{target:英文|简体中文|日文}}**，语气风格为 **{{register:专业书面|简洁友好（GitHub Issue / PR）|商务礼貌邮件}}**。

注意：
- 专有名词、代码标识符和 Markdown 格式请原样保留
- 如有歧义表达，在末尾附注说明

原文：
{{clipboard}}`;

const ARCH_CONTENT = `你是一位务实的首席技术顾问。请针对以下产品/系统需求进行方案评审（目标规模：**{{scale:个人开源项目 / MVP|中小团队生产环境|高并发分布式系统}}**）。

需求背景与约束：
{{requirement:multiline}}

请按以下结构输出：
1. **核心架构选型建议**（说明为什么选它，而不是更重/更轻的方案）
2. **潜在性能与安全风险点**
3. **两周内可落地的 MVP 拆解清单**`;

export const DEFAULT_PROMPTS: PromptItem[] = [
  {
    id: 'code-refactor-pro',
    title: '代码重构与性能优化',
    description: '自动读取剪贴板代码，按指定语言与风格进行高可读性重构',
    category: '编程开发',
    tags: ['代码', '重构', 'clipboard'],
    isPinned: true,
    usageCount: 18,
    createdAt: now,
    updatedAt: now,
    content: REFACTOR_CONTENT,
    versions: [
      {
        id: 'v1-refactor',
        timestamp: now,
        content: REFACTOR_CONTENT,
        note: '初始内置模板',
      },
    ],
  },
  {
    id: 'git-commit-gen',
    title: 'Git Commit 规范生成',
    description: '根据剪贴板中的 git diff 自动生成 Conventional Commits 提交信息',
    category: '编程开发',
    tags: ['Git', 'Commit', 'clipboard'],
    isPinned: true,
    usageCount: 14,
    createdAt: now,
    updatedAt: now,
    content: COMMIT_CONTENT,
    versions: [
      {
        id: 'v1-commit',
        timestamp: now,
        content: COMMIT_CONTENT,
        note: '初始内置模板',
      },
    ],
  },
  {
    id: 'debug-error-trace',
    title: '报错堆栈精准排查',
    description: '结合运行环境与剪贴板报错日志，定位根因并给出修复步骤',
    category: '编程开发',
    tags: ['Debug', '排错', 'clipboard'],
    isPinned: false,
    usageCount: 9,
    createdAt: now,
    updatedAt: now,
    content: DEBUG_CONTENT,
    versions: [
      {
        id: 'v1-debug',
        timestamp: now,
        content: DEBUG_CONTENT,
        note: '初始内置模板',
      },
    ],
  },
  {
    id: 'weekly-report-polish',
    title: '工作周报 / 日报润色',
    description: '把零散的流水账整理成结果导向的专业汇报',
    category: '办公写作',
    tags: ['汇报', '润色', 'clipboard'],
    isPinned: false,
    usageCount: 7,
    createdAt: now,
    updatedAt: now,
    content: REPORT_CONTENT,
    versions: [
      {
        id: 'v1-report',
        timestamp: now,
        content: REPORT_CONTENT,
        note: '初始内置模板',
      },
    ],
  },
  {
    id: 'bilingual-translate',
    title: '技术文档 / 邮件地道翻译',
    description: '保留专业术语与语境的自然翻译，支持多语言切换',
    category: '翻译沟通',
    tags: ['翻译', '邮件', 'clipboard'],
    isPinned: false,
    usageCount: 11,
    createdAt: now,
    updatedAt: now,
    content: TRANSLATE_CONTENT,
    versions: [
      {
        id: 'v1-translate',
        timestamp: now,
        content: TRANSLATE_CONTENT,
        note: '初始内置模板',
      },
    ],
  },
  {
    id: 'arch-review-advisor',
    title: '技术方案与架构评审',
    description: '输入需求背景，输出架构选型、风险评估与 MVP 落地路线',
    category: '架构思考',
    tags: ['架构', 'MVP', '设计'],
    isPinned: false,
    usageCount: 5,
    createdAt: now,
    updatedAt: now,
    content: ARCH_CONTENT,
    versions: [
      {
        id: 'v1-arch',
        timestamp: now,
        content: ARCH_CONTENT,
        note: '初始内置模板',
      },
    ],
  },
];
