"use client";

import BuyerSubPageShell from "@/components/profile/BuyerSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function BuyerFavoritesPage() {
  return (
    <ModuleGate moduleId="favorites" backHref="/profile" backLabel="بازگشت به پروفایل">
      <BuyerSubPageShell
        tab="favorites"
        title="املاک نشان‌شده"
        subtitle="املاک ذخیره شده برای بازبینی و مقایسه"
      />
    </ModuleGate>
  );
}
