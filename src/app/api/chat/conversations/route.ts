import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordApiTelemetry } from "@/lib/telemetry/telemetryStore";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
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
    await prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date() }
    });
  } catch {}
}

/**
 * Resolves a real authenticated owner User for a property without fabricating synthetic accounts (SEC-MED-06).
 */
async function resolvePropertyOwner(prop: {
  id: number;
  userId: string | null;
  agencyId: string | null;
}): Promise<string | null> {
  if (prop.userId) return prop.userId;

  // Fallback to a real agency manager or member explicitly linked to the property's agency
  if (prop.agencyId) {
    const agencyUsers = await prisma.user.findMany({
      where: { agencyId: prop.agencyId },
      orderBy: { createdAt: "asc" },
      select: { id: true, role: true }
    });
    const manager = agencyUsers.find((u) => u.role === "agency") || agencyUsers[0];
    if (manager?.id) {
      return manager.id;
    }
  }

  return null;
}

export async function GET() {
  const reqStart = performance.now();
  let statusCode = 200;
  try {
    const user = await getCurrentUser();
    if (!user) {
      statusCode = 401;
      return NextResponse.json(
        { error: "برای مشاهده گفتگوها، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    await touchUserPresence(user.id);

    const [rows, blockRows] = await Promise.all([
      prisma.chatConversation.findMany({
        where: {
          OR: [
            { buyerId: user.id, deletedForBuyer: false },
            { ownerId: user.id, deletedForOwner: false }
          ]
        },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          propertyId: true,
          buyerId: true,
          ownerId: true,
          updatedAt: true,
          property: {
            select: {
              title: true,
              district: true,
              type: true,
              images: true,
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
      }),
      prisma.userBlock.findMany({
        where: {
          OR: [{ blockerId: user.id }, { blockedId: user.id }]
        },
        select: { blockerId: true, blockedId: true }
      })
    ]);

    const blockedByMeSet = new Set<string>();
    const blockedMeSet = new Set<string>();
    for (const b of blockRows) {
      if (b.blockerId === user.id) blockedByMeSet.add(b.blockedId);
      if (b.blockedId === user.id) blockedMeSet.add(b.blockerId);
    }

    const formatted = await Promise.all(
      rows.map(async (r) => {
        const isOwner = r.ownerId === user.id;
        const otherUserId = isOwner ? r.buyerId : r.ownerId;
        const otherPresence = computeOnlineStatus(
          isOwner ? r.buyer.lastSeenAt : r.owner.lastSeenAt
        );
        const visibilityFilter = isOwner
          ? { deletedForOwner: false }
          : { deletedForBuyer: false };

        const [lastMsgRow, unreadCount] = await Promise.all([
          prisma.chatMessage.findFirst({
            where: {
              conversationId: r.id,
              deletedForAll: false,
              ...visibilityFilter
            },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              body: true,
              senderId: true,
              isRead: true,
              createdAt: true
            }
          }),
          prisma.chatMessage.count({
            where: {
              conversationId: r.id,
              senderId: { not: user.id },
              isRead: false,
              deletedForAll: false,
              ...visibilityFilter
            }
          })
        ]);

        let coverImage = "/property-default-cover.svg";
        try {
          const imgs = r.property.images ? JSON.parse(r.property.images) : [];
          if (Array.isArray(imgs) && imgs.length > 0 && typeof imgs[0] === "string") {
            coverImage = imgs[0];
          }
        } catch {}

        const lastMessage = lastMsgRow
          ? {
              id: lastMsgRow.id,
              body: lastMsgRow.body,
              senderId: lastMsgRow.senderId,
              isRead: lastMsgRow.isRead,
              createdAt: lastMsgRow.createdAt.toISOString()
            }
          : null;

        return {
          id: r.id,
          propertyId: r.propertyId,
          isOwner,
          property: {
            id: r.propertyId,
            title: r.property.title,
            district: r.property.district,
            type: r.property.type,
            coverImage,
            contactPreference: normalizeContactPreference(r.property.contactPreference),
            chatHoursAllDay: r.property.chatHoursAllDay !== false,
            chatStartHour: Number(r.property.chatStartHour ?? 9),
            chatEndHour: Number(r.property.chatEndHour ?? 22)
          },
          otherParty: {
            id: otherUserId,
            fullName: isOwner ? r.buyer.fullName : r.owner.fullName,
            role: isOwner ? r.buyer.role : r.owner.role,
            isOnline: otherPresence.isOnline,
            lastSeenAt: otherPresence.lastSeenAt
          },
          isBlockedByMe: blockedByMeSet.has(otherUserId),
          hasBlockedMe: blockedMeSet.has(otherUserId),
          lastMessage,
          unreadCount,
          updatedAt: r.updatedAt.toISOString()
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
    statusCode = 500;
    console.error("GET /api/chat/conversations error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت لیست گفتگوها" },
      { status: 500 }
    );
  } finally {
    recordApiTelemetry({
      domain: "chat_notifications",
      route: "/api/chat/conversations",
      durationMs: performance.now() - reqStart,
      statusCode,
    });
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

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const convRate = checkRateLimit(`chat-conv:${user.id}`, 20, 15 * 60 * 1000);
    if (!convRate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های شروع گفتگوی جدید به سقف مجاز رسیده است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(convRate.resetMs / 1000)) } }
      );
    }

    await touchUserPresence(user.id);

    const body = await request.json().catch(() => ({}));
    const propertyId = Number(body?.propertyId);
    if (!propertyId || isNaN(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه آگهی نامعتبر است." }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        title: true,
        district: true,
        userId: true,
        agencyId: true,
        agentName: true,
        agentPhone: true,
        moderationStatus: true,
        contactPreference: true,
        chatHoursAllDay: true,
        chatStartHour: true,
        chatEndHour: true
      }
    });

    if (!property || (property.moderationStatus !== "approved" && user.role !== "admin")) {
      return NextResponse.json({ error: "آگهی مورد نظر یافت نشد یا در حالت انتشار عمومی نیست." }, { status: 404 });
    }

    if (!isChatAllowedByPreference(property.contactPreference)) {
      return NextResponse.json(
        { error: "آگهی‌دهنده قابلیت چت را برای این آگهی غیرفعال کرده است." },
        { status: 403 }
      );
    }

    const ownerId = await resolvePropertyOwner(property);
    if (!ownerId) {
      return NextResponse.json(
        { error: "برای این آگهی هنوز حساب کاربری پاسخگو در سامانه ثبت نشده است." },
        { status: 400 }
      );
    }

    if (ownerId === user.id) {
      return NextResponse.json(
        { error: "شما صاحب این آگهی هستید. برای مشاهده پیام‌های متقاضیان به تب «گفتگوها و چت» در پروفایل خود بروید." },
        { status: 400 }
      );
    }

    const blockRows = await prisma.userBlock.findMany({
      where: {
        OR: [
          { blockerId: user.id, blockedId: ownerId },
          { blockerId: ownerId, blockedId: user.id }
        ]
      },
      select: { blockerId: true, blockedId: true }
    });
    if (blockRows.some((b) => b.blockerId === user.id && b.blockedId === ownerId)) {
      return NextResponse.json(
        { error: "شما این کاربر را مسدود کرده‌اید. برای شروع گفتگو ابتدا مسدودیت او را بردارید." },
        { status: 403 }
      );
    }
    if (blockRows.some((b) => b.blockerId === ownerId && b.blockedId === user.id)) {
      return NextResponse.json(
        { error: "امکان شروع گفتگو با این کاربر وجود ندارد." },
        { status: 403 }
      );
    }

    // Find or create ChatConversation
    const existingConv = await prisma.chatConversation.findFirst({
      where: { propertyId, buyerId: user.id },
      select: { id: true }
    });

    let convId = existingConv?.id;
    const now = new Date();

    if (!convId) {
      const createdConv = await prisma.chatConversation.create({
        data: {
          propertyId,
          buyerId: user.id,
          ownerId,
          deletedForBuyer: false,
          deletedForOwner: false
        },
        select: { id: true }
      });
      convId = createdConv.id;
    } else {
      await prisma.chatConversation.update({
        where: { id: convId },
        data: { deletedForBuyer: false, updatedAt: now }
      });
    }

    const owner = await prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true, fullName: true, role: true, lastSeenAt: true }
    });
    const ownerPresence = computeOnlineStatus(owner?.lastSeenAt);

    const chatAllDay = property.chatHoursAllDay !== false;
    const chatStart = Number(property.chatStartHour ?? 9);
    const chatEnd = Number(property.chatEndHour ?? 22);
    const isWithinChatHours = isWithinAllowedHours(chatAllDay, chatStart, chatEnd);

    return NextResponse.json({
      success: true,
      conversation: {
        id: convId,
        propertyId: property.id,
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

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای حذف گفتگوها، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const body = await request.json().catch(() => ({}));
    const deleteAll = body?.all === true;
    const rawIds = Array.isArray(body?.ids) ? body.ids : [];
    const targetIds = Array.from(
      new Set(
        rawIds
          .filter((x: unknown): x is string => typeof x === "string")
          .map((s: string) => s.trim())
          .filter(Boolean)
      )
    ).slice(0, 200);

    if (!deleteAll && targetIds.length === 0) {
      return NextResponse.json(
        { error: "هیچ گفتگویی برای حذف انتخاب نشده است." },
        { status: 400 }
      );
    }

    const userConvs = await prisma.chatConversation.findMany({
      where: {
        OR: [
          { buyerId: user.id, deletedForBuyer: false },
          { ownerId: user.id, deletedForOwner: false }
        ]
      },
      select: { id: true, buyerId: true, ownerId: true }
    });

    const idSet = new Set(targetIds);
    const matching = deleteAll
      ? userConvs
      : userConvs.filter((c) => idSet.has(c.id));

    let deletedCount = 0;
    for (const conv of matching) {
      const isOwner = conv.ownerId === user.id;
      const isBuyer = conv.buyerId === user.id;

      if (isOwner) {
        await prisma.chatConversation.update({
          where: { id: conv.id },
          data: { deletedForOwner: true }
        });
        await prisma.chatMessage.updateMany({
          where: { conversationId: conv.id },
          data: { deletedForOwner: true }
        });
      }

      if (isBuyer) {
        await prisma.chatConversation.update({
          where: { id: conv.id },
          data: { deletedForBuyer: true }
        });
        await prisma.chatMessage.updateMany({
          where: { conversationId: conv.id },
          data: { deletedForBuyer: true }
        });
      }

      await prisma.chatMessage.updateMany({
        where: {
          conversationId: conv.id,
          senderId: { not: user.id },
          isRead: false
        },
        data: { isRead: true }
      });

      await prisma.chatConversation.deleteMany({
        where: {
          id: conv.id,
          deletedForBuyer: true,
          deletedForOwner: true
        }
      });

      deletedCount += 1;
    }

    return NextResponse.json({ success: true, deletedCount });
  } catch (error) {
    console.error("DELETE /api/chat/conversations error:", error);
    return NextResponse.json(
      { error: "خطا در حذف گفتگوها" },
      { status: 500 }
    );
  }
}
