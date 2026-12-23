import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isCmsFeatureEnabled } from "@/lib/cms/siteConfigService";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";

const MAX_ACTIVE_BUYER_SESSIONS = 5;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده جلسات نشست، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    // Server-side authorization: strictly by authenticated userId, agencyId, or verified agent phone.
    // NEVER match by free-text `hostAgentName: user.fullName` (prevents name-collision IDOR).
    const orConditions: Array<Record<string, unknown>> = [
      { buyerId: user.id },
      { sellerId: user.id },
      { property: { userId: user.id } }
    ];

    if (user.role === "agency" && user.agencyId) {
      orConditions.push({ property: { agencyId: user.agencyId } });
    }

    if (user.role === "agent") {
      const phone = user.phone || user.contact;
      if (phone) {
        orConditions.push({ property: { agentPhone: phone } });
      }
      if (user.contact && user.contact !== phone) {
        orConditions.push({ property: { agentPhone: user.contact } });
      }
    }

    const sessions = await prisma.neshasstSession.findMany({
      where: user.role === "admin" ? {} : { OR: orConditions },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            district: true,
            images: true,
            type: true,
            userId: true,
            agencyId: true,
            agentPhone: true,
            contactPreference: true,
            callHoursAllDay: true,
            callStartHour: true,
            callEndHour: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // Mask sensitive counterparty phone numbers unless strictly authorized
    const sanitizedSessions = sessions.map((s) => {
      const isBuyer = s.buyerId === user.id;
      const isSeller = s.sellerId === user.id || s.property.userId === user.id;
      const isAssignedAgent =
        user.role === "agent" &&
        (s.property.userId === user.id ||
          (Boolean(user.phone) && s.property.agentPhone === user.phone) ||
          (Boolean(user.contact) && s.property.agentPhone === user.contact));
      const isAgencyManager =
        user.role === "agency" && Boolean(user.agencyId && s.property.agencyId === user.agencyId);
      const isAdmin = user.role === "admin";
      const isPrivilegedHost = isAssignedAgent || isAgencyManager || isAdmin;

      const canBuyerSeeSellerPhone =
        isBuyer &&
        isPhoneAllowedByPreference(normalizeContactPreference(s.property.contactPreference)) &&
        isWithinAllowedHours(
          s.property.callHoursAllDay,
          s.property.callStartHour,
          s.property.callEndHour
        );

      return {
        id: s.id,
        propertyId: s.propertyId,
        title: s.title,
        propertyAddress: s.propertyAddress,
        status: s.status,
        scheduledDate: s.scheduledDate,
        scheduledTime: s.scheduledTime,
        hostAgentName: s.hostAgentName,
        hostAgencyName: s.hostAgencyName,
        buyerName: isBuyer || isPrivilegedHost || isSeller ? s.buyerName : undefined,
        buyerPhone: isBuyer || isPrivilegedHost ? s.buyerPhone : undefined,
        sellerName: isSeller || isPrivilegedHost || isBuyer ? s.sellerName : undefined,
        sellerPhone: isSeller || isPrivilegedHost || canBuyerSeeSellerPhone ? s.sellerPhone : undefined,
        contractDraft: s.contractDraft,
        property: {
          id: s.property.id,
          title: s.property.title,
          district: s.property.district,
          images: s.property.images,
          type: s.property.type,
          userId: s.property.userId,
          agencyId: s.property.agencyId
        },
        createdAt: s.createdAt
      };
    });

    return NextResponse.json({
      success: true,
      count: sanitizedSessions.length,
      sessions: sanitizedSessions
    });
  } catch (error: unknown) {
    console.error("GET /api/neshasst error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست نشست‌های آنلاین" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای رزرو جلسه نشست، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    if (user.role !== "admin") {
      const neshasstEnabled = await isCmsFeatureEnabled("enableNeshasst");
      if (!neshasstEnabled) {
        return NextResponse.json(
          { error: "سرویس اتاق نشست آنلاین قرارداد به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است." },
          { status: 503 }
        );
      }
    }

    // Rate limit session bookings: max 10 per 15 minutes per user
    const rateCheck = checkRateLimit(`neshasst-create:${user.id}`, 10, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های رزرو نشست بیش از سقف مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      propertyId,
      scheduledDate,
      scheduledTime,
      contractDraft
    } = body;

    const parsedPropertyId = typeof propertyId === "number" ? propertyId : parseInt(propertyId, 10);
    if (isNaN(parsedPropertyId) || parsedPropertyId <= 0 || !scheduledDate || !scheduledTime) {
      return NextResponse.json(
        { error: "مشخصات ملک و زمان‌بندی نشست الزامی است." },
        { status: 400 }
      );
    }

    const prop = await prisma.property.findUnique({
      where: { id: parsedPropertyId }
    });

    if (!prop) {
      return NextResponse.json({ error: "ملک مورد نظر یافت نشد." }, { status: 404 });
    }

    const isOwner = Boolean(prop.userId && prop.userId === user.id);
    const isAdmin = user.role === "admin";

    if (prop.moderationStatus && prop.moderationStatus !== "approved" && !isOwner && !isAdmin) {
      return NextResponse.json(
        { error: "این فایل ملکی در حال حاضر قابل رزرو نشست نیست." },
        { status: 404 }
      );
    }

    // Derive buyer and seller identities strictly from authenticated session state
    let buyerId: string | null = null;
    let buyerName = "متقاضی مسکن";
    let buyerPhone = "";

    let sellerId: string | null = prop.userId || null;
    let sellerName = prop.agentName || "مالک";
    let sellerPhone = prop.agentPhone || "";

    if (user.role === "buyer") {
      // Prevent duplicate active session by same buyer on same property & cap total active bookings (anti-lockout)
      const [existingSameProp, totalActiveByBuyer] = await Promise.all([
        prisma.neshasstSession.findFirst({
          where: {
            propertyId: prop.id,
            buyerId: user.id,
            status: { in: ["scheduled", "live"] }
          },
          select: { id: true }
        }),
        prisma.neshasstSession.count({
          where: {
            buyerId: user.id,
            status: { in: ["scheduled", "live"] }
          }
        })
      ]);

      if (existingSameProp) {
        return NextResponse.json(
          { error: "شما هم‌اکنون یک جلسه نشست فعال برای این ملک ثبت کرده‌اید." },
          { status: 409 }
        );
      }

      if (totalActiveByBuyer >= MAX_ACTIVE_BUYER_SESSIONS) {
        return NextResponse.json(
          { error: "حداکثر ۵ جلسه نشست فعال به‌صورت هم‌زمان برای هر متقاضی مجاز است." },
          { status: 429 }
        );
      }

      buyerId = user.id;
      buyerName = user.fullName;
      buyerPhone = user.phone || user.contact;
    } else if (user.role === "seller" || user.role === "developer") {
      // Strict ownership check (rejects unowned/null userId listings too)
      if (!prop.userId || prop.userId !== user.id) {
        return NextResponse.json(
          { error: "شما مجاز به تنظیم جلسه نشست برای فایل ملکی کاربر دیگری نیستید." },
          { status: 403 }
        );
      }
      sellerId = user.id;
      sellerName = user.fullName;
      sellerPhone = user.phone || user.contact;
    } else if (user.role === "agent") {
      const isAssigned =
        prop.userId === user.id ||
        (Boolean(user.phone) && prop.agentPhone === user.phone) ||
        (Boolean(user.contact) && prop.agentPhone === user.contact);
      if (!isAssigned) {
        return NextResponse.json(
          { error: "شما تنها برای فایل‌های ملکی تحت مدیریت اختصاصی خود مجاز به تنظیم جلسه نشست هستید." },
          { status: 403 }
        );
      }
    } else if (user.role === "agency") {
      if (!user.agencyId || prop.agencyId !== user.agencyId) {
        return NextResponse.json(
          { error: "شما تنها برای املاک تحت مدیریت دپارتمان خود مجاز به تنظیم جلسه نشست هستید." },
          { status: 403 }
        );
      }
    } else if (!isAdmin) {
      return NextResponse.json(
        { error: "نقش کاربری شما مجاز به رزرو جلسه نشست نیست." },
        { status: 403 }
      );
    }

    const session = await prisma.neshasstSession.create({
      data: {
        propertyId: prop.id,
        title: `نشست بررسی قرارداد ${prop.title}`,
        propertyAddress: prop.address,
        scheduledDate: String(scheduledDate).trim().slice(0, 40),
        scheduledTime: String(scheduledTime).trim().slice(0, 20),
        status: "scheduled",
        hostAgentName: user.role === "agent" ? user.fullName : prop.agentName || "مشاور معتمد دپارتمان",
        hostAgencyName: prop.agencyName || "دفتر معاملات رسمی",
        buyerName,
        buyerPhone: buyerPhone || "ثبت‌نشده",
        buyerId,
        sellerName,
        sellerPhone: sellerPhone || "ثبت‌نشده",
        sellerId,
        contractDraft: contractDraft
          ? String(contractDraft).trim().slice(0, 4000)
          : `پیش‌نویس قرارداد ${prop.type} با شروط مرضی‌الطرفین`
      }
    });

    // Enforce phone privacy in response (never leak chat_only or out-of-hours sellerPhone to buyers)
    const canSeeSellerPhone =
      user.role !== "buyer" ||
      (isPhoneAllowedByPreference(normalizeContactPreference(prop.contactPreference)) &&
        isWithinAllowedHours(prop.callHoursAllDay, prop.callStartHour, prop.callEndHour));

    return NextResponse.json({
      success: true,
      message: "اتاق نشست ۴ نفره آنلاین با موفقیت رزرو و زمان‌بندی شد.",
      session: {
        ...session,
        sellerPhone: canSeeSellerPhone ? session.sellerPhone : undefined
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/neshasst error:", error);
    return NextResponse.json({ error: "خطا در ثبت جلسه نشست آنلاین" }, { status: 500 });
  }
}
