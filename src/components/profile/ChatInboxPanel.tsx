"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  MessageSquare,
  RefreshCw,
  Clock,
  ExternalLink,
  AlertCircle,
  Search,
  Bell
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";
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

interface ConversationSummary {
  id: string;
  propertyId: number;
  isOwner: boolean;
  property: {
    id: number;
    title: string;
    district: string;
    type: string;
    coverImage: string;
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

interface ActiveConversationDetail {
  id: string;
  propertyId: number;
  propertyTitle: string;
  propertyDistrict: string;
  isOwner: boolean;
  otherParty: {
    id: string;
    fullName: string;
    role: string;
    isOnline?: boolean;
    isTyping?: boolean;
    lastSeenAt?: string | null;
  };
  chatHoursLabel: string;
  isWithinChatHours?: boolean;
  chatAllowedNow: boolean;
}

const UNDO_DELETE_MS = 5000;

export default function ChatInboxPanel() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeConv, setActiveConv] = useState<ActiveConversationDetail | null>(null);
  const [messages, setMessages] = useState<RichChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Edit & Delete + 5s Undo States
  const [editingMessage, setEditingMessage] = useState<RichChatMessage | null>(null);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [confirmDeleteMsg, setConfirmDeleteMsg] = useState<RichChatMessage | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteItem | null>(null);

