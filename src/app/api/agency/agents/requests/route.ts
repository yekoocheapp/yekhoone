import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner || agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "آژانس یافت نشد" }, { status: 404 });
    }

    const body = await request.json();
    const { agentUserId, action } = body;

    if (!agentUserId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
    }

    const agentProfile = await prisma.agentProfile.findUnique({
      where: { userId: String(agentUserId) },
      include: { user: true }
    });

    if (!agentProfile || agentProfile.requestedAgencyId !== agency.id) {
      return NextResponse.json({ error: "درخواست پیوستن برای این آژانس یافت نشد." }, { status: 404 });
    }

    if (action === "reject") {
      const wasIndependentApplicant =
        agentProfile.affiliationType === "independent" && Boolean(agentProfile.isVerifiedByAgency);

      await prisma.$transaction(async (tx) => {
        await tx.agentProfile.update({
          where: { id: agentProfile.id },
          data: wasIndependentApplicant
            ? {
                requestedAgencyId: null,
                affiliationType: "independent",
                agencyId: null,
                agencyName: null,
                isVerifiedByAgency: true
              }
            : {
                requestedAgencyId: null,
                affiliationType: "agency",
                agencyId: null,
                isVerifiedByAgency: false
              }
        });

        const notifTitle = "درخواست عضویت شما تأیید نشد";
        const notifMessage = wasIndependentApplicant
          ? `مدیریت «${agency.name}» درخواست عضویت شما را تأیید نکرد. حساب شما همچنان به‌عنوان مشاور شخصی مستقل فعال است.`
          : `مدیریت «${agency.name}» درخواست عضویت شما را تأیید نکرد. تا زمان تغییر وضعیت، دسترسی شما محدود به کاربر مهمان است. برای استفاده از امکانات سایت می‌توانید از پروفایل به‌عنوان مشاور شخصی مستقل ادامه دهید.`;
        if (tx.notification && typeof tx.notification.create === "function") {
          await tx.notification.create({
            data: {
              userId: agentProfile.userId,
              type: "agency_agent_rejected",
              title: notifTitle,
              message: notifMessage
            }
          });
        } else {
          await tx.$executeRaw`
            INSERT INTO Notification (id, userId, type, title, message, isRead, createdAt)
            VALUES (${crypto.randomUUID()}, ${agentProfile.userId}, 'agency_agent_rejected', ${notifTitle}, ${notifMessage}, 0, ${new Date().toISOString()})
          `;
        }
      });

      return NextResponse.json({
        success: true,
        message: `درخواست عضویت «${agentProfile.user.fullName}» رد شد.`
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: agentProfile.userId },
        data: {
          agencyId: agency.id,
          isVerified: true
        }
      });

      await tx.agentProfile.update({
        where: { id: agentProfile.id },
        data: {
          agencyId: agency.id,
          agencyName: agency.name,
          affiliationType: "agency",
          requestedAgencyId: null,
          isVerifiedByAgency: true
        }
      });

      const notifTitle = "عضویت شما در دپارتمان تأیید شد";
      const notifMessage = `مدیریت «${agency.name}» درخواست شما را تأیید کرد. اکنون دسترسی کامل مشاور املاک برای شما فعال است.`;
      if (tx.notification && typeof tx.notification.create === "function") {
        await tx.notification.create({
          data: {
            userId: agentProfile.userId,
            type: "agency_agent_approved",
            title: notifTitle,
            message: notifMessage
          }
        });
      } else {
        await tx.$executeRaw`
          INSERT INTO Notification (id, userId, type, title, message, isRead, createdAt)
          VALUES (${crypto.randomUUID()}, ${agentProfile.userId}, 'agency_agent_approved', ${notifTitle}, ${notifMessage}, 0, ${new Date().toISOString()})
        `;
      }
    });

    return NextResponse.json({
      success: true,
      message: `مشاور «${agentProfile.user.fullName}» تأیید و به تیم دپارتمان اضافه شد.`
    });
  } catch (error: unknown) {
    console.error("PATCH /api/agency/agents/requests error:", error);
    return NextResponse.json({ error: "خطا در بررسی درخواست عضویت مشاور" }, { status: 500 });
  }
}
