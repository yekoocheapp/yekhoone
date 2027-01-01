import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  formatPropertyPostCard,
  getMessengerAdapter,
  type MessengerPlatform,
  type PropertyAlertSubject
} from "@/lib/messenger";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("messengerBots", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const rateCheck = checkRateLimit(`messenger-test:${user.id}`, 5, 10 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد ارسال پیام تست بیش از حد مجاز است. لطفاً ۱۰ دقیقه دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const body = await request.json().catch(() => ({}));
    const platform = String(body.platform || "").toLowerCase() as MessengerPlatform;
    if (!["telegram", "bale", "whatsapp", "eitaa"].includes(platform)) {
      return NextResponse.json({ error: "پلتفرم نامعتبر است." }, { status: 400 });
    }

    const latestProperty = await prisma.property.findFirst({
      where: { moderationStatus: "approved" },
      orderBy: { createdAt: "desc" },
      include: { barterTerms: true, partnershipTerms: true }
    });

    const sampleSubject: PropertyAlertSubject = latestProperty || {
      id: 1,
      title: "آپارتمان ۱۲۵ متری ۳ خواب فول امکانات — سازمان برنامه شمالی",
      province: "تهران",
      city: "تهران",
      district: "سازمان برنامه شمالی",
      address: "تهران، سازمان برنامه شمالی، بلوار وحید",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 125,
      bedrooms: 3,
      floor: 4,
      totalFloors: 5,
      age: 2,
      totalPrice: "14500000000",
      hasParking: true,
      hasElevator: true,
      hasStorage: true,
      hasBalcony: true,
      hasVirtualTour: true,
      isVerified: true,
      description: "واحد بسیار خوش‌نقشه، غرق در نور جنوب، دسترسی عالی به مترو و پارک، سند تک‌برگ آماده انتقال."
    };

    const card = formatPropertyPostCard(sampleSubject, {
      matchedSearchTitle: "تست گوش‌به‌زنگ هوشمند یه خونه"
    });

    const connection = await prisma.messengerConnection.findFirst({
      where: { userId: user.id, platform, isActive: true }
    });

    const adapter = getMessengerAdapter(platform);
    if (!adapter.isConfigured()) {
      return NextResponse.json({
        success: true,
        previewOnly: true,
        message:
          "توکن ربات این پلتفرم هنوز در فایل .env تنظیم نشده است؛ پیش‌نمایش دقیق کارت آگهی در زیر آماده شد.",
        preview: card
      });
    }

    if (!connection) {
      return NextResponse.json(
        {
          error: "ابتدا حساب این پیام‌رسان را متصل کنید تا پیام تست به آن ارسال شود.",
          preview: card
        },
        { status: 400 }
      );
    }

    const result = await adapter.sendPropertyCard(connection.externalChatId, card);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error || result.reason || "ارسال پیام تست ناموفق بود.",
          preview: card
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      previewOnly: false,
      message: "کارت آگهی تست با موفقیت به پیام‌رسان شما ارسال شد!",
      externalMessageId: result.externalMessageId,
      preview: card
    });
  } catch (error) {
    console.error("POST /api/messenger/test error:", error);
    return NextResponse.json(
      { error: "خطا در ارسال پیام تست پیام‌رسان" },
      { status: 500 }
    );
  }
}
