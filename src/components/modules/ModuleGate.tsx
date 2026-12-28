"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Eye, Lock } from "lucide-react";
import { MODULE_BY_ID, type ModuleId } from "@yekhoone/shared";
import { useModules } from "@/context/ModulesContext";

interface ModuleGateProps {
  moduleId: ModuleId;
  requireWrite?: boolean;
  title?: string;
  backHref?: string;
  backLabel?: string;
  children: React.ReactNode;
}

export default function ModuleGate({
  moduleId,
  requireWrite = false,
  title,
  backHref = "/",
  backLabel = "بازگشت به صفحه اصلی",
  children,
}: ModuleGateProps) {
  const { getModuleAccess } = useModules();
  const def = MODULE_BY_ID[moduleId];
  const access = getModuleAccess(moduleId, { write: requireWrite });

  if (!access.allowed) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-8"
      >
        <div className="max-w-lg w-full rounded-3xl bg-slate-900/90 border border-slate-800 p-7 sm:p-9 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300">
              {access.status === "readonly" ? "حالت فقط‌خواندنی" : "ماژول موقتاً غیرفعال"}
            </span>
            <h1 className="text-lg sm:text-xl font-black text-white">
              {title || def.label}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {access.reason || def.defaultDisabledMessage}
            </p>
          </div>

          <div className="pt-2">
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              <span>{backLabel}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {access.bypassedByAdmin && (
        <div
          dir="rtl"
          className="bg-amber-950/90 border-b border-amber-500/40 px-4 py-2 text-[11px] sm:text-xs text-amber-100 flex items-center justify-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            ماژول <strong>«{def.label}»</strong> برای عموم کاربران{" "}
            {access.status === "readonly" ? "در حالت فقط‌خواندنی" : "غیرفعال"} است — شما با{" "}
            <strong>دسترسی آزمایشی مدیر ارشد</strong> در حال مشاهده آن هستید.
          </span>
        </div>
      )}
      {!access.bypassedByAdmin && access.status === "readonly" && (
        <div
          dir="rtl"
          className="bg-sky-950/90 border-b border-sky-500/35 px-4 py-2 text-[11px] sm:text-xs text-sky-100 flex items-center justify-center gap-2"
        >
          <Eye className="w-4 h-4 text-sky-400 shrink-0" />
          <span>
            {def.defaultReadOnlyMessage ||
              "این بخش موقتاً در حالت فقط‌خواندنی است؛ مشاهده تاریخچه باز است اما ثبت یا ایجاد جدید متوقف شده است."}
          </span>
        </div>
      )}
      {children}
    </>
  );
}
