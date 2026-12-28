import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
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
    await prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date() }
    });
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

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    await touchUserPresence(user.id);

    const { id } = await params;

    const conv = await prisma.chatConversation.findUnique({
      where: { id },
      select: {
        id: true,
        propertyId: true,
        buyerId: true,
        ownerId: true,
        property: {
          select: {
            title: true,
            district: true,
            contactPreference: true,
            chatHoursAllDay: true,
            chatStartHour: true,
            chatEndHour: true
          }
        },
        buyer: {
          select: { fullName: true, role: true, lastSeenAt: true }
        },
        owner: {
          select: { fullName: true, role: true, lastSeenAt: true }
        }
      }
    });

    if (!conv) {
      return NextResponse.json({ error: "گفتگو یافت نشد." }, { status: 404 });
    }

    if (conv.buyerId !== user.id && conv.ownerId !== user.id) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به گفتگو." }, { status: 403 });
    }

    // Mark incoming visible messages as read
    const isOwner = conv.ownerId === user.id;
    await prisma.chatMessage.updateMany({
      where: {
        conversationId: conv.id,
        senderId: { not: user.id },
        isRead: false,
        deletedForAll: false
      },
      data: { isRead: true }
    });

    const msgRows = await prisma.chatMessage.findMany({
      where: {
        conversationId: conv.id,
        deletedForAll: false,
        ...(isOwner ? { deletedForOwner: false } : { deletedForBuyer: false })
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        senderId: true,
        sender: { select: { fullName: true } },
        messageType: true,
        body: true,
        attachmentUrl: true,
        attachmentName: true,
        attachmentMime: true,
        attachmentSize: true,
        voiceDuration: true,
        locationLat: true,
        locationLng: true,
        locationLabel: true,
        editedAt: true,
        isRead: true,
        createdAt: true
      }
    });

    const otherUserId = isOwner ? conv.buyerId : conv.ownerId;
    const blockRows = await prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: user.id, blockedId: otherUserId },
          { blockerId: otherUserId, blockedId: user.id }
        ]
      },
      select: { blockerId: true, blockedId: true }
    });
    const isBlockedByMe = blockRows.some(
      (b) => b.blockerId === user.id && b.blockedId === otherUserId
    );
    const hasBlockedMe = blockRows.some(
      (b) => b.blockerId === otherUserId && b.blockedId === user.id
    );
    const otherPresence = computeOnlineStatus(
      isOwner ? conv.buyer.lastSeenAt : conv.owner.lastSeenAt
    );
    const otherIsTyping = !isBlockedByMe && !hasBlockedMe && isUserTyping(conv.id, otherUserId);
    const chatAllDay = conv.property.chatHoursAllDay !== false;
    const chatStart = Number(conv.property.chatStartHour ?? 9);
    const chatEnd = Number(conv.property.chatEndHour ?? 22);
    const isWithinChatHours = isWithinAllowedHours(chatAllDay, chatStart, chatEnd);
    const chatEnabled = isChatAllowedByPreference(conv.property.contactPreference);

    return NextResponse.json({
      success: true,
      conversation: {
        id: conv.id,
        propertyId: conv.propertyId,
        propertyTitle: conv.property.title,
        propertyDistrict: conv.property.district,
        isOwner,
        isBlockedByMe,
        hasBlockedMe,
        otherParty: {
          id: otherUserId,
          fullName: isOwner ? conv.buyer.fullName : conv.owner.fullName,
          role: isOwner ? conv.buyer.role : conv.owner.role,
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
        chatAllowedNow: (isOwner || chatEnabled) && !isBlockedByMe && !hasBlockedMe
      },
      messages: msgRows.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        senderName: m.sender.fullName,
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
        editedAt: m.editedAt ? m.editedAt.toISOString() : null,
        isRead: m.isRead,
        createdAt: m.createdAt.toISOString()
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

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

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

    const conv = await prisma.chatConversation.findUnique({
      where: { id },
      select: {
        id: true,
        propertyId: true,
        buyerId: true,
        ownerId: true,
        property: {
          select: { title: true, contactPreference: true }
        }
      }
    });

    if (!conv) {
      return NextResponse.json({ error: "گفتگو یافت نشد." }, { status: 404 });
    }

    if (conv.buyerId !== user.id && conv.ownerId !== user.id) {
      return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
    }

    const isOwner = conv.ownerId === user.id;

    if (!isOwner && !isChatAllowedByPreference(conv.property.contactPreference)) {
      return NextResponse.json(
        { error: "چت برای این آگهی توسط آگهی‌دهنده غیرفعال شده است." },
        { status: 403 }
      );
    }

    const recipientId = isOwner ? conv.buyerId : conv.ownerId;
    const blockRows = await prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: user.id, blockedId: recipientId },
          { blockerId: recipientId, blockedId: user.id }
        ]
      },
      select: { blockerId: true, blockedId: true }
    });
    if (blockRows.some((b) => b.blockerId === user.id && b.blockedId === recipientId)) {
      return NextResponse.json(
        { error: "شما این کاربر را مسدود کرده‌اید. برای ارسال پیام ابتدا او را از حالت مسدود خارج کنید." },
        { status: 403 }
      );
    }
    if (blockRows.some((b) => b.blockerId === recipientId && b.blockedId === user.id)) {
      return NextResponse.json(
        { error: "امکان ارسال پیام در این گفتگو وجود ندارد." },
        { status: 403 }
      );
    }

    const createdMsg = await prisma.chatMessage.create({
      data: {
        conversationId: conv.id,
        senderId: user.id,
        messageType,
        body: bodyText,
        attachmentUrl,
        attachmentName,
        attachmentMime,
        attachmentSize,
        voiceDuration,
        locationLat,
        locationLng,
        locationLabel
      }
    });

    await prisma.chatConversation.update({
      where: { id: conv.id },
      data: {
        updatedAt: createdMsg.createdAt,
        deletedForBuyer: false,
        deletedForOwner: false
      }
    });

    setUserTyping(conv.id, user.id, false);

    // Notify recipient via NotificationBell
    try {
      const preview = bodyText.length > 60 ? `${bodyText.slice(0, 60)}...` : bodyText;
      const ntfTitle = isOwner
        ? `پاسخ جدید از ${user.fullName}`
        : `پیام جدید از ${user.fullName}`;
      const ntfMessage = `درباره آگهی «${conv.property.title}»: ${preview}`;
      await prisma.notification.create({
        data: {
          userId: recipientId,
          type: "chat",
          title: ntfTitle,
          message: ntfMessage,
          propertyId: conv.propertyId
        }
      });
      void sendMobilePushNotification(recipientId, {
        title: ntfTitle,
        body: preview,
        data: {
          type: "chat",
          conversationId: conv.id,
          propertyId: conv.propertyId,
          senderName: user.fullName,
        },
      });
    } catch (notifErr) {
      console.warn("Non-fatal chat notification error:", notifErr);
    }

    return NextResponse.json({
      success: true,
      message: {
        id: createdMsg.id,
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
        createdAt: createdMsg.createdAt.toISOString()
      }
    });
  } catch (error) {
    console.error("POST /api/chat/conversations/[id]/messages error:", error);
    return NextResponse.json({ error: "خطا در ارسال پیام" }, { status: 500 });
  }
}
