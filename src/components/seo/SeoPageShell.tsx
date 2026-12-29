import React from "react";
import UnifiedHeader from "@/components/layout/UnifiedHeader";
import UnifiedFooter from "@/components/layout/UnifiedFooter";

export default function SeoPageShell({
  children,
  activeNav,
}: {
  children: React.ReactNode;
  activeNav?: "explore" | "price-index" | "compare" | "agencies" | "guide";
}) {
  return (
    <div className="min-h-screen yk-atmosphere-bg flex flex-col">
      <UnifiedHeader variant="public" activeNav={activeNav} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {children}
      </main>

      <UnifiedFooter />
    </div>
  );
}
