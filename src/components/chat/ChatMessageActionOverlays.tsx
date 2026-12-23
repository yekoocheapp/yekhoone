"use client";

import React, { useState, useEffect } from "react";
import { Trash2, RotateCcw, Pencil, Check, X, AlertTriangle } from "lucide-react";
import { RichChatMessage } from "@/components/chat/ChatMessageBubble";

export type DeleteScope = "me" | "both";

export interface PendingDeleteItem {
  message: RichChatMessage;
  scope: DeleteScope;
  startedAt: number;
  durationMs: number;
}

/**
 * Confirmation modal before deleting a chat message:
 * - Explicitly asks "آیا مطمئن هستید که می‌خواهید این پیام را حذف کنید؟"
 * - Lets sender choose between "فقط برای خودم" or "برای هر دو طرف"
 */
export function DeleteMessageConfirmModal({
  message,
  onCancel,
  onConfirm
}: {
  message: RichChatMessage | null;
  onCancel: () => void;
  onConfirm: (message: RichChatMessage, scope: DeleteScope) => void;
}) {
  const [scope, setScope] = useState<DeleteScope>(message?.isMine ? "both" : "me");
  const [prevMsgId, setPrevMsgId] = useState<string | null>(message?.id ?? null);
  if ((message?.id ?? null) !== prevMsgId) {
    setPrevMsgId(message?.id ?? null);
    if (message) {
      setScope(message.isMine ? "both" : "me");
    }
  }

  if (!message) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[110] pointer-events-auto flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div className="fixed inset-0" onClick={onCancel} />

      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700/90 shadow-2xl p-5 space-y-4 animate-in zoom-in-95 duration-150">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-black text-white">حذف پیام</h4>
            <p className="text-xs text-slate-300 leading-relaxed mt-1">
              آیا مطمئن هستید که می‌خواهید این پیام را حذف کنید؟
            </p>
          </div>
        </div>

        {/* Message Preview */}
        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 line-clamp-2">
          «{message.body}»
        </div>

        {/* Scope Choice (For Own Messages: Me vs Both) */}
        {message.isMine ? (
          <div className="space-y-2">
            <label
              onClick={() => setScope("me")}
              className={`flex items-start gap-2.5 p-3 rounded-2xl border transition-all cursor-pointer ${
                scope === "me"
                  ? "bg-amber-500/10 border-amber-500/50 text-white"
                  : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700"
              }`}
            >
              <input
                type="radio"
                name="delete-scope"
                checked={scope === "me"}
                onChange={() => setScope("me")}
                className="mt-0.5 accent-amber-500"
              />
              <div>
                <span className="text-xs font-bold block">حذف فقط برای خودم</span>
                <span className="text-[10px] text-slate-400">
                  پیام فقط از صفحه چت شما پاک می‌شود و برای طرف مقابل باقی می‌ماند.
                </span>
              </div>
            </label>

            <label
              onClick={() => setScope("both")}
              className={`flex items-start gap-2.5 p-3 rounded-2xl border transition-all cursor-pointer ${
                scope === "both"
                  ? "bg-rose-500/10 border-rose-500/50 text-white"
                  : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700"
              }`}
            >
              <input
                type="radio"
                name="delete-scope"
                checked={scope === "both"}
                onChange={() => setScope("both")}
                className="mt-0.5 accent-rose-500"
              />
              <div>
                <span className="text-xs font-bold block">حذف برای هر دو طرف</span>
                <span className="text-[10px] text-slate-400">
                  پیام به‌طور کامل برای شما و طرف مقابل حذف خواهد شد.
                </span>
              </div>
            </label>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
            این پیام فقط از صفحه گفتگوی شما حذف می‌شود.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={() => onConfirm(message, message.isMine ? scope : "me")}
            className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-rose-600/20"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>بله، حذف شود</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 5-Second Circular Countdown Undo Bar ("بازگشت"):
 * Displays a crisp circular SVG ring depleting over 5 seconds with Persian countdown digits.
 */
export function UndoDeleteToastBar({
  pendingDelete,
  onUndo
}: {
  pendingDelete: PendingDeleteItem | null;
  onUndo: () => void;
}) {
  const [remainingMs, setRemainingMs] = useState<number>(5000);

  useEffect(() => {
    if (!pendingDelete) return;

    const update = () => {
      const elapsed = Date.now() - pendingDelete.startedAt;
      const left = Math.max(0, pendingDelete.durationMs - elapsed);
      setRemainingMs(left);
    };

    update();
    const interval = setInterval(update, 50);
    return () => clearInterval(interval);
  }, [pendingDelete]);

  if (!pendingDelete) return null;

  const progress = Math.max(0, Math.min(1, remainingMs / pendingDelete.durationMs));
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const radius = 12;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      dir="rtl"
      className="px-3.5 py-2.5 rounded-2xl bg-slate-900/95 border border-amber-500/45 shadow-xl flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Small Circular 5-Second Countdown Ring */}
        <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
          <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32">
            <circle
              cx="16"
              cy="16"
              r={radius}
              fill="none"
              stroke="rgba(148,163,184,0.22)"
              strokeWidth="2.6"
            />
            <circle
              cx="16"
              cy="16"
              r={radius}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 50ms linear" }}
            />
          </svg>
          <span className="absolute text-[11px] font-black text-amber-300">
            {secondsLeft.toLocaleString("fa-IR")}
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">
            {pendingDelete.scope === "both"
              ? "پیام برای هر دو طرف حذف شد"
              : "پیام فقط برای شما حذف شد"}
          </p>
          <p className="text-[10px] text-slate-400">
            تا پایان شمارش می‌توانید حذف را لغو کنید
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onUndo}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors shrink-0 cursor-pointer shadow-md shadow-amber-500/20"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>بازگشت</span>
      </button>
    </div>
  );
}

/**
 * Telegram-style inline edit bar rendered smoothly above/in place of the composer when editing a message.
 */
export function EditMessageBar({
  message,
  saving,
  onCancel,
  onSave
}: {
  message: RichChatMessage | null;
  saving: boolean;
  onCancel: () => void;
  onSave: (messageId: string, newBody: string) => Promise<void>;
}) {
  const [text, setText] = useState(message?.body ?? "");
  const [prevEditMsgId, setPrevEditMsgId] = useState<string | null>(message?.id ?? null);
  if ((message?.id ?? null) !== prevEditMsgId) {
    setPrevEditMsgId(message?.id ?? null);
    if (message) {
      setText(message.body);
    }
  }

  if (!message) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    await onSave(message.id, trimmed);
  };

  return (
    <div
      dir="rtl"
      className="p-3 rounded-2xl bg-slate-900 border border-amber-500/45 space-y-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Pencil className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-xs font-black text-amber-300">در حال ویرایش پیام</span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          title="انصراف از ویرایش"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          autoFocus
          className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-500 text-xs sm:text-sm text-white outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim() || saving}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs transition-colors shrink-0 cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? "ذخیره..." : "ذخیره"}</span>
        </button>
      </form>
    </div>
  );
}
