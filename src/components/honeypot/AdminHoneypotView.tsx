"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  User,
} from "lucide-react";

type DecoyStage = "login" | "fake_loading" | "trapped";

interface TrapReport {
  incidentCode: string;
  attempts: number;
  patternLabel: string;
}

export default function AdminHoneypotView() {
  const [stage, setStage] = useState<DecoyStage>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [serverKey, setServerKey] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fakeProgress, setFakeProgress] = useState(18);
  const [trapReport, setTrapReport] = useState<TrapReport | null>(null);

  useEffect(() => {
    if (stage !== "fake_loading") return;
    const t1 = setTimeout(() => setFakeProgress(64), 450);
    const t2 = setTimeout(() => setFakeProgress(97), 1050);
    const t3 = setTimeout(() => setStage("trapped"), 1650);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [stage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/honeypot/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          serverKey,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (data?.trapped) {
        setTrapReport({
          incidentCode: data.incidentCode || "HP-ACTIVE",
          attempts: Number(data.attempts || 1),
          patternLabel: data.patternLabel || "تلاش ورود به تله امنیتی",
        });
        setFakeProgress(22);
        setStage("fake_loading");
        return;
      }

      setErrorMsg(data.error || "شناسه مدیریت یا کلمه عبور نادرست است.");
    } catch {
      setErrorMsg("خطا در اتصال به درگاه مدیریت.");
    } finally {
      setLoading(false);
    }
  };

  // STAGE 2: Tempting fake "Access Granted" illusion for 1.6s before springing the trap
  if (stage === "fake_loading") {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#04070d] text-slate-100 flex items-center justify-center p-4 font-sans"
      >
        <div className="max-w-md w-full rounded-3xl bg-slate-900/95 border border-emerald-500/40 p-7 shadow-2xl space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto animate-pulse">
            <Cpu className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-black text-emerald-300">
              دسترسی ریشه (Root) تأیید شد!
            </h1>
            <p className="text-xs text-slate-400">
              در حال رمزگشایی هسته مدیریت و بارگذاری دیتابیس مرکزی...
            </p>
            <p dir="ltr" className="text-[11px] font-mono text-emerald-400/90 pt-0.5">
              Root Access Granted — Decrypting Core Database...
            </p>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-emerald-400 to-amber-400 transition-all duration-500"
              style={{ width: `${fakeProgress}%` }}
            />
          </div>
          <p dir="ltr" className="text-[11px] font-mono text-emerald-400/80">
            MOUNTING /root/core-db ... {fakeProgress}%
          </p>
        </div>
      </div>
    );
  }

  // STAGE 3: Hilarious Honeypot Reveal Screen
  if (stage === "trapped") {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#05070e] text-slate-100 flex items-center justify-center p-4 sm:p-8 relative overflow-hidden font-sans"
      >
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-rose-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl w-full rounded-3xl bg-slate-900/95 border border-amber-500/45 p-6 sm:p-9 shadow-2xl space-y-6 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-black">
            <ShieldAlert className="w-4 h-4" />
            <span>تله امنیتی فعال • Active Security Honeypot Decoy</span>
          </div>

          {/* Persian Message (RTL) */}
          <div className="space-y-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
              خسته نباشید! تمام تلاشتون روی این مسیر کاملاً بی‌فایده بود 😄
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              اینجا فقط یک <strong>صفحه قلابی و تله امنیتی (Honeypot)</strong> است و هیچ دسترسی واقعی، هیچ دیتابیس کاربری و هیچ پنل مدیریتی در این مسیر وجود ندارد. لطفاً وقت ارزشمندتان را تلف نکنید و{" "}
              <strong className="text-amber-300">برید کشکتون رو بسابید!</strong>
            </p>
          </div>

          {/* English Message (LTR) */}
          <div
            dir="ltr"
            className="rounded-2xl bg-slate-950/75 border border-amber-500/25 px-5 py-4 text-left space-y-1.5"
          >
            <h2 className="text-sm sm:text-base font-black text-amber-300 leading-snug">
              Nice try! Everything you just did on this route was completely pointless 😄
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              You just walked straight into an isolated <strong className="text-white">Security Honeypot Decoy</strong>. There is zero real admin access, zero user database, and nothing of value on <code className="text-amber-300">/admin</code>. Your probe metadata has been logged — <strong className="text-amber-200">pack it up and go touch some grass!</strong>
            </p>
          </div>

          {/* Telemetry Card (Bilingual) */}
          <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 text-right space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80 text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-bold text-rose-400">
                <Terminal className="w-3.5 h-3.5" />
                <span>گزارش ثبت‌شده در پایش امنیتی • Security Telemetry Logged</span>
              </span>
              <span dir="ltr" className="font-mono text-amber-300 font-bold">
                {trapReport?.incidentCode || "HP-LOGGED"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-slate-500 block mb-0.5">الگوی شناسایی‌شده / Detected Pattern:</span>
                <strong className="text-white">{trapReport?.patternLabel}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-slate-500 block mb-0.5">دسترسی واقعی / Real Access Gained:</span>
                <strong className="text-emerald-400">صفر مطلق • Zero (100% Isolated)</strong>
              </div>
            </div>

            <div className="space-y-1 pt-1 text-[11px] text-slate-500 leading-relaxed">
              <p>
                آدرس IP، مشخصات مرورگر و تعداد تلاش‌های شما ({trapReport?.attempts ?? 1} مورد) جهت پایش امنیتی ثبت گردید.
              </p>
              <p dir="ltr" className="font-mono text-[10px] text-slate-500 text-left">
                IP address, User-Agent, and attempt count ({trapReport?.attempts ?? 1}) have been recorded for security monitoring.
              </p>
            </div>
          </div>

          <div className="pt-1 flex justify-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm transition-colors"
            >
              <ArrowRight className="w-4 h-4 text-amber-400" />
              <span>بازگشت به صفحه اصلی • Back to Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // STAGE 1: Realistic Decoy Admin Console Login Form
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#060911] text-slate-100 flex items-center justify-center p-4 font-sans"
    >
      <div className="max-w-md w-full rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-slate-950 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white">
                کنسول مدیریت مرکزی یه خونه
              </h1>
              <p dir="ltr" className="text-[11px] font-mono text-slate-500 text-right">
                Admin Control Gateway • v2.4
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono">
            TLS 1.3
          </span>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/35 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-bold mb-1.5">
              شناسه کاربری یا ایمیل مدیر (Admin ID):
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
              <input
                type="text"
                required
                dir="ltr"
                autoComplete="username"
                placeholder="admin@yekhoone.ir"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pr-10 pl-3 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 text-left font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1.5">
              کلمه عبور سرور:
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
              <input
                type={showPassword ? "text" : "password"}
                required
                dir="ltr"
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pr-10 pl-10 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 text-left font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-3 top-3 text-slate-500 hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1.5">
              کلید نشست اختصاصی (اختیاری):
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
              <input
                type="text"
                dir="ltr"
                placeholder="YK-KEY-XXXX"
                value={serverKey}
                onChange={(e) => setServerKey(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl pr-10 pl-3 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 text-left font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{loading ? "در حال احراز هویت..." : "ورود به پنل مدیریت"}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
          <span>دسترسی محدود به مدیران مجاز</span>
          <Link href="/" className="hover:text-slate-300 transition-colors">
            بازگشت به سایت
          </Link>
        </div>
      </div>
    </div>
  );
}
