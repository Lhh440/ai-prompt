import React from 'react';
import { AlertCircle, Clipboard, RefreshCw } from 'lucide-react';
import type { TemplateVariable } from '../types/prompt';

interface VariableFormProps {
  variables: TemplateVariable[];
  values: Record<string, string>;
  clipboardText: string;
  onChange: (name: string, value: string) => void;
  onRefreshClipboard: () => void;
  compact?: boolean;
}

export const VariableForm: React.FC<VariableFormProps> = ({
  variables,
  values,
  clipboardText,
  onChange,
  onRefreshClipboard,
  compact = false,
}) => {
  if (variables.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 text-xs text-zinc-400">
        当前模板无需填写动态变量，可直接一键复制或粘贴使用。
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {variables.map((v) => {
        if (v.kind === 'clipboard') {
          const current = values.clipboard !== undefined ? values.clipboard : clipboardText;
          return (
            <div key={v.name} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-indigo-300">
                  <Clipboard className="h-3.5 w-3.5 shrink-0" />
                  <span>{`{{clipboard}}`}</span>
                  <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-300">
                    自动读取剪贴板
                  </span>
                </label>
                <button
                  type="button"
                  onClick={onRefreshClipboard}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <RefreshCw className="h-3 w-3" />
                  重新读取
                </button>
              </div>
              <textarea
                rows={compact ? 2 : 3}
                value={current}
                onChange={(e) => onChange('clipboard', e.target.value)}
                placeholder="剪贴板为空，可在此直接粘贴或输入内容..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-2 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500/70 focus:outline-none"
              />
            </div>
          );
        }

        if (v.kind === 'select' && v.options) {
          const current = values[v.name] ?? v.defaultValue ?? v.options[0];
          return (
            <div key={v.name} className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                {v.name}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {v.options.map((opt) => {
                  const active = current === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChange(v.name, opt)}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                        active
                          ? 'border-indigo-500/80 bg-indigo-500/20 text-indigo-200 shadow-sm'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        const hasExplicit = Object.prototype.hasOwnProperty.call(values, v.name);
        const currentValue = hasExplicit ? values[v.name] : (v.defaultValue ?? '');
        const isEmptyRequired = !currentValue.trim() && v.defaultValue === undefined;

        if (v.kind === 'multiline') {
          return (
            <div key={v.name} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-zinc-300">{v.name}</label>
                {isEmptyRequired && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-400">
                    <AlertCircle className="h-3 w-3" />
                    待填写
                  </span>
                )}
              </div>
              <textarea
                rows={compact ? 2 : 4}
                value={currentValue}
                onChange={(e) => onChange(v.name, e.target.value)}
                placeholder={`请输入 ${v.name}...`}
                className={`w-full rounded-lg border bg-zinc-950/90 px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500/70 focus:outline-none ${
                  isEmptyRequired ? 'border-amber-500/40' : 'border-zinc-800'
                }`}
              />
            </div>
          );
        }

        return (
          <div key={v.name} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-zinc-300">{v.name}</label>
              {isEmptyRequired && (
                <span className="inline-flex items-center gap-1 text-[10px] text-amber-400">
                  <AlertCircle className="h-3 w-3" />
                  待填写
                </span>
              )}
            </div>
            <input
              type="text"
              value={currentValue}
              onChange={(e) => onChange(v.name, e.target.value)}
              placeholder={v.defaultValue ? `默认：${v.defaultValue}（清空可置空）` : `请输入 ${v.name}...`}
              className={`w-full rounded-lg border bg-zinc-950/90 px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500/70 focus:outline-none ${
                isEmptyRequired ? 'border-amber-500/40' : 'border-zinc-800'
              }`}
            />
          </div>
        );
      })}
    </div>
  );
};
