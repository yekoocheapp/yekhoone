"use client";

import SellerSubPageShell from "@/components/profile/SellerSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function SellerNeshasstPage() {
  return (
    <ModuleGate moduleId="neshasst" backHref="/profile" backLabel="بازگشت به پروفایل">
      <SellerSubPageShell
        tab="neshasst"
        title="جلسات نشست و قرارداد"
        subtitle="نشست‌های هماهنگ‌شده با دفاتر و متقاضیان"
      />
    </ModuleGate>
  );
}
