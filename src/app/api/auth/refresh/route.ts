import { NextResponse } from "next/server";
import { rotateRefreshToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`refresh:${clientIp}`, 30, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "درخواست‌های تمدید نشست بیش از حد مجاز است." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawToken = typeof body?.refreshToken === "string" ? body.refreshToken.trim() : "";

    if (!rawToken) {
      return NextResponse.json(
        { error: "توکن تمدید نشست الزامی است." },
        { status: 400 }
      );
    }

    const result = await rotateRefreshToken(rawToken, {
      deviceName: typeof body?.deviceName === "string" ? body.deviceName : request.headers.get("x-device-name"),
      platform: typeof body?.platform === "string" ? body.platform : request.headers.get("x-client-platform"),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: "نشست نامعتبر یا منقضی شده است. لطفاً مجدداً وارد شوید.", reason: result.reason },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
      refreshExpiresAt: result.refreshExpiresAt,
      user: {
        id: result.user.id,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        fullName: result.user.fullName,
        contact: result.user.contact,
        phone: result.user.phone,
        email: result.user.email,
        role: result.user.role,
        province: result.user.province,
        city: result.user.city,
        isVerified: result.user.isVerified,
        buyerProfile: result.user.buyerProfile,
        sellerProfile: result.user.sellerProfile,
        developerProfile: result.user.developerProfile,
        agentProfile: result.user.agentProfile,
        agency: result.user.agency,
      },
    });
  } catch (error) {
    console.error("Refresh Token API Error:", error);
    return NextResponse.json(
      { error: "خطای سرور هنگام تمدید نشست." },
      { status: 500 }
    );
  }
}
