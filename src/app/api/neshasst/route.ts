import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده جلسات نشست، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    // Server-side authorization: only return sessions where the authenticated user
    // is explicitly the buyer, seller, property owner, or assigned agent/agency manager.
    const orConditions: Array<Record<string, unknown>> = [
      { buyerId: user.id },
      { sellerId: user.id },
      { property: { userId: user.id } }
    ];

    // Agency managers & admins can access all sessions under their agency
    if ((user.role === "agency" || user.role === "admin") && user.agencyId) {
      orConditions.push({ property: { agencyId: user.agencyId } });
    }

    // Agents only access sessions they host or for properties explicitly assigned to them
    if (user.role === "agent") {
      orConditions.push({ hostAgentName: user.fullName });
      const phone = user.phone || user.contact;
      if (phone) {
        orConditions.push({ property: { agentPhone: phone } });
      }
    }

    const sessions = await prisma.neshasstSession.findMany({
      where: {
        OR: orConditions
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            district: true,
            images: true,
            type: true,
            userId: true,
            agencyId: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // Mask sensitive counterparty phone numbers unless authorized by role
    const sanitizedSessions = sessions.map((s) => {
      const isBuyer = s.buyerId === user.id;
      const isSeller = s.sellerId === user.id || s.property.userId === user.id;
      const isAgentOrAgency = user.role === "agent" || user.role === "agency" || user.role === "admin";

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
        buyerName: isBuyer || isAgentOrAgency || isSeller ? s.buyerName : undefined,
        buyerPhone: isBuyer || isAgentOrAgency ? s.buyerPhone : undefined,
        sellerName: isSeller || isAgentOrAgency || isBuyer ? s.sellerName : undefined,
        sellerPhone: isSeller || isAgentOrAgency ? s.sellerPhone : undefined,
        contractDraft: s.contractDraft,
        property: s.property,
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

    const body = await request.json();
    const {
      propertyId,
      scheduledDate,
      scheduledTime,
      contractDraft
    } = body;

    const parsedPropertyId = typeof propertyId === "number" ? propertyId : parseInt(propertyId, 10);
    if (isNaN(parsedPropertyId) || !scheduledDate || !scheduledTime) {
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

    // Derive buyer and seller identities from authentic session state
    let buyerId: string | null = null;
    let buyerName = "متقاضی مسکن";
    let buyerPhone = "۰۹۱۲۰۰۰۰۰۰۰";

    let sellerId: string | null = prop.userId || null;
    let sellerName = prop.agentName || "مالک";
    let sellerPhone = prop.agentPhone || "۰۹۱۲۰۰۰۰۰۰۰";

    if (user.role === "buyer") {
      buyerId = user.id;
      buyerName = user.fullName;
      buyerPhone = user.phone || user.contact;
    } else if (user.role === "seller") {
      // If seller creates a session, it must be their own listing
      if (prop.userId && prop.userId !== user.id) {
        return NextResponse.json(
          { error: "شما مجاز به تنظیم جلسه نشست برای فایل ملکی کاربر دیگری نیستید." },
          { status: 403 }
        );
      }
      sellerId = user.id;
      sellerName = user.fullName;
      sellerPhone = user.phone || user.contact;
    } else if (user.role === "agent") {
      // Agent must be the creator or assigned agent on this property
      const isAssigned =
        prop.userId === user.id ||
        (user.phone && prop.agentPhone === user.phone) ||
        (user.contact && prop.agentPhone === user.contact);
      if (!isAssigned) {
        return NextResponse.json(
          { error: "شما تنها برای فایل‌های ملکی تحت مدیریت اختصاصی خود مجاز به تنظیم جلسه نشست هستید." },
          { status: 403 }
        );
      }
    } else if (user.role === "agency") {
      // Agency manager setting up a session on their agency's property
      if (!user.agencyId || prop.agencyId !== user.agencyId) {
        return NextResponse.json(
          { error: "شما تنها برای املاک تحت مدیریت دپارتمان خود مجاز به تنظیم جلسه نشست هستید." },
          { status: 403 }
        );
      }
    }

    const session = await prisma.neshasstSession.create({
      data: {
        propertyId: prop.id,
        title: `نشست بررسی قرارداد ${prop.title}`,
        propertyAddress: prop.address,
        scheduledDate: String(scheduledDate).trim(),
        scheduledTime: String(scheduledTime).trim(),
        status: "scheduled",
        hostAgentName: user.role === "agent" ? user.fullName : prop.agentName || "مشاور معتمد دپارتمان",
        hostAgencyName: prop.agencyName || "دفتر معاملات رسمی",
        buyerName,
        buyerPhone,
        buyerId,
        sellerName,
        sellerPhone,
        sellerId,
        contractDraft: contractDraft ? String(contractDraft).trim() : `پیش‌نویس قرارداد ${prop.type} با شروط مرضی‌الطرفین`
      }
    });

    return NextResponse.json({
      success: true,
      message: "اتاق نشست ۴ نفره آنلاین با موفقیت رزرو و زمان‌بندی شد.",
      session
    });
  } catch (error: unknown) {
    console.error("POST /api/neshasst error:", error);
    return NextResponse.json({ error: "خطا در ثبت جلسه نشست آنلاین" }, { status: 500 });
  }
}
