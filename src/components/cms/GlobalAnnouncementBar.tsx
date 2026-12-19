"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Megaphone, X } from "lucide-react";
import { useCmsConfig } from "@/context/CmsConfigContext";
import { isAnnouncementCurrentlyActive } from "@/lib/cms/siteConfigSchema";

const STORAGE_KEY = "yk_ann_dismissed_key";
const DISMISS_EVENT = "yk:announcement-dismiss";

function subscribeDismissed(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener(DISMISS_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(DISMISS_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function getDismissedSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

const THEME_STYLES = {
  amber: {
    bar: "bg-gradient-to-l from-amber-500/95 via-amber-400/95 to-orange-400/95 text-slate-950 border-b border-amber-300/60",
    badge: "bg-slate-950/15 text-slate-950 border border-slate-950/20",
    link: "bg-slate-950 text-amber-300 hover:bg-slate-900",
    close: "hover:bg-slate-950/15 text-slate-900",
  },
  emerald: {
    bar: "bg-gradient-to-l from-emerald-600/95 via-emerald-500/95 to-teal-500/95 text-slate-950 border-b border-emerald-300/50",
    badge: "bg-slate-950/15 text-slate-950 border border-slate-950/20",
    link: "bg-slate-950 text-emerald-300 hover:bg-slate-900",
    close: "hover:bg-slate-950/15 text-slate-950",
  },
  sky: {
    bar: "bg-gradient-to-l from-sky-600/95 via-sky-500/95 to-indigo-500/95 text-white border-b border-sky-300/40",
    badge: "bg-white/15 text-white border border-white/25",
    link: "bg-white text-slate-950 hover:bg-slate-100",
    close: "hover:bg-white/15 text-white",
  },
  rose: {
    bar: "bg-gradient-to-l from-rose-600/95 via-rose-500/95 to-pink-600/95 text-white border-b border-rose-300/40",
    badge: "bg-white/15 text-white border border-white/25",
    link: "bg-white text-rose-700 hover:bg-rose-50",
    close: "hover:bg-white/15 text-white",
  },
} as const;

export default function GlobalAnnouncementBar() {
  const { config } = useCmsConfig();
  const bar = config.announcementBar;
  const dismissKey = `yk_ann:${bar.text}:${bar.linkHref}`;

  const dismissedKey = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    () => null
  );

  const isActive = useMemo(() => isAnnouncementCurrentlyActive(bar), [bar]);

  if (!isActive) return null;
  if (bar.dismissible && dismissedKey === dismissKey) return null;

  const styles = THEME_STYLES[bar.theme] || THEME_STYLES.amber;
  const isExternal = /^https?:\/\//i.test(bar.linkHref);

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(STORAGE_KEY, dismissKey);
      window.dispatchEvent(new Event(DISMISS_EVENT));
    } catch {}
  };

  return (
    <div dir="rtl" className={`w-full px-3 sm:px-6 py-2 text-xs font-bold ${styles.bar}`}>
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 flex-1 min-w-0">
          <Megaphone className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
          {bar.badgeText && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${styles.badge}`}>
              {bar.badgeText}
            </span>
          )}
          <span className="leading-snug truncate sm:whitespace-normal">{bar.text}</span>
          {bar.linkHref && bar.linkLabel && (
            isExternal ? (
              <a
                href={bar.linkHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold transition-colors shrink-0 ${styles.link}`}
              >
                <span>{bar.linkLabel}</span>
                <ArrowLeft className="w-3 h-3" />
              </a>
            ) : (
              <Link
                href={bar.linkHref}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold transition-colors shrink-0 ${styles.link}`}
              >
                <span>{bar.linkLabel}</span>
                <ArrowLeft className="w-3 h-3" />
              </Link>
            )
          )}
        </div>

        {bar.dismissible && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="بستن اعلان"
            className={`p-1 rounded-lg transition-colors shrink-0 cursor-pointer ${styles.close}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
