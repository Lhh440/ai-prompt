import { describe, expect, it } from 'vitest';
import type { PromptItem } from '../../types/prompt';
import {
  parsePromptMarkdown,
  serializePromptMarkdown,
  slugifyFilename,
} from '../markdownStore';

describe('markdownStore', () => {
  it('round-trips PromptItem including versions and commas inside tags', () => {
    const item: PromptItem = {
      id: 'test-1',
      title: '代码 "审查" 助手',
      description: '第一行\n第二行',
      category: '编程开发',
      tags: ['review, strict', 'security'],
      content: '请审查以下代码：\n\n{{clipboard}}',
      isPinned: true,
      usageCount: 42,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T01:00:00.000Z',
      versions: [
        {
          id: 'v2',
          timestamp: '2026-12-01T01:00:00.000Z',
          content: '请审查以下代码：\n\n{{clipboard}}',
          note: '新增边界检查',
        },
      ],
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
    expect(parsed.versions).toEqual(item.versions);
  });

  it('parses multi-line YAML tags list', () => {
    const raw = `---
title: "Multi"
tags:
  - alpha
  - "beta"
---

Body text`;
    const parsed = parsePromptMarkdown(raw);
    expect(parsed.tags).toEqual(['alpha', 'beta']);
    expect(parsed.content).toBe('Body text');
  });

  it('sanitizes filenames and avoids collisions when id is provided', () => {
    expect(slugifyFilename('Git Commit: 规范/生成?')).toBe('Git-Commit--规范-生成-.md');
    expect(slugifyFilename('Same Title', 'id-111111')).not.toBe(
      slugifyFilename('Same Title', 'id-222222'),
    );
  });
});
