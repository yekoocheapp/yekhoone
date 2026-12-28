"use client";

import AgentSubPageShell from "@/components/profile/AgentSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function AgentNeshasstPage() {
  return (
    <ModuleGate moduleId="neshasst" backHref="/profile" backLabel="بازگشت به پروفایل">
      <AgentSubPageShell
        tab="neshasst"
        title="اتاق‌های نشست و قرارداد"
        subtitle="نشست‌های هماهنگ‌شده با دفاتر و متقاضیان"
      />
    </ModuleGate>
  );
}
