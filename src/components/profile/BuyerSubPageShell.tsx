"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useUser } from "@/context/UserContext";
import BuyerDashboardView, { BuyerTab } from "@/components/profile/BuyerDashboardView";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";

interface BuyerSubPageShellProps {
  tab: Exclude<BuyerTab, "overview" | "settings">;
  title: string;
  subtitle?: string;
}

export default function BuyerSubPageShell({ tab, title, subtitle }: BuyerSubPageShellProps) {
  const router = useRouter();
  const { baseUser, currentRole } = useUser();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && (!baseUser || currentRole === "guest")) {
      router.replace("/auth?mode=signin");
    }
  }, [mounted, baseUser, currentRole, router]);

  if (!mounted || !baseUser || currentRole === "guest") {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-400" dir="rtl">
        <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mb-3" />
        <p className="text-sm font-semibold">در حال بارگذاری اطلاعات...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500/30" dir="rtl">
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 hover:text-white transition-all group"
            >
              <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
              <span>بازگشت به پروفایل</span>
            </Link>

            <div className="hidden sm:block">
              <h1 className="text-sm sm:text-base font-black text-white">{title}</h1>
              {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
            </div>
          </div>

          <Link href="/" className="flex items-center gap-2">
            <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-amber-500/30">
              <Image src="/logo.jpg" alt="یه خونه" fill className="object-cover" />
            </div>
            <span className="text-base font-black text-amber-400">یه خونه</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {tab === "favorites" ? (
          <BookmarkedPropertiesPanel />
        ) : (
          <BuyerDashboardView initialTab={tab} standaloneMode />
        )}
      </main>
    </div>
  );
}
