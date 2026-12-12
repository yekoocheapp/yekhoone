import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  comparePassword,
  COOKIE_NAME,
  createRefreshToken,
  isMobileAuthRequest,
  signAccessToken,
  signToken,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { DEFAULT_CITY, DEFAULT_PROVINCE, normalizeIranMobile } from "@/data/iranLocations";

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
    const { contact, password } = body;

    if (!contact || !password) {
      return NextResponse.json(
        { error: "شماره تلفن همراه و کلمه عبور الزامی است." },
        { status: 400 }
      );
    }

    const rawContact = String(contact).trim();
    const normalizedContact = rawContact.includes("@")
      ? rawContact.toLowerCase()
      : normalizeIranMobile(rawContact);

    const user = await prisma.user.findUnique({
      where: { contact: normalizedContact },
      include: {
        buyerProfile: true,
        sellerProfile: true,
        agentProfile: true,
        agency: true
      }
    });

    if (!user) {
      return NextResponse.json(
        { error: "کاربری با این مشخصات یافت نشد. لطفاً ابتدا ثبت‌نام فرمایید." },
        { status: 404 }
      );
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "کلمه عبور وارد شده نادرست است." },
        { status: 401 }
      );
    }

    const token = signToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName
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
        const rows = await prisma.$queryRaw<Array<{ province: string | null; city: string | null }>>`
          SELECT province, city FROM User WHERE id = ${user.id} LIMIT 1
        `;
        province = rows[0]?.province || DEFAULT_PROVINCE;
        city = rows[0]?.city || DEFAULT_CITY;
      } catch {
        province = DEFAULT_PROVINCE;
        city = DEFAULT_CITY;
      }
    }

    const response = NextResponse.json({
      success: true,
      message: `خوش آمدید ${user.fullName}!`,
      ...(mobileTokens ? mobileTokens : {}),
      user: {
        id: user.id,
        fullName: user.fullName,
        contact: user.contact,
        role: user.role,
        province,
        city,
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency
      }
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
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
