import { getCurrentUser } from "./auth";
import prisma from "./prisma";

export interface AdminAuthResult {
  error: string | null;
  status: number;
  user: {
    id: string;
    fullName: string;
    role: string;
    contact: string;
    email?: string | null;
    phone?: string | null;
    agencyId?: string | null;
  } | null;
}

/**
 * Enforces administrator authorization server-side directly against the authenticated user record in the database.
 */
export async function requireAdmin(): Promise<AdminAuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: "لطفاً ابتدا وارد حساب کاربری خود شوید.",
      status: 401,
      user: null
    };
  }

  if (user.role !== "admin") {
    return {
      error: "دسترسی غیرمجاز. تنها مدیران ارشد سامانه یک‌خونه مجاز به انجام این عملیات هستند.",
      status: 403,
      user: null
    };
  }

  return {
    error: null,
    status: 200,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      contact: user.contact,
      email: user.email,
      phone: user.phone,
      agencyId: user.agencyId
    }
  };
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
    "cookie",
    "yekhoone_session",
    "jwt",
    "credentials",
    "authorization"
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
        ipAddress: params.ipAddress || null
      }
    });
  } catch (error) {
    console.error("Failed to write administrative audit log:", error);
    return null;
  }
}
