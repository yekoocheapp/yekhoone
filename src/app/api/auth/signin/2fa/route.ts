import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  ADMIN_SESSION_TTL_SECONDS,
  COOKIE_NAME,
  revokeSessionToken,
  signToken,
  verifyAdminTwoFactorChallenge,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { consumeBackupCode, decryptTotpSecret, verifyTotpCode } from "@/lib/totp";
import { recordAuditLog } from "@/lib/admin";
import { getPermissionsForAdminRole, resolveAdminRole } from "@/lib/cms/permissions";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const ipRate = checkRateLimit(`admin-2fa-ip:${clientIp}`, 12, 5 * 60 * 1000);
    if (!ipRate.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های تأیید دومرحله‌ای بیش از حد مجاز است. لطفاً ۵ دقیقه دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(ipRate.resetMs / 1000)) },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      twoFactorToken?: string;
      code?: string;
    };

    const twoFactorToken = typeof body.twoFactorToken === "string" ? body.twoFactorToken.trim() : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!twoFactorToken || !code) {
      return NextResponse.json(
        { error: "توکن احراز هویت و کد ۶ رقمی Authenticator (یا کد بازیابی) الزامی است." },
        { status: 400 }
      );
    }

    const challenge = verifyAdminTwoFactorChallenge(twoFactorToken);
    if (!challenge) {
      return NextResponse.json(
        { error: "مهلت ۵ دقیقه‌ای تأیید دومرحله‌ای به پایان رسیده است. لطفاً مجدداً با رمز عبور وارد شوید." },
        { status: 401 }
      );
    }

    const userRate = checkRateLimit(`admin-2fa-user:${challenge.userId}`, 8, 5 * 60 * 1000);
    if (!userRate.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های ناموفق برای این حساب مدیر به سقف مجاز رسید. لطفاً ۵ دقیقه صبر کنید." },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(userRate.resetMs / 1000)) },
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: challenge.userId },
      include: {
        buyerProfile: true,
        sellerProfile: true,
        developerProfile: true,
        agentProfile: true,
        agency: true,
      },
    });

    if (!user || user.role !== "admin" || !user.totpEnabled || !user.totpSecretEnc) {
      return NextResponse.json(
        { error: "حساب مدیریتی معتبر نیست یا احراز هویت دومرحله‌ای برای آن فعال نیست." },
        { status: 401 }
      );
    }

    const secret = decryptTotpSecret(user.totpSecretEnc);
    if (!secret) {
      return NextResponse.json(
        { error: "خطای رمزگشایی کلید دومرحله‌ای. با پشتیبانی فنی تماس بگیرید." },
        { status: 500 }
      );
    }

    let verified = false;
    let usedBackupCode = false;
    let remainingBackupCodes: number | undefined;

    if (verifyTotpCode({ userId: user.id, base32Secret: secret, code })) {
      verified = true;
    } else {
      const backupCheck = consumeBackupCode({
        userId: user.id,
        inputCode: code,
        storedHashesJson: user.totpBackupCodesJson,
      });
      if (backupCheck.matched) {
        verified = true;
        usedBackupCode = true;
        remainingBackupCodes = backupCheck.remainingHashes.length;
        await prisma.user.update({
          where: { id: user.id },
          data: { totpBackupCodesJson: JSON.stringify(backupCheck.remainingHashes) },
        });
      }
    }

    if (!verified) {
      return NextResponse.json(
        {
          error:
            "کد واردشده نادرست یا منقضی (یا قبلاً مصرف‌شده) است. لطفاً کد جدید ۶ رقمی Google Authenticator یا یکی از کدهای بازیابی خود را وارد کنید.",
        },
        { status: 401 }
      );
    }

    // Consume single-use 2FA challenge token
    revokeSessionToken(twoFactorToken);

    const adminRole = resolveAdminRole(user.role, user.adminRole) || "super_admin";
    const sessionToken = signToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
      mfaVerified: true,
    });

    await recordAuditLog({
      actorId: user.id,
      actorName: user.fullName,
      actorRole: `admin:${adminRole}`,
      action: usedBackupCode ? "ADMIN_2FA_BACKUP_CODE_LOGIN" : "ADMIN_2FA_LOGIN_SUCCESS",
      targetType: "User",
      targetId: user.id,
      ipAddress: clientIp,
      details: {
        usedBackupCode,
        ...(remainingBackupCodes !== undefined ? { remainingBackupCodes } : {}),
        sessionTtlHours: ADMIN_SESSION_TTL_SECONDS / 3600,
      },
    });

    const response = NextResponse.json({
      success: true,
      usedBackupCode,
      remainingBackupCodes,
      message: usedBackupCode
        ? `ورود با کد بازیابی انجام شد (${remainingBackupCodes} کد بازیابی باقی مانده).`
        : `تأیید دومرحله‌ای انجام شد. خوش آمدید ${user.fullName}!`,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        contact: user.contact,
        phone: user.phone,
        email: user.email,
        role: user.role,
        adminRole,
        adminPermissions: getPermissionsForAdminRole(adminRole),
        province: user.province || DEFAULT_PROVINCE,
        city: user.city || DEFAULT_CITY,
        isVerified: user.isVerified,
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        developerProfile: user.developerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency,
      },
    });

    response.cookies.set(COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: ADMIN_SESSION_TTL_SECONDS,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/signin/2fa error:", error);
    return NextResponse.json(
      { error: "خطا در بررسی کد احراز هویت دومرحله‌ای." },
      { status: 500 }
    );
  }
}
