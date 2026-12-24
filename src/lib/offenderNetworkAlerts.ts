import prisma from "./prisma";
import { recordAuditLog } from "./admin";
import { sendMobilePushNotification } from "./mobilePush";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function buildAgencyNeutralNotice(agentName: string): { title: string; message: string } {
  return {
    title: "اطلاعیه امنیتی درباره یکی از همکاران مجموعه",
    message: `همکار منتسب به مجموعه شما (${agentName}) به دلیل نقض قوانین سامانه یه‌خونه مسدود شده است. لطفاً وضعیت همکاری و فایل‌های مرتبط با این مشاور را در پنل بررسی فرمایید.`
  };
}

export function buildContactNeutralNotice(userName: string): { title: string; message: string } {
  return {
    title: "هشدار امنیتی درباره یکی از مخاطبین اخیر",
    message: `حساب کاربری «${userName}» که طی ۷ روز اخیر با آن در ارتباط بوده‌اید، به دلیل نقض قوانین سامانه یه‌خونه مسدود شده است. لطفاً از پرداخت هرگونه وجه، ارسال مدارک یا ادامه معامله با این حساب خودداری کنید.`
  };
}

export interface NetworkAlertResult {
  notifiedAgencyManagers: number;
  notifiedRecentContacts: number;
  suspendedOtherListings: number;
}

/**
 * Pure recipient deduplication helper (exported for unit tests).
 * Excludes selfId and ensures agency managers aren't double-notified as generic contacts.
 */
export function partitionAlertRecipients(params: {
  offenderUserId: string;
  agencyManagerIds: string[];
  recentContactIds: string[];
  adminIds: string[];
}): { agencyRecipients: string[]; contactRecipients: string[] } {
  const excluded = new Set([params.offenderUserId, ...params.adminIds]);
  const agencySet = new Set<string>();

  for (const id of params.agencyManagerIds) {
    if (id && !excluded.has(id)) {
      agencySet.add(id);
    }
  }

  const contactSet = new Set<string>();
  for (const id of params.recentContactIds) {
    if (id && !excluded.has(id) && !agencySet.has(id)) {
      contactSet.add(id);
    }
  }

  return {
    agencyRecipients: Array.from(agencySet),
    contactRecipients: Array.from(contactSet)
  };
}

/**
 * Sends neutral IN-SYSTEM notifications (+ optional mobile push) to:
 * 1. Agency managers if the banned offender was affiliated with an agency.
 * 2. All buyers, sellers, developers, and agents who interacted with the offender
 *    via ChatConversation or NeshasstSession in the past 7 days.
 *
 * Strictly NEVER discloses the specific violation type or evidence details (privacy + anti-defamation).
 * Strictly NO SMS sent to agency or contacts (in-system only per product policy).
 */
