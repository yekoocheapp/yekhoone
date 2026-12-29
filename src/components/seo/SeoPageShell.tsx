import React from "react";
import Link from "next/link";
import { ArrowLeftRight, ArrowRight, BookOpen, Building2, Compass, MapPin, TrendingUp } from "lucide-react";

export default function SeoPageShell({
  children,
  activeNav,
}: {
  children: React.ReactNode;
  activeNav?: "explore" | "price-index" | "compare" | "agencies" | "guide";
}) {
  const navItemClass = (key: "explore" | "price-index" | "compare" | "agencies" | "guide") =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
      activeNav === key
        ? "bg-amber-500/15 text-amber-300 border border-amber-500/35"
        : "text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent"
    }`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition-colors shrink-0"
            >
              <ArrowRight className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">صفحه اصلی</span>
            </Link>
            <Link href="/" className="font-black text-base text-white tracking-tight truncate">
              یه خونه
            </Link>
          </div>

          <nav aria-label="منوی بخش‌های عمومی" className="flex items-center gap-1.5 sm:gap-2">
            <Link href="/explore" className={navItemClass("explore")}>
              <MapPin className="w-3.5 h-3.5" />
              <span>کاوش شهرها</span>
            </Link>
            <Link href="/price-index" className={navItemClass("price-index")}>
              <TrendingUp className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">شاخص قیمت</span>
            </Link>
            <Link href="/compare" className={navItemClass("compare")}>
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">مقایسه</span>
            </Link>
            <Link href="/agencies" className={navItemClass("agencies")}>
              <Building2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">دپارتمان‌ها</span>
            </Link>
            <Link href="/guide" className={navItemClass("guide")}>
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مجله مسکن</span>
            </Link>
            <Link
              href="/map"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-xs font-bold text-amber-300 transition-colors"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>نقشه هوشمند</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {children}
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-950/80 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="text-center sm:text-right">
            <p className="font-bold text-slate-200">یه خونه — سامانه هوشمند معاملات مسکن ایران</p>
            <p className="mt-1">پوشش ۳۱ استان، جستجوی هوشمند محله‌محور، نقشه تعاملی و اتاق نشست آنلاین قرارداد</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 font-bold">
            <Link href="/explore" className="hover:text-amber-300 transition-colors">
              کاوش شهرها
            </Link>
            <Link href="/price-index" className="hover:text-emerald-300 transition-colors">
              شاخص قیمت مسکن
            </Link>
            <Link href="/compare" className="hover:text-sky-300 transition-colors">
              مقایسه محله‌ها
            </Link>
            <Link href="/explore/deal/sale" className="hover:text-amber-300 transition-colors">
              خرید و فروش
            </Link>
            <Link href="/explore/deal/rent" className="hover:text-amber-300 transition-colors">
              رهن و اجاره
            </Link>
            <Link href="/explore/deal/barter" className="hover:text-amber-300 transition-colors">
              تهاتر
            </Link>
            <Link href="/explore/deal/partnership" className="hover:text-amber-300 transition-colors">
              مشارکت
            </Link>
            <Link href="/agencies" className="hover:text-amber-300 transition-colors">
              دپارتمان‌ها
            </Link>
            <Link href="/guide" className="hover:text-amber-300 transition-colors">
              مجله مسکن
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
