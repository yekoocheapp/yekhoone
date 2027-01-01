"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useUser } from "@/context/UserContext";
import AgentDashboardView, { AgentTab } from "@/components/profile/AgentDashboardView";
import PendingAgencyGateCard from "@/components/profile/PendingAgencyGateCard";
import ProfileNavbar from "@/components/profile/ProfileNavbar";

interface AgentSubPageShellProps {
  tab: Exclude<AgentTab, "listings">;
  title: string;
  subtitle?: string;
}

export default function AgentSubPageShell({ tab, title, subtitle }: AgentSubPageShellProps) {
  const router = useRouter();
  const { baseUser, currentRole, locationReady } = useUser();

  useEffect(() => {
    if (locationReady && (!baseUser || currentRole === "guest")) {
      router.replace("/auth?mode=signin");
    }
  }, [locationReady, baseUser, currentRole, router]);

  if (!locationReady || !baseUser || currentRole === "guest") {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-400" dir="rtl">
        <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mb-3" />
        <p className="text-sm font-semibold">در حال بارگذاری اطلاعات...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500/30" dir="rtl">
      <ProfileNavbar
        backHref="/profile"
        backLabel="بازگشت به پروفایل کاربری"
        sectionTitle={title}
        sectionSubtitle={subtitle}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {currentRole === "agent" && baseUser?.isRestrictedAsGuest ? (
          <PendingAgencyGateCard />
        ) : (
          <AgentDashboardView initialTab={tab} standaloneMode />
        )}
      </main>
    </div>
  );
}
