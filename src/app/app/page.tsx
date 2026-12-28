"use client";

import React, { useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Download,
  Lock,
  MessageSquare,
  PlusSquare,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from "lucide-react";
import ModuleGate from "@/components/modules/ModuleGate";

type DetectedOS = "android" | "ios" | "desktop";

const noopSubscribe = () => () => {};
function getClientOS(): DetectedOS {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "desktop";
}

export default function AppDownloadHubPage() {
  const os = useSyncExternalStore<DetectedOS>(noopSubscribe, getClientOS, () => "desktop");

  return (
    <ModuleGate moduleId="appDownloadPromo">
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden ring-1 ring-amber-400/40">
              <Image src="/logo.jpg" alt="لوگو یه خونه" fill className="object-cover" />
            </div>
            <div>
              <div className="text-base font-black text-amber-400 leading-none">یه خونه</div>
              <div className="text-[10px] text-slate-400 mt-0.5">مرکز دانلود اپلیکیشن</div>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
            <span>بازگشت به صفحه اصلی</span>
          </Link>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="absolute inset-0 pointer-events-none">
          <Image
            src="/tehran-night-hero.jpg"
            alt="یه خونه موبایل"
            fill
            className="object-cover opacity-35"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/75 to-slate-950" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>نسل جدید اپلیکیشن بومی 120fps برای اندروید و iOS</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight">
            کل بازار مسکن ایران،{" "}
            <span className="bg-gradient-to-l from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent">
              در جیب شما
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            مجهز به نقشه وکتور ۳بعدی با ترسیم محدوده، تور ۳۶۰° ژیروسکوپی، چت زنده با ویس و لوکیشن،
            اتاق نشست با قفل اثرانگشت/FaceID و پوشش کامل ۳۱ استان کشور.
          </p>
        </div>
      </section>

      {/* Download Cards */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 w-full flex-1 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ANDROID CARD */}
          <div
            className={`rounded-3xl p-6 sm:p-7 bg-slate-900/75 border ${
              os === "android"
                ? "border-emerald-400/60 ring-1 ring-emerald-400/25"
                : "border-slate-800"
            } shadow-2xl space-y-5`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white">نسخه اندروید (Native 120fps)</h2>
                  <p className="text-xs text-slate-400">Android 9 به بالا • React Native New Architecture</p>
                </div>
              </div>
              {os === "android" && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold border border-emerald-500/30">
                  دستگاه شما
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              <a
                href="/downloads/yekhoone-latest.apk"
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>دانلود مستقیم فایل APK (رایگان و بدون تحریم)</span>
              </a>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="py-2.5 px-3 rounded-xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-xs font-bold text-slate-200">کافه‌بازار</div>
                  <div className="text-[10px] text-amber-400 mt-0.5">آماده انتشار (AAB)</div>
                </div>
                <div className="py-2.5 px-3 rounded-xl bg-slate-950/70 border border-slate-800 text-center">
                  <div className="text-xs font-bold text-slate-200">مایکت</div>
                  <div className="text-[10px] text-amber-400 mt-0.5">آماده انتشار (AAB)</div>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              فایل نصبی اندروید (APK) به‌صورت رسمی امضا و منتشر می‌شود و به‌روزرسانی‌های سریع رابط کاربری نیز به‌صورت آنی (OTA) بدون نیاز به دانلود مجدد اعمال می‌شوند.
            </p>
          </div>

          {/* IOS CARD */}
          <div
            className={`rounded-3xl p-6 sm:p-7 bg-slate-900/75 border ${
              os === "ios"
                ? "border-amber-400/60 ring-1 ring-amber-400/25"
                : "border-slate-800"
            } shadow-2xl space-y-5`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white">نسخه آیفون (iOS PWA + Native)</h2>
                  <p className="text-xs text-slate-400">iOS 16.4 به بالا • نصب رایگان و همیشگی بدون استور</p>
                </div>
              </div>
              {os === "ios" && (
                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30">
                  دستگاه شما
                </span>
              )}
            </div>

            {/* 2-step Safari PWA box */}
            <div className="rounded-2xl bg-slate-950/80 border border-amber-400/25 p-4 space-y-2.5">
              <div className="text-xs font-black text-amber-300">
                نصب فوری و ۱۰۰٪ رایگان از روی همین سایت (بدون قطع شدن):
              </div>
              <ol className="space-y-2 text-xs text-slate-200 leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center shrink-0">
                    ۱
                  </span>
                  <span>سایت را در مرورگر <strong>Safari</strong> باز کرده و دکمه</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-bold">
                    <Share className="w-3 h-3" /> Share
                  </span>
                  <span>را بزنید.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center shrink-0">
                    ۲
                  </span>
                  <span>گزینه</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-bold">
                    <PlusSquare className="w-3 h-3" /> Add to Home Screen
                  </span>
                  <span>و سپس <strong>Add</strong> را لمس کنید.</span>
                </li>
              </ol>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="py-2.5 px-3 rounded-xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="text-xs font-bold text-slate-200">سیب‌اپ / سیبچه</div>
                <div className="text-[10px] text-amber-400 mt-0.5">نسخه Native iOS (IPA)</div>
              </div>
              <div className="py-2.5 px-3 rounded-xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="text-xs font-bold text-slate-200">Apple App Store</div>
                <div className="text-[10px] text-slate-400 mt-0.5">فاز انتشار بین‌المللی</div>
              </div>
            </div>
          </div>
        </div>

        {/* Flagship Features Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Zap,
              title: "سرعت 120fps + کش آفلاین",
              desc: "اجرا با معماری جدید Fabric/JSI و نمایش فوری لیست حتی با اینترنت ضعیف.",
            },
            {
              icon: Compass,
              title: "نقشه بومی با ترسیم محدوده",
              desc: "نقشه وکتور MapLibre با قابلیت کشیدن محدوده دلخواه با انگشت روی ۳۱ استان.",
            },
            {
              icon: MessageSquare,
              title: "چت زنده با ویس و لوکیشن",
              desc: "ارسال پیام، عکس، ویس با موج صوتی و موقعیت دقیق GPS در لحظه.",
            },
            {
              icon: Lock,
              title: "امنیت Keychain + بیومتریک",
              desc: "توکن‌های چرخشی امن و ورود سریع با اثرانگشت یا FaceID برای اتاق نشست.",
            },
          ].map((feat) => (
            <div
              key={feat.title}
              className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-2"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                <feat.icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-black text-white">{feat.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>

        {/* Security Note */}
        <div className="rounded-2xl bg-slate-900/50 border border-emerald-500/25 p-4 flex items-center gap-3 text-xs text-slate-300">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>
            تمام ارتباطات اپلیکیشن موبایل و نسخه PWA با احراز هویت رمزنگاری‌شده JWT چرخشی و پروتکل امن HTTPS انجام می‌شود.
          </span>
        </div>
      </main>
      </div>
    </ModuleGate>
  );
}
