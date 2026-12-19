"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Eye, LogOut, Settings2 } from "lucide-react";
import { useCmsConfig } from "@/context/CmsConfigContext";

export default function DraftPreviewBanner() {
  const { isDraftPreview, versionNumber, adminPanelPath, refreshConfig } = useCmsConfig();
  const pathname = usePathname();
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  if (!isDraftPreview) return null;
  if (adminPanelPath && pathname?.startsWith(adminPanelPath)) return null;

  const handleExitPreview = async () => {
    setExiting(true);
    try {
      await fetch("/api/cms/draft/disable", { method: "POST" });
      await refreshConfig();
      router.refresh();
      if (typeof window !== "undefined") {
        window.location.reload();
      }
    } catch {
      setExiting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[70] max-w-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-amber-400/50 shadow-[0_12px_40px_rgba(0,0,0,0.75)] text-xs">
        <div className="flex items-center gap-2 text-amber-200">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
          <Eye className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-bold">
            حالت پیش‌نمایش پیش‌نویس (Draft Mode • نسخه v{versionNumber})
          </span>
        </div>

        <div className="flex items-center gap-2">
          {adminPanelPath && (
            <Link
              href={adminPanelPath}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5 text-amber-400" />
              <span>بازگشت به استودیوی CMS</span>
            </Link>
          )}

          <button
            type="button"
            disabled={exiting}
            onClick={handleExitPreview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{exiting ? "در حال خروج..." : "خروج از پیش‌نمایش"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
