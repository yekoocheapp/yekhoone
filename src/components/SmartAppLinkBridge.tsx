"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Download,
  Globe,
  MapPin,
  RotateCcw,
  Smartphone,
  Sparkles
} from "lucide-react";
import { buildAndroidIntentUrl } from "@/lib/appDeepLink";

const PREF_STORAGE_KEY = "yekhoone_open_pref";

export interface SmartOpenPropertyPreview {
  id: number;
  title: string;
  city: string;
  district: string;
  meters: number;
  priceLabel: string;
  dealLabel: string;
  imageUrl: string | null;
}

interface SmartAppLinkBridgeProps {
  targetPath: string;
  nativeAppUrl: string;
  initialOs: "android" | "ios" | "desktop";
  forceChooser?: boolean;
  propertyPreview?: SmartOpenPropertyPreview | null;
}

function detectClientOs(
  fallback: "android" | "ios" | "desktop"
): "android" | "ios" | "desktop" {
  if (typeof navigator === "undefined") return fallback;
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "desktop";
}

export default function SmartAppLinkBridge({
  targetPath,
  nativeAppUrl,
  initialOs,
  forceChooser = false,
  propertyPreview = null
}: SmartAppLinkBridgeProps) {
  const [os, setOs] = useState<"android" | "ios" | "desktop">(initialOs);
  const [rememberChoice, setRememberChoice] = useState(false);
  const [savedPref, setSavedPref] = useState<"app" | "browser" | null>(null);
  const [appLaunchHint, setAppLaunchHint] = useState<string | null>(null);

  const launchNativeApp = (detectedOs: "android" | "ios" | "desktop") => {
    if (typeof window === "undefined") return;
    const webFallbackUrl = `${window.location.origin}${targetPath}`;
    if (detectedOs === "android") {
      window.location.href = buildAndroidIntentUrl(targetPath, webFallbackUrl);
      return;
    }

    // iOS / generic deep link with fallback hint if app isn't installed
    window.location.href = nativeAppUrl;
    window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        setAppLaunchHint(
          "اگر اپلیکیشن یه خونه روی گوشی نصب نیست، می‌توانید در مرورگر مشاهده کنید یا اپلیکیشن را نصب نمایید."
        );
      }
    }, 1600);
  };

  useEffect(() => {
    const detected = detectClientOs(initialOs);
    setOs(detected);

    if (detected === "desktop" && !forceChooser) {
      window.location.replace(targetPath);
      return;
    }

    try {
      const stored = window.localStorage.getItem(PREF_STORAGE_KEY);
      if (stored === "app" || stored === "browser") {
        setSavedPref(stored);
        if (!forceChooser) {
          if (stored === "browser") {
            window.location.replace(targetPath);
          } else {
            launchNativeApp(detected);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceChooser, initialOs, targetPath]);

  const handleOpenInApp = () => {
    setAppLaunchHint(null);
    if (rememberChoice) {
      try {
        window.localStorage.setItem(PREF_STORAGE_KEY, "app");
        setSavedPref("app");
      } catch {
        // ignore
      }
    }
    launchNativeApp(os);
  };

  const handleOpenInBrowser = () => {
    if (rememberChoice) {
      try {
        window.localStorage.setItem(PREF_STORAGE_KEY, "browser");
        setSavedPref("browser");
      } catch {
        // ignore
      }
    }
    window.location.assign(targetPath);
  };

  const handleResetPref = () => {
    try {
      window.localStorage.removeItem(PREF_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSavedPref(null);
    setRememberChoice(false);
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden"
    >
      <div className="absolute -top-32 -right-32 w-80 h-80 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-slate-900/90 backdrop-blur-xl border border-slate-800/90 shadow-2xl p-6 sm:p-7 space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden ring-1 ring-amber-400/40 shrink-0">
              <Image
                src="/logo.jpg"
                alt="لوگو یه خونه"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <div className="text-base font-black text-amber-400 leading-tight">
                یه خونه
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                باز کردن هوشمند لینک
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-[10px] font-bold">
            <Sparkles className="w-3 h-3" />
            <span>
              {os === "android"
                ? "اندروید"
                : os === "ios"
                  ? "آیفون (iOS)"
                  : "پیش‌نمایش"}
            </span>
          </span>
        </div>

        {/* Optional Listing Preview Card */}
        {propertyPreview && (
          <div className="rounded-2xl bg-slate-950/90 border border-slate-800 p-3 flex items-center gap-3">
            {propertyPreview.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={propertyPreview.imageUrl}
                alt={propertyPreview.title}
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-800"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shrink-0 text-amber-400 text-xs font-black">
                یه خونه
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                  {propertyPreview.dealLabel}
                </span>
                {propertyPreview.meters > 0 && (
                  <span className="text-[10px] text-slate-400 font-semibold">
                    {propertyPreview.meters.toLocaleString("fa-IR")} متر
                  </span>
                )}
              </div>
              <div className="text-xs font-black text-white line-clamp-1">
                {propertyPreview.title}
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-400 truncate">
                  <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
                  <span className="truncate">
                    {[propertyPreview.city, propertyPreview.district]
                      .filter(Boolean)
                      .join("، ")}
                  </span>
                </span>
                <span className="font-black text-amber-300 shrink-0">
                  {propertyPreview.priceLabel}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Headline */}
        <div className="space-y-1.5 text-center pt-1">
          <h1 className="text-lg sm:text-xl font-black text-white">
            این صفحه را کجا باز کنیم؟
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            برای تجربه سریع‌تر و اعلان‌های لحظه‌ای می‌توانید در اپلیکیشن یه خونه
            ادامه دهید، یا مستقیم در مرورگر گوشی باز کنید.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleOpenInApp}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            <span>باز کردن در اپلیکیشن یه خونه</span>
          </button>

          <button
            type="button"
            onClick={handleOpenInBrowser}
            className="w-full py-3.5 px-4 rounded-2xl bg-slate-950 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 text-slate-100 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Globe className="w-4 h-4 text-sky-400" />
            <span>مشاهده در مرورگر گوشی (نسخه وب)</span>
          </button>
        </div>

        {appLaunchHint && (
          <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-[11px] leading-relaxed text-center">
            {appLaunchHint}
          </div>
        )}

        {/* Remember Choice */}
        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberChoice}
              onChange={(e) => setRememberChoice(e.target.checked)}
              className="w-4 h-4 rounded accent-amber-500 bg-slate-950 border-slate-700 cursor-pointer"
            />
            <span>انتخاب من را برای دفعات بعد به خاطر بسپار</span>
          </label>

          {savedPref && (
            <button
              type="button"
              onClick={handleResetPref}
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-bold cursor-pointer shrink-0"
              title="پاک کردن انتخاب ذخیره‌شده"
            >
              <RotateCcw className="w-3 h-3" />
              <span>بازنشانی</span>
            </button>
          )}
        </div>

        {/* App Download Link */}
        <div className="pt-3 border-t border-slate-800/80 text-center">
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-400 hover:text-sky-300 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>اپلیکیشن یه خونه را ندارید؟ راهنمای نصب اندروید و iOS</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
