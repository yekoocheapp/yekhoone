"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, LogOut, Settings } from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import NotificationBell from "@/components/NotificationBell";

const ROLE_DASHBOARD_TITLE: Record<string, string> = {
  agent: "میز کار مشاور املاک",
  seller: "میز کار مالک شخصی",
  developer: "میز کار سازنده و انبوه‌ساز",
  agency: "میز کار مدیریت دپارتمان",
  admin: "میز کنترل و راهبری یک‌خونه",
  buyer: "میز کار متقاضی مسکن",
};

export interface ProfileNavbarProps {
  backHref?: string;
  backLabel?: string;
  sectionTitle?: string;
  sectionSubtitle?: string;
  onOpenAdminSettings?: () => void;
}

export default function ProfileNavbar({
  backHref = "/profile",
  backLabel = "بازگشت به پروفایل کاربری",
  sectionTitle,
  sectionSubtitle,
  onOpenAdminSettings,
}: ProfileNavbarProps) {
  const { currentRole, logout } = useUser();
  const { confirm } = useDialog();
  const dashboardTitle = ROLE_DASHBOARD_TITLE[currentRole] || ROLE_DASHBOARD_TITLE.buyer;

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Right Side (RTL Start): Back + Unified Brand/Role Title + Contextual Section Pill */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            href={backHref}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs font-bold text-slate-300 hover:text-white transition-all group shrink-0"
          >
            <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform shrink-0" />
            <span>{backLabel}</span>
          </Link>

          <Link href="/profile" className="hidden sm:flex items-center gap-2.5 min-w-0">
            <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-amber-500/30 shrink-0">
              <Image src="/logo.jpg" alt="یه خونه" fill sizes="32px" className="object-cover" />
            </div>
            <span className="text-sm sm:text-base font-extrabold bg-gradient-to-l from-amber-400 to-white bg-clip-text text-transparent truncate">
              {dashboardTitle}
            </span>
          </Link>

          {sectionTitle && (
            <>
              <span className="hidden md:inline text-slate-700 font-bold">/</span>
              <span
                title={sectionSubtitle || sectionTitle}
                className="hidden md:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#38bdf8]/10 border border-[#38bdf8]/25 text-xs font-extrabold text-[#38bdf8] truncate max-w-[220px]"
              >
                {sectionTitle}
              </span>
            </>
          )}
        </div>

        {/* Left Side (RTL End): Always Identical Actions Across All Profile Pages */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBell align="left" />

          {currentRole === "admin" && onOpenAdminSettings && (
            <button
              type="button"
              onClick={onOpenAdminSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-all shadow-sm cursor-pointer"
              title="تنظیمات نشست مدیریت"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">تنظیمات</span>
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: "خروج از حساب کاربری",
                message: "آیا مایل به خروج از حساب کاربری خود هستید؟",
                confirmLabel: "بله، خروج از حساب",
                cancelLabel: "انصراف",
                tone: "danger",
              });
              if (!ok) return;
              await logout();
            }}
            title="خروج از حساب کاربری"
            aria-label="خروج از حساب کاربری"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-400/50 text-xs font-bold text-rose-300 hover:text-rose-200 transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>
    </header>
  );
}
