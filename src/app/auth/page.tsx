"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthPageContent from "@/components/AuthPageContent";
import { UserRole } from "@/data/users";
import { sanitizeNextUrl } from "@/lib/urlSafety";

function AuthPageWrapper() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") === "signin" ? "signin" : "signup";
  const next = sanitizeNextUrl(searchParams.get("next"));
  const notice = searchParams.get("notice") || undefined;
  const roleParam = searchParams.get("role") as UserRole | null;
  const initialRole = (roleParam && ["buyer", "seller", "developer", "agent", "agency"].includes(roleParam)) ? roleParam : undefined;

  return <AuthPageContent defaultMode={mode} nextUrl={next} notice={notice} initialRole={initialRole} />;
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AuthPageWrapper />
    </Suspense>
  );
}
