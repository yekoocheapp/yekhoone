import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { isValidIranMobile, normalizeIranMobile } from "@/data/iranLocations";

function roleLabelFa(role: string): string {
  switch (role) {
    case "buyer":
      return "متقاضی";
    case "seller":
      return "مالک شخصی";
    case "developer":
      return "سازنده و انبوه‌ساز";
    case "agent":
      return "مشاور املاک";
    case "agency":
      return "دپارتمان املاک";
    case "admin":
      return "مدیریت";
    default:
      return "عضو سامانه";
  }
}

function maskContact(contact?: string | null): string {
  if (!contact) return "";
  if (contact.includes("@")) {
    const [u, d] = contact.split("@");
    return `${u.slice(0, 2)}***@${d}`;
  }
  if (contact.length >= 7) {
    return `${contact.slice(0, 4)}***${contact.slice(-3)}`;
  }
  return "***";
}

/**
 * GET /api/properties/share?q=...
 * Search registered members of Yekhoone to share a property with directly.
 */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای جستجو و ارسال مستقیم به اعضای سامانه، لطفاً ابتدا وارد حساب خود شوید." },
        { status: 401 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    // Rate limit member directory lookups: max 30 per minute per user (prevents harvesting)
    const rateCheck = checkRateLimit(`share-search:${user.id}`, 30, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های جستجو بیش از حد مجاز است. لطفاً کمی صبر کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();

    // Never expose admin accounts in public share directory
    const baseFilter: Record<string, unknown> = {
      id: { not: user.id },
      role: { not: "admin" }
    };

    let users: Array<{
      id: string;
      fullName: string;
      role: string;
      isVerified: boolean;
      contact: string;
    }> = [];

    if (!q) {
      // When query is empty, show only members this user has already chatted with (zero random directory scraping)
      const recentConvs = await prisma.chatConversation.findMany({
        where: { OR: [{ buyerId: user.id }, { ownerId: user.id }] },
        select: { buyerId: true, ownerId: true },
        orderBy: { updatedAt: "desc" },
        take: 15
      });
      const counterpartyIds = Array.from(
        new Set(
          recentConvs
            .map((c) => (c.buyerId === user.id ? c.ownerId : c.buyerId))
            .filter((cid) => cid && cid !== user.id)
        )
      );
      if (counterpartyIds.length > 0) {
        users = await prisma.user.findMany({
          where: { ...baseFilter, id: { in: counterpartyIds } },
          select: { id: true, fullName: true, role: true, isVerified: true, contact: true },
          take: 10
        });
      }
    } else if (q.length >= 2) {
      // Security: NEVER perform substring `contains` matching on phone/contact/email (prevents digit-by-digit phone reconstruction).
      // Exact match on a full valid Iranian mobile is allowed; otherwise match by display name only.
      const whereClause: Record<string, unknown> = { ...baseFilter };
      if (isValidIranMobile(q)) {
        const canonicalPhone = normalizeIranMobile(q);
        whereClause.OR = [{ contact: canonicalPhone }, { phone: canonicalPhone }];
      } else {
        whereClause.fullName = { contains: q, mode: "insensitive" };
      }

      users = await prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          fullName: true,
          role: true,
          isVerified: true,
          contact: true
        },
        orderBy: { createdAt: "desc" },
        take: 10
      });
    }

    return NextResponse.json({
      success: true,
      members: users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        role: u.role,
        roleLabel: roleLabelFa(u.role),
        isVerified: u.isVerified,
        maskedContact: maskContact(u.contact)
      }))
    });
  } catch (error) {
    console.error("GET /api/properties/share error:", error);
    return NextResponse.json(
      { error: "خطا در جستجوی اعضای سامانه" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/properties/share
 * Share a property directly with another Yekhoone member (delivers via chat + notification).
 */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ارسال آگهی به اعضای سایت، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    // Rate limit direct property shares: max 20 per 15 minutes per user
    const rateCheck = checkRateLimit(`share-send:${user.id}`, 20, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد ارسال آگهی بیش از سقف مجاز است. لطفاً کمی بعد دوباره تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const body = await request.json().catch(() => ({}));
    const propertyId = Number(body?.propertyId);
    const recipientUserId =
      typeof body?.recipientUserId === "string" ? body.recipientUserId.trim() : "";
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 400) : "";

    if (!Number.isFinite(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه آگهی نامعتبر است." }, { status: 400 });
    }
    if (!recipientUserId || recipientUserId === user.id) {
      return NextResponse.json(
        { error: "لطفاً یک عضو معتبر از سامانه را انتخاب کنید." },
        { status: 400 }
      );
    }

    const [property, recipient] = await Promise.all([
      prisma.property.findUnique({
        where: { id: propertyId },
        select: {
          id: true,
          title: true,
          district: true,
          type: true,
          meters: true,
          bedrooms: true,
          totalPrice: true,
          deposit: true,
          rent: true,
          images: true,
          agentRole: true,
          agencyName: true,
          tags: true,
          userId: true,
          moderationStatus: true
        }
      }),
      prisma.user.findUnique({
        where: { id: recipientUserId },
        select: { id: true, fullName: true }
      })
    ]);

    if (!property) {
      return NextResponse.json({ error: "آگهی مورد نظر یافت نشد." }, { status: 404 });
    }
    const canShareUnapproved =
      user.role === "admin" || (Boolean(property.userId) && property.userId === user.id);
    if (property.moderationStatus && property.moderationStatus !== "approved" && !canShareUnapproved) {
      return NextResponse.json(
        { error: "این آگهی در حال حاضر در حالت انتشار عمومی قرار ندارد." },
        { status: 404 }
      );
    }
    if (!recipient) {
      return NextResponse.json({ error: "کاربر مقصد یافت نشد." }, { status: 404 });
    }

    const now = new Date();

    // 1. Find or create a ChatConversation between sender and recipient.
    // Respect @@unique([propertyId, buyerId]) by checking existing pairs first,
    // then preferring (propertyId, buyerId=recipient.id, ownerId=user.id) so one owner
    // can share the same property with unlimited different members!
    let conversationId: string | null = null;

    const existingSameProperty = await prisma.chatConversation.findFirst({
      where: {
        propertyId: property.id,
        OR: [
          { buyerId: recipient.id, ownerId: user.id },
          { buyerId: user.id, ownerId: recipient.id }
        ]
      },
      select: { id: true }
    });

    if (existingSameProperty?.id) {
      conversationId = existingSameProperty.id;
      await prisma.chatConversation.update({
        where: { id: conversationId },
        data: { updatedAt: now }
      });
    } else {
      const recipientSlot = await prisma.chatConversation.findFirst({
        where: { propertyId: property.id, buyerId: recipient.id },
        select: { id: true }
      });

      if (!recipientSlot) {
        const createdConv = await prisma.chatConversation.create({
          data: {
            propertyId: property.id,
            buyerId: recipient.id,
            ownerId: user.id
          },
          select: { id: true }
        });
        conversationId = createdConv.id;
      } else {
        const senderSlot = await prisma.chatConversation.findFirst({
          where: { propertyId: property.id, buyerId: user.id },
          select: { id: true }
        });
        if (!senderSlot) {
          const createdConv = await prisma.chatConversation.create({
            data: {
              propertyId: property.id,
              buyerId: user.id,
              ownerId: recipient.id
            },
            select: { id: true }
          });
          conversationId = createdConv.id;
        } else {
          const anyBetweenUsers = await prisma.chatConversation.findFirst({
            where: {
              OR: [
                { buyerId: user.id, ownerId: recipient.id },
                { buyerId: recipient.id, ownerId: user.id }
              ]
            },
            orderBy: { updatedAt: "desc" },
            select: { id: true }
          });
          if (anyBetweenUsers?.id) {
            conversationId = anyBetweenUsers.id;
            await prisma.chatConversation.update({
              where: { id: conversationId },
              data: { updatedAt: now }
            });
          }
        }
      }
    }

    // 2. Insert a rich property_card message into the chat conversation
    if (conversationId) {
      let parsedTags: string[] = [];
      try {
        parsedTags = property.tags ? JSON.parse(property.tags) : [];
      } catch {}
      const isBuyerDemand =
        property.agentRole === "متقاضی" ||
        property.agencyName === "درخواست متقاضی" ||
        parsedTags.includes("درخواست متقاضی");

      const dealLabel = isBuyerDemand
        ? "درخواست متقاضی"
        : property.type === "rent"
        ? "رهن و اجاره"
        : property.type === "barter"
        ? "تهاتر"
        : property.type === "partnership"
        ? "مشارکت در ساخت"
        : "فروش";

      let coverImage = isBuyerDemand ? "/buyer-request-search.jpg" : "/property-default-cover.svg";
      if (!isBuyerDemand && property.images) {
        try {
          const parsedImgs = JSON.parse(property.images);
          if (Array.isArray(parsedImgs)) {
            const valid = parsedImgs.find((x: unknown) => typeof x === "string" && x.trim().length > 0);
            if (valid) coverImage = valid.trim();
          }
        } catch {}
      }

      const priceLabel =
        property.type === "rent"
          ? `رهن: ${property.deposit || "توافقی"} / اجاره: ${property.rent || "توافقی"}`
          : property.totalPrice || "توافقی";

      const cardPayload = JSON.stringify({
        propertyId: property.id,
        title: property.title,
        district: property.district,
        meters: property.meters,
        bedrooms: property.bedrooms,
        dealLabel,
        priceLabel,
        coverImage,
        note: note || undefined
      });

      const messageBody = note
        ? `🏡 ${property.title} — ${note}`
        : `🏡 آگهی به اشتراک گذاشته‌شده: ${property.title}`;
      const propUrl = `/property/${property.id}`;

      await prisma.chatMessage.create({
        data: {
          conversationId,
          senderId: user.id,
          messageType: "property_card",
          body: messageBody,
          attachmentUrl: propUrl,
          attachmentName: cardPayload
        }
      });
    }

    // 3. Send a Notification to the recipient
    const notifTitle = "اشتراک‌گذاری آگهی جدید";
    const notifMessage = note
      ? `${user.fullName} آگهی «${property.title}» را با شما به اشتراک گذاشت: «${note.slice(0, 90)}»`
      : `${user.fullName} آگهی «${property.title}» (${property.district}) را با شما به اشتراک گذاشت.`;

    await prisma.notification.create({
      data: {
        userId: recipient.id,
        type: "property_share",
        title: notifTitle,
        message: notifMessage,
        propertyId: property.id
      }
    });

    return NextResponse.json({
      success: true,
      message: `آگهی با موفقیت برای «${recipient.fullName}» ارسال شد.`,
      conversationId
    });
  } catch (error) {
    console.error("POST /api/properties/share error:", error);
    return NextResponse.json(
      { error: "خطا در اشتراک‌گذاری آگهی با عضو سامانه" },
      { status: 500 }
    );
  }
}
