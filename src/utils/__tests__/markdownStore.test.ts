import { describe, expect, it } from 'vitest';
import type { PromptItem } from '../../types/prompt';
import {
  parsePromptMarkdown,
  serializePromptMarkdown,
  slugifyFilename,
} from '../markdownStore';

describe('markdownStore', () => {
  it('round-trips PromptItem via YAML Frontmatter + Markdown', () => {
    const item: PromptItem = {
      id: 'test-1',
      title: '代码 "审查" 助手',
      description: '检查 bug 与性能隐患',
      category: '编程开发',
      tags: ['review', 'security'],
      content: '请审查以下代码：\n\n{{clipboard}}',
      isPinned: true,
      usageCount: 42,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T01:00:00.000Z',
      versions: [],
    };

    const md = serializePromptMarkdown(item);
    const parsed = parsePromptMarkdown(md);

    expect(parsed.id).toBe(item.id);
    expect(parsed.title).toBe(item.title);
    expect(parsed.description).toBe(item.description);
    expect(parsed.category).toBe(item.category);
    expect(parsed.tags).toEqual(item.tags);
    expect(parsed.isPinned).toBe(true);
    expect(parsed.usageCount).toBe(42);
    expect(parsed.content).toBe(item.content);
  });

  it('sanitizes filenames safely for Windows/macOS', () => {
    expect(slugifyFilename('Git Commit: 规范/生成?')).toBe('Git-Commit--规范-生成-.md');
  });
});
