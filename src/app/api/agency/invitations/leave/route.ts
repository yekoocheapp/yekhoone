import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agent") {
      return NextResponse.json(
        { error: "تنها مشاوران املاک مجاز به لغو وابستگی سازمانی به دپارتمان هستند." },
        { status: 403 }
      );
    }

    if (!user.agencyId) {
      return NextResponse.json(
        { error: "حساب کاربری شما در حال حاضر به هیچ دپارتمانی متصل نیست." },
        { status: 400 }
      );
    }

    const previousAgencyId = user.agencyId;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { agencyId: null }
      });

      await tx.agentProfile.updateMany({
        where: { userId: user.id },
        data: {
          agencyId: null,
          agencyName: null,
          requestedAgencyId: null,
          affiliationType: "independent",
          isVerifiedByAgency: true
        }
      });

      const agencyManagers = await tx.user.findMany({
        where: { agencyId: previousAgencyId, role: "agency" },
        select: { id: true }
      });
      if (agencyManagers.length > 0) {
        const notifTitle = "خروج مشاور از دپارتمان";
        const notifMessage = `مشاور «${user.fullName}» از کادر دپارتمان شما خارج شد و اکنون به‌عنوان مشاور شخصی مستقل فعالیت می‌کند.`;
        if (tx.notification && typeof tx.notification.createMany === "function") {
          await tx.notification.createMany({
            data: agencyManagers.map((mgr) => ({
              userId: mgr.id,
              type: "agency_agent_left",
              title: notifTitle,
              message: notifMessage
            }))
          });
        } else {
          const nowIso = new Date().toISOString();
          for (const mgr of agencyManagers) {
            await tx.$executeRaw`
              INSERT INTO Notification (id, userId, type, title, message, isRead, createdAt)
              VALUES (${crypto.randomUUID()}, ${mgr.id}, 'agency_agent_left', ${notifTitle}, ${notifMessage}, 0, ${nowIso})
            `;
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      message: "عضویت شما در دپارتمان با موفقیت لغو شد و اکنون به عنوان مشاور مستقل در سامانه فعالیت می‌کنید."
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/invitations/leave error:", error);
    return NextResponse.json({ error: "خطایی هنگام لغو عضویت در دپارتمان رخ داد." }, { status: 500 });
  }
}
