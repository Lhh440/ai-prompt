import React, { useEffect } from 'react';
import { Check, PackagePlus, Sparkles, X } from 'lucide-react';
import type { PromptItem } from '../types/prompt';

interface CommunityPack {
  id: string;
  name: string;
  description: string;
  badge: string;
  prompts: Omit<PromptItem, 'createdAt' | 'updatedAt' | 'versions' | 'usageCount'>[];
}

const COMMUNITY_PACKS: CommunityPack[] = [
  {
    id: 'pack-code-review',
    name: '工程效率与代码审查包',
    description: '包含 PR Review 清单、SQL 性能诊断、单元测试生成 3 个高实用模板',
    badge: '开发者精选',
    prompts: [
      {
        id: 'pack-pr-review',
        title: 'PR 严格代码审查官',
        description: '从正确性、安全漏洞、并发竞态与可维护性 4 个维度审查变更',
        category: '编程开发',
        tags: ['Review', '安全', 'clipboard'],
        isPinned: false,
        content: `请作为资深技术专家，对以下 {{lang:TypeScript|Rust|Go|Python}} 代码变更进行严格 Review。

重点检查：
1. 边界条件、空值处理与潜在 Bug
2. 安全隐患（注入、权限越界、敏感信息泄露）
3. 性能瓶颈与重复逻辑

代码内容：
\`\`\`
{{clipboard}}
\`\`\`

请按【严重问题 / 改进建议 / 亮点】分级输出，给出可直接落地的修改片段。`,
      },
      {
        id: 'pack-unit-test',
        title: '单元测试自动补全',
        description: '为剪贴板中的函数自动生成覆盖正常路径与异常边界的测试用例',
        category: '编程开发',
        tags: ['Test', 'Vitest', 'Jest'],
        isPinned: false,
        content: `请使用 **{{framework:Vitest|Jest|Pytest|Cargo Test}}** 为下面这段代码编写高覆盖率单元测试。

要求：
- 覆盖正常路径、空输入、极端边界值与异常抛出
- 尽量避免脆弱的 Mock，保持测试语义清晰

目标代码：
\`\`\`
{{clipboard}}
\`\`\``,
      },
      {
        id: 'pack-sql-optimize',
        title: 'SQL 性能诊断与索引优化',
        description: '分析慢查询 SQL 与表结构，输出索引建议及改写方案',
        category: '编程开发',
        tags: ['SQL', '性能', 'clipboard'],
        isPinned: false,
        content: `请作为资深 **{{db:MySQL 8|PostgreSQL|SQLite}}** 数据库工程师，诊断下面这条慢查询并给出索引和 SQL 改写建议。

请重点输出：
1. 当前写法的全表扫描 / 索引失效风险点
2. 推荐的联合索引设计（附 \`CREATE INDEX\` 语句）
3. 优化后的等价 SQL

待诊断 SQL / 表结构：
\`\`\`sql
{{clipboard}}
\`\`\``,
      },
    ],
  },
  {
    id: 'pack-content-creator',
    name: '技术写作与内容创作包',
    description: '适用于开源项目 README 润色、版本更新日志与社交媒体传播文案',
    badge: '开源推广',
    prompts: [
      {
        id: 'pack-release-notes',
        title: 'GitHub Release Notes 生成',
        description: '把零散 commit 记录整理为清晰吸睛的版本发布说明',
        category: '办公写作',
        tags: ['GitHub', 'Release', 'clipboard'],
        isPinned: false,
        content: `请根据以下开发记录，生成一份结构清晰、适合发在 GitHub Releases 与社交媒体的更新公告（版本号：**{{version=v0.2.0}}**，语言：**{{lang:中英双语|简体中文|English}}**）。

分栏要求：
- ✨ 新特性（Highlights）
- 🐛 问题修复（Bug Fixes）
- ⚡ 性能优化与改进（Improvements）

原始提交记录：
{{clipboard}}`,
      },
      {
        id: 'pack-social-post',
        title: '开源项目推广文案（即刻 / V2EX / 小红书）',
        description: '针对不同社区调性，把项目亮点转化为真实不油腻的分享帖',
        category: '办公写作',
        tags: ['推广', '开源', '文案'],
        isPinned: false,
        content: `我做了一个开源工具，请帮我撰写一篇发布在 **{{platform:V2EX 分享创造|GitHub / Hacker News|小红书|即刻}}** 的推荐帖。

产品核心亮点：
{{feature:multiline}}

要求：
- 语气真诚克制，切忌夸大营销词
- 先讲清楚解决什么日常痛点，再列 3 个差异化功能，最后礼貌邀请大家提建议和点 Star。`,
      },
    ],
  },
];

interface CommunityPacksModalProps {
  open: boolean;
  existingIds: Set<string>;
  onClose: () => void;
  onImportPack: (items: PromptItem[]) => void;
}

export const CommunityPacksModal: React.FC<CommunityPacksModalProps> = ({
  open,
  existingIds,
  onClose,
  onImportPack,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleImport = (pack: CommunityPack) => {
    const now = new Date().toISOString();
    const items: PromptItem[] = pack.prompts
      .filter((p) => !existingIds.has(p.id))
      .map((p) => ({
        ...p,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
        versions: [
          {
            id: crypto.randomUUID(),
            timestamp: now,
            content: p.content,
            note: `来自模板包：${pack.name}`,
          },
        ],
      }));
    if (items.length > 0) {
      onImportPack(items);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-100">社区精选 Prompt 模板包</h3>
              <p className="text-xs text-zinc-400">一键导入高频工作流模板，可随时修改或导出</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {COMMUNITY_PACKS.map((pack) => {
            const remaining = pack.prompts.filter((p) => !existingIds.has(p.id)).length;
            const imported = remaining === 0;
            return (
              <div
                key={pack.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-100">{pack.name}</span>
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-300">
                      {pack.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{pack.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pack.prompts.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 rounded bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        <Sparkles className="h-2.5 w-2.5 text-indigo-400" />
                        {p.title}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={imported}
                  onClick={() => handleImport(pack)}
                  className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                    imported
                      ? 'inline-flex items-center gap-1 border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'bg-indigo-600 text-white hover:bg-indigo-500'
                  }`}
                >
                  {imported ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      已导入
                    </>
                  ) : (
                    `导入 (${remaining})`
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
