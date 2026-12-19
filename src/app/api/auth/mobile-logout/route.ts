import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import {
  COOKIE_NAME,
  getSession,
  revokeRefreshTokenWithOwner,
  revokeSessionToken,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`mobile-logout:${clientIp}`, 30, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های خروج بیش از حد مجاز است." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawRefreshToken = typeof body?.refreshToken === "string" ? body.refreshToken.trim() : "";
    const pushToken = typeof body?.pushToken === "string" ? body.pushToken.trim() : "";

    const session = await getSession();
    let ownerUserId: string | null = session?.userId ?? null;

    // Revoke caller's Bearer / cookie JWT server-side as well
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      revokeSessionToken(authHeader.slice(7).trim());
    }
    try {
      const cookieStore = await cookies();
      const cookieToken = cookieStore.get(COOKIE_NAME)?.value;
      if (cookieToken) revokeSessionToken(cookieToken);
    } catch {
      // Ignore outside cookie context
    }

    let revoked = false;
    if (rawRefreshToken) {
      const revokeRes = await revokeRefreshTokenWithOwner(rawRefreshToken);
      revoked = revokeRes.revoked;
      if (!ownerUserId && revokeRes.userId) {
        ownerUserId = revokeRes.userId;
      }
    }

    // Only deactivate push tokens belonging to the authenticated/verified owner (SEC-MED-07)
    if (pushToken && ownerUserId) {
      await prisma.devicePushToken.updateMany({
        where: { token: pushToken, userId: ownerUserId },
        data: { isActive: false },
      });
    }

    const response = NextResponse.json({
      success: true,
      revoked,
      message: "خروج امن از حساب کاربری انجام شد.",
    });

    response.cookies.set(COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      expires: new Date(0),
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Mobile Logout Error:", error);
    return NextResponse.json({ error: "خطا در خروج از حساب کاربری." }, { status: 500 });
  }
}
