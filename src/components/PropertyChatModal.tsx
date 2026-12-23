"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  X,
  MessageSquare,
  Clock,
  Lock,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Bell,
  Maximize2
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { formatAllowedHoursLabel } from "@/lib/contactSchedule";
import ChatMessageBubble, {
  RichChatMessage,
  formatLastSeenFa
} from "@/components/chat/ChatMessageBubble";
import ChatComposerBar, {
  OutgoingChatPayload
} from "@/components/chat/ChatComposerBar";
import {
  DeleteMessageConfirmModal,
  DeleteScope,
  EditMessageBar,
  PendingDeleteItem,
  UndoDeleteToastBar
} from "@/components/chat/ChatMessageActionOverlays";

interface PropertyChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: number;
  propertyTitle: string;
  propertyDistrict?: string;
  ownerName?: string;
  initialConversationId?: string | null;
  chatHoursAllDay?: boolean;
  chatStartHour?: number;
  chatEndHour?: number;
}

const UNDO_DELETE_MS = 5000;

export default function PropertyChatModal({
  isOpen,
  onClose,
  propertyId,
  propertyTitle,
  propertyDistrict,
  ownerName,
  initialConversationId = null,
  chatHoursAllDay = true,
  chatStartHour = 9,
  chatEndHour = 22
}: PropertyChatModalProps) {
  const { baseUser, currentRole } = useUser();
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId);
  const [resolvedPropertyTitle, setResolvedPropertyTitle] = useState<string>(propertyTitle);
  const [resolvedPropertyDistrict, setResolvedPropertyDistrict] = useState<string | undefined>(propertyDistrict);
  const [messages, setMessages] = useState<RichChatMessage[]>([]);
  const [otherIsOnline, setOtherIsOnline] = useState<boolean>(false);
  const [otherIsTyping, setOtherIsTyping] = useState<boolean>(false);
  const [otherLastSeenAt, setOtherLastSeenAt] = useState<string | null>(null);
  const [isWithinChatHours, setIsWithinChatHours] = useState<boolean>(true);
  const [chatHoursLabel, setChatHoursLabel] = useState<string>(
    formatAllowedHoursLabel(chatHoursAllDay, chatStartHour, chatEndHour)
  );
  const [counterpartyName, setCounterpartyName] = useState<string>(ownerName || "آگهی‌دهنده");
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Edit & Delete + 5s Undo States
  const [editingMessage, setEditingMessage] = useState<RichChatMessage | null>(null);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [confirmDeleteMsg, setConfirmDeleteMsg] = useState<RichChatMessage | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteItem | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());

  const pendingDeleteRef = useRef<{
    item: PendingDeleteItem;
    convId: string;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const deletingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const bottomRef = useRef<HTMLDivElement>(null);

  const isAuthenticated = Boolean(baseUser && currentRole !== "guest");

  const commitDeleteToServer = useCallback(
    async (convId: string, messageId: string, scope: DeleteScope) => {
      try {
        await fetch(`/api/chat/conversations/${convId}/messages/${messageId}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scope })
        });
      } catch {}
    },
    []
  );

  const flushPendingDelete = useCallback(() => {
    const active = pendingDeleteRef.current;
    if (!active) return;
    clearTimeout(active.timer);
    pendingDeleteRef.current = null;
    setPendingDelete(null);
    commitDeleteToServer(active.convId, active.item.message.id, active.item.scope);
  }, [commitDeleteToServer]);

  const notifyTyping = useCallback((convId: string, isTyping: boolean) => {
    fetch(`/api/chat/conversations/${convId}/typing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isTyping })
    }).catch(() => {});
  }, []);

  const fetchMessages = useCallback(async (convId: string) => {
    try {
      const res = await fetch(`/api/chat/conversations/${convId}/messages`);
      if (!res.ok) return false;
      const data = await res.json();
      if (data.success) {
        const pendingId = pendingDeleteRef.current?.item.message.id;
        const incoming: RichChatMessage[] = Array.isArray(data.messages) ? data.messages : [];
        const isAnimatingPending = pendingId ? Boolean(deletingTimersRef.current[pendingId]) : false;
        setMessages(
          pendingId && !isAnimatingPending
            ? incoming.filter((m) => m.id !== pendingId)
            : incoming
        );
        if (data.conversation) {
          if (data.conversation.propertyTitle) {
            setResolvedPropertyTitle(data.conversation.propertyTitle);
          }
          if (data.conversation.propertyDistrict) {
            setResolvedPropertyDistrict(data.conversation.propertyDistrict);
          }
          setIsWithinChatHours(Boolean(data.conversation.isWithinChatHours));
          if (data.conversation.chatHoursLabel) {
            setChatHoursLabel(data.conversation.chatHoursLabel);
          }
          if (data.conversation.otherParty) {
            if (data.conversation.otherParty.fullName) {
              setCounterpartyName(data.conversation.otherParty.fullName);
            }
            setOtherIsOnline(Boolean(data.conversation.otherParty.isOnline));
            setOtherIsTyping(Boolean(data.conversation.otherParty.isTyping));
            setOtherLastSeenAt(data.conversation.otherParty.lastSeenAt || null);
          }
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const openSessionKey = isOpen
    ? `open:${initialConversationId || ""}:${propertyId}:${isAuthenticated}`
    : "closed";
  const [prevOpenSessionKey, setPrevOpenSessionKey] = useState(openSessionKey);
  if (openSessionKey !== prevOpenSessionKey) {
    setPrevOpenSessionKey(openSessionKey);
    if (isOpen) {
      setErrorMsg(null);
      setMessages([]);
      setConversationId(initialConversationId);
      setResolvedPropertyTitle(propertyTitle);
      setResolvedPropertyDistrict(propertyDistrict);
      setCounterpartyName(ownerName || "آگهی‌دهنده");
      setOtherIsTyping(false);
      setEditingMessage(null);
      setConfirmDeleteMsg(null);
      setLoading(isAuthenticated);
    }
  }

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;

    let cancelled = false;
    async function initChat() {
      try {
        if (initialConversationId) {
          setConversationId(initialConversationId);
          const ok = await fetchMessages(initialConversationId);
          if (!cancelled && !ok) {
            setErrorMsg("امکان بارگذاری این گفتگو وجود ندارد.");
          }
          return;
        }

        const res = await fetch("/api/chat/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ propertyId })
        });
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setErrorMsg(data.error || "امکان شروع گفتگو وجود ندارد.");
          return;
        }
        if (!cancelled && data.conversation?.id) {
          setConversationId(data.conversation.id);
          setOtherIsOnline(Boolean(data.conversation.ownerIsOnline));
          setOtherLastSeenAt(data.conversation.ownerLastSeenAt || null);
          setIsWithinChatHours(Boolean(data.conversation.isWithinChatHours));
          if (data.conversation.chatHoursLabel) {
            setChatHoursLabel(data.conversation.chatHoursLabel);
          }
          if (data.conversation.ownerName) {
            setCounterpartyName(data.conversation.ownerName);
          }
          await fetchMessages(data.conversation.id);
        }
      } catch {
        if (!cancelled) setErrorMsg("خطا در برقراری ارتباط با سرور چت.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initChat();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated, propertyId, initialConversationId, fetchMessages]);

  useEffect(() => {
    const timers = deletingTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
      flushPendingDelete();
      if (conversationId) notifyTyping(conversationId, false);
    };
  }, [conversationId, notifyTyping, flushPendingDelete]);

  useEffect(() => {
    if (!isOpen || !conversationId) return;
    const timer = setInterval(() => {
      fetchMessages(conversationId);
    }, 1500);
    return () => clearInterval(timer);
  }, [isOpen, conversationId, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, otherIsTyping]);

  const handleCloseModal = useCallback(() => {
    flushPendingDelete();
    onClose();
  }, [flushPendingDelete, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleCloseModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, handleCloseModal]);

  if (!isOpen) return null;

  const handleSendPayload = async (payload: OutgoingChatPayload): Promise<boolean> => {
    if (!conversationId) return false;
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/chat/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "خطا در ارسال پیام.");
        return false;
      }
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
      }
      return true;
    } catch {
      setErrorMsg("خطا در ارسال پیام.");
      return false;
    }
  };

  const handleSaveEdit = async (messageId: string, newBody: string) => {
    if (!conversationId) return;
    setSavingEdit(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/chat/conversations/${conversationId}/messages/${messageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: newBody })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "خطا در ویرایش پیام.");
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, body: data.message?.body || newBody, editedAt: data.message?.editedAt || new Date().toISOString() }
            : m
        )
      );
      setEditingMessage(null);
    } catch {
      setErrorMsg("خطا در ویرایش پیام.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = (message: RichChatMessage, scope: DeleteScope) => {
    if (!conversationId) return;
    setConfirmDeleteMsg(null);
    if (editingMessage?.id === message.id) setEditingMessage(null);

    // If another message was already waiting to be deleted, commit it first
    flushPendingDelete();

    // Start Telegram Thanos Snap dust disintegration effect
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.add(message.id);
      return next;
    });

    if (deletingTimersRef.current[message.id]) {
      clearTimeout(deletingTimersRef.current[message.id]);
    }
    deletingTimersRef.current[message.id] = setTimeout(() => {
      delete deletingTimersRef.current[message.id];
      setMessages((prev) => prev.filter((m) => m.id !== message.id));
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(message.id);
        return next;
      });
    }, 960);

    const item: PendingDeleteItem = {
      message,
      scope,
      startedAt: Date.now(),
      durationMs: UNDO_DELETE_MS
    };

    const convId = conversationId;
    const timer = setTimeout(() => {
      pendingDeleteRef.current = null;
      setPendingDelete(null);
      commitDeleteToServer(convId, message.id, scope);
    }, UNDO_DELETE_MS);

    pendingDeleteRef.current = { item, convId, timer };
    setPendingDelete(item);
  };

  const handleUndoDelete = () => {
    const active = pendingDeleteRef.current;
    if (!active) return;
    clearTimeout(active.timer);
    const restored = active.item.message;
    pendingDeleteRef.current = null;
    setPendingDelete(null);

    if (deletingTimersRef.current[restored.id]) {
      clearTimeout(deletingTimersRef.current[restored.id]);
      delete deletingTimersRef.current[restored.id];
    }
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.delete(restored.id);
      return next;
    });

    setMessages((prev) => {
      if (prev.some((m) => m.id === restored.id)) return prev;
      return [...prev, restored].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
  };

  return (
    <>
    <div
      dir="rtl"
      className="fixed inset-0 z-[90] pointer-events-none"
    >
      {/* Subtle non-dismissing scrim so listing stays visible and typing is never lost */}
      <div className="fixed inset-0 bg-black/30 backdrop-blur-[1px] pointer-events-none" />

      {/* Tall Docked Left-Side Drawer */}
      <div className="pointer-events-auto fixed inset-y-0 left-0 z-10 w-full sm:w-[480px] lg:w-[540px] h-dvh bg-slate-900 border-r border-slate-800 shadow-[0_0_60px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col animate-in slide-in-from-left duration-200">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-950/90 border-b border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/35 text-sky-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-950 ${
                  otherIsOnline ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                }`}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-black text-white truncate">
                  گفتگو با {counterpartyName}
                </h3>
                {conversationId &&
                  (otherIsTyping ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/35">
                      <span>{counterpartyName} در حال تایپ...</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        otherIsOnline
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                          : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          otherIsOnline ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                        }`}
                      />
                      <span>
                        {otherIsOnline ? "آنلاین (گفتگوی زنده)" : formatLastSeenFa(otherLastSeenAt)}
                      </span>
                    </span>
                  ))}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {resolvedPropertyTitle}
                {resolvedPropertyDistrict ? ` • ${resolvedPropertyDistrict}` : ""}
              </p>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-slate-300">
                <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                <span>ساعات معمول پاسخگویی چت: {chatHoursLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href={conversationId ? `/chat?id=${conversationId}` : "/chat"}
              onClick={handleCloseModal}
              title="باز کردن تمام‌صفحه گفتگو"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[11px] font-bold transition-colors whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>تمام‌صفحه</span>
            </Link>
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="بستن پنجره چت"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!isAuthenticated ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-base font-black text-white">ورود به حساب کاربری الزامی است</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                برای شروع چت آنلاین با آگهی‌دهنده و دریافت اعلان پاسخ در پروفایل خود، لطفاً وارد سایت شوید یا ثبت‌نام کنید.
              </p>
            </div>
            <Link
              href={`/auth?next=${encodeURIComponent(`/property/${propertyId}`)}`}
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
            >
              <span>ورود یا ثبت‌نام در یه خونه</span>
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        ) : loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 text-amber-400 animate-spin" />
            <span>در حال آماده‌سازی اتاق گفتگو...</span>
          </div>
        ) : (
          <>
            {conversationId && !otherIsOnline && (
              <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-[11px] text-amber-200 flex items-start gap-2">
                <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  آگهی‌دهنده در حال حاضر آفلاین است ({formatLastSeenFa(otherLastSeenAt)})
                  {!isWithinChatHours ? ` • ساعات پاسخگویی: ${chatHoursLabel}` : ""}. پیام شما ارسال شده و در اعلان‌های او ثبت می‌شود.
                </span>
              </div>
            )}

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] bg-slate-950/50">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {!errorMsg && messages.length === 0 && (
                <div className="py-10 text-center space-y-2">
                  <p className="text-xs font-bold text-slate-300">
                    {otherIsOnline
                      ? "طرف مقابل آنلاین است — گفتگو را شروع کنید!"
                      : "پیام، فایل، لوکیشن یا پیام صوتی بگذارید!"}
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-relaxed">
                    هر زمان طرف مقابل پاسخ دهد، در زنگوله اعلان‌ها به شما اطلاع داده می‌شود.
                  </p>
                </div>
              )}

              {messages.map((m) => (
                <ChatMessageBubble
                  key={m.id}
                  message={m}
                  isDeleting={deletingIds.has(m.id)}
                  onStartEdit={(msg) => setEditingMessage(msg)}
                  onRequestDelete={(msg) => setConfirmDeleteMsg(msg)}
                />
              ))}

              {/* Live Typing Bubble on Receiver Side (Right in RTL) */}
              {otherIsTyping && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl rounded-tr-sm bg-slate-800/90 border border-sky-500/30 text-[11px] text-sky-300 font-semibold">
                    <span>{counterpartyName} در حال تایپ</span>
                    <span className="inline-flex items-center gap-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:300ms]" />
                    </span>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Footer: 5s Circular Undo Bar + Edit Bar OR Rich Composer */}
            {conversationId && (
              <div className="p-3 bg-slate-950 border-t border-slate-800 space-y-2">
                <UndoDeleteToastBar
                  pendingDelete={pendingDelete}
                  onUndo={handleUndoDelete}
                />

                {editingMessage ? (
                  <EditMessageBar
                    message={editingMessage}
                    saving={savingEdit}
                    onCancel={() => setEditingMessage(null)}
                    onSave={handleSaveEdit}
                  />
                ) : (
                  <ChatComposerBar
                    placeholder={
                      otherIsOnline
                        ? "پیام زنده خود را بنویسید..."
                        : "پیام بگذارید تا به محض آنلاین شدن ببیند..."
                    }
                    onSend={handleSendPayload}
                    onTypingChange={(typing) => notifyTyping(conversationId, typing)}
                    onError={setErrorMsg}
                  />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>

      {/* Delete Confirmation Modal (rendered outside pointer-events-none wrapper!) */}
      <DeleteMessageConfirmModal
        message={confirmDeleteMsg}
        onCancel={() => setConfirmDeleteMsg(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
