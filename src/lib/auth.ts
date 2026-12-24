import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import prisma from "./prisma";
import { getJwtSecret } from "./env";

export const COOKIE_NAME = "yekhoone_session";
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes for mobile Bearer access tokens
export const REFRESH_TOKEN_TTL_DAYS = 30;
export const ADMIN_SESSION_TTL_SECONDS = 8 * 60 * 60; // Short-lived 8-hour session for admin accounts
export const STANDARD_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days for standard accounts

export function getSessionCookieMaxAge(role?: string | null): number {
  return role === "admin" ? ADMIN_SESSION_TTL_SECONDS : STANDARD_SESSION_TTL_SECONDS;
}

export interface TokenPayload {
  userId: string;
  contact: string;
  role: string;
  fullName: string;
  mfaVerified?: boolean;
  tokenType?: "session" | "access";
  jti?: string;
}

const MAX_REVOKED_JTIS = 50_000;
const globalForRevocation = globalThis as unknown as {
  __yekhooneRevokedJtis?: Map<string, number>;
};
const revokedJtis =
  globalForRevocation.__yekhooneRevokedJtis ??
  (globalForRevocation.__yekhooneRevokedJtis = new Map<string, number>());

function pruneRevokedJtis(nowMs: number) {
  if (revokedJtis.size < 1000) return;
  for (const [jti, expMs] of revokedJtis.entries()) {
    if (expMs <= nowMs) {
      revokedJtis.delete(jti);
    }
  }
  while (revokedJtis.size > MAX_REVOKED_JTIS) {
    const oldest = revokedJtis.keys().next().value;
    if (!oldest) break;
    revokedJtis.delete(oldest);
  }
}

export function revokeSessionToken(rawToken: string | null | undefined): boolean {
  if (!rawToken) return false;
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(rawToken, secret, { algorithms: ["HS256"] }) as TokenPayload & { exp?: number };
    if (!decoded?.jti) return false;
    const nowMs = Date.now();
    const expMs = typeof decoded.exp === "number" ? decoded.exp * 1000 : nowMs + 30 * 24 * 60 * 60 * 1000;
    pruneRevokedJtis(nowMs);
    revokedJtis.set(decoded.jti, expMs);
    return true;
  } catch {
    return false;
  }
}

function isJtiRevoked(jti: string | undefined): boolean {
  if (!jti) return false;
  const expMs = revokedJtis.get(jti);
  if (expMs === undefined) return false;
  if (expMs <= Date.now()) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Web session JWT (stored in HttpOnly cookie: 8h for admins, 30d for standard users).
 */
export function signToken(payload: TokenPayload): string {
  const secret = getJwtSecret();
  const jti = crypto.randomBytes(16).toString("hex");
  const expiresIn = payload.role === "admin" ? "8h" : "30d";
  return jwt.sign({ ...payload, tokenType: "session", jti }, secret, {
    algorithm: "HS256",
    expiresIn,
  });
}

/**
 * Short-lived mobile Bearer access token (15m), paired with rotating RefreshToken.
 */
export function signAccessToken(payload: TokenPayload): string {
  const secret = getJwtSecret();
  const jti = crypto.randomBytes(16).toString("hex");
  return jwt.sign({ ...payload, tokenType: "access", jti }, secret, {
    algorithm: "HS256",
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as TokenPayload;
    const tType = (decoded as { tokenType?: string }).tokenType;
    if (tType === "otp_onboarding" || tType === "admin_2fa_challenge") {
      return null;
    }
    if (isJtiRevoked(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function hashOtpCode(phone: string, code: string): string {
  return crypto.createHmac("sha256", getJwtSecret()).update(`${phone}:${code}`).digest("hex");
}

export function verifyOtpHash(phone: string, code: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashOtpCode(phone, code), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (candidate.length !== expected.length || candidate.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(candidate, expected);
}

export function signOnboardingToken(phone: string): string {
  const secret = getJwtSecret();
  return jwt.sign({ phone, tokenType: "otp_onboarding" }, secret, {
    algorithm: "HS256",
    expiresIn: "15m",
  });
}

export function verifyOnboardingToken(token: string): { phone: string } | null {
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as { phone?: string; tokenType?: string };
    if (decoded.tokenType !== "otp_onboarding" || typeof decoded.phone !== "string") {
      return null;
    }
    return { phone: decoded.phone };
  } catch {
    return null;
  }
}

/**
 * Short-lived (5 minute) single-use challenge token issued after primary password/OTP check
 * when an admin account has TOTP 2FA enabled.
 */
export function signAdminTwoFactorChallenge(userId: string): string {
  const secret = getJwtSecret();
  const jti = crypto.randomBytes(16).toString("hex");
  return jwt.sign({ userId, tokenType: "admin_2fa_challenge", jti }, secret, {
    algorithm: "HS256",
    expiresIn: "5m",
  });
}

export function verifyAdminTwoFactorChallenge(
  token: string
): { userId: string; jti?: string } | null {
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] }) as {
      userId?: string;
      tokenType?: string;
      jti?: string;
    };
    if (decoded.tokenType !== "admin_2fa_challenge" || typeof decoded.userId !== "string") {
      return null;
    }
    if (isJtiRevoked(decoded.jti)) {
      return null;
    }
    return { userId: decoded.userId, jti: decoded.jti };
  } catch {
    return null;
  }
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Issues a cryptographically random refresh token and stores only its SHA-256 hash in Prisma.
 */
export async function createRefreshToken(params: {
  userId: string;
  deviceName?: string | null;
  platform?: string | null;
}): Promise<{ refreshToken: string; expiresAt: Date }> {
  const refreshToken = `ykr_${crypto.randomBytes(40).toString("base64url")}`;
  const tokenHash = hashOpaqueToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: params.userId,
      tokenHash,
      deviceName: params.deviceName ? String(params.deviceName).slice(0, 120) : null,
      platform: params.platform ? String(params.platform).slice(0, 32) : null,
      expiresAt,
    },
  });

  return { refreshToken, expiresAt };
}

