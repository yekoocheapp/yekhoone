"use client";

import BuyerSubPageShell from "@/components/profile/BuyerSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function BuyerNeshasstPage() {
  return (
    <ModuleGate moduleId="neshasst" backHref="/profile" backLabel="بازگشت به پروفایل">
      <BuyerSubPageShell
        tab="neshasst"
        title="جلسات نشست و قرارداد"
        subtitle="نشست‌های هماهنگ‌شده با دفاتر"
      />
    </ModuleGate>
  );
}
