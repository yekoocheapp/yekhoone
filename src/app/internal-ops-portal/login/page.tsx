import React from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, getSession } from "@/lib/auth";
import { resolveAdminRole } from "@/lib/cms/permissions";
import {
  ADMIN_GATE_HEADER,
  getAdminSecretPath,
  verifyAdminGateHeader,
} from "@/lib/adminGate";
import StealthAdminLoginView from "@/components/profile/StealthAdminLoginView";

export default async function StealthAdminLoginPage() {
  const headerStore = await headers();
  if (!verifyAdminGateHeader(headerStore.get(ADMIN_GATE_HEADER))) {
    notFound();
  }

  const secretHome = getAdminSecretPath();
  const [session, user] = await Promise.all([getSession(), getCurrentUser()]);
  const adminRole = user
    ? resolveAdminRole(user.role, (user as { adminRole?: string | null }).adminRole)
    : null;

  // Already signed-in & 2FA-verified admin goes straight to the control panel
  if (session && user && adminRole) {
    const totpEnabled = Boolean((user as { totpEnabled?: boolean }).totpEnabled);
    if (!totpEnabled || session.mfaVerified) {
      redirect(secretHome);
    }
  }

  return <StealthAdminLoginView adminHomePath={secretHome} />;
}