/**
 * Validates and rotates a mobile refresh token (revokes old token, returns fresh access + refresh pair).
 */
export async function rotateRefreshToken(rawRefreshToken: string, meta?: {
  deviceName?: string | null;
  platform?: string | null;
}) {
  const tokenHash = hashOpaqueToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          buyerProfile: true,
          sellerProfile: true,
          developerProfile: true,
          agentProfile: true,
          agency: true,
        },
      },
    },
  });

  if (!existing) {
    return { ok: false as const, reason: "invalid" as const };
  }

  if (existing.revokedAt) {
    // Reuse detection: revoke all active sessions for safety
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: false as const, reason: "reused" as const };
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    await prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: false as const, reason: "expired" as const };
  }

  // Atomic compare-and-swap prevents concurrent refresh token race conditions (TOCTOU)
  const now = new Date();
  const claimed = await prisma.refreshToken.updateMany({
    where: {
      id: existing.id,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    data: { revokedAt: now },
  });

  if (claimed.count !== 1) {
    // Concurrent reuse detected: revoke all active sessions for this user
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return { ok: false as const, reason: "reused" as const };
  }

  const user = existing.user;
  const accessToken = signAccessToken({
    userId: user.id,
    contact: user.contact,
    role: user.role,
    fullName: user.fullName,
  });

  const { refreshToken: nextRefreshToken, expiresAt } = await createRefreshToken({
    userId: user.id,
    deviceName: meta?.deviceName ?? existing.deviceName,
    platform: meta?.platform ?? existing.platform,
  });

  return {
    ok: true as const,
    accessToken,
    refreshToken: nextRefreshToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshExpiresAt: expiresAt.toISOString(),
    user,
  };
}

export async function revokeRefreshToken(rawRefreshToken: string): Promise<boolean> {
  const tokenHash = hashOpaqueToken(rawRefreshToken);
  const res = await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return res.count > 0;
}

export async function revokeRefreshTokenWithOwner(
  rawRefreshToken: string
): Promise<{ revoked: boolean; userId: string | null }> {
  const tokenHash = hashOpaqueToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true },
  });
  if (!existing) {
    return { revoked: false, userId: null };
  }
  const res = await prisma.refreshToken.updateMany({
    where: { id: existing.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return { revoked: res.count > 0, userId: existing.userId };
}

/**
 * Dual-auth session resolver:
 * 1. Checks `Authorization: Bearer <token>` header (Native Android/iOS mobile clients)
 * 2. Falls back to `yekhoone_session` HttpOnly cookie (Web & PWA clients)
 */
export async function getSession(): Promise<TokenPayload | null> {
  try {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization") || headerStore.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const bearerToken = authHeader.slice(7).trim();
      if (bearerToken) {
        const verified = verifyToken(bearerToken);
        if (verified) return verified;
      }
    }
  } catch {
    // headers() unavailable outside request context
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    return verifyToken(token);
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      buyerProfile: true,
      sellerProfile: true,
      developerProfile: true,
      agentProfile: true,
      agency: true,
    },
  });
  if (!user) return null;

  // Immediately revoke access for blacklisted users/phones (except admins)
  if (user.role !== "admin") {
    const banned = await prisma.blacklistedIdentifier.findFirst({
      where: {
        isActive: true,
        OR: [
          { userId: user.id },
          { contact: user.contact },
          ...(user.phone ? [{ phone: user.phone }] : []),
        ],
      },
      select: { id: true },
    }).catch(() => null);
    if (banned) return null;
  }

  return user;
}

export function isMobileAuthRequest(request: Request, body?: Record<string, unknown>): boolean {
  const platform = (request.headers.get("x-client-platform") || "").toLowerCase();
  if (platform === "mobile" || platform === "android" || platform === "ios") {
    return true;
  }
  return Boolean(body && body.includeTokens === true);
}

export async function issueMobileTokenPair(
  user: { id: string; contact: string; role: string; fullName: string },
  request: Request,
  body?: Record<string, unknown>
): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresAt: string;
} | undefined> {
  if (!isMobileAuthRequest(request, body)) {
    return undefined;
  }
  const accessToken = signAccessToken({
    userId: user.id,
    contact: user.contact,
    role: user.role,
    fullName: user.fullName,
  });
  const { refreshToken, expiresAt } = await createRefreshToken({
    userId: user.id,
    deviceName: typeof body?.deviceName === "string" ? body.deviceName : request.headers.get("x-device-name"),
    platform: typeof body?.platform === "string" ? body.platform : request.headers.get("x-client-platform"),
  });
  return {
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshExpiresAt: expiresAt.toISOString(),
  };
}
