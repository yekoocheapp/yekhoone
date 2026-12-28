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
  Maximize2,
  Users
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useModules } from "@/context/ModulesContext";
import NeshasstCreateModal from "@/components/neshasst/NeshasstCreateModal";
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
  const { canWriteModule } = useModules();
  const neshasstWritable = canWriteModule("neshasst");
  const liveChatWritable = canWriteModule("liveChat");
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
  const [neshasstCreateOpen, setNeshasstCreateOpen] = useState<boolean>(false);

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
      {/* Subtle backdrop */}
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] pointer-events-none" />

      {/* Tall Docked Left-Side Drawer (matching SystemSupportDrawer obsidian-sky glass aesthetic) */}
      <div className="pointer-events-auto fixed inset-y-0 left-0 z-10 w-full sm:w-[460px] lg:w-[500px] h-dvh bg-slate-950 border-r border-sky-500/30 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-left duration-200">
        {/* Clean Minimal Glass Header */}
        <div className="px-4 py-3.5 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500/25 to-slate-900 border border-sky-500/40 text-sky-300 flex items-center justify-center text-base font-black shrink-0 shadow-md shadow-sky-500/15">
              {(counterpartyName || "ک").trim().charAt(0)}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${
                  otherIsOnline ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                }`}
              />
            </div>

            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                {counterpartyName}
              </h3>
              <p className="text-[11px] flex items-center gap-1.5 mt-0.5 truncate">
                {conversationId && otherIsTyping ? (
                  <span className="text-sky-300 font-bold">در حال تایپ...</span>
                ) : conversationId && otherIsOnline ? (
                  <span className="text-emerald-400 font-bold inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    آنلاین
                  </span>
                ) : (
                  <span className="text-slate-400 truncate">
                    {formatLastSeenFa(otherLastSeenAt)}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {neshasstWritable && currentRole !== "buyer" && currentRole !== "guest" && conversationId && (
              <button
                type="button"
                onClick={() => setNeshasstCreateOpen(true)}
                title="تنظیم اتاق نشست آنلاین"
                className="w-9 h-9 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4" />
              </button>
            )}
            <Link
              href={conversationId ? `/chat?id=${conversationId}` : "/chat"}
              onClick={handleCloseModal}
              title="باز کردن تمام‌صفحه گفتگو"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-sky-500/20 border border-slate-700/80 hover:border-sky-500/40 text-slate-300 hover:text-sky-300 flex items-center justify-center transition-colors shrink-0"
            >
              <Maximize2 className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="بستن پنجره چت"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Context Strip (Property + Response Hours) */}
        <div className="px-4 py-2 bg-slate-900/60 border-b border-slate-800/80 flex items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 text-slate-300">
            <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate font-semibold">
              {resolvedPropertyTitle}
              {resolvedPropertyDistrict ? ` • ${resolvedPropertyDistrict}` : ""}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
            <Clock className="w-3 h-3 text-sky-400" />
            <span>{chatHoursLabel}</span>
          </span>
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
              <div className="px-4 py-2 bg-sky-950/35 border-b border-sky-500/20 text-[11px] text-sky-200/90 flex items-center gap-2 shrink-0">
                <Bell className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate">
                  طرف مقابل آفلاین است{!isWithinChatHours ? ` • پاسخگویی: ${chatHoursLabel}` : ""}؛ پیام در اعلان‌های او ثبت می‌شود.
                </span>
              </div>
            )}

            {/* Messages Thread (Exact radial sky glow from SystemSupportDrawer) */}
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 min-h-[260px] bg-[radial-gradient(ellipse_at_top,_rgba(14,165,233,0.08),_transparent_58%)]">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}

              {!errorMsg && messages.length === 0 && (
                <div className="py-16 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500/20 to-slate-900 border border-sky-500/35 text-sky-300 flex items-center justify-center mx-auto text-xl font-black shadow-md shadow-sky-950/50">
                    {(counterpartyName || "ک").trim().charAt(0)}
                  </div>
                  <p className="text-sm font-bold text-slate-200">
                    {otherIsOnline
                      ? "طرف مقابل آنلاین است — گفتگو را شروع کنید!"
                      : "پیام، فایل، لوکیشن یا پیام صوتی بگذارید!"}
                  </p>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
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
                <div className="flex items-start gap-2.5 justify-start">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500/20 to-slate-900 border border-sky-500/30 text-sky-300 flex items-center justify-center text-xs font-black shrink-0">
                    {(counterpartyName || "ک").trim().charAt(0)}
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl rounded-tr-sm bg-slate-900/95 border border-sky-500/35 shadow-lg text-[11px] text-sky-300 font-semibold">
                    <span>در حال تایپ</span>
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
              <div className="px-4 py-3.5 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 space-y-2 shrink-0">
                <UndoDeleteToastBar
                  pendingDelete={pendingDelete}
                  onUndo={handleUndoDelete}
                />

                {!liveChatWritable ? (
                  <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-sky-200 text-xs text-center">
                    گفتگوی زنده موقتاً در حالت فقط‌خواندنی است؛ امکان ارسال پیام جدید وجود ندارد.
                  </div>
                ) : editingMessage ? (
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

      {neshasstWritable && (
        <NeshasstCreateModal
          open={neshasstCreateOpen}
          onClose={() => setNeshasstCreateOpen(false)}
          defaultPropertyId={propertyId}
          defaultPropertyTitle={resolvedPropertyTitle}
        />
      )}
    </>
  );
}
