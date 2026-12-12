import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { COOKIE_NAME, revokeRefreshToken } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawRefreshToken = typeof body?.refreshToken === "string" ? body.refreshToken.trim() : "";
    const pushToken = typeof body?.pushToken === "string" ? body.pushToken.trim() : "";

    let revoked = false;
    if (rawRefreshToken) {
      revoked = await revokeRefreshToken(rawRefreshToken);
    }

    if (pushToken) {
      await prisma.devicePushToken.updateMany({
        where: { token: pushToken },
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
      maxAge: 0,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Mobile Logout Error:", error);
    return NextResponse.json({ error: "خطا در خروج از حساب کاربری." }, { status: 500 });
  }
}
