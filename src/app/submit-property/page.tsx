"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@/context/UserContext";
import PropertySubmissionForm from "@/components/PropertySubmissionForm";
import ModuleGate from "@/components/modules/ModuleGate";
import ProfileNavbar from "@/components/profile/ProfileNavbar";
import {
  ArrowRight,
  PlusCircle,
  CheckCircle2,
  KeyRound
} from "lucide-react";

function SubmitPropertyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { currentRole, baseUser } = useUser();

  const isGuest = !baseUser || currentRole === "guest";
  const isBuyer = !isGuest && currentRole === "buyer";
  const kindParam = searchParams.get("kind");

  const forcedPostKind: "property_listing" | "buyer_request" | undefined =
    kindParam === "buyer_request"
      ? "buyer_request"
      : kindParam === "property_listing" && !isBuyer
      ? "property_listing"
      : undefined;

  const isDemandPage = isBuyer || forcedPostKind === "buyer_request";

  return (
    <ModuleGate moduleId="propertySubmission" requireWrite>
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" dir="rtl">
        {/* Header (Unified ProfileNavbar when logged in) */}
        {!isGuest ? (
          <ProfileNavbar
            backHref="/profile"
            backLabel="بازگشت به پروفایل کاربری"
            sectionTitle={isDemandPage ? "ثبت آگهی درخواست ملک" : "ثبت ملک جدید"}
          />
        ) : (
          <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 py-3.5">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <Link
                href="/"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white transition-all group"
              >
                <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
                <span>بازگشت به صفحه اصلی</span>
              </Link>

              <Link href="/" className="flex items-center gap-2.5">
                <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-amber-500/30">
                  <Image src="/logo.jpg" alt="یه خونه" fill sizes="36px" className="object-cover" />
                </div>
                <span className="text-lg font-black text-amber-400">یه خونه</span>
              </Link>
            </div>
          </header>
        )}

        {/* Main Content */}
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10">
          {/* Page Banner Title */}
          <div className="mb-6 sm:mb-8 text-center sm:text-right flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
            <div>
              <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold mb-2 border ${
                isDemandPage
                  ? "bg-violet-500/10 border-violet-500/30 text-violet-300"
                  : "bg-amber-500/10 border-amber-500/20 text-amber-400"
              }`}>
                <PlusCircle className="w-3.5 h-3.5" />
                <span>
                  {isDemandPage
                    ? "سامانه ثبت آگهی درخواست و تقاضای مسکن"
                    : "سامانه ثبت مستقیم فایل و آگهی مسکن"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                {isDemandPage ? "ثبت آگهی درخواست ملک در «یه خونه»" : "ثبت ملک در «یه خونه»"}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {isDemandPage
                  ? "ثبت آگهی تقاضا همراه با محدوده روی نقشه برای دریافت پیشنهاد مستقیم از مالکان و مشاوران"
                  : "ثبت فایل روی نقشه هوشمند، تطبیق با متقاضیان فعال و امکان برگزاری نشست آنلاین"}
              </p>
            </div>

            {!isGuest && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-900 border border-slate-800 text-xs shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-slate-400">کاربر:</span>
                <span className="font-bold text-white">{baseUser?.fullName}</span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-bold text-[11px]">
                  {currentRole === "seller"
                    ? "مالک شخصی"
                    : currentRole === "developer"
                    ? "سازنده و انبوه‌ساز"
                    : currentRole === "agent"
                    ? "مشاور"
                    : currentRole === "agency"
                    ? "آژانس"
                    : currentRole === "admin"
                    ? "مدیریت"
                    : "متقاضی"}
                </span>
              </div>
            )}
          </div>

          {/* 1. GUEST STATE */}
          {isGuest ? (
            <div className="p-8 sm:p-12 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-2xl backdrop-blur-xl text-center space-y-6">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-xl shadow-amber-500/10">
                <KeyRound className="w-10 h-10" />
              </div>

              <div className="max-w-md mx-auto space-y-2">
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  برای ثبت ملک، وارد حساب خود شوید
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  جهت حفظ امنیت و اصالت اطلاعات املاک، ثبت آگهی مختص کاربران دارای حساب کاربری در سامانه یه خونه است.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl mx-auto text-right text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-slate-300">انتشار روی نقشه هوشمند</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-slate-300">دریافت پیشنهادات تهاتر نقدی</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-slate-300">نشست آنلاین رسمی و معتبر</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto pt-2">
                <Link
                  href="/auth?mode=signup&role=seller&next=/submit-property&notice=برای ثبت فایل در سامانه یه خونه، لطفاً حساب مالک یا سازنده بسازید."
                  className="w-full sm:w-auto flex-1 py-3.5 px-6 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all hover:scale-[1.02] text-center"
                >
                  ثبت‌نام مالک یا سازنده
                </Link>
                <Link
                  href="/auth?mode=signin&next=/submit-property"
                  className="w-full sm:w-auto flex-1 py-3.5 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 transition-all text-center"
                >
                  ورود به حساب کاربری
                </Link>
              </div>
            </div>
          ) : (
            <PropertySubmissionForm
              forcePostKind={forcedPostKind}
              onCancel={() => router.push("/profile")}
              onSuccess={() => {
                setTimeout(() => {
                  router.push("/profile");
                }, 1500);
              }}
            />
          )}
        </main>
      </div>
    </ModuleGate>
  );
}

export default function SubmitPropertyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SubmitPropertyContent />
    </Suspense>
  );
}
