import React, { useEffect, useState } from 'react';
import { Check, Keyboard, Settings, X } from 'lucide-react';
import type { AppSettings, GitSyncConfig } from '../types/prompt';
import { updateGlobalShortcut } from '../utils/tauriBridge';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  gitConfig: GitSyncConfig;
  onClose: () => void;
  onSaveSettings: (next: AppSettings) => void;
  onSaveGitConfig: (next: GitSyncConfig) => void;
}

const PRESET_SHORTCUTS = ['Alt+Space', 'Alt+Q', 'Ctrl+Shift+P', 'Ctrl+Alt+Space'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  gitConfig,
  onClose,
  onSaveSettings,
  onSaveGitConfig,
}) => {
  const [shortcut, setShortcut] = useState(settings.globalShortcut);
  const [autoSyncVault, setAutoSyncVault] = useState(settings.autoSyncVault);
  const [vaultPath, setVaultPath] = useState(gitConfig.vaultPath);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setShortcut(settings.globalShortcut);
    setAutoSyncVault(settings.autoSyncVault);
    setVaultPath(gitConfig.vaultPath);
    setStatus(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, settings, gitConfig, onClose]);

  if (!open) return null;

  const handleSave = async () => {
    const trimmed = shortcut.trim() || 'Alt+Space';
    const res = await updateGlobalShortcut(trimmed);
    if (res.ok) {
      onSaveSettings({
        globalShortcut: trimmed,
        autoSyncVault,
      });
    }
    onSaveGitConfig({
      ...gitConfig,
      vaultPath: vaultPath.trim() || gitConfig.vaultPath,
    });
    setStatus({ ok: res.ok, msg: res.message });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-zinc-200">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-100">工作台设置</h3>
              <p className="text-xs text-zinc-400">自定义全局呼出快捷键与本地 Markdown 存储</p>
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

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-200">
              <Keyboard className="h-3.5 w-3.5 text-indigo-400" />
              全局呼出 Spotlight 快捷键（默认 Alt+Space）
            </label>
            <input
              type="text"
              value={shortcut}
              onChange={(e) => setShortcut(e.target.value)}
              placeholder="例如 Alt+Space 或 Ctrl+Shift+P"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_SHORTCUTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setShortcut(preset)}
                  className={`rounded-md border px-2 py-1 font-mono text-[11px] transition ${
                    shortcut === preset
                      ? 'border-indigo-500/70 bg-indigo-500/20 text-indigo-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              提示：若 Alt+Space 与 PowerToys Run 等工具冲突，可改为 Alt+Q 或 Ctrl+Shift+P。
            </p>
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <label className="mb-1.5 block text-xs font-medium text-zinc-200">
              本地 Markdown Vault 目录
            </label>
            <input
              type="text"
              value={vaultPath}
              onChange={(e) => setVaultPath(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
            />
            <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={autoSyncVault}
                onChange={(e) => setAutoSyncVault(e.target.checked)}
                className="h-3.5 w-3.5 accent-indigo-500"
              />
              桌面端每次修改 Prompt 自动写入本地 .md 文件
            </label>
          </div>

          {status && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                status.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {status.msg}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            关闭
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Check className="h-3.5 w-3.5" />
            保存设置
          </button>
        </div>
      </div>
    </div>
  );
};
