import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "برای ثبت توکن اعلان باید وارد حساب شوید." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const platform = typeof body?.platform === "string" ? body.platform.trim().toLowerCase() : "android";
    const provider = typeof body?.provider === "string" ? body.provider.trim().toLowerCase() : "expo";

    if (!token || token.length < 10 || token.length > 512) {
      return NextResponse.json({ error: "توکن اعلان نامعتبر است." }, { status: 400 });
    }

    const allowedPlatforms = new Set(["android", "ios", "web_pwa"]);
    const allowedProviders = new Set(["expo", "fcm", "apns", "webpush"]);

    const safePlatform = allowedPlatforms.has(platform) ? platform : "android";
    const safeProvider = allowedProviders.has(provider) ? provider : "expo";

    const record = await prisma.devicePushToken.upsert({
      where: { token },
      update: {
        userId: session.userId,
        platform: safePlatform,
        provider: safeProvider,
        isActive: true,
      },
      create: {
        userId: session.userId,
        token,
        platform: safePlatform,
        provider: safeProvider,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      id: record.id,
      platform: record.platform,
      provider: record.provider,
    });
  } catch (error) {
    console.error("Push Token Registration Error:", error);
    return NextResponse.json({ error: "خطا در ثبت توکن اعلان." }, { status: 500 });
  }
}
