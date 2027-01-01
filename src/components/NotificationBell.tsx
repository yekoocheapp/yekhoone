"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Bell, Bookmark, MessageSquare, Share2, CheckCheck, Clock, ExternalLink, UserPlus, CheckCircle2, AlertTriangle, ShieldCheck, Video, Trash2, CheckSquare, Square, X } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import SystemSupportDrawer from "@/components/SystemSupportDrawer";
import VerifiedBadge from "@/components/VerifiedBadge";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  propertyId: number | null;
  isRead: boolean;
  createdAt: string;
}

function formatNotificationTime(isoDate: string): string {
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "هم‌اکنون";
    if (diffMin < 60) return `${diffMin.toLocaleString("fa-IR")} دقیقه پیش`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr.toLocaleString("fa-IR")} ساعت پیش`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays.toLocaleString("fa-IR")} روز پیش`;
    return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(isoDate));
  } catch {
    return "";
  }
}

export default function NotificationBell({ align = "left" }: { align?: "left" | "right" } = {}) {
  const { baseUser } = useUser();
  const { confirm } = useDialog();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [focusedSystemId, setFocusedSystemId] = useState<string | null>(null);
  const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);
  const [bellPulse, setBellPulse] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!baseUser) return;
    try {
      setLoading(true);
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        const list = Array.isArray(data.notifications) ? data.notifications : [];
        setNotifications(list);
        setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : 0);
        seenIdsRef.current = new Set(list.map((n: NotificationItem) => n.id));
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [baseUser]);

  // Live visibility-aware polling (every 4s while tab is active + instant focus/event refresh)
  useEffect(() => {
    if (!baseUser) return;
    let active = true;
    let inFlight = false;

    const poll = (force = false) => {
      if (inFlight) return;
      if (!force && typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      inFlight = true;
      fetch("/api/notifications", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data?.success) return;
          const list: NotificationItem[] = Array.isArray(data.notifications)
            ? data.notifications
            : [];
          const count = typeof data.unreadCount === "number" ? data.unreadCount : 0;

          // Detect brand-new unread notifications arriving live (skip initial mount)
          if (seenIdsRef.current !== null) {
            const freshUnread = list.find(
              (n) => !n.isRead && !seenIdsRef.current!.has(n.id)
            );
            if (freshUnread) {
              setLiveToast(freshUnread);
              setBellPulse(true);
              if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
              toastTimerRef.current = setTimeout(() => {
                setLiveToast(null);
                setBellPulse(false);
              }, 5500);
            }
          }
          seenIdsRef.current = new Set(list.map((n) => n.id));
          setNotifications(list);
          setUnreadCount(count);
        })
        .catch(() => {})
        .finally(() => {
          inFlight = false;
        });
    };

    poll(true);
    const interval = setInterval(() => poll(false), 4000);
    const onFocus = () => poll(true);
    const onVisibility = () => {
      if (document.visibilityState === "visible") poll(true);
    };
    const onCustomRefresh = () => poll(true);

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("yekhoone:refresh-notifications", onCustomRefresh);

    return () => {
      active = false;
      clearInterval(interval);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("yekhoone:refresh-notifications", onCustomRefresh);
    };
  }, [baseUser]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  if (!baseUser) return null;

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      }
    } catch {}
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true })
      });
    } catch {}
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const toggleSelect = (id: string) => {
    setSelectionMode(true);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allSelected =
    notifications.length > 0 && notifications.every((n) => selectedIds.includes(n.id));

  const runDeleteNotifications = async (payload: { id?: string; ids?: string[]; all?: boolean }) => {
    setDeleting(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
      if (payload.all) {
        setNotifications([]);
        exitSelection();
      } else if (payload.ids) {
        const removed = new Set(payload.ids);
        setNotifications((prev) => prev.filter((n) => !removed.has(n.id)));
        exitSelection();
      } else if (payload.id) {
        setNotifications((prev) => prev.filter((n) => n.id !== payload.id));
        setSelectedIds((prev) => prev.filter((x) => x !== payload.id));
      }
    } catch {
      // ignore transient error
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAll = async () => {
    if (notifications.length === 0 || deleting) return;
    const ok = await confirm({
      title: "پاک کردن اعلان‌ها",
      message: "آیا از پاک کردن همه اعلان‌ها مطمئن هستید؟",
      confirmLabel: "پاک کردن همه",
      tone: "danger",
    });
    if (!ok) return;
    void runDeleteNotifications({ all: true });
  };

  return (
    <div ref={containerRef} className="relative" dir="rtl">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications();
        }}
        title="اعلان‌ها"
        aria-label="اعلان‌ها"
        className={`relative flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer ${
          bellPulse
            ? "bg-sky-500/25 border-sky-400 text-sky-300 scale-110 shadow-lg shadow-sky-500/30"
            : open || unreadCount > 0
            ? "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/20"
            : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800"
        }`}
      >
        <Bell className={`w-4 h-4 ${bellPulse ? "animate-bounce" : ""}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-md shadow-rose-500/40 border border-slate-950">
            {unreadCount > 99 ? "+۹۹" : unreadCount.toLocaleString("fa-IR")}
          </span>
        )}
      </button>

      {/* Live Incoming Notification Toast (portaled to body so header backdrop-blur never traps fixed positioning!) */}
      {liveToast &&
        !open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir="rtl"
            role="status"
            onClick={() => {
              const target = liveToast;
              setLiveToast(null);
              setBellPulse(false);
              if (target.type === "system") {
                setFocusedSystemId(target.id);
                setSupportOpen(true);
              } else {
                setOpen(true);
                void fetchNotifications();
              }
            }}
            className="fixed bottom-5 left-5 z-[140] w-[min(340px,calc(100vw-2rem))] p-3.5 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-sky-500/45 shadow-2xl shadow-sky-950/60 flex items-start gap-3 cursor-pointer animate-in slide-in-from-bottom-4 fade-in duration-200"
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-sky-500/40 bg-slate-950 shrink-0">
              {liveToast.type === "system" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/logo.jpg" alt="یه‌خونه" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-amber-400">
                  <Bell className="w-4 h-4" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-black text-sky-300 truncate">
                  {liveToast.title}
                </span>
                {liveToast.type === "system" && <VerifiedBadge size="xs" />}
              </div>
              <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                {liveToast.message}
              </p>
            </div>
          </div>,
          document.body
        )}

      {open && (
        <div
          className={`absolute ${
            align === "right" ? "right-0" : "left-0"
          } mt-2 w-80 sm:w-96 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-800 shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
            {selectionMode ? (
              <>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={exitSelection}
                    title="لغو انتخاب"
                    className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-black text-white">
                    {selectedIds.length.toLocaleString("fa-IR")} انتخاب شده
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(allSelected ? [] : notifications.map((n) => n.id))
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-3 h-3 text-amber-400" />
                    ) : (
                      <Square className="w-3 h-3" />
                    )}
                    <span>{allSelected ? "لغو همه" : "همه"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={deleting || selectedIds.length === 0}
                    onClick={() => void runDeleteNotifications({ ids: selectedIds })}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-[10px] font-black text-white cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>حذف</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-400" />
                  <span className="text-xs sm:text-sm font-black text-white">اعلان‌ها</span>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-black border border-amber-500/30">
                      {unreadCount.toLocaleString("fa-IR")} جدید
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      title="خواندن همه"
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>خواندن</span>
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectionMode(true)}
                        title="انتخاب چندتایی"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDeleteAll}
                        title="پاک کردن همه اعلان‌ها"
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/70">
            {loading && notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                در حال دریافت اعلان‌ها...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-slate-800/80 border border-slate-700/70 flex items-center justify-center mx-auto text-slate-500">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-300">اعلان جدیدی ندارید</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  هر زمان کاربری آگهی شما را نشان کند، اعلان آن بدون افشای هویت کاربر در اینجا نمایش داده می‌شود.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                const content = (
                  <div
                    className={`p-3.5 flex items-start gap-3 transition-colors ${
                      isSelected
                        ? "bg-amber-500/15"
                        : item.isRead
                        ? "bg-transparent hover:bg-slate-800/40"
                        : "bg-amber-500/5 hover:bg-amber-500/10"
                    }`}
                  >
                    {selectionMode && (
                      <div className="pt-2 shrink-0">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-amber-400" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                    )}
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 overflow-hidden ${
                        item.type === "system"
                          ? "border border-sky-500/40 bg-slate-950"
                          : item.isRead
                          ? "bg-slate-800 text-slate-400"
                          : item.type === "chat"
                          ? "bg-sky-500/20 text-sky-400 border border-sky-500/30"
                          : item.type === "agency_agent_request" || item.type === "agency_invitation_received"
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                          : item.type === "agency_agent_approved"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : item.type === "agency_agent_rejected" || item.type === "agency_agent_removed" || item.type === "agency_agent_left"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      }`}
                    >
                      {item.type === "system" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src="/logo.jpg" alt="یه‌خونه" className="w-full h-full object-cover" />
                      ) : item.type === "chat" ? (
                        <MessageSquare className="w-4 h-4" />
                      ) : item.type === "neshasst_scheduled" || item.type === "neshasst_live" ? (
                        <Video className="w-4 h-4 text-amber-300" />
                      ) : item.type === "property_share" ? (
                        <Share2 className="w-4 h-4" />
                      ) : item.type === "agency_agent_request" || item.type === "agency_invitation_received" ? (
                        <UserPlus className="w-4 h-4" />
                      ) : item.type === "agency_agent_approved" ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : item.type === "agency_agent_rejected" || item.type === "agency_agent_removed" || item.type === "agency_agent_left" ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4 fill-current" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-white flex items-center gap-1.5">
                          {!item.isRead && (
                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                          )}
                          <span>{item.title}</span>
                          {item.type === "system" && <VerifiedBadge size="xs" />}
                        </span>
                        <span className="text-[10px] text-slate-500 flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          <span>{formatNotificationTime(item.createdAt)}</span>
                          {!selectionMode && (
                            <span
                              role="button"
                              tabIndex={0}
                              title="حذف این اعلان"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                void runDeleteNotifications({ id: item.id });
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  void runDeleteNotifications({ id: item.id });
                                }
                              }}
                              className="mr-1 p-1 rounded-md text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {item.message}
                      </p>
                      {item.type === "system" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-300">
                          <ShieldCheck className="w-3 h-3" />
                          <span>مشاهده در پشتیبانی یه‌خونه</span>
                        </span>
                      ) : item.type === "chat" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-400">
                          <span>مشاهده و پاسخ در چت</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : item.type === "neshasst_scheduled" || item.type === "neshasst_live" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                          <span>ورود به اتاق نشست آنلاین</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : item.type === "agency_agent_request" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-300">
                          <span>بررسی و تأیید / رد مشاور</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : item.type === "agency_invitation_received" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-300">
                          <span>مشاهده و پاسخ به دعوت‌نامه</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : item.type === "agency_agent_approved" || item.type === "agency_agent_rejected" || item.type === "agency_agent_removed" ? (
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${item.type === "agency_agent_approved" ? "text-emerald-300" : "text-rose-300"}`}>
                          <span>مشاهده وضعیت در پروفایل</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : item.type === "agency_agent_left" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300">
                          <span>مشاهده لیست مشاوران</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : item.propertyId ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400">
                          <span>مشاهده آگهی</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      ) : null}
                    </div>
                  </div>
                );

                if (selectionMode) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleSelect(item.id)}
                      className="block w-full text-right cursor-pointer"
                    >
                      {content}
                    </button>
                  );
                }

                const isSystemSupportMsg = item.type === "system";

                if (isSystemSupportMsg) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!item.isRead) handleMarkAsRead(item.id);
                        setFocusedSystemId(item.id);
                        setSupportOpen(true);
                        setOpen(false);
                      }}
                      className="block w-full text-right cursor-pointer"
                    >
                      {content}
                    </button>
                  );
                }

                const targetHref =
                  item.type === "neshasst_scheduled" || item.type === "neshasst_live"
                    ? "/neshasst"
                    : item.type === "chat"
                    ? item.propertyId
                      ? `/profile?tab=chat&openProperty=${item.propertyId}`
                      : "/profile?tab=chat"
                    : item.type === "agency_agent_request" || item.type === "agency_agent_left"
                    ? "/profile?tab=agents"
                    : item.type === "agency_invitation_received"
                    ? "/profile/agent/affiliation"
                    : item.type === "agency_agent_approved" || item.type === "agency_agent_rejected" || item.type === "agency_agent_removed"
                    ? "/profile"
                    : item.propertyId
                    ? `/property/${item.propertyId}`
                    : null;

                return targetHref ? (
                  <Link
                    key={item.id}
                    href={targetHref}
                    onClick={() => {
                      if (!item.isRead) handleMarkAsRead(item.id);
                      setOpen(false);
                      if (item.type === "chat" && item.propertyId && typeof window !== "undefined") {
                        (window as unknown as { __ykPendingNotifPropertyId?: number }).__ykPendingNotifPropertyId = item.propertyId;
                        window.dispatchEvent(
                          new CustomEvent("yekhoone:open-chat-from-notif", {
                            detail: { propertyId: item.propertyId }
                          })
                        );
                      }
                    }}
                    className="block"
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!item.isRead) handleMarkAsRead(item.id);
                    }}
                    className="block w-full text-right cursor-pointer"
                  >
                    {content}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      <SystemSupportDrawer
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        focusNotificationId={focusedSystemId}
        initialMessages={notifications.filter((n) => n.type === "system")}
        onMessagesRead={() => {
          void fetchNotifications();
        }}
      />
    </div>
  );
}
