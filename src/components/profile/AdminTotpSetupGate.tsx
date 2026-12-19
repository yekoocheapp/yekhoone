"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

interface AdminTotpSetupGateProps {
  adminFullName: string;
  adminContact: string;
  adminRoleLabel: string;
}

export default function AdminTotpSetupGate({
  adminFullName,
  adminContact,
  adminRoleLabel,
}: AdminTotpSetupGateProps) {
  const [step, setStep] = useState<"intro" | "scan" | "backup">("intro");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [manualSecret, setManualSecret] = useState<string>("");
  const [code, setCode] = useState<string>("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  const handleStartSetup = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/security/totp/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تولید کلید راه‌اندازی 2FA");
      setQrDataUrl(data.qrDataUrl || "");
      setManualSecret(data.manualSecret || "");
      setStep("scan");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError("لطفاً کد ۶ رقمی نمایش‌داده‌شده در Google Authenticator را وارد کنید.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/security/totp/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "کد واردشده معتبر نیست.");
      setBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : []);
      setStep("backup");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تأیید کد");
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string, which: "secret" | "backup") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "secret") {
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2500);
      } else {
        setCopiedBackup(true);
        setTimeout(() => setCopiedBackup(false), 2500);
      }
    } catch {}
  };

  const downloadBackupCodes = () => {
    const content = [
      "YeKhoone Admin — Single-Use 2FA Recovery Backup Codes",
      `Account: ${adminContact} (${adminFullName})`,
      `Generated: ${new Date().toISOString()}`,
      "Keep these codes offline in a secure place. Each code works ONCE.",
      "",
      ...backupCodes.map((c, i) => `${i + 1}. ${c}`),
      "",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "yekhoone-admin-2fa-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-8"
    >
      <div className="max-w-xl w-full rounded-3xl bg-slate-900/95 border border-amber-500/35 p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-black">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>امنیت الزامی پنل مدیریت (TOTP 2FA)</span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-white">
              فعال‌سازی Google Authenticator
            </h1>
            <p className="text-xs text-slate-400">
              {adminFullName} • <span className="font-mono text-slate-300">{adminContact}</span> ({adminRoleLabel})
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-bold shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>خروج</span>
          </Link>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: INTRO */}
        {step === "intro" && (
          <div className="space-y-5 text-xs sm:text-sm">
            <p className="text-slate-300 leading-relaxed">
              برای محافظت در سطح بانکی از مرکز فرماندهی و CMS سامانه «یه خونه»، پیش از اولین ورود به پنل مدیریت باید <strong>احراز هویت دومرحله‌ای (Google Authenticator / Authy / 1Password)</strong> را فعال کنید.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 font-bold">
                  <Smartphone className="w-4 h-4" />
                  <span>تولید ۱۰۰٪ آفلاین QR</span>
                </div>
                <p className="text-slate-400 leading-relaxed">
                  کلید شما با AES-256-GCM در دیتابیس رمزنگاری می‌شود و هیچ‌گاه به سرویس خارجی ارسال نمی‌گردد.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="flex items-center gap-2 text-amber-400 font-bold">
                  <KeyRound className="w-4 h-4" />
                  <span>۸ کد بازیابی اضطراری</span>
                </div>
                <p className="text-slate-400 leading-relaxed">
                  پس از اسکن، ۸ کد یک‌بارمصرف در اختیارتان قرار می‌گیرد تا در صورت گم‌شدن گوشی هرگز قفل نشوید.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleStartSetup}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <QrCode className="w-5 h-5" />
              )}
              <span>{loading ? "در حال تولید کلید امن..." : "شروع و نمایش QR Code اختصاصی"}</span>
            </button>
          </div>
        )}

        {/* STEP 2: SCAN QR + VERIFY 6-DIGIT CODE */}
        {step === "scan" && (
          <form onSubmit={handleConfirmCode} className="space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              {qrDataUrl && (
                <div className="p-2.5 rounded-2xl bg-white shadow-xl shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="QR Code احراز هویت دومرحله‌ای یه خونه"
                    width={196}
                    height={196}
                    className="rounded-lg"
                  />
                </div>
              )}

              <div className="space-y-3 flex-1 min-w-0">
                <p className="text-slate-200 font-bold leading-relaxed">
                  ۱. اپلیکیشن <span className="text-amber-300">Google Authenticator</span> (یا Authy / Microsoft Authenticator) را روی گوشی باز کنید و این کد QR را اسکن کنید.
                </p>
                <p className="text-slate-400 text-[11px]">
                  یا کلید دستی زیر را وارد نمایید:
                </p>
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 border border-slate-700">
                  <code dir="ltr" className="flex-1 text-[11px] font-mono text-emerald-300 break-all">
                    {manualSecret}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(manualSecret.replace(/\s+/g, ""), "secret")}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0 cursor-pointer"
                    title="کپی کلید دستی"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-slate-300 font-bold">
                ۲. کد ۶ رقمی فعلی نمایش‌داده‌شده در اپلیکیشن Authenticator را وارد کنید:
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                maxLength={8}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="w-full px-4 py-3.5 rounded-2xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-center text-xl font-mono font-black tracking-[0.45em] text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || code.replace(/\D/g, "").length < 6}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>{loading ? "در حال بررسی..." : "تأیید کد و فعال‌سازی 2FA"}</span>
            </button>
          </form>
        )}

        {/* STEP 3: SAVE 8 BACKUP CODES */}
        {step === "backup" && (
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black text-white">احراز هویت دومرحله‌ای با موفقیت فعال شد!</p>
                <p className="text-emerald-200/85 leading-relaxed">
                  این ۸ کد بازیابی <strong>فقط همین یک بار</strong> نمایش داده می‌شوند و نسخه هش‌شده آن‌ها در دیتابیس ذخیره شده است. در جای امن و آفلاین نگهداری کنید.
                </p>
              </div>
            </div>

            <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-4 rounded-2xl bg-slate-950 border border-slate-800 font-mono text-sm font-black text-amber-300 text-center">
              {backupCodes.map((c) => (
                <div key={c} className="py-2 px-2 rounded-xl bg-slate-900 border border-slate-800">
                  {c}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(backupCodes.join("\n"), "backup")}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedBackup ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedBackup ? "کپی شد!" : "کپی همه کدها"}</span>
              </button>
              <button
                type="button"
                onClick={downloadBackupCodes}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل متنی (.txt)</span>
              </button>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedSaved}
                onChange={(e) => setConfirmedSaved(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <span className="text-slate-200 font-bold">
                کدهای بازیابی اضطراری را در مکان امن ذخیره کردم.
              </span>
            </label>

            <button
              type="button"
              disabled={!confirmedSaved}
              onClick={() => window.location.reload()}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm disabled:opacity-40 cursor-pointer"
            >
              ورود به مرکز فرماندهی و استودیوی CMS یه خونه
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
