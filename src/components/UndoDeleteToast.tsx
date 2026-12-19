"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";

export interface PendingUndoItem {
  id: string;
  label: string;
  sublabel?: string;
  durationMs?: number;
  onUndo: () => void;
  onCommit: () => Promise<void> | void;
}

export function UndoDeleteToast({
  item,
  onClear
}: {
  item: PendingUndoItem | null;
  onClear: () => void;
}) {
  const durationMs = item?.durationMs ?? 5000;
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [prevItemId, setPrevItemId] = useState<string | null>(item?.id ?? null);
  const committedRef = useRef(false);
  const itemRef = useRef<PendingUndoItem | null>(item);

  if ((item?.id ?? null) !== prevItemId) {
    setPrevItemId(item?.id ?? null);
    setRemainingMs(durationMs);
  }

  useEffect(() => {
    itemRef.current = item;
  }, [item]);

  useEffect(() => {
    if (!item) return;
    committedRef.current = false;
    const total = item.durationMs ?? 5000;
    const startedAt = Date.now();

    const interval = setInterval(() => {
      const left = Math.max(0, total - (Date.now() - startedAt));
      setRemainingMs(left);
    }, 50);

    const timeout = setTimeout(async () => {
      if (committedRef.current) return;
      committedRef.current = true;
      clearInterval(interval);
      const current = itemRef.current;
      onClear();
      if (current) {
        await current.onCommit();
      }
    }, total);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  if (!item) return null;

  const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const radius = 13;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const handleUndoClick = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    const current = itemRef.current;
    onClear();
    current?.onUndo();
  };

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="assertive"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-900/95 border border-rose-500/40 backdrop-blur-xl shadow-2xl shadow-black/60">
        <div className="flex items-center gap-3 min-w-0">
          {/* 5-Second Circular Countdown Timer */}
          <div className="relative w-9 h-9 shrink-0 flex items-center justify-center">
            <svg className="w-9 h-9 -rotate-90" viewBox="0 0 32 32">
              <circle
                cx="16"
                cy="16"
                r={radius}
                fill="none"
                stroke="rgba(244, 63, 94, 0.2)"
                strokeWidth="2.5"
              />
              <circle
                cx="16"
                cy="16"
                r={radius}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-75 ease-linear"
              />
            </svg>
            <span className="absolute text-xs font-black text-rose-300 font-mono">
              {secondsLeft.toLocaleString("fa-IR")}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-black text-white truncate">
              <Trash2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">{item.label}</span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {item.sublabel || "تا ۵ ثانیه فرصت بازگشت دارید..."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleUndoClick}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 transition-all shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>بازگشت</span>
        </button>
      </div>
    </div>
  );
}
