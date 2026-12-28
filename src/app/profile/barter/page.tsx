"use client";

import BuyerSubPageShell from "@/components/profile/BuyerSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function BuyerBarterPage() {
  return (
    <ModuleGate moduleId="barter" backHref="/profile" backLabel="بازگشت به پروفایل">
      <BuyerSubPageShell
        tab="barter"
        title="کیف دارایی‌های تهاتر"
        subtitle="مدیریت دارایی‌های قابل معاوضه و تهاتر"
      />
    </ModuleGate>
  );
}
