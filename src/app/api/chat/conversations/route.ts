import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  formatAllowedHoursLabel,
  isChatAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";

const ONLINE_THRESHOLD_MS = 90 * 1000; // Active within last 90 seconds = Online

function computeOnlineStatus(lastSeenAt: string | Date | null | undefined): {
  isOnline: boolean;
  lastSeenAt: string | null;
} {
  if (!lastSeenAt) return { isOnline: false, lastSeenAt: null };
  const d = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt;
  if (isNaN(d.getTime())) return { isOnline: false, lastSeenAt: null };
  return {
    isOnline: Date.now() - d.getTime() <= ONLINE_THRESHOLD_MS,
    lastSeenAt: d.toISOString()
  };
}

async function touchUserPresence(userId: string) {
  try {
    await prisma.$executeRaw`
      UPDATE User SET lastSeenAt = ${new Date().toISOString()} WHERE id = ${userId}
    `;
  } catch {}
}

/**
 * Ensures even seeded catalog listings (which might have userId = null) have a valid owner User
 * so members can test & use chat seamlessly on every property.
 */
async function resolveOrCreatePropertyOwner(prop: {
  id: number;
  userId: string | null;
  agencyId: string | null;
  agentName: string | null;
  agentPhone: string | null;
}): Promise<string> {
  if (prop.userId) return prop.userId;

  // 1. Try finding a user linked to the property's agency
  if (prop.agencyId) {
    const agencyUsers = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM User WHERE agencyId = ${prop.agencyId} LIMIT 1
    `;
    if (agencyUsers[0]?.id) {
      await prisma.$executeRaw`
        UPDATE Property SET userId = ${agencyUsers[0].id} WHERE id = ${prop.id}
      `;
      return agencyUsers[0].id;
    }
  }

  // 2. Find or create a dedicated consultant account for seeded catalog properties
  const cleanPhone = (prop.agentPhone || "").replace(/[^0-9۰-۹]/g, "").trim();
  const consultantContact = cleanPhone
    ? `agent_${prop.id}_${cleanPhone}@yekhoone.local`
    : `agent_property_${prop.id}@yekhoone.local`;

  const existing = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM User WHERE contact = ${consultantContact} LIMIT 1
  `;
  if (existing[0]?.id) {
    await prisma.$executeRaw`
      UPDATE Property SET userId = ${existing[0].id} WHERE id = ${prop.id}
    `;
    return existing[0].id;
  }

  const fullName = (prop.agentName || "مشاور اختصاصی یه خونه").trim();
  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts[0] || "مشاور";
  const lastName = nameParts.slice(1).join(" ") || "یه خونه";
  const newUserId = `usr_agent_${prop.id}_${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();

  await prisma.$executeRaw`
    INSERT INTO User (id, firstName, lastName, fullName, contact, phone, passwordHash, role, isVerified, createdAt, updatedAt)
    VALUES (${newUserId}, ${firstName}, ${lastName}, ${fullName}, ${consultantContact}, ${prop.agentPhone || null}, 'seeded_consultant', 'agent', 1, ${nowIso}, ${nowIso})
  `;

  await prisma.$executeRaw`
    UPDATE Property SET userId = ${newUserId} WHERE id = ${prop.id}
  `;

  return newUserId;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده گفتگوها، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    await touchUserPresence(user.id);

    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        propertyId: number;
        buyerId: string;
        ownerId: string;
        updatedAt: string;
        propTitle: string;
        propDistrict: string;
        propType: string;
        propImages: string | null;
        contactPreference: string | null;
        chatHoursAllDay: number | boolean | null;
        chatStartHour: number | null;
        chatEndHour: number | null;
        buyerFullName: string;
        buyerRole: string;
        buyerLastSeenAt: string | null;
        ownerFullName: string;
        ownerRole: string;
        ownerLastSeenAt: string | null;
      }>
    >`
      SELECT
        c.id,
        c.propertyId,
        c.buyerId,
        c.ownerId,
        c.updatedAt,
        p.title AS propTitle,
        p.district AS propDistrict,
        p.type AS propType,
        p.images AS propImages,
        p.contactPreference,
        p.chatHoursAllDay,
        p.chatStartHour,
        p.chatEndHour,
        b.fullName AS buyerFullName,
        b.role AS buyerRole,
        b.lastSeenAt AS buyerLastSeenAt,
        o.fullName AS ownerFullName,
        o.role AS ownerRole,
        o.lastSeenAt AS ownerLastSeenAt
      FROM ChatConversation c
      INNER JOIN Property p ON p.id = c.propertyId
      INNER JOIN User b ON b.id = c.buyerId
      INNER JOIN User o ON o.id = c.ownerId
      WHERE c.buyerId = ${user.id} OR c.ownerId = ${user.id}
      ORDER BY c.updatedAt DESC
    `;

    const formatted = await Promise.all(
      rows.map(async (r) => {
        const isOwner = r.ownerId === user.id;
        const otherPresence = computeOnlineStatus(
          isOwner ? r.buyerLastSeenAt : r.ownerLastSeenAt
        );

        const lastMsgs = isOwner
          ? await prisma.$queryRaw<
              Array<{
                id: string;
                body: string;
                senderId: string;
                isRead: number | boolean;
                createdAt: string;
              }>
            >`
              SELECT id, body, senderId, isRead, createdAt
              FROM ChatMessage
              WHERE conversationId = ${r.id}
                AND deletedForAll = 0
                AND deletedForOwner = 0
              ORDER BY createdAt DESC
              LIMIT 1
            `
          : await prisma.$queryRaw<
              Array<{
                id: string;
                body: string;
                senderId: string;
                isRead: number | boolean;
                createdAt: string;
              }>
            >`
              SELECT id, body, senderId, isRead, createdAt
              FROM ChatMessage
              WHERE conversationId = ${r.id}
                AND deletedForAll = 0
                AND deletedForBuyer = 0
              ORDER BY createdAt DESC
              LIMIT 1
            `;

        const unreadRows = isOwner
          ? await prisma.$queryRaw<Array<{ cnt: number }>>`
              SELECT COUNT(*) as cnt
              FROM ChatMessage
              WHERE conversationId = ${r.id}
                AND senderId != ${user.id}
                AND isRead = 0
                AND deletedForAll = 0
                AND deletedForOwner = 0
            `
          : await prisma.$queryRaw<Array<{ cnt: number }>>`
              SELECT COUNT(*) as cnt
              FROM ChatMessage
              WHERE conversationId = ${r.id}
                AND senderId != ${user.id}
                AND isRead = 0
                AND deletedForAll = 0
                AND deletedForBuyer = 0
            `;

        let coverImage = "/property-default-cover.svg";
        try {
          const imgs = r.propImages ? JSON.parse(r.propImages) : [];
          if (Array.isArray(imgs) && imgs.length > 0 && typeof imgs[0] === "string") {
            coverImage = imgs[0];
          }
        } catch {}

        const lastMessage = lastMsgs[0]
          ? {
              ...lastMsgs[0],
              isRead: Boolean(lastMsgs[0].isRead)
            }
          : null;

        return {
          id: r.id,
          propertyId: Number(r.propertyId),
          isOwner,
          property: {
            id: Number(r.propertyId),
            title: r.propTitle,
            district: r.propDistrict,
            type: r.propType,
            coverImage,
            contactPreference: normalizeContactPreference(r.contactPreference),
            chatHoursAllDay: r.chatHoursAllDay !== 0 && r.chatHoursAllDay !== false,
            chatStartHour: Number(r.chatStartHour ?? 9),
            chatEndHour: Number(r.chatEndHour ?? 22)
          },
          otherParty: {
            id: isOwner ? r.buyerId : r.ownerId,
            fullName: isOwner ? r.buyerFullName : r.ownerFullName,
            role: isOwner ? r.buyerRole : r.ownerRole,
            isOnline: otherPresence.isOnline,
            lastSeenAt: otherPresence.lastSeenAt
          },
          lastMessage,
          unreadCount: Number(unreadRows[0]?.cnt ?? 0),
          updatedAt: r.updatedAt
        };
      })
    );

    const totalUnread = formatted.reduce((acc, c) => acc + c.unreadCount, 0);

    return NextResponse.json({
      success: true,
      conversations: formatted,
      totalUnread
    });
  } catch (error) {
    console.error("GET /api/chat/conversations error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت لیست گفتگوها" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای شروع گفتگو، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    await touchUserPresence(user.id);

    const body = await request.json().catch(() => ({}));
    const propertyId = Number(body?.propertyId);
    if (!propertyId || isNaN(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه آگهی نامعتبر است." }, { status: 400 });
    }

    const propRows = await prisma.$queryRaw<
      Array<{
        id: number;
        title: string;
        district: string;
        userId: string | null;
        agencyId: string | null;
        agentName: string | null;
        agentPhone: string | null;
        contactPreference: string | null;
        chatHoursAllDay: number | boolean | null;
        chatStartHour: number | null;
        chatEndHour: number | null;
      }>
    >`
      SELECT
        id, title, district, userId, agencyId, agentName, agentPhone,
        contactPreference, chatHoursAllDay, chatStartHour, chatEndHour
      FROM Property
      WHERE id = ${propertyId}
      LIMIT 1
    `;

    const property = propRows[0];
    if (!property) {
      return NextResponse.json({ error: "آگهی مورد نظر یافت نشد." }, { status: 404 });
    }

    if (!isChatAllowedByPreference(property.contactPreference)) {
      return NextResponse.json(
        { error: "آگهی‌دهنده قابلیت چت را برای این آگهی غیرفعال کرده است." },
        { status: 403 }
      );
    }

    const ownerId = await resolveOrCreatePropertyOwner(property);

    if (ownerId === user.id) {
      return NextResponse.json(
        { error: "شما صاحب این آگهی هستید. برای مشاهده پیام‌های متقاضیان به تب «گفتگوها و چت» در پروفایل خود بروید." },
        { status: 400 }
      );
    }

    // Find or create ChatConversation
    const existingConv = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM ChatConversation
      WHERE propertyId = ${propertyId} AND buyerId = ${user.id}
      LIMIT 1
    `;

    let convId = existingConv[0]?.id;
    const nowIso = new Date().toISOString();

    if (!convId) {
      convId = `conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      await prisma.$executeRaw`
        INSERT INTO ChatConversation (id, propertyId, buyerId, ownerId, createdAt, updatedAt)
        VALUES (${convId}, ${propertyId}, ${user.id}, ${ownerId}, ${nowIso}, ${nowIso})
      `;
    }

    const ownerRows = await prisma.$queryRaw<
      Array<{ id: string; fullName: string; role: string; lastSeenAt: string | null }>
    >`
      SELECT id, fullName, role, lastSeenAt FROM User WHERE id = ${ownerId} LIMIT 1
    `;
    const owner = ownerRows[0];
    const ownerPresence = computeOnlineStatus(owner?.lastSeenAt);

    const chatAllDay = property.chatHoursAllDay !== 0 && property.chatHoursAllDay !== false;
    const chatStart = Number(property.chatStartHour ?? 9);
    const chatEnd = Number(property.chatEndHour ?? 22);
    const isWithinChatHours = isWithinAllowedHours(chatAllDay, chatStart, chatEnd);

    return NextResponse.json({
      success: true,
      conversation: {
        id: convId,
        propertyId: Number(property.id),
        propertyTitle: property.title,
        propertyDistrict: property.district,
        ownerName: owner?.fullName || property.agentName || "آگهی‌دهنده",
        ownerIsOnline: ownerPresence.isOnline,
        ownerLastSeenAt: ownerPresence.lastSeenAt,
        chatHoursAllDay: chatAllDay,
        chatStartHour: chatStart,
        chatEndHour: chatEnd,
        chatHoursLabel: formatAllowedHoursLabel(chatAllDay, chatStart, chatEnd),
        isWithinChatHours,
        // Chat is ALWAYS open for leaving messages even when offline/outside hours
        chatAllowedNow: true
      }
    });
  } catch (error) {
    console.error("POST /api/chat/conversations error:", error);
    return NextResponse.json(
      { error: "خطا در ایجاد یا بارگذاری گفتگو" },
      { status: 500 }
    );
  }
}
