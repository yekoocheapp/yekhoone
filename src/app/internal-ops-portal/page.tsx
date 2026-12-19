import React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { getCurrentUser, getSession } from "@/lib/auth";
import { ADMIN_ROLE_META, resolveAdminRole } from "@/lib/cms/permissions";
import {
  ADMIN_GATE_HEADER,
  getAdminLoginPath,
  verifyAdminGateHeader,
} from "@/lib/adminGate";
import AdminDashboardView from "@/components/profile/AdminDashboardView";
import AdminTotpSetupGate from "@/components/profile/AdminTotpSetupGate";

export default async function InternalOpsPortalPage() {
  // Defense-in-depth: refuse direct access unless rewritten by src/proxy.ts from ADMIN_SECRET_PATH
  const headerStore = await headers();
  if (!verifyAdminGateHeader(headerStore.get(ADMIN_GATE_HEADER))) {
    notFound();
  }

  const [session, user] = await Promise.all([getSession(), getCurrentUser()]);
  const loginPath = getAdminLoginPath();

  // Guest who already knows the secret URL -> direct to the stealth admin login under the same secret prefix
  if (!session || !user) {
    redirect(loginPath);
  }

  const adminRole = resolveAdminRole(
    user.role,
    (user as { adminRole?: string | null }).adminRole
  );

  // Logged-in non-admin user -> stealth 404 (reveals nothing)
  if (!adminRole) {
    notFound();
  }

  const roleMeta = ADMIN_ROLE_META[adminRole];
  const totpEnabled = Boolean((user as { totpEnabled?: boolean }).totpEnabled);

  // Mandatory 2FA enrollment on first login for every admin account
  if (!totpEnabled) {
    return (
      <AdminTotpSetupGate
        adminFullName={user.fullName}
        adminContact={user.email || user.contact}
        adminRoleLabel={roleMeta.shortLabel}
      />
    );
  }

  // Require verified 2FA session claim whenever 2FA is active
  if (!session.mfaVerified) {
    redirect(loginPath);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white transition-all group"
          >
            <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
            <span>بازگشت به صفحه اصلی</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-amber-400">مرکز فرماندهی و CMS یه خونه</span>
          </div>

          <Link
            href="/profile"
            className="text-xs text-slate-400 hover:text-white transition-colors"
          >
            پروفایل کاربری
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 space-y-6">
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/40 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
              <span>مرکز کنترل، CMS و راهبری پلتفرم معاملات مسکن یه خونه</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">{roleMeta.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold">
              <Lock className="w-3 h-3" />
              <span>2FA فعال • نشست ۸ ساعته • دروازه مخفی</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${roleMeta.badgeClass}`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{roleMeta.shortLabel}</span>
            </span>
            <span className="text-xs font-mono text-slate-400">{user.fullName}</span>
          </div>
        </div>

        <AdminDashboardView adminRole={adminRole} />
      </main>
    </div>
  );
}
