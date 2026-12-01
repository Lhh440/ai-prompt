import type { AppSettings, GitSyncConfig, PromptItem } from '../types/prompt';
import { DEFAULT_PROMPTS } from '../data/defaultPrompts';

const STORAGE_KEY = 'ai-prompt.prompts.v1';
const GIT_CONFIG_KEY = 'ai-prompt.git-config.v1';
const SETTINGS_KEY = 'ai-prompt.settings.v1';

/**
 * Serializes a PromptItem into a clean Markdown file with YAML frontmatter,
 * making every prompt human-readable and Git-diff friendly.
 */
export function serializePromptMarkdown(prompt: PromptItem): string {
  const tagsYaml = prompt.tags.map((t) => `"${escapeYaml(t)}"`).join(', ');
  const lines = [
    '---',
    `id: "${escapeYaml(prompt.id)}"`,
    `title: "${escapeYaml(prompt.title)}"`,
    `description: "${escapeYaml(prompt.description)}"`,
    `category: "${escapeYaml(prompt.category)}"`,
    `tags: [${tagsYaml}]`,
    `pinned: ${prompt.isPinned}`,
    `usageCount: ${prompt.usageCount}`,
    `createdAt: "${prompt.createdAt}"`,
    `updatedAt: "${prompt.updatedAt}"`,
    '---',
    '',
    prompt.content.trimEnd(),
    '',
  ];
  return lines.join('\n');
}

function escapeYaml(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function unquoteYaml(str: string): string {
  const trimmed = str.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return trimmed;
}

/**
 * Parses a Markdown file with optional YAML frontmatter into a PromptItem.
 */
export function parsePromptMarkdown(rawMd: string, fallbackTitle = '未命名 Prompt'): PromptItem {
  const now = new Date().toISOString();
  const normalized = rawMd.replace(/\r\n/g, '\n');

  let meta: Record<string, string> = {};
  let body = normalized;

  if (normalized.startsWith('---\n')) {
    const endIdx = normalized.indexOf('\n---\n', 4);
    if (endIdx !== -1) {
      const fmBlock = normalized.slice(4, endIdx);
      body = normalized.slice(endIdx + 5).trim();
      for (const line of fmBlock.split('\n')) {
        const colon = line.indexOf(':');
        if (colon > 0) {
          const key = line.slice(0, colon).trim();
          const val = line.slice(colon + 1).trim();
          meta[key] = val;
        }
      }
    }
  }

  let tags: string[] = [];
  if (meta.tags) {
    const inner = meta.tags.replace(/^\[/, '').replace(/\]$/, '');
    tags = inner
      .split(',')
      .map((s) => unquoteYaml(s))
      .filter(Boolean);
  }

  const content = body.trim();
  const id = meta.id ? unquoteYaml(meta.id) : crypto.randomUUID();

  return {
    id,
    title: meta.title ? unquoteYaml(meta.title) : fallbackTitle,
    description: meta.description ? unquoteYaml(meta.description) : '',
    category: meta.category ? unquoteYaml(meta.category) : '通用',
    tags,
    content,
    isPinned: meta.pinned === 'true',
    usageCount: Number(meta.usageCount) || 0,
    createdAt: meta.createdAt ? unquoteYaml(meta.createdAt) : now,
    updatedAt: meta.updatedAt ? unquoteYaml(meta.updatedAt) : now,
    versions: [
      {
        id: crypto.randomUUID(),
        timestamp: meta.updatedAt ? unquoteYaml(meta.updatedAt) : now,
        content,
        note: '导入初始版本',
      },
    ],
  };
}

export function loadPrompts(): PromptItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PROMPTS));
      return DEFAULT_PROMPTS;
    }
    const parsed = JSON.parse(raw) as PromptItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PROMPTS;
  } catch {
    return DEFAULT_PROMPTS;
  }
}

export function savePrompts(prompts: PromptItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prompts));
}

export function loadGitConfig(): GitSyncConfig {
  try {
    const raw = localStorage.getItem(GIT_CONFIG_KEY);
    if (raw) {
      return JSON.parse(raw) as GitSyncConfig;
    }
  } catch {
    // ignore
  }
  return {
    vaultPath: 'D:\\AI-Prompt-Vault',
    remoteUrl: '',
    branch: 'main',
    autoCommit: true,
  };
}

export function saveGitConfig(config: GitSyncConfig): void {
  localStorage.setItem(GIT_CONFIG_KEY, JSON.stringify(config));
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        globalShortcut: parsed.globalShortcut || 'Alt+Space',
        autoSyncVault: Boolean(parsed.autoSyncVault),
      };
    }
  } catch {
    // ignore
  }
  return {
    globalShortcut: 'Alt+Space',
    autoSyncVault: false,
  };
}

export function saveAppSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function slugifyFilename(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '-');
  return `${cleaned || 'prompt'}.md`;
}
