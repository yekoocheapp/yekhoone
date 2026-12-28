import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import UserReportsAndAppealsPanel from "@/components/profile/UserReportsAndAppealsPanel";
import ModuleGate from "@/components/modules/ModuleGate";

export const metadata = {
  title: "پشتیبانی، اعتراضات و گزارش‌های من | یه‌خونه",
};

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; targetId?: string }>;
}) {
  const sp = await searchParams;
  return (
    <ModuleGate moduleId="supportTickets" backHref="/profile" backLabel="بازگشت به پروفایل">
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans"
      >
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white transition-all"
            >
              <ArrowRight className="w-4 h-4 text-sky-400" />
              <span>بازگشت به پروفایل</span>
            </Link>
            <Link href="/" className="flex items-center gap-2">
              <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-sky-500/35">
                <Image src="/logo.jpg" alt="یه‌خونه" fill className="object-cover" />
              </div>
              <span className="text-sm font-black text-white">پشتیبانی و اعتراضات</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <UserReportsAndAppealsPanel
          defaultCategory={sp.category || "general_complaint"}
          defaultTargetId={sp.targetId || ""}
        />
      </main>
      </div>
    </ModuleGate>
  );
}
