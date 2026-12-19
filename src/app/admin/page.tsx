import React from "react";
import type { Metadata } from "next";
import AdminHoneypotView from "@/components/honeypot/AdminHoneypotView";

export const metadata: Metadata = {
  title: "ورود به پنل مدیریت | یه خونه",
  robots: { index: false, follow: false },
};

/**
 * Public `/admin` Honeypot Decoy Route.
 * Completely isolated from the real Admin & CMS Control Panel (which lives exclusively
 * behind the server-only `ADMIN_SECRET_PATH` rewritten by `src/proxy.ts`).
 */
export default function AdminHoneypotPage() {
  return <AdminHoneypotView />;
}
