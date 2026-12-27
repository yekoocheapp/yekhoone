"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Share, PlusSquare, Smartphone, X } from "lucide-react";

const DISMISS_KEY = "yekhoone_ios_pwa_dismissed_v1";

export default function IosPwaInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register Service Worker quietly only in production so dev builds never serve stale cached chunks
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // Ignore registration errors in restricted browsing contexts
        });
      } else {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister()))
          .catch(() => {});
        try {
          if ("caches" in window) {
            window.caches
              .keys()
              .then((keys) =>
                Promise.all(
                  keys
                    .filter((k) => k.startsWith("yekhoone-pwa-"))
                    .map((k) => window.caches.delete(k))
                )
              )
              .catch(() => {});
          }
        } catch {
          // ignore cache access errors
        }
      }
    }

    const ua = window.navigator.userAgent || "";
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (!isIos || isStandalone) return;

    try {
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
      if (dismissedAt && Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000) return;
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:right-4 sm:w-96 z-50 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-amber-400/35 shadow-[0_18px_50px_rgba(0,0,0,0.85)] p-4 text-right">
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-black text-white">نصب رایگان «یه خونه» روی آیفون</div>
            <div className="text-[11px] text-amber-300/90">بدون نیاز به اپ‌استور • تمام‌صفحه و همیشگی</div>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="بستن"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <ol className="space-y-1.5 text-[11px] text-slate-200 leading-relaxed mb-3">
        <li className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center shrink-0">
            ۱
          </span>
          <span>در پایین سافاری روی دکمه</span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-bold">
            <Share className="w-3 h-3" /> Share
          </span>
          <span>بزنید.</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center shrink-0">
            ۲
          </span>
          <span>گزینه</span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-bold">
            <PlusSquare className="w-3 h-3" /> Add to Home Screen
          </span>
          <span>را انتخاب کنید.</span>
        </li>
      </ol>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
        <Link
          href="/app"
          onClick={dismiss}
          className="text-[11px] font-bold text-amber-400 hover:text-amber-300 transition-colors"
        >
          مشاهده صفحه دانلود اپ ←
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
        >
          متوجه شدم
        </button>
      </div>
    </div>
  );
}
