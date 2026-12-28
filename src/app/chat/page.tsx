"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Home,
  Map as MapIcon,
  User,
  Lock,
  MessageSquare,
  RefreshCw,
  ExternalLink
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import ModuleGate from "@/components/modules/ModuleGate";

function ChatPageInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const { baseUser, currentRole, locationReady } = useUser();

  const isAuthenticated = Boolean(baseUser && currentRole !== "guest");

  return (
    <div
      dir="rtl"
      className="h-dvh bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans"
    >
      {/* Compact Telegram-Web-style Top Navigation Bar */}
      <header className="h-14 shrink-0 border-b border-slate-800 bg-slate-950/90 backdrop-blur-xl px-3 sm:px-5 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 group shrink-0"
            title="بازگشت به صفحه اصلی یه خونه"
          >
            <div className="relative w-8 h-8 rounded-xl overflow-hidden ring-1 ring-amber-400/40 group-hover:ring-amber-300 transition-all shrink-0">
              <Image src="/logo.jpg" alt="لوگو یه خونه" fill className="object-cover" />
            </div>
            <span className="text-base font-black bg-gradient-to-l from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent whitespace-nowrap">
              یه خونه
            </span>
          </Link>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-300 text-[11px] font-bold whitespace-nowrap">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>گفتگوهای آنلاین یه خونه</span>
          </span>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">صفحه اصلی</span>
          </Link>
          <Link
            href="/map"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">نقشه</span>
          </Link>
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">پروفایل</span>
          </Link>
        </nav>
      </header>

      {/* Main Content */}
      {!locationReady ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
          <RefreshCw className="w-6 h-6 text-amber-400 animate-spin" />
          <span>در حال بررسی حساب کاربری...</span>
        </div>
      ) : !isAuthenticated ? (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900/80 border border-slate-800 p-8 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-lg font-black text-white">ورود به گفتگوهای آنلاین</h1>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                برای مشاهده صندوق پیام‌ها، گفتگوی زنده با آگهی‌دهندگان و دریافت فایل یا پیام صوتی، لطفاً وارد حساب کاربری خود شوید.
              </p>
            </div>
            <Link
              href={`/auth?next=${encodeURIComponent(initialId ? `/chat?id=${initialId}` : "/chat")}`}
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-colors"
            >
              <span>ورود یا ثبت‌نام</span>
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <main className="flex-1 min-h-0 p-2 sm:p-4 max-w-[1600px] w-full mx-auto flex flex-col">
          <ChatInboxPanel initialConversationId={initialId} fullScreen />
        </main>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <ModuleGate moduleId="liveChat">
      <Suspense
        fallback={
          <div
            dir="rtl"
            className="h-dvh bg-slate-950 text-slate-400 flex flex-col items-center justify-center gap-3 text-xs"
          >
            <RefreshCw className="w-6 h-6 text-amber-400 animate-spin" />
            <span>در حال بارگذاری چت آنلاین...</span>
          </div>
        }
      >
        <ChatPageInner />
      </Suspense>
    </ModuleGate>
  );
}
