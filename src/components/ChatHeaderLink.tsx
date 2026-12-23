"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { toPersianDigits } from "@yekhoone/shared";

interface ConversationUnreadItem {
  unreadCount?: number;
}

export default function ChatHeaderLink() {
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const fetchUnread = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/conversations");
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.conversations)) {
        const total = (data.conversations as ConversationUnreadItem[]).reduce(
          (sum, c) => sum + (Number(c.unreadCount) || 0),
          0
        );
        setUnreadCount(total);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void fetchUnread();
    }, 0);

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      void fetchUnread();
    }, 30000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [fetchUnread]);

  return (
    <Link
      href="/chat"
      title={
        unreadCount > 0
          ? `چت آنلاین (${toPersianDigits(unreadCount)} پیام خوانده‌نشده)`
          : "چت آنلاین"
      }
      aria-label="چت آنلاین"
      className="relative h-9 w-9 sm:h-10 sm:w-10 inline-flex items-center justify-center rounded-xl bg-white/[0.07] hover:bg-sky-500/20 backdrop-blur-md border border-white/15 hover:border-sky-400/50 text-slate-200 hover:text-sky-300 transition-all shadow-sm shrink-0"
    >
      <MessageSquare className="w-4 h-4" />
      {unreadCount > 0 && (
        <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center ring-2 ring-slate-950 shadow-lg shadow-amber-500/40 animate-pulse">
          {unreadCount > 99 ? "۹۹+" : toPersianDigits(unreadCount)}
        </span>
      )}
    </Link>
  );
}
