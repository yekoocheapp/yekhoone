import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  comparePassword,
  COOKIE_NAME,
  createRefreshToken,
  getSessionCookieMaxAge,
  isMobileAuthRequest,
  signAccessToken,
  signAdminTwoFactorChallenge,
  signToken,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { BLACKLIST_BLOCK_MESSAGE, isBlacklisted } from "@/lib/evidenceBlacklist";
import { verifyAndConsumeCaptcha } from "@/lib/captcha";
import { isCmsFeatureEnabled } from "@/lib/cms/siteConfigService";
import { DEFAULT_CITY, DEFAULT_PROVINCE, normalizeIranMobile } from "@/data/iranLocations";
import {
  getAgentAgencyApprovalState,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";

// Precomputed valid bcrypt hash (cost 10) for constant-time comparison when user does not exist
const DUMMY_PASSWORD_HASH = "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`signin:${clientIp}`, 10, 60000); // 10 attempts per minute
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های ورود بیش از حد مجاز است. لطفاً یک دقیقه دیگر تلاش فرمایید." },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString(),
          },
        }
      );
    }

    const body = await request.json();
    const { contact, password, captchaToken, captchaAnswer } = body;

    if (!contact || !password) {
      return NextResponse.json(
        { error: "شماره تلفن همراه و کلمه عبور الزامی است." },
        { status: 400 }
      );
    }

    // Mandatory server-signed one-time HMAC CAPTCHA verification
    const captchaCheck = verifyAndConsumeCaptcha(captchaToken, captchaAnswer);
    if (!captchaCheck.valid) {
      return NextResponse.json(
        { error: captchaCheck.error || "کد امنیتی ضد ربات معتبر نیست." },
        { status: 400 }
      );
    }

    const rawContact = String(contact).trim();
    const normalizedContact = rawContact.includes("@")
      ? rawContact.toLowerCase()
      : normalizeIranMobile(rawContact);

    // Per-contact brute-force protection: max 10 attempts per 15 minutes per account
    const accountRateCheck = checkRateLimit(`signin-contact:${normalizedContact}`, 10, 15 * 60 * 1000);
    if (!accountRateCheck.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های ورود برای این حساب بیش از سقف مجاز است. لطفاً ۱۵ دقیقه دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(accountRateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const user = await prisma.user.findUnique({
      where: { contact: normalizedContact },
      include: {
        buyerProfile: true,
        sellerProfile: true,
        developerProfile: true,
        agentProfile: true,
        agency: true
      }
    });

    // Constant-time password verification + uniform 401 prevents account enumeration (SEC-MED-08)
    const isMatch = await comparePassword(
      String(password),
      user ? user.passwordHash : DUMMY_PASSWORD_HASH
    );

    if (!user || !isMatch) {
      return NextResponse.json(
        { error: "شماره تلفن همراه یا کلمه عبور واردشده نادرست است." },
        { status: 401 }
      );
    }

    if (
      user.role !== "admin" &&
      (await isBlacklisted({ phone: user.phone, contact: user.contact, userId: user.id }))
    ) {
      return NextResponse.json({ error: BLACKLIST_BLOCK_MESSAGE }, { status: 403 });
    }

    // If classic password sign-in is disabled by CMS Feature Flag, still allow admins to sign in
    if (user.role !== "admin") {
      const classicAuthEnabled = await isCmsFeatureEnabled("enableClassicAuth");
      if (!classicAuthEnabled) {
        return NextResponse.json(
          { error: "ورود با کلمه عبور موقتاً غیرفعال شده است. لطفاً از طریق کد یک‌بارمصرف پیامکی (OTP) وارد شوید." },
          { status: 503 }
        );
      }
    }

    // Mandatory 2FA challenge for admin accounts with Google Authenticator enabled
    if (user.role === "admin" && user.totpEnabled) {
      const twoFactorToken = signAdminTwoFactorChallenge(user.id);
      return NextResponse.json({
        success: true,
        requiresTwoFactor: true,
        twoFactorToken,
        message: "لطفاً کد ۶ رقمی Google Authenticator (یا کد بازیابی) خود را وارد نمایید.",
      });
    }

    const token = signToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
      mfaVerified: false,
    });

    const wantsMobileTokens = isMobileAuthRequest(request, body);
    let mobileTokens:
      | { accessToken: string; refreshToken: string; expiresIn: number; refreshExpiresAt: string }
      | undefined;

    if (wantsMobileTokens) {
      const accessToken = signAccessToken({
        userId: user.id,
        contact: user.contact,
        role: user.role,
        fullName: user.fullName,
      });
      const { refreshToken, expiresAt } = await createRefreshToken({
        userId: user.id,
        deviceName: typeof body.deviceName === "string" ? body.deviceName : request.headers.get("x-device-name"),
        platform: typeof body.platform === "string" ? body.platform : request.headers.get("x-client-platform"),
      });
      mobileTokens = {
        accessToken,
        refreshToken,
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        refreshExpiresAt: expiresAt.toISOString(),
      };
    }

    let province = (user as unknown as { province?: string }).province;
    let city = (user as unknown as { city?: string }).city;
    if (!province || !city) {
      try {
        const loc = await prisma.user.findUnique({
          where: { id: user.id },
          select: { province: true, city: true }
        });
        province = loc?.province || DEFAULT_PROVINCE;
        city = loc?.city || DEFAULT_CITY;
      } catch {
        province = DEFAULT_PROVINCE;
        city = DEFAULT_CITY;
      }
    }

    const response = NextResponse.json({
      success: true,
      requiresTotpSetup: user.role === "admin" && !user.totpEnabled,
      message: `خوش آمدید ${user.fullName}!`,
      ...(mobileTokens ? mobileTokens : {}),
      user: {
        id: user.id,
        fullName: user.fullName,
        contact: user.contact,
        role: user.role,
        province,
        city,
        hasPassword: Boolean((user as { hasPassword?: boolean }).hasPassword),
        agencyApprovalState: getAgentAgencyApprovalState(user),
        isRestrictedAsGuest: isAgentRestrictedAsGuest(user),
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        developerProfile: user.developerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency
      }
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: getSessionCookieMaxAge(user.role),
      path: "/"
    });

    return response;
  } catch (error: unknown) {
    console.error("SignIn API Error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام ورود رخ داد." },
      { status: 500 }
    );
  }
}
