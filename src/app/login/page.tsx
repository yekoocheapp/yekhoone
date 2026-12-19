"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AuthPageContent from "@/components/AuthPageContent";
import { sanitizeNextUrl } from "@/lib/urlSafety";

function LoginPageWrapper() {
  const searchParams = useSearchParams();
  const next = sanitizeNextUrl(searchParams.get("next"));
  const notice = searchParams.get("notice") || undefined;

  return <AuthPageContent defaultMode="signin" nextUrl={next} notice={notice} />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginPageWrapper />
    </Suspense>
  );
}
