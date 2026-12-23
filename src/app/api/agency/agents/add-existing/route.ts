import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidIranMobile, normalizeIranMobile } from "@/data/iranLocations";
import { getSiteUrl } from "@/lib/env";
import { sendAgencyInvitationSms } from "@/lib/sms";

/**
 * Security Hardened Endpoint:
 * Previously mutated any user's role & agencyId directly without consent (role hijacking + admin enumeration).
 * Now strictly issues a consent-based SHA-256-hashed AgencyInvitation token that the target agent
 * must explicitly accept via POST /api/agency/invitations/accept.
 */
export async function POST(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json(
        { error: "تنها صاحب یا مدیر دپارتمان املاک مجاز به دعوت مشاوران است." },
        { status: 403 }
      );
    }

    // Shared rate limit with official agency invitations: max 20 per hour per agency
    const rateCheck = checkRateLimit(`agency-invitations:${agencyOwner.agencyId}`, 20, 3600000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد دعوت‌نامه‌های ارسالی بیش از سقف مجاز است. لطفاً ساعتی دیگر تلاش فرمایید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "اطلاعات آژانس املاک یافت نشد." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const rawAgentUserId = typeof body?.agentUserId === "string" ? body.agentUserId.trim() : "";
    const rawContact = typeof body?.contact === "string" ? body.contact.trim() : "";

    let cleanPhone = "";
    let targetAgentUserId: string | null = null;

    if (rawAgentUserId) {
      const targetUser = await prisma.user.findUnique({
        where: { id: rawAgentUserId },
        select: { id: true, role: true, phone: true, contact: true, agencyId: true, fullName: true }
      });
      if (!targetUser || targetUser.role !== "agent") {
        return NextResponse.json(
          { error: "مشاور انتخاب‌شده در سامانه یافت نشد." },
          { status: 404 }
        );
      }
      if (targetUser.agencyId === agency.id) {
        return NextResponse.json(
          { error: "این مشاور هم‌اکنون عضو فعال دپارتمان شماست." },
          { status: 409 }
        );
      }
      const resolvedPhone = targetUser.phone || targetUser.contact;
      if (!resolvedPhone || !isValidIranMobile(resolvedPhone)) {
        return NextResponse.json(
          { error: "شماره موبایل معتبر برای این مشاور ثبت نشده است." },
          { status: 400 }
        );
      }
      cleanPhone = normalizeIranMobile(resolvedPhone);
      targetAgentUserId = targetUser.id;
    } else {
      if (!rawContact || !isValidIranMobile(rawContact)) {
        return NextResponse.json(
          { error: "لطفاً یک مشاور را از لیست جستجو انتخاب کنید یا شماره موبایل معتبر ایرانی (۱۱ رقم با شروع ۰۹) وارد نمایید." },
          { status: 400 }
        );
      }
      cleanPhone = normalizeIranMobile(rawContact);
      const matchedAgent = await prisma.user.findFirst({
        where: {
          role: "agent",
          OR: [{ contact: cleanPhone }, { phone: cleanPhone }]
        },
        select: { id: true }
      });
      targetAgentUserId = matchedAgent?.id ?? null;
    }

    // Check only membership within THIS manager's own agency (never enumerate other users' roles/admins)
    const alreadyMember = await prisma.user.findFirst({
      where: {
        agencyId: agency.id,
        OR: [{ contact: cleanPhone }, { phone: cleanPhone }]
      },
      select: { id: true }
    });

    if (alreadyMember) {
      return NextResponse.json(
        { error: "این مشاور هم‌اکنون عضو فعال دپارتمان شماست." },
        { status: 409 }
      );
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    let invitationRecord;
    try {
      invitationRecord = await prisma.$transaction(async (tx) => {
        const activeInvitation = await tx.agencyInvitation.findFirst({
          where: {
            agencyId: agency.id,
            inviteePhone: cleanPhone,
            status: "pending",
            expiresAt: { gt: new Date() }
          }
        });

        if (activeInvitation) {
          throw new Error("DUPLICATE_INVITATION");
        }

        return await tx.agencyInvitation.create({
          data: {
            agencyId: agency.id,
            inviterId: agencyOwner.id,
            inviteePhone: cleanPhone,
            token: tokenHash,
            status: "pending",
            expiresAt
          },
          select: {
            id: true,
            agencyId: true,
            inviteePhone: true,
            status: true,
            expiresAt: true,
            createdAt: true
          }
        });
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "DUPLICATE_INVITATION") {
        return NextResponse.json(
          { error: "یک دعوت‌نامه معلق و معتبر قبلاً برای این شماره صادر شده است." },
          { status: 409 }
        );
      }
      throw err;
    }

    // Notify the invited active agent in real time
    if (targetAgentUserId) {
      const notifTitle = "دعوت‌نامه همکاری از دپارتمان املاک";
      const notifMessage = `مدیریت «${agency.name}» شما را برای پیوستن به کادر مشاوران این دپارتمان دعوت کرده است.`;
      try {
        if (prisma.notification && typeof prisma.notification.create === "function") {
          await prisma.notification.create({
            data: {
              userId: targetAgentUserId,
              type: "agency_invitation_received",
              title: notifTitle,
              message: notifMessage
            }
          });
        } else {
          await prisma.$executeRaw`
            INSERT INTO Notification (id, userId, type, title, message, isRead, createdAt)
            VALUES (${crypto.randomUUID()}, ${targetAgentUserId}, 'agency_invitation_received', ${notifTitle}, ${notifMessage}, 0, ${new Date().toISOString()})
          `;
        }
      } catch (notifErr) {
        console.warn("Non-fatal agency invitation notification error:", notifErr);
      }
    }

    // Build direct clickable invitation URL and send SMS via YeKhoone SMS dispatcher
    const reqOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return "https://yekhoone.ir";
      }
    })();
    const inviteUrl = `${getSiteUrl(reqOrigin)}/invite/${rawToken}`;
    const smsResult = await sendAgencyInvitationSms({
      phone: cleanPhone,
      agencyName: agency.name,
      inviteUrl
    });

    return NextResponse.json({
      success: true,
      requiresConsent: true,
      message: smsResult.delivered
        ? smsResult.provider === "dev"
          ? `دعوت‌نامه دپارتمان «${agency.name}» صادر شد و پیامک دارای لینک مستقیم در حالت آزمایشی (dev) ثبت گردید.`
          : `دعوت‌نامه دپارتمان «${agency.name}» صادر و پیامک دارای لینک مستقیم برای مشاور ارسال شد.`
        : `دعوت‌نامه صادر شد اما ارسال خودکار پیامک انجام نشد؛ می‌توانید لینک مستقیم یا کد دعوت را کپی و برای مشاور ارسال کنید.`,
      inviteUrl,
      smsDelivery: {
        delivered: smsResult.delivered,
        provider: smsResult.provider
      },
      invitation: {
        ...invitationRecord,
        token: rawToken,
        inviteUrl
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/agents/add-existing error:", error);
    return NextResponse.json({ error: "خطا در صدور دعوت‌نامه مشاور برای دپارتمان" }, { status: 500 });
  }
}
