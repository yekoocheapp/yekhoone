"use client";

import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Lock, RefreshCw, ShieldCheck, Clock, Trash2, CheckSquare, Square } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useDialog } from "@/context/DialogContext";

export interface SystemNotificationMsg {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface SystemSupportDrawerProps {
  open: boolean;
  onClose: () => void;
  focusNotificationId?: string | null;
  initialMessages?: SystemNotificationMsg[];
  onMessagesRead?: () => void;
}

function formatMsgDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      dateStyle: "medium",
      timeStyle: "short"
    }).format(d);
  } catch {
    return "";
  }
}

/**
 * Official read-only left-docked "پشتیبانی یه‌خونه" drawer (Telegram-style service account).
 * Displays all `type === "system"` notifications as non-replyable bubbles with YeKhoone logo + X-style blue tick.
 */
export default function SystemSupportDrawer({
  open,
  onClose,
  focusNotificationId = null,
  initialMessages,
  onMessagesRead
}: SystemSupportDrawerProps) {
  const { confirm } = useDialog();
  const [messages, setMessages] = useState<SystemNotificationMsg[]>(initialMessages || []);
  const [loading, setLoading] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const focusedRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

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
    messages.length > 0 && messages.every((m) => selectedIds.includes(m.id));

  const runDelete = async (payload: { id?: string; ids?: string[]; all?: boolean; scope?: "official" }) => {
    setDeleting(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) return;
      if (payload.all) {
        setMessages([]);
        exitSelection();
      } else if (payload.ids) {
        const removed = new Set(payload.ids);
        setMessages((prev) => prev.filter((m) => !removed.has(m.id)));
        exitSelection();
      } else if (payload.id) {
        setMessages((prev) => prev.filter((m) => m.id !== payload.id));
        setSelectedIds((prev) => prev.filter((x) => x !== payload.id));
      }
      onMessagesRead?.();
    } catch {
      // ignore transient error
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAll = async () => {
    if (messages.length === 0 || deleting) return;
    const ok = await confirm({
      title: "پاک‌سازی اطلاعیه‌های رسمی",
      message: "آیا از پاک کردن همه پیام‌های رسمی پشتیبانی یه‌خونه مطمئن هستید؟",
      confirmLabel: "پاک کردن همه",
      tone: "danger",
    });
    if (!ok) return;
    void runDelete({ all: true, scope: "official" });
  };

  // Close with Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Fetch system messages whenever opened & keep live-synced every 4s while open
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let inFlight = false;
    const startTimer = setTimeout(() => {
      if (!cancelled) setLoading(true);
    }, 0);

    const loadMessages = (markFocus: boolean) => {
      if (inFlight) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      inFlight = true;
      fetch("/api/notifications", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data?.success || !Array.isArray(data.notifications)) return;
          const sysList = (data.notifications as SystemNotificationMsg[])
            .filter((n) => n.type === "system")
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
          setMessages(sysList);

          if (markFocus && focusNotificationId) {
            const target = sysList.find((m) => m.id === focusNotificationId);
            if (target && !target.isRead) {
              fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: focusNotificationId })
              })
                .then(() => {
                  if (!cancelled) onMessagesRead?.();
                })
                .catch(() => {});
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          inFlight = false;
          clearTimeout(startTimer);
          if (!cancelled) setLoading(false);
        });
    };

    loadMessages(true);
    const interval = setInterval(() => loadMessages(false), 4000);
    const onRefresh = () => loadMessages(false);
    window.addEventListener("yekhoone:refresh-notifications", onRefresh);
    window.addEventListener("focus", onRefresh);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      clearInterval(interval);
      window.removeEventListener("yekhoone:refresh-notifications", onRefresh);
      window.removeEventListener("focus", onRefresh);
    };
  }, [open, focusNotificationId, onMessagesRead]);

  // Scroll to focused message or newest message
  useEffect(() => {
    if (!open || messages.length === 0) return;
    const t = setTimeout(() => {
      if (focusNotificationId && focusedRef.current) {
        focusedRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        bottomRef.current?.scrollIntoView({ behavior: "auto" });
      }
    }, 80);
    return () => clearTimeout(t);
  }, [open, messages.length, focusNotificationId]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex justify-end pointer-events-none" dir="rtl">
      {/* Subtle backdrop — click outside only closes */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] pointer-events-auto"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Tall left-side docked drawer (RTL justify-end = physical left) */}
      <aside
        role="dialog"
        aria-label="پیام‌های رسمی پشتیبانی یه‌خونه"
        className="relative z-10 pointer-events-auto w-full sm:w-[460px] lg:w-[500px] h-dvh bg-slate-950 border-r border-sky-500/30 shadow-2xl flex flex-col animate-in slide-in-from-left duration-200"
      >
        {/* Verified Official Support Header */}
        <header className="px-4 py-3.5 border-b border-slate-800 bg-slate-900/95 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden border border-sky-500/40 bg-slate-950 shrink-0 shadow-md shadow-sky-500/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.jpg"
                alt="لوگوی یه‌خونه"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-base font-black text-white truncate">
                  پشتیبانی یه‌خونه
                </h2>
                <VerifiedBadge
                  size="sm"
                  title="حساب رسمی و تأییدشده سامانه یه‌خونه"
                />
              </div>
              <p className="text-[11px] text-sky-300 flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>پیام‌های رسمی سامانه (یک‌طرفه)</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && !selectionMode && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectionMode(true)}
                  title="انتخاب چندتایی"
                  className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAll}
                  title="پاک کردن همه پیام‌های رسمی"
                  className="w-8 h-8 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن پیام‌های پشتیبانی"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {selectionMode && (
          <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exitSelection}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-black text-white">
                {selectedIds.length.toLocaleString("fa-IR")} انتخاب شده
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(allSelected ? [] : messages.map((m) => m.id))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
              >
                {allSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
                <span>{allSelected ? "لغو همه" : "انتخاب همه"}</span>
              </button>
              <button
                type="button"
                disabled={deleting || selectedIds.length === 0}
                onClick={() => void runDelete({ ids: selectedIds })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-[11px] font-black text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف</span>
              </button>
            </div>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 bg-[radial-gradient(ellipse_at_top,_rgba(14,165,233,0.06),_transparent_55%)]">
          {loading && messages.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-xs text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-sky-400" />
              <span>در حال دریافت پیام‌های رسمی یه‌خونه...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl overflow-hidden border border-sky-500/30 mx-auto opacity-80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.jpg" alt="یه‌خونه" className="w-full h-full object-cover" />
              </div>
              <p className="text-sm font-bold text-slate-200">پیام سیستمی ثبت نشده است</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                اطلاعیه‌های مهم امنیتی و وضعیت آگهی‌های شما از طرف پشتیبانی رسمی یه‌خونه در این بخش نمایش داده می‌شوند.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isFocused = Boolean(focusNotificationId && msg.id === focusNotificationId);
              const isSelected = selectedIds.includes(msg.id);
              const isSecurity = /هشدار|امنیت|مسدود|تعلیق/.test(`${msg.title} ${msg.message}`);
              return (
                <div
                  key={msg.id}
                  ref={isFocused ? focusedRef : null}
                  onClick={() => {
                    if (selectionMode) toggleSelect(msg.id);
                  }}
                  className={`flex items-start gap-2.5 ${selectionMode ? "cursor-pointer" : ""}`}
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
                  <div className="w-8 h-8 rounded-xl overflow-hidden border border-sky-500/30 shrink-0 mt-0.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo.jpg" alt="یه‌خونه" className="w-full h-full object-cover" />
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 border shadow-lg space-y-1.5 transition-all ${
                      isSelected
                        ? "ring-2 ring-amber-400/90 border-amber-500/60"
                        : isFocused
                        ? "ring-2 ring-sky-400/80 shadow-sky-500/20"
                        : ""
                    } ${
                      isSecurity
                        ? "bg-rose-950/35 border-rose-500/40"
                        : "bg-slate-900 border-slate-700/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-black text-sky-300">پشتیبانی یه‌خونه</span>
                        <VerifiedBadge size="xs" />
                      </div>
                      {!selectionMode && (
                        <button
                          type="button"
                          disabled={deleting}
                          title="حذف این پیام"
                          onClick={(e) => {
                            e.stopPropagation();
                            void runDelete({ id: msg.id });
                          }}
                          className="p-1 rounded-md text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <h3
                      className={`text-xs sm:text-sm font-black leading-snug ${
                        isSecurity ? "text-rose-200" : "text-white"
                      }`}
                    >
                      {msg.title}
                    </h3>

                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {msg.message}
                    </p>

                    <div className="flex items-center justify-end gap-1 pt-1 text-[10px] text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{formatMsgDateTime(msg.createdAt)}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Locked Read-Only Footer (No Reply Input!) */}
        <footer className="px-4 py-3.5 border-t border-slate-800 bg-slate-900/95 shrink-0">
          <div className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 font-bold text-center">
            <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>این پیام رسمی از طرف پشتیبانی یه‌خونه است و امکان پاسخگویی مستقیم وجود ندارد.</span>
          </div>
        </footer>
      </aside>
    </div>,
    document.body
  );
}
