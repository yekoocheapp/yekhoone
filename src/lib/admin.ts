import { getCurrentUser, getSession } from "./auth";
import prisma from "./prisma";
import {
  type AdminPermission,
  type AdminRole,
  getPermissionsForAdminRole,
  hasAdminPermission,
  hasAnyAdminPermission,
  resolveAdminRole,
} from "./cms/permissions";

export interface AdminAuthResult {
  error: string | null;
  status: number;
  requiresTotpSetup?: boolean;
  user: {
    id: string;
    fullName: string;
    role: string;
    adminRole: AdminRole;
    totpEnabled: boolean;
    mfaVerified: boolean;
    permissions: AdminPermission[];
    contact: string;
    email?: string | null;
    phone?: string | null;
    agencyId?: string | null;
  } | null;
}

export interface RequireAdminOptions {
  /**
   * Only set to `true` for the TOTP 2FA initial enrollment routes (`/api/admin/security/totp/*`)
   * so a freshly created admin can complete mandatory 2FA setup on their first login.
   */
  allowUnenrolledTotp?: boolean;
}

/**
 * Enforces administrator authorization + mandatory TOTP 2FA verification server-side
 * directly against the authenticated user record in the database.
 */
export async function requireAdmin(options?: RequireAdminOptions): Promise<AdminAuthResult> {
  const [session, user] = await Promise.all([getSession(), getCurrentUser()]);
  if (!session || !user) {
    return {
      error: "لطفاً ابتدا وارد حساب کاربری خود شوید.",
      status: 401,
      user: null,
    };
  }

  const adminRole = resolveAdminRole(
    user.role,
    (user as { adminRole?: string | null }).adminRole
  );

  if (!adminRole) {
    return {
      error: "دسترسی غیرمجاز. تنها اعضای تیم مدیریت سامانه یه خونه مجاز به انجام این عملیات هستند.",
      status: 403,
      user: null,
    };
  }

  const totpEnabled = Boolean((user as { totpEnabled?: boolean }).totpEnabled);
  const mfaVerified = Boolean(session.mfaVerified);

  // If 2FA is enabled on this admin account, the active session MUST carry mfaVerified === true
  if (totpEnabled && !mfaVerified) {
    return {
      error:
        "تأیید احراز هویت دومرحله‌ای (Google Authenticator) برای این نشست الزامی است. لطفاً مجدداً وارد شوید.",
      status: 403,
      user: null,
    };
  }

  // If 2FA is NOT yet enrolled on this admin account, block all admin APIs except enrollment endpoints
  if (!totpEnabled && !options?.allowUnenrolledTotp) {
    return {
      error:
        "برای دسترسی به عملیات مدیریتی، ابتدا باید احراز هویت دومرحله‌ای (Google Authenticator) را در صفحه /admin فعال کنید.",
      status: 403,
      requiresTotpSetup: true,
      user: null,
    };
  }

  return {
    error: null,
    status: 200,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      adminRole,
      totpEnabled,
      mfaVerified,
      permissions: getPermissionsForAdminRole(adminRole),
      contact: user.contact,
      email: user.email,
      phone: user.phone,
      agencyId: user.agencyId,
    },
  };
}

/**
 * Enforces a specific fine-grained administrative permission (RBAC) + mandatory 2FA.
 */
export async function requireAdminPermission(
  permission: AdminPermission | readonly AdminPermission[],
  options?: RequireAdminOptions
): Promise<AdminAuthResult> {
  const base = await requireAdmin(options);
  if (base.error || !base.user) {
    return base;
  }

  const allowed = Array.isArray(permission)
    ? hasAnyAdminPermission(base.user.adminRole, permission)
    : hasAdminPermission(base.user.adminRole, permission as AdminPermission);

  if (!allowed) {
    return {
      error:
        "سطح دسترسی نقش مدیریتی شما برای انجام این عملیات کافی نیست. برای تغییر سطح دسترسی با مدیر ارشد کل هماهنگ کنید.",
      status: 403,
      user: null,
    };
  }

  return base;
}

/**
 * Sanitizes an object by stripping sensitive keys before persistence in the administrative audit log.
 */
function sanitizeAuditPayload(obj: unknown): unknown {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeAuditPayload);

  const sensitiveKeys = new Set([
    "password",
    "passwordhash",
    "token",
    "tokenhash",
    "secret",
    "totpsecret",
    "totpsecretenc",
    "backupcodes",
    "cookie",
    "yekhoone_session",
    "jwt",
    "credentials",
    "authorization",
  ]);

  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase().replace(/[-_]/g, "");
    if (sensitiveKeys.has(lowerKey)) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof val === "object" && val !== null) {
      sanitized[key] = sanitizeAuditPayload(val);
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

export interface RecordAuditLogParams {
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

/**
 * Records a persistent, tamper-resistant administrative audit trail record in the database.
 */
export async function recordAuditLog(params: RecordAuditLogParams) {
  try {
    const sanitizedDetails = params.details ? sanitizeAuditPayload(params.details) : null;
    return await prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        details: sanitizedDetails ? JSON.stringify(sanitizedDetails) : null,
        ipAddress: params.ipAddress || null,
      },
    });
  } catch (error) {
    console.error("Failed to write administrative audit log:", error);
    return null;
  }
}
