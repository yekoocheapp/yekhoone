import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  COOKIE_NAME,
  issueMobileTokenPair,
  signOnboardingToken,
  signToken,
  verifyOtpHash,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";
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

    if (otpRecord.expiresAt.getTime() <= Date.now()) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
      return NextResponse.json(
        { error: "اعتبار این کد به پایان رسیده است. لطفاً کد جدید دریافت کنید." },
        { status: 410 }
      );
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
      return NextResponse.json(
        { error: "حداکثر تلاش مجاز به پایان رسید. لطفاً کد جدید درخواست کنید." },
        { status: 429 }
      );
    }

    const isMatch = verifyOtpHash(phoneCheck.canonical09, code, otpRecord.codeHash);
    if (!isMatch) {
      const nextAttempts = otpRecord.attempts + 1;
      const exhausted = nextAttempts >= otpRecord.maxAttempts;
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: {
          attempts: nextAttempts,
          ...(exhausted ? { consumedAt: new Date() } : {}),
        },
      });
      const remaining = Math.max(0, otpRecord.maxAttempts - nextAttempts);
      return NextResponse.json(
        {
          error: exhausted
            ? "کد تأیید نادرست است و تعداد تلاش‌ها به پایان رسید. کد جدید دریافت کنید."
            : `کد تأیید نادرست است (${remaining} تلاش باقی‌مانده).`,
        },
        { status: 401 }
      );
    }

    await prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { consumedAt: new Date() },
    });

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

    const webToken = signToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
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
      maxAge: 30 * 24 * 60 * 60,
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
