import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Coffee,
  Copy,
  Download,
  Edit3,
  FolderGit2,
  History,
  PackagePlus,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import type { GitSyncConfig, PromptItem } from '../types/prompt';
import {
  parsePromptMarkdown,
  serializePromptMarkdown,
  slugifyFilename,
} from '../utils/markdownStore';
import { parseVariables, renderTemplate, tokenizeTemplate } from '../utils/templateParser';
import { copyToClipboard, pasteToActiveApp, readClipboard } from '../utils/tauriBridge';
import { computeLineDiff } from '../utils/diff';
import { VariableForm } from './VariableForm';

interface WorkbenchProps {
  prompts: PromptItem[];
  gitConfig: GitSyncConfig;
  onUpdatePrompts: (next: PromptItem[]) => void;
  onOpenSpotlight: () => void;
  onOpenCommunityPacks: () => void;
  onOpenGitSync: () => void;
  onOpenSettings: () => void;
  onOpenSponsor: () => void;
  onUsePrompt: (id: string) => void;
}

type FilterMode = 'all' | 'pinned' | `cat:${string}`;
type WorkspaceTab = 'run' | 'edit' | 'history';

export const Workbench: React.FC<WorkbenchProps> = ({
  prompts,
  gitConfig,
  onUpdatePrompts,
  onOpenSpotlight,
  onOpenCommunityPacks,
  onOpenGitSync,
  onOpenSettings,
  onOpenSponsor,
  onUsePrompt,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(prompts[0]?.id ?? '');
  const [tab, setTab] = useState<WorkspaceTab>('run');

  // Runner state
  const [clipboardText, setClipboardText] = useState('');
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Editor state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftCategory, setDraftCategory] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [versionNote, setVersionNote] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }, []);

  const refreshClipboard = useCallback(async () => {
    const clip = await readClipboard();
    setClipboardText(clip);
  }, []);

  useEffect(() => {
    refreshClipboard();
  }, [refreshClipboard]);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of prompts) {
      map.set(p.category, (map.get(p.category) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [prompts]);

  const filteredPrompts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prompts
      .filter((p) => {
        if (filter === 'pinned' && !p.isPinned) return false;
        if (filter.startsWith('cat:')) {
          const cat = filter.slice(4);
          if (p.category !== cat) return false;
        }
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          p.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [prompts, filter, search]);

  const activePrompt = useMemo(
    () => prompts.find((p) => p.id === selectedId) ?? filteredPrompts[0] ?? null,
    [prompts, selectedId, filteredPrompts],
  );

  // Sync editor drafts when active prompt changes
  useEffect(() => {
    if (!activePrompt) return;
    setDraftTitle(activePrompt.title);
    setDraftDesc(activePrompt.description);
    setDraftCategory(activePrompt.category);
    setDraftTags(activePrompt.tags.join(', '));
    setDraftContent(activePrompt.content);
    setVersionNote('');
    setVarValues({});
  }, [activePrompt?.id]);

  const activeVariables = useMemo(
    () => (activePrompt ? parseVariables(activePrompt.content) : []),
    [activePrompt],
  );

  const renderedOutput = useMemo(() => {
    if (!activePrompt) return '';
    return renderTemplate(activePrompt.content, varValues, clipboardText);
  }, [activePrompt, varValues, clipboardText]);

  const handleCreatePrompt = () => {
    const now = new Date().toISOString();
    const newItem: PromptItem = {
      id: crypto.randomUUID(),
      title: '新建 Prompt 模板',
      description: '支持 {{clipboard}} 与 {{选项:A|B}} 动态变量',
      category: filter.startsWith('cat:') ? filter.slice(4) : '通用',
      tags: ['自定义'],
      content: `请帮我处理以下 {{type:代码|文章|数据}}：\n\n{{clipboard}}`,
      isPinned: false,
      usageCount: 0,
      createdAt: now,
      updatedAt: now,
      versions: [
        {
          id: crypto.randomUUID(),
          timestamp: now,
          content: `请帮我处理以下 {{type:代码|文章|数据}}：\n\n{{clipboard}}`,
          note: '创建初始版本',
        },
      ],
    };
    onUpdatePrompts([newItem, ...prompts]);
    setSelectedId(newItem.id);
    setTab('edit');
  };

  const handleSaveEdit = () => {
    if (!activePrompt) return;
    const now = new Date().toISOString();
    const tags = draftTags
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const contentChanged = draftContent !== activePrompt.content;
    const nextVersions = contentChanged
      ? [
          {
            id: crypto.randomUUID(),
            timestamp: now,
            content: draftContent,
            note: versionNote.trim() || '修改模板内容',
          },
          ...activePrompt.versions,
        ].slice(0, 20)
      : activePrompt.versions;

    const updated = prompts.map((p) =>
      p.id === activePrompt.id
        ? {
            ...p,
            title: draftTitle.trim() || '未命名 Prompt',
            description: draftDesc.trim(),
            category: draftCategory.trim() || '通用',
            tags,
            content: draftContent,
            updatedAt: now,
            versions: nextVersions,
          }
        : p,
    );
    onUpdatePrompts(updated);
    setVersionNote('');
    showToast('已保存模板及版本快照');
  };

  const handleTogglePin = (id: string) => {
    onUpdatePrompts(
      prompts.map((p) => (p.id === id ? { ...p, isPinned: !p.isPinned } : p)),
    );
  };

  const handleDelete = (id: string) => {
    const next = prompts.filter((p) => p.id !== id);
    onUpdatePrompts(next);
    if (selectedId === id && next[0]) {
      setSelectedId(next[0].id);
    }
    showToast('已删除 Prompt');
  };

  const handleRestoreVersion = (content: string) => {
    if (!activePrompt) return;
    const now = new Date().toISOString();
    const updated = prompts.map((p) =>
      p.id === activePrompt.id
        ? {
            ...p,
            content,
            updatedAt: now,
            versions: [
              {
                id: crypto.randomUUID(),
                timestamp: now,
                content,
                note: '从历史版本回滚',
              },
              ...p.versions,
            ],
          }
        : p,
    );
    onUpdatePrompts(updated);
    setDraftContent(content);
    showToast('已回滚到选定版本');
  };

  const insertSnippet = (snippet: string) => {
    const el = editorTextareaRef.current;
    if (!el) {
      setDraftContent((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = draftContent.slice(0, start) + snippet + draftContent.slice(end);
    setDraftContent(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleCopyResult = async () => {
    if (!activePrompt) return;
    const ok = await copyToClipboard(renderedOutput);
    onUsePrompt(activePrompt.id);
    showToast(ok ? '已填充变量并复制到剪贴板！' : '复制失败，请检查权限');
  };

  const handlePasteAction = async () => {
    if (!activePrompt) return;
    const status = await pasteToActiveApp(renderedOutput);
    onUsePrompt(activePrompt.id);
    showToast(
      status === 'pasted'
        ? '已直接粘贴到目标应用'
        : '已填充变量并复制到剪贴板！',
    );
  };

  const handleDownloadMarkdown = () => {
    if (!activePrompt) return;
    const md = serializePromptMarkdown(activePrompt);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = slugifyFilename(activePrompt.title);
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${slugifyFilename(activePrompt.title)}`);
  };

  const handleImportMarkdown = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const imported: PromptItem[] = [];
    for (const file of Array.from(files)) {
      const text = await file.text();
      const baseTitle = file.name.replace(/\.md$/i, '');
      imported.push(parsePromptMarkdown(text, baseTitle));
    }
    onUpdatePrompts([...imported, ...prompts]);
    if (imported[0]) {
      setSelectedId(imported[0].id);
    }
    e.target.value = '';
    showToast(`已导入 ${imported.length} 个 Markdown Prompt`);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Left Navigation Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-950">
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-zinc-100">AI Prompt</h1>
              <p className="text-[10px] text-zinc-500">v0.1.0 · Local &amp; Open Source</p>
            </div>
          </div>
        </div>

        {/* Spotlight Trigger Button */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={onOpenSpotlight}
            className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-300 transition hover:border-indigo-500/50 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-indigo-400" />
              Spotlight 悬浮窗
            </span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Categories */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            视图
          </div>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
              filter === 'all'
                ? 'bg-indigo-500/15 font-medium text-indigo-300'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <span>全部 Prompt</span>
            <span className="text-[11px] opacity-70">{prompts.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter('pinned')}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
              filter === 'pinned'
                ? 'bg-indigo-500/15 font-medium text-indigo-300'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Pin className="h-3 w-3 text-amber-400" />
              已置顶常用
            </span>
            <span className="text-[11px] opacity-70">
              {prompts.filter((p) => p.isPinned).length}
            </span>
          </button>

          <div className="px-2 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            分类目录
          </div>
          {categories.map(([cat, count]) => {
            const key: FilterMode = `cat:${cat}`;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(key)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                  filter === key
                    ? 'bg-indigo-500/15 font-medium text-indigo-300'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <span className="truncate">{cat}</span>
                <span className="text-[11px] opacity-70">{count}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions: Packs, Git Sync & Donate */}
        <div className="space-y-1.5 border-t border-zinc-800/80 p-3">
          <button
            type="button"
            onClick={onOpenCommunityPacks}
            className="flex w-full items-center gap-2 rounded-xl border border-zinc-800/90 bg-zinc-900/50 px-3 py-2 text-xs text-zinc-300 transition hover:border-violet-500/40 hover:bg-zinc-900"
          >
            <PackagePlus className="h-3.5 w-3.5 text-violet-400" />
            精选 Prompt 模板包
          </button>

          <button
            type="button"
            onClick={onOpenGitSync}
            className="flex w-full items-center justify-between rounded-xl border border-zinc-800/90 bg-zinc-900/50 px-3 py-2 text-xs text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-900"
          >
            <span className="flex items-center gap-2">
              <FolderGit2 className="h-3.5 w-3.5 text-emerald-400" />
              Markdown / Git 同步
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title={gitConfig.vaultPath} />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center gap-2 rounded-xl border border-zinc-800/90 bg-zinc-900/50 px-3 py-2 text-xs text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-900"
          >
            <Settings className="h-3.5 w-3.5 text-zinc-400" />
            设置与快捷键
          </button>

          <button
            type="button"
            onClick={onOpenSponsor}
            className="flex w-full items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 transition hover:border-amber-500/40 hover:bg-amber-500/15"
          >
            <Coffee className="h-3.5 w-3.5" />
            请作者喝杯咖啡
          </button>
        </div>
      </aside>

      {/* Middle Column: Prompt List */}
      <section className="flex w-76 shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-900/30">
        <div className="flex items-center gap-2 border-b border-zinc-800/80 p-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="筛选 Prompt..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pr-2.5 pl-8 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500/70 focus:outline-none"
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            multiple
            onChange={handleImportMarkdown}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="导入 .md 文件"
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCreatePrompt}
            title="新建 Prompt"
            className="rounded-lg bg-indigo-600 p-1.5 text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {filteredPrompts.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500">
              没有找到匹配的 Prompt，点击右上角 + 创建一个吧。
            </div>
          ) : (
            filteredPrompts.map((item) => {
              const isSelected = activePrompt?.id === item.id;
              const varCount = parseVariables(item.content).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-indigo-500/40 bg-indigo-500/10'
                      : 'border-transparent hover:border-zinc-800 hover:bg-zinc-900/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="line-clamp-1 text-xs font-semibold text-zinc-100">
                      {item.title}
                    </span>
                    {item.isPinned && <Pin className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                    {item.description || item.content}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-500">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-zinc-400">
                        {item.category}
                      </span>
                      {varCount > 0 && (
                        <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-indigo-300">
                          {varCount} 变量
                        </span>
                      )}
                    </div>
                    <span>{item.usageCount} 次</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right Main Area: Runner / Editor / History */}
      <main className="flex min-w-0 flex-1 flex-col bg-zinc-950">
        {activePrompt ? (
          <>
            {/* Top Bar */}
            <header className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-base font-semibold text-zinc-100">
                    {activePrompt.title}
                  </h2>
                  <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                    {activePrompt.category}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {activePrompt.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-500"
                    >
                      <Tag className="h-2.5 w-2.5" />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {/* Mode Tabs */}
                <div className="flex shrink-0 rounded-xl border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setTab('run')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                      tab === 'run'
                        ? 'bg-indigo-600 font-medium text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Play className="h-3 w-3" />
                    填充使用
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('edit')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                      tab === 'edit'
                        ? 'bg-indigo-600 font-medium text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Edit3 className="h-3 w-3" />
                    编辑模板
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('history')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                      tab === 'history'
                        ? 'bg-indigo-600 font-medium text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <History className="h-3 w-3" />
                    版本 ({activePrompt.versions.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleTogglePin(activePrompt.id)}
                  title={activePrompt.isPinned ? '取消置顶' : '置顶'}
                  className={`rounded-lg border p-2 transition ${
                    activePrompt.isPinned
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  title="导出为 .md 文件"
                  className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:text-zinc-200"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(activePrompt.id)}
                  title="删除 Prompt"
                  className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            {/* Body */}
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              {tab === 'run' && (
                <div className="grid h-full grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Variables & Template Raw */}
                  <div className="space-y-5 lg:col-span-5">
                    <div>
                      <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        动态变量表单
                      </h3>
                      <VariableForm
                        variables={activeVariables}
                        values={varValues}
                        clipboardText={clipboardText}
                        onChange={(name, val) => setVarValues((prev) => ({ ...prev, [name]: val }))}
                        onRefreshClipboard={refreshClipboard}
                      />
                    </div>

                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        模板原文（高亮变量）
                      </h3>
                      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-zinc-300">
                        {tokenizeTemplate(activePrompt.content).map((tok, i) =>
                          tok.type === 'var' ? (
                            <span
                              key={i}
                              className="rounded bg-indigo-500/20 px-1 py-0.5 text-indigo-300 ring-1 ring-indigo-500/30"
                            >
                              {tok.value}
                            </span>
                          ) : (
                            <span key={i}>{tok.value}</span>
                          ),
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Final Rendered Output */}
                  <div className="flex flex-col lg:col-span-7">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        生成结果预览（可直接发给 AI）
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCopyResult}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          复制成品
                        </button>
                        <button
                          type="button"
                          onClick={handlePasteAction}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
                        >
                          <ClipboardCopy className="h-3.5 w-3.5" />
                          一键粘贴使用
                        </button>
                      </div>
                    </div>
                    <pre className="min-h-[360px] flex-1 overflow-auto whitespace-pre-wrap rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 font-mono text-xs leading-relaxed text-zinc-100">
                      {renderedOutput}
                    </pre>
                  </div>
                </div>
              )}

              {tab === 'edit' && (
                <div className="mx-auto max-w-3xl space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-300">标题</label>
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-300">分类</label>
                      <input
                        type="text"
                        value={draftCategory}
                        onChange={(e) => setDraftCategory(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-300">简短描述</label>
                      <input
                        type="text"
                        value={draftDesc}
                        onChange={(e) => setDraftDesc(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-300">
                        标签（逗号分隔）
                      </label>
                      <input
                        type="text"
                        value={draftTags}
                        onChange={(e) => setDraftTags(e.target.value)}
                        placeholder="代码, 重构, clipboard"
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-zinc-300">
                        Prompt 模板内容（支持智能变量语法）
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => insertSnippet('{{clipboard}}')}
                          className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300 hover:bg-indigo-500/20"
                        >
                          + {`{{clipboard}}`}
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('{{lang:TypeScript|Python|Go}}')}
                          className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-zinc-700"
                        >
                          + 下拉选项
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('{{context:multiline}}')}
                          className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-zinc-700"
                        >
                          + 多行输入
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('{{role=资深架构师}}')}
                          className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-zinc-700"
                        >
                          + 默认值变量
                        </button>
                      </div>
                    </div>
                    <textarea
                      ref={editorTextareaRef}
                      rows={13}
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-4 font-mono text-xs leading-relaxed text-zinc-100 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <input
                      type="text"
                      value={versionNote}
                      onChange={(e) => setVersionNote(e.target.value)}
                      placeholder="本次修改备注（可选，将记录到版本历史）..."
                      className="min-w-64 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      保存修改
                    </button>
                  </div>
                </div>
              )}

              {tab === 'history' && (
                <div className="mx-auto max-w-3xl space-y-3">
                  <p className="text-xs text-zinc-400">
                    每次修改模板都会自动保存一份本地快照，方便对比调优效果并随时一键回滚。
                  </p>
                  {activePrompt.versions.length === 0 ? (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6 text-center text-xs text-zinc-500">
                      暂无历史修改记录，编辑并保存一次后即可在这里查看版本快照。
                    </div>
                  ) : (
                    activePrompt.versions.map((ver, idx) => {
                      const diffLines = computeLineDiff(ver.content, activePrompt.content);
                      const hasDiff = diffLines.some((d) => d.type !== 'same');
                      return (
                        <div
                          key={ver.id}
                          className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
                                #{activePrompt.versions.length - idx}
                              </span>
                              <span className="text-xs font-medium text-zinc-200">
                                {ver.note || '版本快照'}
                              </span>
                              <span className="text-[11px] text-zinc-500">
                                {new Date(ver.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRestoreVersion(ver.content)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 transition hover:bg-zinc-700"
                            >
                              <RotateCcw className="h-3 w-3" />
                              回滚到此版本
                            </button>
                          </div>
                          <div className="mt-3 max-h-44 overflow-auto rounded-lg bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed">
                            {hasDiff ? (
                              diffLines.map((line, i) => (
                                <div
                                  key={i}
                                  className={
                                    line.type === 'add'
                                      ? 'bg-emerald-500/10 text-emerald-300'
                                      : line.type === 'remove'
                                        ? 'bg-rose-500/10 text-rose-300 line-through opacity-80'
                                        : 'text-zinc-400'
                                  }
                                >
                                  <span className="mr-2 inline-block w-3 select-none opacity-60">
                                    {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                                  </span>
                                  {line.text || ' '}
                                </div>
                              ))
                            ) : (
                              <pre className="whitespace-pre-wrap text-zinc-300">{ver.content}</pre>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-zinc-500">
            <Sparkles className="mb-3 h-8 w-8 text-zinc-700" />
            <p className="text-sm">选择或新建一条 Prompt 开始使用</p>
          </div>
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-6 bottom-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-zinc-900/95 px-4 py-2.5 text-xs font-medium text-emerald-300 shadow-xl backdrop-blur">
          <Check className="h-4 w-4" />
          {toast}
        </div>
      )}
    </div>
  );
};
