import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clipboard,
  Command,
  CornerDownLeft,
  Pin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { PromptItem } from '../types/prompt';
import { parseVariables, renderTemplate } from '../utils/templateParser';
import {
  hideSpotlightWindow,
  isTauriRuntime,
  openMainWindow,
  pasteToActiveApp,
  readClipboard,
  subscribeSpotlightOpened,
} from '../utils/tauriBridge';
import { VariableForm } from './VariableForm';

interface SpotlightModalProps {
  open: boolean;
  standalone?: boolean;
  prompts: PromptItem[];
  onClose: () => void;
  onUsePrompt: (id: string) => void;
}

export const SpotlightModal: React.FC<SpotlightModalProps> = ({
  open,
  standalone = false,
  prompts,
  onClose,
  onUsePrompt,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [clipboardText, setClipboardText] = useState('');
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const refreshClipboard = useCallback(async () => {
    const clip = await readClipboard();
    setClipboardText(clip);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    setVarValues({});
    setFeedback(null);
    refreshClipboard();
    const timer = setTimeout(() => searchInputRef.current?.focus(), 30);
    const unlisten = subscribeSpotlightOpened(() => {
      setQuery('');
      setSelectedIndex(0);
      setVarValues({});
      setFeedback(null);
      refreshClipboard();
      setTimeout(() => searchInputRef.current?.focus(), 30);
    });
    return () => {
      clearTimeout(timer);
      unlisten();
    };
  }, [open, refreshClipboard]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...prompts].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.usageCount - a.usageCount;
    });

    if (!q) return list;
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.content.toLowerCase().includes(q),
    );
  }, [prompts, query]);

  useEffect(() => {
    if (selectedIndex >= filtered.length) {
      setSelectedIndex(0);
    }
  }, [filtered.length, selectedIndex]);

  const activePrompt = filtered[selectedIndex] ?? null;

  const variables = useMemo(
    () => (activePrompt ? parseVariables(activePrompt.content) : []),
    [activePrompt],
  );

  const renderedOutput = useMemo(() => {
    if (!activePrompt) return '';
    return renderTemplate(activePrompt.content, varValues, clipboardText);
  }, [activePrompt, varValues, clipboardText]);

  const handleClose = useCallback(async () => {
    if (standalone) {
      await hideSpotlightWindow();
    } else {
      onClose();
    }
  }, [standalone, onClose]);

  const handleExecute = useCallback(async () => {
    if (!activePrompt) return;
    const status = await pasteToActiveApp(renderedOutput);
    onUsePrompt(activePrompt.id);
    if (status === 'pasted') {
      setFeedback('已直接粘贴到目标窗口');
    } else if (status === 'copied') {
      setFeedback('已填充变量并复制到剪贴板！');
    } else {
      setFeedback('剪贴板写入受限，请手动复制右侧预览');
    }
    if (!standalone) {
      setTimeout(() => {
        onClose();
      }, 650);
    }
  }, [activePrompt, renderedOutput, onUsePrompt, standalone, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || document.activeElement === searchInputRef.current)) {
        e.preventDefault();
        handleExecute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered.length, handleClose, handleExecute]);

  if (!open) return null;

  const card = (
    <div
      className={`flex flex-col overflow-hidden border border-zinc-700/80 bg-zinc-900/95 shadow-2xl backdrop-blur-xl ${
        standalone ? 'h-screen w-screen rounded-2xl' : 'h-[540px] w-full max-w-3xl rounded-2xl'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Search Bar */}
      <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-indigo-400" />
        <input
          ref={searchInputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          placeholder="搜索 Prompt 标题、标签或关键词...（↑↓ 切换，Enter 一键填充并复制/粘贴）"
          className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />
        {clipboardText && (
          <span
            title={clipboardText}
            className="hidden items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300 sm:inline-flex"
          >
            <Clipboard className="h-3 w-3" />
            已捕获剪贴板 ({clipboardText.length} 字)
          </span>
        )}
        <button
          type="button"
          onClick={handleClose}
          className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
          title="关闭 (Esc)"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Split Content */}
      <div className="grid min-h-0 flex-1 grid-cols-12">
        {/* Left List */}
        <div className="col-span-5 overflow-y-auto border-r border-zinc-800/80 p-2">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-zinc-500">
              <Sparkles className="mb-2 h-5 w-5 text-zinc-600" />
              没有匹配的 Prompt
            </div>
          ) : (
            <div className="space-y-1">
              {filtered.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedIndex(idx);
                      setVarValues({});
                    }}
                    onDoubleClick={handleExecute}
                    className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? 'bg-indigo-600/20 text-zinc-100 ring-1 ring-indigo-500/50'
                        : 'text-zinc-300 hover:bg-zinc-800/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{item.title}</span>
                      {item.isPinned && <Pin className="h-3 w-3 shrink-0 text-amber-400" />}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <span className="shrink-0 whitespace-nowrap rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-400">
                        {item.category}
                      </span>
                      <span className="truncate">{item.description || '无描述'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Variable Filler & Live Preview */}
        <div className="col-span-7 flex min-h-0 flex-col bg-zinc-950/40">
          {activePrompt ? (
            <>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-zinc-100">{activePrompt.title}</h4>
                    <span className="text-[11px] text-zinc-500">
                      已使用 {activePrompt.usageCount} 次
                    </span>
                  </div>
                  {activePrompt.description && (
                    <p className="mt-0.5 text-xs text-zinc-400">{activePrompt.description}</p>
                  )}
                </div>

                <VariableForm
                  compact
                  variables={variables}
                  values={varValues}
                  clipboardText={clipboardText}
                  onChange={(name, val) => setVarValues((prev) => ({ ...prev, [name]: val }))}
                  onRefreshClipboard={refreshClipboard}
                />

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    实时渲染成品预览
                  </span>
                  <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-200">
                    {renderedOutput}
                  </pre>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-2.5">
                <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Command className="h-3 w-3" />
                    Esc 关闭
                  </span>
                  {standalone && (
                    <button
                      type="button"
                      onClick={openMainWindow}
                      className="text-indigo-400 hover:underline"
                    >
                      打开完整工作台
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {feedback && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      {feedback}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleExecute}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
                  >
                    <CornerDownLeft className="h-3.5 w-3.5" />
                    {isTauriRuntime() ? '粘贴到当前窗口' : '填充并复制'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              请选择一条 Prompt
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (standalone) {
    return card;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[10vh] backdrop-blur-sm"
      onClick={handleClose}
    >
      {card}
    </div>
  );
};
