import { NextResponse } from "next/server";
import { generateCaptchaChallenge } from "@/lib/captcha";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`captcha-gen:${clientIp}`, 60, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های دریافت کد امنیتی بیش از حد مجاز است." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const challenge = generateCaptchaChallenge();
    return NextResponse.json(
      {
        success: true,
        token: challenge.token,
        imageDataUri: challenge.imageDataUri,
        expiresInSeconds: challenge.expiresInSeconds
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate"
        }
      }
    );
  } catch (error) {
    console.error("GET /api/captcha error:", error);
    return NextResponse.json(
      { error: "خطا در تولید کد امنیتی." },
      { status: 500 }
    );
  }
}
