import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import prisma from "./prisma";
import { getJwtSecret } from "./env";

export const COOKIE_NAME = "yekhoone_session";
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes for mobile Bearer access tokens
export const REFRESH_TOKEN_TTL_DAYS = 30;

export interface TokenPayload {
  userId: string;
  contact: string;
  role: string;
  fullName: string;
  tokenType?: "session" | "access";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Web session JWT (stored in HttpOnly cookie, 30d).
 */
export function signToken(payload: TokenPayload): string {
  const secret = getJwtSecret();
  return jwt.sign({ ...payload, tokenType: "session" }, secret, { expiresIn: "30d" });
}

/**
 * Short-lived mobile Bearer access token (15m), paired with rotating RefreshToken.
 */
export function signAccessToken(payload: TokenPayload): string {
  const secret = getJwtSecret();
  return jwt.sign({ ...payload, tokenType: "access" }, secret, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret) as TokenPayload;
    if ((decoded as { tokenType?: string }).tokenType === "otp_onboarding") {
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
  return jwt.sign({ phone, tokenType: "otp_onboarding" }, secret, { expiresIn: "15m" });
}

export function verifyOnboardingToken(token: string): { phone: string } | null {
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret) as { phone?: string; tokenType?: string };
    if (decoded.tokenType !== "otp_onboarding" || typeof decoded.phone !== "string") {
      return null;
    }
    return { phone: decoded.phone };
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
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    return { ok: false as const, reason: "expired" as const };
  }

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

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

  return prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      buyerProfile: true,
      sellerProfile: true,
      agentProfile: true,
      agency: true,
    },
  });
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
