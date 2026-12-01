import type { AppSettings, GitSyncConfig, PromptItem, PromptVersion } from '../types/prompt';
import { DEFAULT_PROMPTS } from '../data/defaultPrompts';

const STORAGE_KEY = 'ai-prompt.prompts.v1';
const GIT_CONFIG_KEY = 'ai-prompt.git-config.v1';
const SETTINGS_KEY = 'ai-prompt.settings.v1';

/**
 * Serializes a PromptItem into a clean Markdown file with YAML frontmatter,
 * preserving versions as compact JSON so round-trips remain lossless.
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
    `createdAt: "${escapeYaml(prompt.createdAt)}"`,
    `updatedAt: "${escapeYaml(prompt.updatedAt)}"`,
    `versions_json: ${JSON.stringify(prompt.versions ?? [])}`,
    '---',
    '',
    prompt.content.trimEnd(),
    '',
  ];
  return lines.join('\n');
}

function escapeYaml(str: string): string {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n');
}

function unquoteYaml(str: string): string {
  const trimmed = str.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed
      .slice(1, -1)
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
  return trimmed;
}

/**
 * Splits a YAML inline array string like `"a, b", "c"` respecting quotes and escapes.
 */
function splitYamlInlineArray(inner: string): string[] {
  const items: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escaping = false;

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === '\\') {
      current += ch;
      escaping = true;
      continue;
    }
    if ((ch === '"' || ch === "'") && (!quote || quote === ch)) {
      quote = quote ? null : ch;
      current += ch;
      continue;
    }
    if (ch === ',' && !quote) {
      const val = unquoteYaml(current);
      if (val) items.push(val);
      current = '';
      continue;
    }
    current += ch;
  }

  const tail = unquoteYaml(current);
  if (tail) items.push(tail);
  return items;
}

/**
 * Parses a Markdown file with optional YAML frontmatter (supporting inline and multi-line tags).
 */
export function parsePromptMarkdown(rawMd: string, fallbackTitle = '未命名 Prompt'): PromptItem {
  const now = new Date().toISOString();
  const normalized = rawMd.replace(/\r\n/g, '\n');

  const meta: Record<string, string> = {};
  const listTags: string[] = [];
  let body = normalized;

  if (normalized.startsWith('---\n')) {
    const endIdx = normalized.indexOf('\n---\n', 4);
    if (endIdx !== -1) {
      const fmBlock = normalized.slice(4, endIdx);
      body = normalized.slice(endIdx + 5).trim();
      let currentKey = '';

      for (const line of fmBlock.split('\n')) {
        if (/^\s*-\s+/.test(line) && currentKey === 'tags') {
          const item = unquoteYaml(line.replace(/^\s*-\s+/, ''));
          if (item) listTags.push(item);
          continue;
        }
        const colon = line.indexOf(':');
        if (colon > 0) {
          currentKey = line.slice(0, colon).trim();
          meta[currentKey] = line.slice(colon + 1).trim();
        }
      }
    }
  }

  let tags: string[] = listTags;
  if (meta.tags && meta.tags.startsWith('[')) {
    const inner = meta.tags.replace(/^\[/, '').replace(/\]$/, '');
    tags = splitYamlInlineArray(inner);
  }

  const content = body.trim();
  const id = meta.id ? unquoteYaml(meta.id) : crypto.randomUUID();
  const updatedAt = meta.updatedAt ? unquoteYaml(meta.updatedAt) : now;

  let versions: PromptVersion[] = [
    {
      id: crypto.randomUUID(),
      timestamp: updatedAt,
      content,
      note: '导入初始版本',
    },
  ];
  if (meta.versions_json) {
    try {
      const parsed = JSON.parse(meta.versions_json) as PromptVersion[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        versions = parsed;
      }
    } catch {
      // keep fallback version
    }
  }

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
    updatedAt,
    versions,
  };
}

export function loadPrompts(): PromptItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PROMPTS));
      return DEFAULT_PROMPTS;
    }
    const parsed = JSON.parse(raw) as PromptItem[];
    return Array.isArray(parsed) ? parsed : DEFAULT_PROMPTS;
  } catch {
    return DEFAULT_PROMPTS;
  }
}

export function savePrompts(prompts: PromptItem[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prompts));
    return true;
  } catch {
    return false;
  }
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

export function slugifyFilename(title: string, id?: string): string {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/\.+$/g, '');
  const base = cleaned || 'prompt';
  if (!id) {
    return `${base}.md`;
  }
  const shortId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 6) || 'item';
  return `${base}--${shortId}.md`;
}
