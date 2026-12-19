import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  ADMIN_SESSION_TTL_SECONDS,
  COOKIE_NAME,
  signToken,
} from "@/lib/auth";
import { recordAuditLog, requireAdmin } from "@/lib/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { decryptTotpSecret, generateBackupCodes, verifyTotpCode } from "@/lib/totp";

/**
 * POST /api/admin/security/totp/confirm
 * Verifies the first 6-digit code from Google Authenticator, activates `totpEnabled = true`,
 * generates 8 single-use recovery backup codes (hashed with HMAC-SHA256 at rest),
 * and upgrades the caller's cookie to an 8-hour `mfaVerified: true` session.
 */
export async function POST(request: Request) {
  try {
    const auth = await requireAdmin({ allowUnenrolledTotp: true });
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`admin-totp-confirm:${auth.user.id}`, 10, 5 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌ها بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { code?: string };
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!code) {
      return NextResponse.json(
        { error: "لطفاً کد ۶ رقمی نمایش‌داده‌شده در Google Authenticator را وارد کنید." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        contact: true,
        role: true,
        fullName: true,
        totpEnabled: true,
        totpSecretEnc: true,
      },
    });

    if (!dbUser || !dbUser.totpSecretEnc) {
      return NextResponse.json(
        { error: "ابتدا باید QR Code راه‌اندازی را تولید و در Authenticator اسکن کنید." },
        { status: 400 }
      );
    }

    if (dbUser.totpEnabled) {
      return NextResponse.json(
        { error: "احراز هویت دومرحله‌ای از قبل برای این حساب فعال شده است." },
        { status: 409 }
      );
    }

    const secret = decryptTotpSecret(dbUser.totpSecretEnc);
    if (!secret) {
      return NextResponse.json(
        { error: "کلید راه‌اندازی نامعتبر است. لطفاً مجدداً QR جدید بسازید." },
        { status: 400 }
      );
    }

    if (!verifyTotpCode({ userId: dbUser.id, base32Secret: secret, code })) {
      return NextResponse.json(
        {
          error:
            "کد ۶ رقمی واردشده تطابق ندارد. از دقیق بودن ساعت گوشی خود مطمئن شوید و کد فعلی را مجدداً وارد کنید.",
        },
        { status: 401 }
      );
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(dbUser.id, 8);

    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        totpEnabled: true,
        totpEnabledAt: new Date(),
        totpBackupCodesJson: JSON.stringify(hashedCodes),
      },
    });

    const upgradedToken = signToken({
      userId: dbUser.id,
      contact: dbUser.contact,
      role: dbUser.role,
      fullName: dbUser.fullName,
      mfaVerified: true,
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "ADMIN_2FA_ENROLLED",
      targetType: "User",
      targetId: auth.user.id,
      ipAddress: getClientIp(request),
      details: {
        backupCodesIssued: plainCodes.length,
        sessionTtlHours: ADMIN_SESSION_TTL_SECONDS / 3600,
      },
    });

    const response = NextResponse.json({
      success: true,
      message: "احراز هویت دومرحله‌ای (Google Authenticator) با موفقیت فعال شد!",
      backupCodes: plainCodes,
    });

    response.cookies.set(COOKIE_NAME, upgradedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: ADMIN_SESSION_TTL_SECONDS,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("POST /api/admin/security/totp/confirm error:", error);
    return NextResponse.json(
      { error: "خطا در فعال‌سازی احراز هویت دومرحله‌ای." },
      { status: 500 }
    );
  }
}
