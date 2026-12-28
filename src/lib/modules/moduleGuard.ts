import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { ModuleId } from "@yekhoone/shared";
import { checkModuleAccess } from "./moduleService";

export interface RequireModuleOptions {
  write?: boolean;
  userRole?: string | null;
}

/**
 * Guards an API handler behind a pluggable SystemModule.
 * Returns a 503 NextResponse with `{ code: "MODULE_DISABLED", moduleId, status }` when blocked,
 * or `null` when the request is allowed to proceed.
 */
export async function requireModule(
  moduleId: ModuleId,
  options?: RequireModuleOptions
): Promise<NextResponse | null> {
  const isAdmin = options?.userRole === "admin";
  const access = await checkModuleAccess(moduleId, {
    isAdmin,
    write: options?.write,
  });

  if (access.allowed) return null;

  return NextResponse.json(
    {
      error: access.reason,
      code: "MODULE_DISABLED",
      moduleId,
      status: access.status,
    },
    { status: 503 }
  );
}

/**
 * Convenience guard for routes that have not loaded the current user yet.
 */
export async function requireModuleForCurrentUser(
  moduleId: ModuleId,
  options?: { write?: boolean }
): Promise<NextResponse | null> {
  const user = await getCurrentUser().catch(() => null);
  return requireModule(moduleId, {
    write: options?.write,
    userRole: user?.role ?? null,
  });
}
