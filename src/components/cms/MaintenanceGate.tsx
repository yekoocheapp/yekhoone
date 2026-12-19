"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { AlertTriangle, Clock, Phone, Wrench } from "lucide-react";
import type { SiteConfigData } from "@/lib/cms/siteConfigSchema";

const PUBLIC_BYPASS_PREFIXES = ["/auth", "/login", "/register"];

export function isMaintenanceBypassPath(pathname?: string | null): boolean {
  if (!pathname) return false;
  return PUBLIC_BYPASS_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

interface MaintenanceGateProps {
  maintenance: SiteConfigData["maintenance"];
  brandName: string;
  logoUrl: string;
  isAdmin: boolean;
  /** Computed strictly on the server for the stealth admin path without exposing the path to public visitors */
  isStealthAdminRoute: boolean;
  /** Strictly non-null ONLY when `isAdmin === true` */
  adminPanelPath: string | null;
  initialPathname: string;
  children: React.ReactNode;
}

export default function MaintenanceGate({
  maintenance,
  brandName,
  logoUrl,
  isAdmin,
  isStealthAdminRoute,
  adminPanelPath,
  initialPathname,
  children,
}: MaintenanceGateProps) {
  const clientPathname = usePathname();
  const activePathname = clientPathname || initialPathname || "/";
  const isBypassRoute =
    isStealthAdminRoute ||
    isMaintenanceBypassPath(activePathname) ||
    Boolean(adminPanelPath && activePathname.startsWith(adminPanelPath));

  if (!maintenance.enabled || isBypassRoute) {
    return <>{children}</>;
  }

  // Authenticated admins always bypass Maintenance Mode with a discreet indicator pill
  if (isAdmin) {
    return (
      <>
        <div
          dir="rtl"
          className="fixed bottom-4 right-4 z-[65] max-w-sm rounded-2xl bg-amber-950/95 border border-amber-400/50 backdrop-blur-md px-3.5 py-2.5 shadow-2xl text-[11px] text-amber-100 flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-300">حالت تعمیرات برای عموم فعال است</p>
            <p className="text-amber-100/80">شما با دسترسی مدیر سایت را مشاهده می‌کنید.</p>
          </div>
          {adminPanelPath && (
            <Link
              href={adminPanelPath}
              className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shrink-0 transition-colors"
            >
              مدیریت
            </Link>
          )}
        </div>
        {children}
      </>
    );
  }

  // Public visitors see the full-screen luxury RTL Maintenance Screen (zero admin path hints)
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-8 relative overflow-hidden"
    >
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-xl w-full rounded-3xl bg-slate-900/90 border border-slate-800 p-7 sm:p-10 shadow-2xl text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-16 h-16 rounded-2xl overflow-hidden ring-2 ring-amber-400/40 shadow-lg shadow-amber-500/15">
            <Image
              src={logoUrl || "/logo.jpg"}
              alt={brandName}
              fill
              className="object-cover"
              priority
            />
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold">
            <Wrench className="w-3.5 h-3.5" />
            <span>به‌روزرسانی فنی سامانه {brandName}</span>
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
            {maintenance.title || "سامانه در حال به‌روزرسانی فنی است"}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {maintenance.message}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {maintenance.estimatedReturnText && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-300 font-bold">
              <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>زمان تقریبی بازگشت: {maintenance.estimatedReturnText}</span>
            </div>
          )}

          {maintenance.supportPhone && (
            <a
              href={`tel:${maintenance.supportPhone.replace(/[^\d+]/g, "")}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-xs text-slate-200 font-bold transition-colors"
            >
              <Phone className="w-4 h-4 text-amber-400 shrink-0" />
              <span dir="ltr">{maintenance.supportPhone}</span>
            </a>
          )}
        </div>

        <div className="pt-4 border-t border-slate-800/80 text-[11px] text-slate-500">
          سپاس از شکیبایی و همراهی شما با سامانه {brandName}
        </div>
      </div>
    </div>
  );
}
