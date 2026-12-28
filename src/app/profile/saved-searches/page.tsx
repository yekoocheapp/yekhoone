"use client";

import BuyerSubPageShell from "@/components/profile/BuyerSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function BuyerSavedSearchesPage() {
  return (
    <ModuleGate moduleId="savedSearches" backHref="/profile" backLabel="بازگشت به پروفایل">
      <BuyerSubPageShell
        tab="saved_searches"
        title="جستجوهای ذخیره‌شده"
        subtitle="فیلترهای آماده با اجرای ۱ کلیکه"
      />
    </ModuleGate>
  );
}
