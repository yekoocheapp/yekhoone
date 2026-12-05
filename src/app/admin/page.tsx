import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import AdminDashboardView from "@/components/profile/AdminDashboardView";

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900 border border-rose-500/30 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">دسترسی غیرمجاز</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            این بخش اختصاصاً جهت نظارت و راهبری مدیران ارشد سامانه یک‌خونه طراحی گردیده است.
          </p>
          <div className="pt-2">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-all"
            >
              <ArrowRight className="w-4 h-4 text-amber-400" />
              <span>بازگشت به حساب کاربری</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white transition-all group"
          >
            <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
            <span>بازگشت به صفحه اصلی</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-amber-400">مرکز فرماندهی و نظارت یک‌خونه</span>
          </div>

          <Link
            href="/profile"
            className="text-xs text-slate-400 hover:text-white transition-colors"
          >
            پروفایل کاربری
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 space-y-6">
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/40 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              <span>مرکز کنترل و راهبری پلتفرم معاملات مسکن یک‌خونه</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              پایش بلادرنگ فعالیت‌ها، ممیزی فایل‌های ملکی، احراز صلاحیت دپارتمان‌ها و رسیدگی به گزارش‌های تخلف.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            مدیر فعال: {user.fullName}
          </span>
        </div>

        <AdminDashboardView />
      </main>
    </div>
  );
}