export async function notifyOffenderNetwork(params: {
  offenderUserId: string;
  offenderFullName: string;
  adminActor: { id: string; fullName: string; role: string };
  excludePropertyId?: number | null;
  suspendOtherListings?: boolean;
}): Promise<NetworkAlertResult> {
  const result: NetworkAlertResult = {
    notifiedAgencyManagers: 0,
    notifiedRecentContacts: 0,
    suspendedOtherListings: 0
  };

  try {
    const sevenDaysAgo = new Date(Date.now() - SEVEN_DAYS_MS);

    const offender = await prisma.user.findUnique({
      where: { id: params.offenderUserId },
      select: {
        id: true,
        fullName: true,
        agencyId: true,
        agentProfile: { select: { agencyId: true } }
      }
    });

    if (!offender) return result;
    const displayName = params.offenderFullName || offender.fullName || "کاربر";

    // 1. Temporarily suspend other active listings owned by this offender (if opted in)
    if (params.suspendOtherListings) {
      const suspendWhere: Record<string, unknown> = {
        userId: offender.id,
        moderationStatus: { in: ["approved", "pending"] }
      };
      if (params.excludePropertyId) {
        suspendWhere.id = { not: params.excludePropertyId };
      }
      const updated = await prisma.property.updateMany({
        where: suspendWhere,
        data: {
          moderationStatus: "suspended",
          moderationComment: "به دلیل مسدودیت موقت حساب کاربری ثبت‌کننده، این آگهی نیز تا بررسی نهایی تعلیق شده است."
        }
      });
      result.suspendedOtherListings = updated.count;
    }

    // 2. Find agency managers (if affiliated via User.agencyId or AgentProfile.agencyId)
    const agencyIds = Array.from(
      new Set([offender.agencyId, offender.agentProfile?.agencyId].filter((id): id is string => Boolean(id)))
    );

    const [agencyManagers, recentConversations, recentSessions, admins] = await Promise.all([
      agencyIds.length > 0
        ? prisma.user.findMany({
            where: {
              role: "agency",
              agencyId: { in: agencyIds },
              id: { not: offender.id }
            },
            select: { id: true }
          })
        : Promise.resolve([]),
      prisma.chatConversation.findMany({
        where: {
          updatedAt: { gte: sevenDaysAgo },
          OR: [{ buyerId: offender.id }, { ownerId: offender.id }]
        },
        select: { buyerId: true, ownerId: true }
      }),
      prisma.neshasstSession.findMany({
        where: {
          createdAt: { gte: sevenDaysAgo },
          OR: [{ buyerId: offender.id }, { sellerId: offender.id }]
        },
        select: { buyerId: true, sellerId: true }
      }),
      prisma.user.findMany({
        where: { role: "admin" },
        select: { id: true }
      })
    ]);

    const recentContactIds: string[] = [];
    for (const c of recentConversations) {
      if (c.buyerId !== offender.id) recentContactIds.push(c.buyerId);
      if (c.ownerId !== offender.id) recentContactIds.push(c.ownerId);
    }
    for (const s of recentSessions) {
      if (s.buyerId && s.buyerId !== offender.id) recentContactIds.push(s.buyerId);
      if (s.sellerId && s.sellerId !== offender.id) recentContactIds.push(s.sellerId);
    }

    const { agencyRecipients, contactRecipients } = partitionAlertRecipients({
      offenderUserId: offender.id,
      agencyManagerIds: agencyManagers.map((m) => m.id),
      recentContactIds,
      adminIds: admins.map((a) => a.id)
    });

    const agencyNotice = buildAgencyNeutralNotice(displayName);
    const contactNotice = buildContactNeutralNotice(displayName);

    const notificationsToCreate = [
      ...agencyRecipients.map((userId) => ({
        userId,
        type: "system",
        title: agencyNotice.title,
        message: agencyNotice.message
      })),
      ...contactRecipients.map((userId) => ({
        userId,
        type: "system",
        title: contactNotice.title,
        message: contactNotice.message
      }))
    ];

    if (notificationsToCreate.length > 0) {
      await prisma.notification.createMany({ data: notificationsToCreate });
    }

    // Best-effort in-system mobile push (no SMS!)
    for (const userId of agencyRecipients) {
      void sendMobilePushNotification(userId, {
        title: agencyNotice.title,
        body: agencyNotice.message,
        data: { type: "security_notice" }
      });
    }
    for (const userId of contactRecipients) {
      void sendMobilePushNotification(userId, {
        title: contactNotice.title,
        body: contactNotice.message,
        data: { type: "security_notice" }
      });
    }

    result.notifiedAgencyManagers = agencyRecipients.length;
    result.notifiedRecentContacts = contactRecipients.length;

    await recordAuditLog({
      actorId: params.adminActor.id,
      actorName: params.adminActor.fullName,
      actorRole: params.adminActor.role,
      action: "OFFENDER_NETWORK_NOTIFIED",
      targetType: "User",
      targetId: offender.id,
      details: {
        notifiedAgencyManagers: result.notifiedAgencyManagers,
        notifiedRecentContacts: result.notifiedRecentContacts,
        suspendedOtherListings: result.suspendedOtherListings
      }
    });

    return result;
  } catch (err) {
    console.error("notifyOffenderNetwork error:", err);
    return result;
  }
}
