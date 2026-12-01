import React, { useEffect, useState } from 'react';
import { Coffee, ExternalLink, Heart, ShieldCheck, Sparkles, Star, X } from 'lucide-react';

interface SponsorModalProps {
  open: boolean;
  onClose: () => void;
}

export const SponsorModal: React.FC<SponsorModalProps> = ({ open, onClose }) => {
  const [imgMissing, setImgMissing] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-100">请作者喝杯咖啡</h3>
              <p className="text-xs text-zinc-400">100% 开源免费 · 本地优先 · 无广告无追踪</p>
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

        <p className="mt-4 text-xs leading-relaxed text-zinc-300">
          如果 <span className="font-medium text-indigo-300">AI Prompt</span>{' '}
          帮你省下了每天反复复制粘贴提示词的时间，欢迎点亮 GitHub Star 或微信扫码赞赏，支持作者持续维护！
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col items-center rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 text-center">
            {!imgMissing ? (
              <img
                src="/sponsors/wechat.jpg"
                alt="安和昴的微信赞赏码"
                onError={() => setImgMissing(true)}
                className="h-40 w-40 rounded-xl bg-white object-contain p-1.5 shadow-lg"
              />
            ) : (
              <div className="flex h-40 w-40 flex-col items-center justify-center rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/5 text-xs font-medium text-emerald-400">
                <span>微信赞赏码</span>
                <span className="mt-1 text-[10px] opacity-70">public/sponsors/wechat.jpg</span>
              </div>
            )}
            <span className="mt-2.5 text-xs font-medium text-zinc-200">微信赞赏码</span>
            <span className="mt-0.5 text-[11px] text-zinc-500">扫码请作者喝杯咖啡</span>
          </div>

          <div className="flex flex-col items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 text-center">
            <div className="flex flex-1 flex-col items-center justify-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
                <Sparkles className="h-6 w-6" />
              </div>
              <span className="mt-3 text-sm font-semibold text-zinc-100">爱发电 (Afdian)</span>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                支持微信 / 支付宝在线发电，订阅或一次性打赏开发者。
              </p>
            </div>
            <a
              href="https://ifdian.net/a/Olivia404"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-violet-500"
            >
              前往爱发电支持
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/50 px-3 py-2 text-[11px] text-zinc-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            安全提示：请认准作者官方仓库发布版本，微信扫码核对赞赏昵称「安和昴」。
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5">
          <a
            href="https://github.com/Lhh440/ai-prompt"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-xs text-zinc-300 transition hover:text-indigo-300"
          >
            <Star className="h-4 w-4 text-amber-400" />
            <span>欢迎来 GitHub 提 Issue / PR 或点 Star</span>
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[11px] font-medium text-amber-300">
            <Sparkles className="h-3 w-3" />
            MIT Open Source
          </span>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-4 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
          >
            <Heart className="h-3.5 w-3.5 text-rose-400" />
            感谢支持，继续使用
          </button>
        </div>
      </div>
    </div>
  );
};
