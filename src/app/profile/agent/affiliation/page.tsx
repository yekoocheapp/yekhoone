"use client";

import AgentSubPageShell from "@/components/profile/AgentSubPageShell";
import ModuleGate from "@/components/modules/ModuleGate";

export default function AgentAffiliationPage() {
  return (
    <ModuleGate moduleId="agencies" backHref="/profile" backLabel="بازگشت به پروفایل">
      <AgentSubPageShell
        tab="affiliation"
        title="دپارتمان و دعوت‌نامه‌ها"
        subtitle="مدیریت عضویت در دپارتمان‌های املاک و دعوت‌نامه‌ها"
      />
    </ModuleGate>
  );
}
