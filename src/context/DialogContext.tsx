"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export type DialogTone = "danger" | "warning" | "info" | "success";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: DialogTone;
}

export interface AlertOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  tone?: DialogTone;
}

interface DialogState {
  mode: "confirm" | "alert";
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: DialogTone;
}

interface DialogContextValue {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
  alert: (options: AlertOptions | string) => Promise<void>;
}

const DialogContext = createContext<DialogContextValue>({
  confirm: async () => false,
  alert: async () => {},
});

const TONE_STYLES: Record<
  DialogTone,
  {
    border: string;
    iconWrap: string;
    icon: React.ComponentType<{ className?: string }>;
    confirmBtn: string;
    glow: string;
  }
> = {
  danger: {
    border: "border-rose-500/40",
    iconWrap: "bg-rose-500/15 border-rose-500/35 text-rose-400",
    icon: AlertTriangle,
    confirmBtn: "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/25",
    glow: "bg-rose-500/12",
  },
  warning: {
    border: "border-amber-500/40",
    iconWrap: "bg-amber-500/15 border-amber-500/35 text-amber-400",
    icon: AlertTriangle,
    confirmBtn:
      "bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-lg shadow-amber-500/25",
    glow: "bg-amber-500/12",
  },
  info: {
    border: "border-[#38bdf8]/40",
    iconWrap: "bg-[#38bdf8]/15 border-[#38bdf8]/35 text-[#38bdf8]",
    icon: Info,
    confirmBtn: "bg-[#38bdf8] hover:bg-sky-300 text-slate-950 shadow-lg shadow-sky-500/25",
    glow: "bg-[#38bdf8]/12",
  },
  success: {
    border: "border-emerald-500/40",
    iconWrap: "bg-emerald-500/15 border-emerald-500/35 text-emerald-400",
    icon: CheckCircle2,
    confirmBtn: "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25",
    glow: "bg-emerald-500/12",
  },
};

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  const settle = useCallback((result: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions | string): Promise<boolean> => {
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
      const opts: ConfirmOptions =
        typeof options === "string" ? { message: options } : options;
      return new Promise<boolean>((resolve) => {
        resolverRef.current = resolve;
        setDialog({
          mode: "confirm",
          title: opts.title || "تأیید عملیات",
          message: opts.message,
          confirmLabel: opts.confirmLabel || "تأیید",
          cancelLabel: opts.cancelLabel || "انصراف",
          tone: opts.tone || "warning",
        });
      });
    },
    []
  );

  const alert = useCallback(
    (options: AlertOptions | string): Promise<void> => {
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
      const opts: AlertOptions =
        typeof options === "string" ? { message: options } : options;
      return new Promise<void>((resolve) => {
        resolverRef.current = () => resolve();
        setDialog({
          mode: "alert",
          title: opts.title || "پیام سامانه یه خونه",
          message: opts.message,
          confirmLabel: opts.confirmLabel || "متوجه شدم",
          cancelLabel: "",
          tone: opts.tone || "info",
        });
      });
    },
    []
  );

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        settle(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 30);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [dialog, settle]);

  const toneMeta = dialog ? TONE_STYLES[dialog.tone] : TONE_STYLES.info;
  const ToneIcon = toneMeta.icon;

  return (
    <DialogContext.Provider value={{ confirm, alert }}>
      {children}
      {dialog &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
            onClick={() => settle(false)}
          >
            <div
              dir="rtl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="yk-dialog-title"
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-w-md rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border ${toneMeta.border} shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden animate-in zoom-in-95 duration-150`}
            >
              {/* Soft ambient glow */}
              <div
                className={`pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl ${toneMeta.glow}`}
              />

              {/* Header */}
              <div className="relative px-5 py-4 border-b border-slate-800/80 bg-slate-950/50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${toneMeta.iconWrap}`}
                  >
                    <ToneIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                      <span className="relative w-3.5 h-3.5 rounded overflow-hidden border border-amber-500/30 shrink-0 inline-block">
                        <Image src="/logo.jpg" alt="یه خونه" fill sizes="14px" className="object-cover" />
                      </span>
                      <span>سامانه هوشمند یه خونه</span>
                    </div>
                    <h3
                      id="yk-dialog-title"
                      className="text-sm sm:text-base font-black text-white truncate mt-0.5"
                    >
                      {dialog.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => settle(false)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="relative px-5 py-5">
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {dialog.message}
                </p>
              </div>

              {/* Footer */}
              <div className="relative px-5 py-4 border-t border-slate-800/80 bg-slate-950/40 flex items-center justify-end gap-2.5">
                {dialog.mode === "confirm" && (
                  <button
                    type="button"
                    onClick={() => settle(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    {dialog.cancelLabel}
                  </button>
                )}
                <button
                  ref={confirmBtnRef}
                  type="button"
                  onClick={() => settle(true)}
                  className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/30 ${toneMeta.confirmBtn}`}
                >
                  {dialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  return useContext(DialogContext);
}
