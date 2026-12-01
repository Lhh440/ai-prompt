import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { GitSyncConfig, PromptItem } from '../types/prompt';
import {
  parsePromptMarkdown,
  serializePromptMarkdown,
  slugifyFilename,
} from './markdownStore';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function readClipboard(): Promise<string> {
  if (isTauriRuntime()) {
    try {
      const text = await invoke<string>('read_clipboard_text');
      if (typeof text === 'string') return text;
    } catch {
      // fallback below
    }
  }

  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      return await navigator.clipboard.readText();
    }
  } catch {
    // browser permission may reject without user gesture
  }
  return '';
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (isTauriRuntime()) {
    try {
      await invoke('write_clipboard_text', { text });
      return true;
    } catch {
      // fallback below
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function pasteToActiveApp(
  text: string,
  hideMain = false,
): Promise<'pasted' | 'copied' | 'failed'> {
  if (isTauriRuntime()) {
    try {
      await invoke('paste_and_hide', { text, hideMain });
      return 'pasted';
    } catch {
      const ok = await copyToClipboard(text);
      return ok ? 'copied' : 'failed';
    }
  }

  const ok = await copyToClipboard(text);
  return ok ? 'copied' : 'failed';
}

export async function hideSpotlightWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('hide_spotlight');
  } catch {
    // ignore
  }
}

export async function openMainWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('show_main_window');
  } catch {
    // ignore
  }
}

export async function notifyPromptsChanged(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('notify_prompts_changed');
  } catch {
    // ignore
  }
}

export async function updateGlobalShortcut(
  shortcut: string,
): Promise<{ ok: boolean; message: string }> {
  if (!isTauriRuntime()) {
    return {
      ok: true,
      message: `已保存快捷键偏好「${shortcut}」（浏览器预览模式使用 Ctrl+K，原生桌面端将生效）`,
    };
  }
  try {
    const bound = await invoke<string>('update_global_shortcut', { shortcut });
    return { ok: true, message: `全局快捷键已更新为 ${bound}` };
  } catch (err) {
    return { ok: false, message: String(err) };
  }
}

export async function loadPromptsFromVault(vaultPath: string): Promise<PromptItem[] | null> {
  if (!isTauriRuntime() || !vaultPath.trim()) return null;
  try {
    const files = await invoke<Array<{ filename: string; content: string }>>(
      'load_markdown_vault',
      { vaultPath },
    );
    if (!Array.isArray(files) || files.length === 0) return null;
    return files.map((f) =>
      parsePromptMarkdown(f.content, f.filename.replace(/\.md$/i, '')),
    );
  } catch {
    return null;
  }
}

export async function savePromptsToVaultSilent(
  prompts: PromptItem[],
  vaultPath: string,
): Promise<void> {
  if (!isTauriRuntime() || !vaultPath.trim()) return;
  const files = prompts.map((p) => ({
    filename: slugifyFilename(p.title, p.id),
    content: serializePromptMarkdown(p),
  }));
  try {
    await invoke('sync_markdown_vault', {
      vaultPath,
      remoteUrl: '',
      branch: '',
      autoCommit: false,
      files,
    });
  } catch {
    // best-effort silent write
  }
}

export async function syncPromptsToVault(
  prompts: PromptItem[],
  config: GitSyncConfig,
): Promise<{ ok: boolean; message: string }> {
  const files = prompts.map((p) => ({
    filename: slugifyFilename(p.title, p.id),
    content: serializePromptMarkdown(p),
  }));

  if (isTauriRuntime()) {
    try {
      const msg = await invoke<string>('sync_markdown_vault', {
        vaultPath: config.vaultPath,
        remoteUrl: config.remoteUrl,
        branch: config.branch,
        autoCommit: config.autoCommit,
        files,
      });
      return { ok: true, message: msg };
    } catch (err) {
      return { ok: false, message: String(err) };
    }
  }

  return {
    ok: true,
    message: `浏览器预览模式：已生成 ${files.length} 个标准 Markdown 文件（含 YAML Frontmatter），可通过下方按钮导出到本地目录或 Git 仓库。`,
  };
}

function subscribeTauriEvent(event: string, handler: () => void): () => void {
  if (!isTauriRuntime()) return () => {};
  let disposed = false;
  let unlisten: (() => void) | undefined;

  listen(event, handler).then((fn) => {
    if (disposed) {
      fn();
    } else {
      unlisten = fn;
    }
  });

  return () => {
    disposed = true;
    if (unlisten) unlisten();
  };
}

export function subscribeSpotlightOpened(handler: () => void): () => void {
  return subscribeTauriEvent('spotlight://opened', handler);
}

export function subscribePromptsChanged(handler: () => void): () => void {
  return subscribeTauriEvent('prompts://changed', handler);
}
