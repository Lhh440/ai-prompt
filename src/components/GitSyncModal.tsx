import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Download, FolderGit2, FolderOutput, RefreshCw, X } from 'lucide-react';
import type { GitSyncConfig, PromptItem } from '../types/prompt';
import { serializePromptMarkdown, slugifyFilename } from '../utils/markdownStore';
import { isTauriRuntime, syncPromptsToVault } from '../utils/tauriBridge';

interface GitSyncModalProps {
  open: boolean;
  onClose: () => void;
  prompts: PromptItem[];
  config: GitSyncConfig;
  onSaveConfig: (next: GitSyncConfig) => void;
}

export const GitSyncModal: React.FC<GitSyncModalProps> = ({
  open,
  onClose,
  prompts,
  config,
  onSaveConfig,
}) => {
  const [draft, setDraft] = useState<GitSyncConfig>(config);
  const [previewId, setPreviewId] = useState<string>(prompts[0]?.id ?? '');
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(config);
    setStatus(null);
    setPreviewId((prev) => (prompts.some((p) => p.id === prev) ? prev : (prompts[0]?.id ?? '')));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, config, prompts, onClose]);

  if (!open) return null;

  const previewPrompt = prompts.find((p) => p.id === previewId) ?? prompts[0];
  const sampleMarkdown = previewPrompt ? serializePromptMarkdown(previewPrompt) : '';

  const handleSync = async () => {
    setSyncing(true);
    setStatus(null);
    const updated: GitSyncConfig = {
      ...draft,
      lastSyncedAt: new Date().toISOString(),
    };
    onSaveConfig(updated);
    const res = await syncPromptsToVault(prompts, updated);
    setStatus({ ok: res.ok, msg: res.message });
    setSyncing(false);
  };

  const handleExportToFolder = async () => {
    try {
      const picker = (window as unknown as {
        showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
      }).showDirectoryPicker;

      if (picker) {
        const dirHandle = await picker();
        for (const p of prompts) {
          const filename = slugifyFilename(p.title, p.id);
          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(serializePromptMarkdown(p));
          await writable.close();
        }
        setStatus({
          ok: true,
          msg: `已将 ${prompts.length} 个 .md 文件写入所选本地目录！可直接 git add / commit / push。`,
        });
        return;
      }

      const bundle = prompts
        .map((p) => `===== ${slugifyFilename(p.title, p.id)} =====\n${serializePromptMarkdown(p)}`)
        .join('\n');
      const blob = new Blob([bundle], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ai-prompts-bundle.md';
      a.click();
      URL.revokeObjectURL(url);
      setStatus({ ok: true, msg: `已打包导出 ${prompts.length} 条 Prompt！` });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setStatus({ ok: false, msg: `导出失败：${String(err)}` });
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <FolderGit2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-100">
                本地 Markdown 仓库 &amp; Git 同步
              </h3>
              <p className="text-xs text-zinc-400">
                拒绝数据黑盒：每条 Prompt 均导出为标准 YAML Frontmatter + Markdown 文件
              </p>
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

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                本地 Vault 目录（Git 仓库路径）
              </label>
              <input
                type="text"
                value={draft.vaultPath}
                onChange={(e) => setDraft({ ...draft, vaultPath: e.target.value })}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Git Remote URL（可选，用于多端同步）
              </label>
              <input
                type="text"
                value={draft.remoteUrl}
                onChange={(e) => setDraft({ ...draft, remoteUrl: e.target.value })}
                placeholder="https://github.com/yourname/my-prompts.git"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-zinc-300">分支</label>
                <input
                  type="text"
                  value={draft.branch}
                  onChange={(e) => setDraft({ ...draft, branch: e.target.value })}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={draft.autoCommit}
                  onChange={(e) => setDraft({ ...draft, autoCommit: e.target.checked })}
                  className="h-3.5 w-3.5 accent-indigo-500"
                />
                自动 git commit
              </label>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 text-[11px] leading-relaxed text-zinc-400">
              当前共 <span className="font-semibold text-zinc-200">{prompts.length}</span> 条
              Prompt。
              {isTauriRuntime()
                ? '运行在 Tauri 原生模式，点击“保存配置并同步”将自动写入本地目录并执行 Git 提交。'
                : '当前为浏览器预览模式，可点击“写入本地文件夹 (.md)”直接授权导出到任意 Git 仓库目录。'}
            </div>
          </div>

          <div className="flex flex-col">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300">Markdown 格式预览</span>
              {prompts.length > 0 && (
                <select
                  value={previewPrompt?.id ?? ''}
                  onChange={(e) => setPreviewId(e.target.value)}
                  className="max-w-48 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300 focus:border-indigo-500 focus:outline-none"
                >
                  {prompts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {slugifyFilename(p.title, p.id)}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <pre className="h-52 flex-1 overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
              {sampleMarkdown || '暂无 Prompt 可预览'}
            </pre>
          </div>
        </div>

        {status && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              status.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            {status.ok ? (
              <Check className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{status.msg}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleExportToFolder}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            <FolderOutput className="h-3.5 w-3.5" />
            写入本地文件夹 (.md)
          </button>
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {syncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            保存配置并同步
          </button>
        </div>
      </div>
    </div>
  );
};
