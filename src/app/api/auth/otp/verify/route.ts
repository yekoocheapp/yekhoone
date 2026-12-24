import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  COOKIE_NAME,
  getSessionCookieMaxAge,
  issueMobileTokenPair,
  signAdminTwoFactorChallenge,
  signOnboardingToken,
  signToken,
  verifyOtpHash,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { BLACKLIST_BLOCK_MESSAGE, isBlacklisted } from "@/lib/evidenceBlacklist";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";
import {
  getAgentAgencyApprovalState,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { extractOtpDigits, validateIranMobileSubscriber } from "@yekhoone/shared";

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`otp-ver:${clientIp}`, 15, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً یک دقیقه دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const phoneCheck = validateIranMobileSubscriber(String(body.phone || ""));
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error || "شماره موبایل معتبر نیست." },
        { status: 400 }
      );
    }

    if (await isBlacklisted({ phone: phoneCheck.canonical09, contact: phoneCheck.canonical09 })) {
      return NextResponse.json({ error: BLACKLIST_BLOCK_MESSAGE }, { status: 403 });
    }

    const code = extractOtpDigits(String(body.code || ""), 5);
    if (code.length !== 5) {
      return NextResponse.json(
        { error: "کد تأیید باید دقیقاً ۵ رقم باشد." },
        { status: 400 }
      );
    }

    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        phone: phoneCheck.canonical09,
        purpose: "auth",
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: "کد تأییدی برای این شماره یافت نشد. لطفاً کد جدید دریافت کنید." },
        { status: 400 }
      );
    }

    const now = new Date();

    if (otpRecord.expiresAt.getTime() <= now.getTime()) {
      await prisma.otpCode.updateMany({
        where: { id: otpRecord.id, consumedAt: null },
        data: { consumedAt: now },
      });
      return NextResponse.json(
        { error: "اعتبار این کد به پایان رسیده است. لطفاً کد جدید دریافت کنید." },
        { status: 410 }
      );
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      await prisma.otpCode.updateMany({
        where: { id: otpRecord.id, consumedAt: null },
        data: { consumedAt: now },
      });
      return NextResponse.json(
        { error: "حداکثر تلاش مجاز به پایان رسید. لطفاً کد جدید درخواست کنید." },
        { status: 429 }
      );
    }

    const isMatch = verifyOtpHash(phoneCheck.canonical09, code, otpRecord.codeHash);
    if (!isMatch) {
      // Atomic increment prevents parallel brute-force race conditions (SEC-MED-02)
      const incResult = await prisma.otpCode.updateMany({
        where: {
          id: otpRecord.id,
          consumedAt: null,
          attempts: { lt: otpRecord.maxAttempts },
        },
        data: {
          attempts: { increment: 1 },
        },
      });

      if (incResult.count === 0) {
        return NextResponse.json(
          { error: "حداکثر تلاش مجاز به پایان رسید. لطفاً کد جدید درخواست کنید." },
          { status: 429 }
        );
      }

      const refreshed = await prisma.otpCode.findUnique({
        where: { id: otpRecord.id },
        select: { attempts: true, maxAttempts: true },
      });
      const currentAttempts = refreshed?.attempts ?? otpRecord.attempts + 1;
      const exhausted = currentAttempts >= otpRecord.maxAttempts;

      if (exhausted) {
        await prisma.otpCode.updateMany({
          where: { id: otpRecord.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
      }

      const remaining = Math.max(0, otpRecord.maxAttempts - currentAttempts);
      return NextResponse.json(
        {
          error: exhausted
            ? "کد تأیید نادرست است و تعداد تلاش‌ها به پایان رسید. کد جدید دریافت کنید."
            : `کد تأیید نادرست است (${remaining} تلاش باقی‌مانده).`,
        },
        { status: 401 }
      );
    }

    // Atomic single-use claim prevents concurrent double-verification (SEC-MED-02)
    const claimed = await prisma.otpCode.updateMany({
      where: {
        id: otpRecord.id,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: otpRecord.maxAttempts },
      },
      data: { consumedAt: now },
    });

    if (claimed.count !== 1) {
      return NextResponse.json(
        { error: "این کد تأیید قبلاً استفاده شده یا منقضی شده است. لطفاً کد جدید دریافت کنید." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { contact: phoneCheck.canonical09 },
      include: {
        buyerProfile: true,
        sellerProfile: true,
        developerProfile: true,
        agentProfile: true,
        agency: true,
      },
    });

    if (!user) {
      const onboardingToken = signOnboardingToken(phoneCheck.canonical09);
      return NextResponse.json({
        success: true,
        mode: "needs_onboarding" as const,
        onboardingToken,
        phone: phoneCheck.canonical09,
        e164: phoneCheck.e164,
      });
    }

    if (!user.isVerified) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true },
      });
    }

    // Prevent SIM-Swap bypass of Admin 2FA via SMS OTP login
    if (user.role === "admin" && user.totpEnabled) {
      const twoFactorToken = signAdminTwoFactorChallenge(user.id);
      return NextResponse.json({
        success: true,
        mode: "requires_2fa" as const,
        requiresTwoFactor: true,
        twoFactorToken,
        message: "برای تکمیل ورود مدیر، لطفاً کد ۶ رقمی Google Authenticator را وارد نمایید.",
      });
    }

    const webToken = signToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
      mfaVerified: false,
    });

    const mobileTokens = await issueMobileTokenPair(user, request, body);

    const response = NextResponse.json({
      success: true,
      mode: "signin" as const,
      message: `خوش آمدید ${user.fullName}!`,
      ...(mobileTokens ? mobileTokens : {}),
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        contact: user.contact,
        phone: user.phone,
        role: user.role,
        province: user.province || DEFAULT_PROVINCE,
        city: user.city || DEFAULT_CITY,
        isVerified: true,
        hasPassword: Boolean(user.hasPassword),
        agencyApprovalState: getAgentAgencyApprovalState(user),
        isRestrictedAsGuest: isAgentRestrictedAsGuest(user),
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        developerProfile: user.developerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency,
      },
    });

    response.cookies.set(COOKIE_NAME, webToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: getSessionCookieMaxAge(user.role),
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    console.error("OTP Verify Error:", error);
    return NextResponse.json(
      { error: "خطا در بررسی کد تأیید." },
      { status: 500 }
    );
  }
}
