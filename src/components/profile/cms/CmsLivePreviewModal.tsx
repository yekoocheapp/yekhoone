"use client";

import React, { useEffect, useState } from "react";
import {
  ExternalLink,
  Eye,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";

interface CmsLivePreviewModalProps {
  open: boolean;
  versionNumber: number;
  onClose: () => void;
}

type ViewportMode = "desktop" | "tablet" | "mobile";

export default function CmsLivePreviewModal({
  open,
  versionNumber,
  onClose,
}: CmsLivePreviewModalProps) {
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(1);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const enableDraft = async () => {
      setReady(false);
      setError(null);
      try {
        const res = await fetch("/api/cms/draft", { method: "POST" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "امکان فعال‌سازی حالت پیش‌نمایش وجود ندارد.");
        }
        if (active) {
          setNonce((n) => n + 1);
          setReady(true);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "خطا در فعال‌سازی Draft Mode");
        }
      }
    };
    enableDraft();
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleCloseAndExitDraft = async () => {
    setClosing(true);
    try {
      await fetch("/api/cms/draft/disable", { method: "POST" });
    } catch {
      // ignore network error on close
    } finally {
      setClosing(false);
      onClose();
    }
  };

  const frameWidthClass =
    viewport === "mobile"
      ? "w-[390px] max-w-full"
      : viewport === "tablet"
      ? "w-[768px] max-w-full"
      : "w-full";

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[80] bg-slate-950/92 backdrop-blur-md flex flex-col p-3 sm:p-5"
    >
      {/* Top Preview Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-900 border border-amber-500/40 mb-3 shadow-xl">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
          <Eye className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-black text-white">
            پیش‌نمایش زنده پیش‌نویس (Next.js Draft Mode • نسخه v{versionNumber})
          </span>
        </div>

        {/* Viewport Switcher */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => setViewport("desktop")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
              viewport === "desktop"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>دسکتاپ</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport("tablet")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
              viewport === "tablet"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Tablet className="w-3.5 h-3.5" />
            <span>تبلت</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport("mobile")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
              viewport === "mobile"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>موبایل</span>
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>بارگذاری مجدد</span>
          </button>

          <a
            href="/api/cms/draft?redirect=/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/35 text-sky-300 border border-sky-500/40 font-bold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>تب جداگانه</span>
          </a>

          <button
            type="button"
            disabled={closing}
            onClick={handleCloseAndExitDraft}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{closing ? "در حال خروج..." : "بستن و خروج از Draft"}</span>
          </button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="flex-1 min-h-0 flex items-center justify-center rounded-2xl bg-slate-900/60 border border-slate-800 overflow-hidden p-2">
        {error ? (
          <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm text-center max-w-md">
            {error}
          </div>
        ) : !ready ? (
          <div className="flex flex-col items-center gap-3 text-slate-400 text-xs">
            <RefreshCw className="w-7 h-7 animate-spin text-amber-400" />
            <span>در حال فعال‌سازی حالت پیش‌نمایش امن (Draft Mode)...</span>
          </div>
        ) : (
          <iframe
            key={nonce}
            src={`/?cms_preview=${nonce}`}
            title="پیش‌نمایش زنده سایت یه خونه"
            className={`${frameWidthClass} h-full rounded-xl border border-slate-700 bg-slate-950 shadow-2xl transition-all duration-300`}
          />
        )}
      </div>
    </div>
  );
}
