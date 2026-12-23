import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    // Authorization: strictly agency managers with an active agency affiliation
    if (user.role !== "agency" || !user.agencyId) {
      return NextResponse.json(
        { error: "تنها مدیریت دپارتمان مجاز به تغییر کادر مشاوران و لغو وابستگی سازمانی است." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { agentUserId, agentId } = body || {};

    if (!agentUserId && !agentId) {
      return NextResponse.json(
        { error: "شناسه کاربری یا پروفایل مشاور الزامی است." },
        { status: 400 }
      );
    }

    // Resolve target agent user
    let targetUser = null;
    if (agentUserId) {
      targetUser = await prisma.user.findUnique({
        where: { id: String(agentUserId) },
        include: { agentProfile: true }
      });
    } else if (agentId) {
      const profile = await prisma.agentProfile.findUnique({
        where: { id: String(agentId) },
        include: { user: true }
      });
      if (profile?.user) {
        targetUser = {
          ...profile.user,
          agentProfile: profile
        };
      }
    }

    if (!targetUser) {
      return NextResponse.json(
        { error: "مشاور مورد نظر در سامانه یافت نشد." },
        { status: 404 }
      );
    }

    // Cross-agency boundary: agency manager can ONLY remove agents belonging to their own agency
    if (targetUser.agencyId !== user.agencyId) {
      return NextResponse.json(
        { error: "شما مجاز به تغییر وضعیت مشاوران سایر دپارتمان‌های املاک نیستید." },
        { status: 403 }
      );
    }

    const managerAgency = await prisma.agency.findUnique({
      where: { id: user.agencyId },
      select: { name: true }
    });
    const agencyName = managerAgency?.name || "دپارتمان املاک";

    // Atomic disaffiliation: reset agency connection while preserving user account and properties
    await prisma.$transaction(async (tx) => {
      // 1. Reset user agencyId
      await tx.user.update({
        where: { id: targetUser.id },
        data: {
          agencyId: null
        }
      });

      // 2. Reset agent profile agency affiliation and convert back to independent personal agent
      await tx.agentProfile.updateMany({
        where: { userId: targetUser.id },
        data: {
          agencyId: null,
          agencyName: null,
          requestedAgencyId: null,
          affiliationType: "independent",
          isVerifiedByAgency: true
        }
      });

      // 3. Notify the removed agent
      const notifTitle = "تغییر وضعیت همکاری با دپارتمان";
      const notifMessage = `مدیریت «${agencyName}» شما را از کادر مشاوران این دپارتمان خارج کرد. حساب شما هم‌اکنون به‌عنوان مشاور شخصی مستقل فعال است.`;
      if (tx.notification && typeof tx.notification.create === "function") {
        await tx.notification.create({
          data: {
            userId: targetUser.id,
            type: "agency_agent_removed",
            title: notifTitle,
            message: notifMessage
          }
        });
      } else {
        await tx.$executeRaw`
          INSERT INTO Notification (id, userId, type, title, message, isRead, createdAt)
          VALUES (${crypto.randomUUID()}, ${targetUser.id}, 'agency_agent_removed', ${notifTitle}, ${notifMessage}, 0, ${new Date().toISOString()})
        `;
      }
    });

    return NextResponse.json({
      success: true,
      message: `مشاور ${targetUser.fullName || ""} با موفقیت از کادر دپارتمان خارج شد و به مشاور مستقل تبدیل گردید.`,
      agentUserId: targetUser.id
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/agents/remove error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام خروج مشاور از کادر دپارتمان رخ داد." },
      { status: 500 }
    );
  }
}
