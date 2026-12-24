import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashOtpCode } from "@/lib/auth";
import { verifyAndConsumeCaptcha } from "@/lib/captcha";
import { sendOtpSms } from "@/lib/sms";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { BLACKLIST_BLOCK_MESSAGE, isBlacklisted } from "@/lib/evidenceBlacklist";
import { validateIranMobileSubscriber } from "@yekhoone/shared";

const OTP_TTL_SECONDS = 120;
const RESEND_COOLDOWN_SECONDS = 60;

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`otp-req:${clientIp}`, 10, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های کد تأیید بیش از حد مجاز است. لطفاً یک دقیقه دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      phone?: string;
      purpose?: string;
      captchaToken?: string;
      captchaAnswer?: string;
    };

    const platformHeader = (request.headers.get("x-client-platform") || "").toLowerCase();
    const isNativeMobile = platformHeader === "android" || platformHeader === "ios";
    if (!isNativeMobile) {
      const captchaCheck = verifyAndConsumeCaptcha(body.captchaToken, body.captchaAnswer);
      if (!captchaCheck.valid) {
        return NextResponse.json(
          { error: captchaCheck.error || "کد امنیتی ضد ربات معتبر نیست." },
          { status: 400 }
        );
      }
    }

    const purpose: "auth" | "password_reset" =
      body.purpose === "password_reset" ? "password_reset" : "auth";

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

    const now = Date.now();
    const latestOtp = await prisma.otpCode.findFirst({
      where: { phone: phoneCheck.canonical09 },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
    });

    if (latestOtp) {
      const elapsedSec = Math.floor((now - latestOtp.createdAt.getTime()) / 1000);
      if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = RESEND_COOLDOWN_SECONDS - elapsedSec;
        return NextResponse.json(
          {
            error: `لطفاً ${retryAfterSeconds} ثانیه دیگر برای ارسال مجدد کد صبر کنید.`,
            retryAfterSeconds,
          },
          { status: 429 }
        );
      }
    }

    const code = String(crypto.randomInt(10000, 100000));
    const codeHash = hashOtpCode(phoneCheck.canonical09, code);
    const expiresAt = new Date(now + OTP_TTL_SECONDS * 1000);

    // Invalidate any active unconsumed codes for this phone before issuing a fresh one
    await prisma.otpCode.updateMany({
      where: { phone: phoneCheck.canonical09, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    await prisma.otpCode.create({
      data: {
        phone: phoneCheck.canonical09,
        codeHash,
        purpose,
        attempts: 0,
        maxAttempts: 5,
        expiresAt,
        ipAddress: clientIp,
      },
    });

    const smsResult = await sendOtpSms(phoneCheck.canonical09, code);

    // Do not expose account existence prior to OTP verification (anti-enumeration — SEC-MED-08)
    return NextResponse.json({
      success: true,
      phone: phoneCheck.canonical09,
      e164: phoneCheck.e164,
      operator: phoneCheck.operator,
      expiresInSeconds: OTP_TTL_SECONDS,
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
      ...(smsResult.devCode ? { devCode: smsResult.devCode } : {}),
    });
  } catch (error: unknown) {
    console.error("OTP Request Error:", error);
    return NextResponse.json(
      { error: "خطا در ارسال کد تأیید. لطفاً مجدداً تلاش کنید." },
      { status: 500 }
    );
  }
}
