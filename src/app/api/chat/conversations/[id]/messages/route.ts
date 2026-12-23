import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import {
  formatAllowedHoursLabel,
  isChatAllowedByPreference,
  isWithinAllowedHours
} from "@/lib/contactSchedule";
import { isUserTyping, setUserTyping } from "@/lib/chatTypingStore";
import { sendMobilePushNotification } from "@/lib/mobilePush";

const ONLINE_THRESHOLD_MS = 90 * 1000;
const ALLOWED_MESSAGE_TYPES = new Set(["text", "image", "document", "voice", "location"]);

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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده پیام‌ها، لطفاً وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    await touchUserPresence(user.id);

    const { id } = await params;

    const convRows = await prisma.$queryRaw<
      Array<{
        id: string;
        propertyId: number;
        buyerId: string;
        ownerId: string;
        propTitle: string;
        propDistrict: string;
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
        p.title AS propTitle,
        p.district AS propDistrict,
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
      WHERE c.id = ${id}
      LIMIT 1
    `;

    const conv = convRows[0];
    if (!conv) {
      return NextResponse.json({ error: "گفتگو یافت نشد." }, { status: 404 });
    }

    if (conv.buyerId !== user.id && conv.ownerId !== user.id) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به گفتگو." }, { status: 403 });
    }

    // Mark incoming visible messages as read
    const isOwner = conv.ownerId === user.id;
    await prisma.$executeRaw`
      UPDATE ChatMessage
      SET isRead = 1
      WHERE conversationId = ${conv.id}
        AND senderId != ${user.id}
        AND isRead = 0
        AND deletedForAll = 0
    `;

    const msgRows = await prisma.$queryRaw<
      Array<{
        id: string;
        senderId: string;
        senderName: string;
        messageType: string | null;
        body: string;
        attachmentUrl: string | null;
        attachmentName: string | null;
        attachmentMime: string | null;
        attachmentSize: number | null;
        voiceDuration: number | null;
        locationLat: number | null;
        locationLng: number | null;
        locationLabel: string | null;
        editedAt: string | null;
        deletedForBuyer: number | boolean;
        deletedForOwner: number | boolean;
        deletedForAll: number | boolean;
        isRead: number | boolean;
        createdAt: string;
      }>
    >`
      SELECT
        m.id,
        m.senderId,
        u.fullName AS senderName,
        m.messageType,
        m.body,
        m.attachmentUrl,
        m.attachmentName,
        m.attachmentMime,
        m.attachmentSize,
        m.voiceDuration,
        m.locationLat,
        m.locationLng,
        m.locationLabel,
        m.editedAt,
        m.deletedForBuyer,
        m.deletedForOwner,
        m.deletedForAll,
        m.isRead,
        m.createdAt
      FROM ChatMessage m
      INNER JOIN User u ON u.id = m.senderId
      WHERE m.conversationId = ${conv.id}
        AND m.deletedForAll = 0
      ORDER BY m.createdAt ASC
    `;

    const visibleMsgRows = msgRows.filter((m) =>
      isOwner ? !Boolean(m.deletedForOwner) : !Boolean(m.deletedForBuyer)
    );

    const otherUserId = isOwner ? conv.buyerId : conv.ownerId;
    const otherPresence = computeOnlineStatus(
      isOwner ? conv.buyerLastSeenAt : conv.ownerLastSeenAt
    );
    const otherIsTyping = isUserTyping(conv.id, otherUserId);
    const chatAllDay = conv.chatHoursAllDay !== 0 && conv.chatHoursAllDay !== false;
    const chatStart = Number(conv.chatStartHour ?? 9);
    const chatEnd = Number(conv.chatEndHour ?? 22);
    const isWithinChatHours = isWithinAllowedHours(chatAllDay, chatStart, chatEnd);
    const chatEnabled = isChatAllowedByPreference(conv.contactPreference);

    return NextResponse.json({
      success: true,
      conversation: {
        id: conv.id,
        propertyId: Number(conv.propertyId),
        propertyTitle: conv.propTitle,
        propertyDistrict: conv.propDistrict,
        isOwner,
        otherParty: {
          id: otherUserId,
          fullName: isOwner ? conv.buyerFullName : conv.ownerFullName,
          role: isOwner ? conv.buyerRole : conv.ownerRole,
          isOnline: otherPresence.isOnline || otherIsTyping,
          isTyping: otherIsTyping,
          lastSeenAt: otherPresence.lastSeenAt
        },
        chatHoursAllDay: chatAllDay,
        chatStartHour: chatStart,
        chatEndHour: chatEnd,
        chatHoursLabel: formatAllowedHoursLabel(chatAllDay, chatStart, chatEnd),
        isWithinChatHours,
        chatEnabled,
        chatAllowedNow: isOwner || chatEnabled
      },
      messages: visibleMsgRows.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        senderName: m.senderName,
        isMine: m.senderId === user.id,
        messageType: m.messageType || "text",
        body: m.body,
        attachmentUrl: m.attachmentUrl || null,
        attachmentName: m.attachmentName || null,
        attachmentMime: m.attachmentMime || null,
        attachmentSize: m.attachmentSize !== null ? Number(m.attachmentSize) : null,
        voiceDuration: m.voiceDuration !== null ? Number(m.voiceDuration) : null,
        locationLat: m.locationLat !== null ? Number(m.locationLat) : null,
        locationLng: m.locationLng !== null ? Number(m.locationLng) : null,
        locationLabel: m.locationLabel || null,
        editedAt: m.editedAt || null,
        isRead: Boolean(m.isRead),
        createdAt: m.createdAt
      }))
    });
  } catch (error) {
    console.error("GET /api/chat/conversations/[id]/messages error:", error);
    return NextResponse.json({ error: "خطا در دریافت پیام‌ها" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ارسال پیام، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const msgRate = checkRateLimit(`chat-msg:${user.id}`, 60, 60 * 1000);
    if (!msgRate.success) {
      return NextResponse.json(
        { error: "سرعت ارسال پیام بیش از حد مجاز است. لطفاً چند لحظه صبر کنید." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(msgRate.resetMs / 1000)) } }
      );
    }

    await touchUserPresence(user.id);

    const { id } = await params;
    const reqBody = await request.json().catch(() => ({}));
    const rawType = typeof reqBody?.messageType === "string" ? reqBody.messageType : "text";
    const messageType = ALLOWED_MESSAGE_TYPES.has(rawType) ? rawType : "text";
    const rawText = typeof reqBody?.body === "string" ? reqBody.body.trim() : "";

    // Only accept internal verified chat attachments (blocks arbitrary external tracking/phishing URLs)
    const rawAttachmentUrl = typeof reqBody?.attachmentUrl === "string" ? reqBody.attachmentUrl.trim() : "";
    const attachmentUrl =
      rawAttachmentUrl &&
      !rawAttachmentUrl.includes("..") &&
      (rawAttachmentUrl.startsWith("/api/chat/files/") ||
        rawAttachmentUrl.startsWith("/uploads/chat/"))
        ? rawAttachmentUrl
        : null;
    const attachmentName =
      typeof reqBody?.attachmentName === "string" ? reqBody.attachmentName.trim().slice(0, 200) : null;
    const attachmentMime =
      typeof reqBody?.attachmentMime === "string" ? reqBody.attachmentMime.trim().slice(0, 120) : null;
    const attachmentSize =
      typeof reqBody?.attachmentSize === "number" && Number.isFinite(reqBody.attachmentSize)
        ? Math.max(0, Math.round(reqBody.attachmentSize))
        : null;
    const voiceDuration =
      typeof reqBody?.voiceDuration === "number" && Number.isFinite(reqBody.voiceDuration)
        ? Math.max(0, Math.round(reqBody.voiceDuration))
        : null;
    const locationLat =
      typeof reqBody?.locationLat === "number" &&
      Number.isFinite(reqBody.locationLat) &&
      reqBody.locationLat >= -90 &&
      reqBody.locationLat <= 90
        ? reqBody.locationLat
        : null;
    const locationLng =
      typeof reqBody?.locationLng === "number" &&
      Number.isFinite(reqBody.locationLng) &&
      reqBody.locationLng >= -180 &&
      reqBody.locationLng <= 180
        ? reqBody.locationLng
        : null;
    const locationLabel =
      typeof reqBody?.locationLabel === "string" ? reqBody.locationLabel.trim().slice(0, 200) : null;

    if (messageType === "text" && !rawText) {
      return NextResponse.json({ error: "متن پیام نمی‌تواند خالی باشد." }, { status: 400 });
    }
    if ((messageType === "image" || messageType === "document" || messageType === "voice") && !attachmentUrl) {
      return NextResponse.json({ error: "آدرس فایل پیوست معتبر نیست." }, { status: 400 });
    }
    if (messageType === "location" && (locationLat === null || locationLng === null)) {
      return NextResponse.json({ error: "مختصات موقعیت مکانی معتبر نیست." }, { status: 400 });
    }
    if (rawText.length > 2000) {
      return NextResponse.json({ error: "حداکثر طول هر پیام ۲۰۰۰ کاراکتر است." }, { status: 400 });
    }

    // Derive clean fallback body label for sidebar & notification preview
    const bodyText =
      rawText ||
      (messageType === "image"
        ? "📷 تصویر"
        : messageType === "voice"
        ? "🎤 پیام صوتی"
        : messageType === "location"
        ? `📍 ${locationLabel || "موقعیت مکانی"}`
        : `📎 ${attachmentName || "فایل پیوست"}`);

    const convRows = await prisma.$queryRaw<
      Array<{
        id: string;
        propertyId: number;
        buyerId: string;
        ownerId: string;
        propTitle: string;
        contactPreference: string | null;
      }>
    >`
      SELECT
        c.id,
        c.propertyId,
        c.buyerId,
        c.ownerId,
        p.title AS propTitle,
        p.contactPreference
      FROM ChatConversation c
      INNER JOIN Property p ON p.id = c.propertyId
      WHERE c.id = ${id}
      LIMIT 1
    `;

    const conv = convRows[0];
    if (!conv) {
      return NextResponse.json({ error: "گفتگو یافت نشد." }, { status: 404 });
    }

    if (conv.buyerId !== user.id && conv.ownerId !== user.id) {
      return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
    }

    const isOwner = conv.ownerId === user.id;

    if (!isOwner && !isChatAllowedByPreference(conv.contactPreference)) {
      return NextResponse.json(
        { error: "چت برای این آگهی توسط آگهی‌دهنده غیرفعال شده است." },
        { status: 403 }
      );
    }

    const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const nowIso = new Date().toISOString();

    await prisma.$executeRaw`
      INSERT INTO ChatMessage (
        id, conversationId, senderId, messageType, body,
        attachmentUrl, attachmentName, attachmentMime, attachmentSize,
        voiceDuration, locationLat, locationLng, locationLabel,
        isRead, createdAt
      )
      VALUES (
        ${msgId}, ${conv.id}, ${user.id}, ${messageType}, ${bodyText},
        ${attachmentUrl}, ${attachmentName}, ${attachmentMime}, ${attachmentSize},
        ${voiceDuration}, ${locationLat}, ${locationLng}, ${locationLabel},
        0, ${nowIso}
      )
    `;

    await prisma.$executeRaw`
      UPDATE ChatConversation
      SET updatedAt = ${nowIso}, deletedForBuyer = 0, deletedForOwner = 0
      WHERE id = ${conv.id}
    `;

    setUserTyping(conv.id, user.id, false);

    // Notify recipient via NotificationBell
    const recipientId = isOwner ? conv.buyerId : conv.ownerId;
    try {
      const ntfId = `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      const preview = bodyText.length > 60 ? `${bodyText.slice(0, 60)}...` : bodyText;
      const ntfTitle = isOwner
        ? `پاسخ جدید از ${user.fullName}`
        : `پیام جدید از ${user.fullName}`;
      const ntfMessage = `درباره آگهی «${conv.propTitle}»: ${preview}`;
      await prisma.$executeRaw`
        INSERT INTO Notification (id, userId, type, title, message, propertyId, isRead, createdAt)
        VALUES (${ntfId}, ${recipientId}, 'chat', ${ntfTitle}, ${ntfMessage}, ${Number(conv.propertyId)}, 0, ${nowIso})
      `;
      void sendMobilePushNotification(recipientId, {
        title: ntfTitle,
        body: preview,
        data: {
          type: "chat",
          conversationId: conv.id,
          propertyId: Number(conv.propertyId),
          senderName: user.fullName,
        },
      });
    } catch (notifErr) {
      console.warn("Non-fatal chat notification error:", notifErr);
    }

    return NextResponse.json({
      success: true,
      message: {
        id: msgId,
        senderId: user.id,
        senderName: user.fullName,
        isMine: true,
        messageType,
        body: bodyText,
        attachmentUrl,
        attachmentName,
        attachmentMime,
        attachmentSize,
        voiceDuration,
        locationLat,
        locationLng,
        locationLabel,
        isRead: false,
        createdAt: nowIso
      }
    });
  } catch (error) {
    console.error("POST /api/chat/conversations/[id]/messages error:", error);
    return NextResponse.json({ error: "خطا در ارسال پیام" }, { status: 500 });
  }
}
