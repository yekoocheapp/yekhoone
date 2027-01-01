import React from "react";
import UserReportsAndAppealsPanel from "@/components/profile/UserReportsAndAppealsPanel";
import ModuleGate from "@/components/modules/ModuleGate";
import ProfileNavbar from "@/components/profile/ProfileNavbar";

export const metadata = {
  title: "پشتیبانی و رسیدگی به شکایات | یه‌خونه",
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
        <ProfileNavbar
          backHref="/profile"
          backLabel="بازگشت به پروفایل کاربری"
          sectionTitle="پشتیبانی و رسیدگی به شکایات"
        />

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
