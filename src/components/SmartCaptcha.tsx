"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { RotateCw, ShieldCheck, Check, AlertCircle } from "lucide-react";

export interface CaptchaPayload {
  token: string;
  answer: string;
}

interface SmartCaptchaProps {
  onVerify: (isValid: boolean, payload?: CaptchaPayload) => void;
  className?: string;
  hasError?: boolean;
  hideLabel?: boolean;
  /** Increment this counter from parent form after a failed submit to load a fresh one-time challenge */
  refreshTrigger?: number;
  /** Optional inline validation message displayed directly underneath the captcha input */
  errorMessage?: string;
}

function normalizePersianInput(str: string): string {
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  return str
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/\s+/g, "")
    .toUpperCase();
}

export default function SmartCaptcha({
  onVerify,
  className = "",
  hasError = false,
  hideLabel = false,
  refreshTrigger = 0,
  errorMessage
}: SmartCaptchaProps) {
  const [token, setToken] = useState<string>("");
  const [imageDataUri, setImageDataUri] = useState<string>("");
  const [userInput, setUserInput] = useState<string>("");
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<boolean>(false);
  const onVerifyRef = useRef(onVerify);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  const fetchChallenge = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    setUserInput("");
    setIsReady(false);
    onVerifyRef.current(false, undefined);
    try {
      const res = await fetch("/api/captcha", { cache: "no-store" });
      if (!res.ok) throw new Error("captcha_fetch_failed");
      const data = await res.json();
      if (data?.success && typeof data.token === "string" && typeof data.imageDataUri === "string") {
        setToken(data.token);
        setImageDataUri(data.imageDataUri);
      } else {
        setLoadError(true);
      }
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await fetchChallenge();
    })();
    return () => {
      active = false;
    };
  }, [fetchChallenge, refreshTrigger]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    setUserInput(rawVal);

    const normalized = normalizePersianInput(rawVal);
    if (token && normalized.length === 5) {
      setIsReady(true);
      onVerifyRef.current(true, { token, answer: normalized });
    } else {
      setIsReady(false);
      onVerifyRef.current(false, undefined);
    }
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {!hideLabel && (
        <div className="flex items-center justify-between text-xs sm:text-sm">
          <label className="font-bold text-slate-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>کد امنیتی امضاشده (ضد ربات)</span>
            <span className="text-red-400">*</span>
          </label>
          <span className="text-xs text-slate-400 font-medium">حساس به بزرگ/کوچک نیست</span>
        </div>
      )}

      <div className="flex flex-row items-center gap-2.5">
        {/* Server-Signed SVG Challenge Box */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl border border-slate-700/80 bg-slate-950 shrink-0 shadow-inner">
          <div className="w-[156px] h-[44px] rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center">
            {imageDataUri && !loadError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageDataUri}
                alt="کد امنیتی ضد ربات"
                width={156}
                height={44}
                draggable={false}
                className="select-none block w-[156px] h-[44px]"
              />
            ) : (
              <span className="text-[11px] text-slate-400">
                {loadError ? "خطا؛ بازنشانی کنید" : "در حال بارگذاری..."}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1 pr-1.5 border-r border-slate-800">
            <button
              type="button"
              onClick={() => void fetchChallenge()}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition-colors cursor-pointer disabled:opacity-50"
              title="دریافت کد امنیتی جدید"
              aria-label="دریافت کد امنیتی جدید"
            >
              <RotateCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Input Field */}
        <div className="relative flex-1">
          <input
            type="text"
            autoComplete="off"
            dir="ltr"
            maxLength={5}
            value={userInput}
            onChange={handleInputChange}
            placeholder="کد ۵ کاراکتری..."
            aria-invalid={Boolean(errorMessage || hasError)}
            className={`w-full bg-slate-950/70 border rounded-2xl px-3.5 py-2.5 text-base font-mono font-bold tracking-widest text-center text-white placeholder-slate-500 placeholder:text-xs placeholder:font-sans placeholder:font-normal focus:outline-none transition-all ${
              isReady && !hasError && !errorMessage
                ? "border-emerald-500/80 bg-emerald-950/20 text-emerald-300"
                : hasError || errorMessage
                ? "border-red-500 bg-red-950/20"
                : "border-slate-800 focus:border-amber-500"
            }`}
          />

          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {hasError || errorMessage ? (
              <AlertCircle className="w-4 h-4 text-red-400 animate-pulse" />
            ) : isReady ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : null}
          </div>
        </div>
      </div>

      {errorMessage ? (
        <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      ) : isReady && !hasError ? (
        <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-semibold px-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>کد امنیتی آماده بررسی در سرور است.</span>
        </div>
      ) : null}
    </div>
  );
}
