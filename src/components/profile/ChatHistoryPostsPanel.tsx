"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  Maximize2,
  CheckSquare,
  Square,
  AlertTriangle,
  X,
  Clock,
  ExternalLink
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";
import { formatLastSeenFa } from "@/components/chat/ChatMessageBubble";
import PropertyChatModal from "@/components/PropertyChatModal";
import SystemSupportDrawer, { type SystemNotificationMsg } from "@/components/SystemSupportDrawer";
import VerifiedBadge from "@/components/VerifiedBadge";

interface ConversationHistoryItem {
  id: string;
  propertyId: number;
  isOwner: boolean;
  property: {
    id: number;
    title: string;
    district: string;
    type: string;
    coverImage: string;
    chatHoursAllDay?: boolean;
    chatStartHour?: number;
    chatEndHour?: number;
  };
  otherParty: {
    id: string;
    fullName: string;
    role: string;
    isOnline?: boolean;
    lastSeenAt?: string | null;
  };
  lastMessage: {
    id: string;
    body: string;
    senderId: string;
    isRead: boolean;
    createdAt: string;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

type DeleteTarget =
  | { mode: "single"; conv: ConversationHistoryItem }
  | { mode: "selected"; ids: string[] }
  | { mode: "all" }
  | null;

function formatHistoryDateFa(iso?: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(d);
  } catch {
    return "";
  }
}

export default function ChatHistoryPostsPanel() {
  const [conversations, setConversations] = useState<ConversationHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerConv, setDrawerConv] = useState<ConversationHistoryItem | null>(null);
  const [highlightedConvId, setHighlightedConvId] = useState<string | null>(null);
  const [pendingOpenPropertyId, setPendingOpenPropertyId] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const raw = new URLSearchParams(window.location.search).get("openProperty");
    const num = raw ? Number(raw) : NaN;
    if (Number.isFinite(num) && num > 0) return num;
    const win = window as unknown as { __ykPendingNotifPropertyId?: number };
    const cached = Number(win.__ykPendingNotifPropertyId);
    if (Number.isFinite(cached) && cached > 0) {
      delete win.__ykPendingNotifPropertyId;
      return cached;
    }
    return null;
  });
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [systemMessages, setSystemMessages] = useState<SystemNotificationMsg[]>([]);
  const [supportDrawerOpen, setSupportDrawerOpen] = useState<boolean>(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const fetchHistory = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/chat/conversations", { cache: "no-store" });
      if (!res.ok) {
        setErrorMsg("خطا در دریافت سوابق گفتگوها.");
        return;
      }
      const data = await res.json();
      if (data?.success && Array.isArray(data.conversations)) {
        const list = data.conversations as ConversationHistoryItem[];
        setConversations(list);
        setSelectedIds((prev) => {
          const valid = new Set(list.map((c) => c.id));
          const next = new Set<string>();
          prev.forEach((id) => {
            if (valid.has(id)) next.add(id);
          });
          return next;
        });
      }
    } catch {
      setErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchHistory();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchHistory]);

  // Fetch official YeKhoone system messages for the pinned verified support card
  const fetchSystemMessages = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.notifications)) {
        const sys = (data.notifications as SystemNotificationMsg[]).filter((n) => n.type === "system");
        setSystemMessages(sys);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchSystemMessages();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchSystemMessages]);

  // Listen for live clicks on chat notifications even while already on /profile?tab=chat
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ propertyId?: number }>).detail;
      const propId = Number(detail?.propertyId);
      if (Number.isFinite(propId) && propId > 0) {
        const win = window as unknown as { __ykPendingNotifPropertyId?: number };
        delete win.__ykPendingNotifPropertyId;
        setPendingOpenPropertyId(propId);
        void fetchHistory();
      }
    };
    window.addEventListener("yekhoone:open-chat-from-notif", handler);
    return () => window.removeEventListener("yekhoone:open-chat-from-notif", handler);
  }, [fetchHistory]);

  // Auto-open left chat drawer & highlight green border when navigated from a chat notification
  useEffect(() => {
    if (!pendingOpenPropertyId || conversations.length === 0) return;
    const match = conversations.find((c) => c.propertyId === pendingOpenPropertyId);
    if (!match) return;

    const timer = setTimeout(() => {
      setHighlightedConvId(match.id);
      setDrawerConv(match);
      setPendingOpenPropertyId(null);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("openProperty");
        window.history.replaceState({}, "", url.pathname + url.search);
      }
      cardRefs.current[match.id]?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [pendingOpenPropertyId, conversations]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredConversations = normalizedQuery
    ? conversations.filter((conv) => {
        const haystack = [
          conv.otherParty.fullName,
          conv.property.title,
          conv.property.district,
          conv.lastMessage?.body || ""
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : conversations;

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const allFilteredSelected =
    filteredConversations.length > 0 &&
    filteredConversations.every((c) => selectedIds.has(c.id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredConversations.forEach((c) => next.delete(c.id));
      } else {
        filteredConversations.forEach((c) => next.add(c.id));
      }
      return next;
    });
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      if (deleteTarget.mode === "single") {
        const res = await fetch(`/api/chat/conversations/${deleteTarget.conv.id}`, {
          method: "DELETE"
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setErrorMsg(data.error || "حذف گفتگو ناموفق بود.");
          return;
        }
        setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.conv.id));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(deleteTarget.conv.id);
          return next;
        });
        if (drawerConv?.id === deleteTarget.conv.id) setDrawerConv(null);
      } else {
        const payload =
          deleteTarget.mode === "all" ? { all: true } : { ids: deleteTarget.ids };
        const res = await fetch("/api/chat/conversations", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setErrorMsg(data.error || "حذف گفتگوها ناموفق بود.");
          return;
        }
        if (deleteTarget.mode === "all") {
          setConversations([]);
          setSelectedIds(new Set());
          setDrawerConv(null);
        } else {
          const removed = new Set(deleteTarget.ids);
          setConversations((prev) => prev.filter((c) => !removed.has(c.id)));
          setSelectedIds(new Set());
          if (drawerConv && removed.has(drawerConv.id)) setDrawerConv(null);
        }
      }
      setDeleteTarget(null);
    } catch {
      setErrorMsg("خطا در ارتباط با سرور هنگام حذف گفتگو.");
    } finally {
      setDeleting(false);
    }
  };

  const unreadSystemCount = systemMessages.filter((m) => !m.isRead).length;
  const latestSystemMsg = systemMessages[0] ?? null;
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const showOfficialCard =
    !trimmedSearch ||
    "اطلاعیه‌های یه‌خونه".toLowerCase().includes(trimmedSearch) ||
    "اطلاعیه".includes(trimmedSearch) ||
    "اطلاعیه های یه خونه".includes(trimmedSearch) ||
    "پشتیبانی".includes(trimmedSearch) ||
    "رسمی".includes(trimmedSearch) ||
    systemMessages.some(
      (m) =>
        m.title.toLowerCase().includes(trimmedSearch) ||
        m.message.toLowerCase().includes(trimmedSearch)
    );

  const officialNotificationsCard = (
    <div
      key="official-yekhoone-notifications"
      role="button"
      tabIndex={0}
      onClick={() => setSupportDrawerOpen(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSupportDrawerOpen(true);
        }
      }}
      className="group rounded-2xl p-4 border transition-all flex flex-col gap-3 cursor-pointer bg-gradient-to-br from-sky-950/75 via-slate-900/95 to-indigo-950/60 border-[#38bdf8]/45 hover:border-[#38bdf8]/85 shadow-lg shadow-sky-950/40 ring-1 ring-[#38bdf8]/20"
    >
      <div className="flex items-start gap-3">
        <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-950 border border-[#38bdf8]/60 shadow-md shadow-sky-500/20 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.jpg"
            alt="لوگوی یه‌خونه"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <h4 className="text-sm font-black text-white truncate">
                اطلاعیه‌های یه‌خونه
              </h4>
              <VerifiedBadge
                size="xs"
                title="حساب رسمی و تأییدشده سامانه یه‌خونه"
              />
              <span className="px-2 py-0.5 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[10px] font-extrabold text-[#38bdf8] shrink-0">
                رسمی
              </span>
            </div>

            {unreadSystemCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#38bdf8] text-slate-950 text-[10px] font-black shrink-0 shadow-md shadow-sky-500/35">
                {formatPersianNumber(unreadSystemCount)} جدید
              </span>
            )}
          </div>

          <p className="text-xs font-semibold text-[#38bdf8] truncate">
            {latestSystemMsg
              ? latestSystemMsg.title
              : "اطلاعیه‌های امنیتی و پیام‌های رسمی سامانه یه‌خونه"}
          </p>

          <p className="text-xs text-slate-300/90 truncate">
            {latestSystemMsg?.message ||
              "اعلان‌های رسمی، وضعیت آگهی‌ها و پیام‌های مدیریت سامانه"}
          </p>

          <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-0.5">
            <Clock className="w-3 h-3 shrink-0 text-[#38bdf8]/80" />
            <span>
              {latestSystemMsg
                ? formatHistoryDateFa(latestSystemMsg.createdAt)
                : "کانال رسمی سامانه"}
            </span>
            <span>•</span>
            <span className="text-[#38bdf8] font-bold">یک‌طرفه</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#38bdf8]/20">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSupportDrawerOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/40 text-[#38bdf8] text-[11px] font-black transition-colors cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>مشاهده اطلاعیه‌ها</span>
        </button>

        <span className="text-[10px] text-slate-400">
          پیام‌های رسمی سامانه
        </span>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="space-y-4 animate-fadeIn">
      {/* Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2 flex-wrap">
            <MessageSquare className="w-5 h-5 text-sky-400" />
            <span>سوابق گفتگوها</span>
            {conversations.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold">
                {formatPersianNumber(conversations.length)} گفتگو
              </span>
            )}
            {totalUnread > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-black">
                {formatPersianNumber(totalUnread)} پیام جدید
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            روی هر گفتگو کلیک کنید تا در کشوی سمت چپ باز شود، یا با آیکون تمام‌صفحه وارد صفحه اختصاصی چت شوید.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Link
            href="/chat"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-black border border-sky-500/35 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>ورود به چت تمام‌صفحه</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void fetchHistory();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700/70 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loading ? "animate-spin" : ""}`} />
            <span>به‌روزرسانی</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search & Bulk Action Toolbar */}
      {conversations.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/50 border border-slate-800">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در نام کاربر، عنوان آگهی یا محله..."
              className="w-full h-9 pr-9 pl-8 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500/60 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="پاک کردن جستجو"
                className="p-1 text-slate-500 hover:text-slate-200 absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                allFilteredSelected
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
              }`}
            >
              {allFilteredSelected ? (
                <CheckSquare className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              <span>
                {allFilteredSelected
                  ? "لغو انتخاب همه"
                  : `انتخاب همه (${formatPersianNumber(filteredConversations.length)})`}
              </span>
            </button>

            {selectedIds.size > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({ mode: "selected", ids: Array.from(selectedIds) })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-black transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف انتخاب‌شده‌ها ({formatPersianNumber(selectedIds.size)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* List States */}
      {loading ? (
        <div className="py-16 text-center rounded-3xl bg-slate-900/40 border border-slate-800 space-y-3">
          <RefreshCw className="w-7 h-7 text-amber-400 animate-spin mx-auto" />
          <p className="text-xs text-slate-400">در حال دریافت سوابق گفتگوها...</p>
        </div>
      ) : conversations.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {officialNotificationsCard}
          <div className="text-center py-10 px-4 rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 space-y-3 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-500">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-black text-white">هنوز گفتگوی کاربری ثبت نشده است</h4>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                با کلیک روی «چت آنلاین» در صفحه هر آگهی می‌توانید با آگهی‌دهنده گفتگو کنید.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>مشاهده آگهی‌ها</span>
            </Link>
          </div>
        </div>
      ) : filteredConversations.length === 0 && !showOfficialCard ? (
        <div className="py-12 text-center rounded-3xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400">
          گفتگویی با عبارت «{searchQuery}» یافت نشد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {showOfficialCard && officialNotificationsCard}
          {filteredConversations.map((conv) => {
            const isSelected = selectedIds.has(conv.id);
            const isOnline = Boolean(conv.otherParty.isOnline);
            const isHighlighted = conv.unreadCount > 0 || conv.id === highlightedConvId;
            return (
              <div
                key={conv.id}
                ref={(el) => {
                  cardRefs.current[conv.id] = el;
                }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setDrawerConv(conv);
                  if (conv.id === highlightedConvId) {
                    setHighlightedConvId(null);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setDrawerConv(conv);
                    if (conv.id === highlightedConvId) {
                      setHighlightedConvId(null);
                    }
                  }
                }}
                className={`group rounded-2xl p-4 border transition-all flex flex-col gap-3 cursor-pointer ${
                  isHighlighted
                    ? "yk-chat-post-unread"
                    : isSelected
                    ? "bg-amber-500/10 border-amber-500/50"
                    : "bg-slate-900/70 border-slate-800 hover:border-sky-500/40 hover:bg-slate-900"
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Selection Checkbox */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectOne(conv.id);
                    }}
                    aria-label={isSelected ? "لغو انتخاب گفتگو" : "انتخاب گفتگو"}
                    className={`mt-1 p-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                      isSelected
                        ? "text-amber-400 hover:bg-amber-500/20"
                        : "text-slate-500 hover:text-slate-200 hover:bg-slate-800"
                    }`}
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>

                  {/* Property Thumbnail + Online Dot */}
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 shrink-0">
                    <Image
                      src={conv.property.coverImage}
                      alt={conv.property.title}
                      fill
                      className="object-cover"
                    />
                    <span
                      title={isOnline ? "آنلاین" : formatLastSeenFa(conv.otherParty.lastSeenAt)}
                      className={`absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                        isOnline ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                      }`}
                    />
                  </div>

                  {/* Details */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="text-sm font-black text-white truncate">
                          {conv.otherParty.fullName}
                        </h4>
                        <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-300 shrink-0">
                          {conv.isOwner ? "متقاضی آگهی شما" : "آگهی‌دهنده"}
                        </span>
                      </div>

                      {conv.unreadCount > 0 ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black shrink-0 shadow-md shadow-emerald-500/40 animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                          <span>{formatPersianNumber(conv.unreadCount)} جدید</span>
                        </span>
                      ) : conv.id === highlightedConvId ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/60 text-[10px] font-black shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                          <span>پیام جدید</span>
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs font-semibold text-amber-300/90 truncate">
                      {conv.property.title}
                      {conv.property.district ? ` • ${conv.property.district}` : ""}
                    </p>

                    <p className="text-xs text-slate-400 truncate">
                      {conv.lastMessage?.body || "گفتگو ایجاد شد"}
                    </p>

                    <div className="flex items-center gap-2 text-[10px] text-slate-500 pt-0.5">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>
                        {formatHistoryDateFa(conv.lastMessage?.createdAt || conv.updatedAt)}
                      </span>
                      <span>•</span>
                      <span className={isOnline ? "text-emerald-400 font-bold" : ""}>
                        {isOnline ? "آنلاین" : "آفلاین"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDrawerConv(conv);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[11px] font-black transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>باز کردن چت</span>
                    </button>

                    <Link
                      href={`/chat?id=${conv.id}`}
                      onClick={(e) => e.stopPropagation()}
                      title="باز کردن تمام‌صفحه"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold transition-colors"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>تمام‌صفحه</span>
                    </Link>

                    <Link
                      href={`/property/${conv.propertyId}`}
                      onClick={(e) => e.stopPropagation()}
                      title="مشاهده آگهی"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-amber-300 text-[11px] font-bold transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span className="hidden sm:inline">آگهی</span>
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget({ mode: "single", conv });
                    }}
                    title="حذف این گفتگو"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">حذف</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Docked Left-Side Chat Drawer (opens when user clicks a post card) */}
      {drawerConv && (
        <PropertyChatModal
          isOpen={Boolean(drawerConv)}
          onClose={() => {
            setDrawerConv(null);
            void fetchHistory();
          }}
          initialConversationId={drawerConv.id}
          propertyId={drawerConv.propertyId}
          propertyTitle={drawerConv.property.title}
          propertyDistrict={drawerConv.property.district}
          ownerName={drawerConv.otherParty.fullName}
          chatHoursAllDay={drawerConv.property.chatHoursAllDay ?? true}
          chatStartHour={drawerConv.property.chatStartHour ?? 9}
          chatEndHour={drawerConv.property.chatEndHour ?? 22}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">
                  {deleteTarget.mode === "single"
                    ? "حذف این گفتگو"
                    : deleteTarget.mode === "all"
                    ? "حذف تمام سوابق گفتگوها"
                    : `حذف ${formatPersianNumber(deleteTarget.ids.length)} گفتگوی انتخاب‌شده`}
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {deleteTarget.mode === "single"
                    ? `آیا از حذف گفتگوی مربوط به «${deleteTarget.conv.property.title}» با ${deleteTarget.conv.otherParty.fullName} مطمئن هستید؟`
                    : deleteTarget.mode === "all"
                    ? "تمام گفتگوهای فعلی از سوابق چت شما پاک می‌شوند. آیا مطمئن هستید؟"
                    : `آیا از حذف ${formatPersianNumber(deleteTarget.ids.length)} گفتگوی انتخاب‌شده از سوابق چت خود مطمئن هستید؟`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void executeDelete()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
              >
                {deleting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>بله، حذف شود</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <SystemSupportDrawer
        open={supportDrawerOpen}
        onClose={() => setSupportDrawerOpen(false)}
        initialMessages={systemMessages}
        onMessagesRead={() => {
          void fetchSystemMessages();
        }}
      />
    </div>
  );
}