  const pendingDeleteRef = useRef<{
    item: PendingDeleteItem;
    convId: string;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const notifyTyping = useCallback((convId: string, isTyping: boolean) => {
    fetch(`/api/chat/conversations/${convId}/typing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isTyping })
    }).catch(() => {});
  }, []);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/conversations");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.conversations)) {
        setConversations(data.conversations);
        if (!selectedId && data.conversations.length > 0) {
          setSelectedId(data.conversations[0].id);
        }
      }
    } catch {
    } finally {
      setLoadingList(false);
    }
  }, [selectedId]);

  const commitDeleteToServer = useCallback(
    async (convId: string, messageId: string, scope: DeleteScope) => {
      try {
        await fetch(`/api/chat/conversations/${convId}/messages/${messageId}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scope })
        });
        fetchConversations();
      } catch {}
    },
    [fetchConversations]
  );

  const flushPendingDelete = useCallback(() => {
    const active = pendingDeleteRef.current;
    if (!active) return;
    clearTimeout(active.timer);
    pendingDeleteRef.current = null;
    setPendingDelete(null);
    commitDeleteToServer(active.convId, active.item.message.id, active.item.scope);
  }, [commitDeleteToServer]);

  const fetchThread = useCallback(async (convId: string, silent = false) => {
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await fetch(`/api/chat/conversations/${convId}/messages`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setActiveConv(data.conversation || null);
        const pendingId = pendingDeleteRef.current?.item.message.id;
        const incoming: RichChatMessage[] = Array.isArray(data.messages) ? data.messages : [];
        setMessages(pendingId ? incoming.filter((m) => m.id !== pendingId) : incoming);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
        );
      }
    } catch {
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  const [prevSelectedId, setPrevSelectedId] = useState<string | null>(selectedId);
  if (selectedId !== prevSelectedId) {
    setPrevSelectedId(selectedId);
    if (selectedId) {
      setSendError(null);
      setEditingMessage(null);
      setConfirmDeleteMsg(null);
      setLoadingMsgs(true);
    }
  }

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void fetchConversations();
    }, 0);
    const timer = setInterval(() => {
      void fetchConversations();
    }, 5000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(timer);
    };
  }, [fetchConversations]);

  useEffect(() => {
    if (!selectedId) return;
    const initialTimer = setTimeout(() => {
      void fetchThread(selectedId, true).finally(() => setLoadingMsgs(false));
    }, 0);
    const timer = setInterval(() => {
      void fetchThread(selectedId, true);
    }, 1500);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(timer);
      notifyTyping(selectedId, false);
    };
  }, [selectedId, fetchThread, notifyTyping]);

  useEffect(() => {
    return () => {
      flushPendingDelete();
    };
  }, [flushPendingDelete]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeConv?.otherParty.isTyping]);

  const handleSelectConversation = (convId: string) => {
    if (convId !== selectedId) {
      flushPendingDelete();
      setSelectedId(convId);
    }
  };

  const handleSendPayload = async (payload: OutgoingChatPayload): Promise<boolean> => {
    if (!selectedId) return false;
    setSendError(null);
    try {
      const res = await fetch(`/api/chat/conversations/${selectedId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setSendError(data.error || "خطا در ارسال پیام.");
        return false;
      }
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
        fetchConversations();
      }
      return true;
    } catch {
      setSendError("خطا در ارسال پیام.");
      return false;
    }
  };

  const handleSaveEdit = async (messageId: string, newBody: string) => {
    if (!selectedId) return;
    setSavingEdit(true);
    setSendError(null);
    try {
      const res = await fetch(`/api/chat/conversations/${selectedId}/messages/${messageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: newBody })
      });
      const data = await res.json();
      if (!res.ok) {
        setSendError(data.error || "خطا در ویرایش پیام.");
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
      fetchConversations();
    } catch {
      setSendError("خطا در ویرایش پیام.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = (message: RichChatMessage, scope: DeleteScope) => {
    if (!selectedId) return;
    setConfirmDeleteMsg(null);
    if (editingMessage?.id === message.id) setEditingMessage(null);

    flushPendingDelete();

    setMessages((prev) => prev.filter((m) => m.id !== message.id));

    const item: PendingDeleteItem = {
      message,
      scope,
      startedAt: Date.now(),
      durationMs: UNDO_DELETE_MS
    };

    const convId = selectedId;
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

    setMessages((prev) => {
      if (prev.some((m) => m.id === restored.id)) return prev;
      return [...prev, restored].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
  };

  const totalUnread = conversations.reduce((acc, c) => acc + c.unreadCount, 0);

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-sky-400" />
            <span>صندوق گفتگوها و چت آنلاین</span>
            {totalUnread > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-black">
                {formatPersianNumber(totalUnread)} پیام جدید
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            امکان گفتگوی زنده، ارسال پیام صوتی، فایل، لوکیشن و ایموجی؛ در صورت آفلاین بودن طرف مقابل پیام در اعلان‌های او ثبت می‌شود.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchConversations}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700/70 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
          <span>به‌روزرسانی</span>
        </button>
      </div>

      {loadingList ? (
        <div className="py-16 text-center rounded-3xl bg-slate-900/40 border border-slate-800 space-y-3">
          <RefreshCw className="w-7 h-7 text-amber-400 animate-spin mx-auto" />
          <p className="text-xs text-slate-400">در حال دریافت گفتگوها...</p>
        </div>
      ) : conversations.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto text-slate-500">
            <MessageSquare className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-black text-white">هنوز هیچ گفتگویی ثبت نشده است</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              با کلیک روی دکمه «شروع چت آنلاین» در صفحه هر آگهی می‌توانید مستقیم به آگهی‌دهنده پیام دهید، یا پاسخ پیام متقاضیان آگهی‌های خود را در اینجا بدهید.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>مشاهده آگهی‌ها</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[560px]">
          {/* Conversations List */}
          <div className="lg:col-span-4 rounded-3xl bg-slate-900/70 border border-slate-800 overflow-hidden flex flex-col max-h-[600px]">
            <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/60 text-xs font-black text-slate-300">
              گفتگوهای فعال ({formatPersianNumber(conversations.length)})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
              {conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const isOnline = Boolean(conv.otherParty.isOnline);
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full text-right p-3.5 transition-colors flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-amber-500/10 border-r-2 border-r-amber-400"
                        : "hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 shrink-0">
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
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-white truncate">
                          {conv.otherParty.fullName}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-bold ${
                              isOnline ? "text-emerald-400" : "text-slate-500"
                            }`}
                          >
                            {isOnline ? "آنلاین" : "آفلاین"}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                              {formatPersianNumber(conv.unreadCount)}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] font-semibold text-amber-300/90 truncate">
                        {conv.property.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {conv.lastMessage?.body || "گفتگو ایجاد شد"}
                      </p>
                      {!isOnline && conv.otherParty.lastSeenAt && (
                        <p className="text-[10px] text-slate-500 truncate">
                          {formatLastSeenFa(conv.otherParty.lastSeenAt)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Conversation Thread */}
          <div className="lg:col-span-8 rounded-3xl bg-slate-900/70 border border-slate-800 overflow-hidden flex flex-col max-h-[600px]">
            {activeConv ? (
              <>
                <div className="px-5 py-3.5 bg-slate-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-white truncate">
                        {activeConv.otherParty.fullName}
                      </h4>
                      {activeConv.otherParty.isTyping ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/35">
                          <span>{activeConv.otherParty.fullName} در حال تایپ...</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            activeConv.otherParty.isOnline
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                              : "bg-slate-800 text-slate-300 border-slate-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              activeConv.otherParty.isOnline
                                ? "bg-emerald-400 animate-pulse"
                                : "bg-slate-500"
                            }`}
                          />
                          <span>
                            {activeConv.otherParty.isOnline
                              ? "آنلاین (گفتگوی زنده)"
                              : formatLastSeenFa(activeConv.otherParty.lastSeenAt)}
                          </span>
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] font-bold text-slate-300">
                        {activeConv.isOwner ? "متقاضی آگهی شما" : "آگهی‌دهنده"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="truncate max-w-[240px]">{activeConv.propertyTitle}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-amber-300/90">
                        <Clock className="w-3 h-3" />
                        <span>ساعات معمول پاسخگویی: {activeConv.chatHoursLabel}</span>
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/property/${activeConv.propertyId}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold border border-slate-700/70 shrink-0"
                  >
                    <span>مشاهده آگهی</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {!activeConv.otherParty.isOnline && (
                  <div className="px-4 py-2 bg-slate-950/90 border-b border-slate-800/80 text-[11px] text-slate-300 flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {activeConv.otherParty.fullName} در حال حاضر آفلاین است ({formatLastSeenFa(activeConv.otherParty.lastSeenAt)})؛ پاسخ شما ثبت شده و در اعلان‌های او نمایش داده می‌شود.
                    </span>
                  </div>
                )}

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-950/40 min-h-[300px]">
                  {loadingMsgs ? (
                    <div className="py-12 text-center text-xs text-slate-400">
                      در حال بارگذاری پیام‌ها...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500">
                      هنوز پیامی در این گفتگو ارسال نشده است.
                    </div>
                  ) : (
                    messages.map((m) => (
                      <ChatMessageBubble
                        key={m.id}
                        message={m}
                        onStartEdit={(msg) => setEditingMessage(msg)}
                        onRequestDelete={(msg) => setConfirmDeleteMsg(msg)}
                      />
                    ))
                  )}

                  {/* Live Typing Bubble on Receiver Side (Right in RTL) */}
                  {activeConv.otherParty.isTyping && (
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl rounded-tr-sm bg-slate-800/90 border border-sky-500/30 text-[11px] text-sky-300 font-semibold">
                        <span>{activeConv.otherParty.fullName} در حال تایپ</span>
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
                <div className="p-3 bg-slate-950/80 border-t border-slate-800 space-y-2">
                  {sendError && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{sendError}</span>
                    </div>
                  )}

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
                        activeConv.otherParty.isOnline
                          ? "پیام زنده بنویسید..."
                          : "پاسخ خود را بنویسید (در اعلان طرف مقابل ثبت می‌شود)..."
                      }
                      onSend={handleSendPayload}
                      onTypingChange={(typing) => {
                        if (selectedId) notifyTyping(selectedId, typing);
                      }}
                      onError={setSendError}
                    />
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-500">
                یک گفتگو را از فهرست سمت راست انتخاب کنید
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Me vs Both + Are You Sure?) */}
      <DeleteMessageConfirmModal
        message={confirmDeleteMsg}
        onCancel={() => setConfirmDeleteMsg(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
