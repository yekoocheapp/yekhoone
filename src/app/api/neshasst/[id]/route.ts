import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  authorizeNeshasstSession,
  getNeshasstRoleLabel,
  getPrivacyModeLabel,
  maskParticipantNameForViewer,
  normalizePrivacyMode,
  parseApprovalsJson,
  parseMinutesJson,
  type NeshasstMinutes,
  type NeshasstPrivacyMode
} from "@/lib/neshasstAuth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const modBlock = await requireModule("neshasst", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const { id } = await params;
    const auth = await authorizeNeshasstSession(id, user);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { session, myRoleSlot, isHost, privacyMode, mediaPolicy } = auth;

    const [participants, messages] = await Promise.all([
      prisma.neshasstParticipant.findMany({
        where: { sessionId: session.id },
        orderBy: { joinedAt: "asc" }
      }),
      prisma.neshasstMessage.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: "asc" },
        take: 150
      })
    ]);

    const maskedParticipants = participants.map((p) => ({
      ...p,
      fullName: maskParticipantNameForViewer(p.fullName, p.roleSlot, myRoleSlot, privacyMode),
      roleLabel: getNeshasstRoleLabel(p.roleSlot)
    }));

    const maskedMessages = messages.map((m) => ({
      ...m,
      senderName:
        m.messageType === "system"
          ? "سیستم نشست"
          : maskParticipantNameForViewer(m.senderName, m.roleSlot, myRoleSlot, privacyMode),
      roleLabel: getNeshasstRoleLabel(m.roleSlot)
    }));

    const approvals = parseApprovalsJson(session.approvalsJson);
    const maskedApprovals = Object.values(approvals).map((a) => ({
      ...a,
      fullName: maskParticipantNameForViewer(a.fullName, a.roleSlot, myRoleSlot, privacyMode),
      roleLabel: getNeshasstRoleLabel(a.roleSlot)
    }));

    return NextResponse.json({
      success: true,
      session: {
        id: session.id,
        propertyId: session.propertyId,
        title: session.title,
        propertyAddress: session.propertyAddress,
        status: session.status,
        roomMode: session.roomMode,
        privacyMode,
        hostUserId: session.hostUserId,
        isLocked: session.isLocked,
        scheduledDate: session.scheduledDate,
        scheduledTime: session.scheduledTime,
        hostAgentName: session.hostAgentName,
        hostAgencyName: session.hostAgencyName,
        buyerName: maskParticipantNameForViewer(
          session.buyerName,
          "buyer",
          myRoleSlot,
          privacyMode
        ),
        sellerName: maskParticipantNameForViewer(
          session.sellerName,
          "seller",
          myRoleSlot,
          privacyMode
        ),
        contractDraft: session.contractDraft,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        property: {
          id: session.property.id,
          title: session.property.title,
          district: session.property.district,
          type: session.property.type,
          totalPrice: session.property.totalPrice,
          deposit: session.property.deposit,
          rent: session.property.rent
        }
      },
      myUserId: user.id,
      myFullName: user.fullName,
      myRoleSlot,
      myRoleLabel: getNeshasstRoleLabel(myRoleSlot),
      isHost,
      mediaPolicy,
      participants: maskedParticipants,
      messages: maskedMessages,
      minutes: parseMinutesJson(session.minutesJson),
      approvals: maskedApprovals
    });
  } catch (error) {
    console.error("GET /api/neshasst/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات اتاق نشست." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const modBlock = await requireModule("neshasst", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const { id } = await params;
    const auth = await authorizeNeshasstSession(id, user);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { session, myRoleSlot, isHost, privacyMode } = auth;
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      privacyMode?: string;
      minutes?: Partial<NeshasstMinutes>;
    };

    const action = String(body.action || "");

    if (
      action === "start" ||
      action === "conclude" ||
      action === "cancel" ||
      action === "toggle_lock" ||
      action === "set_privacy_mode"
    ) {
      if (!isHost) {
        return NextResponse.json(
          { error: "فقط میزبان جلسه مجاز به تغییر وضعیت یا تنظیمات محرمانگی اتاق است." },
          { status: 403 }
        );
      }

      if (action === "start") {
        await prisma.neshasstSession.update({
          where: { id: session.id },
          data: { status: "live", startedAt: session.startedAt || new Date() }
        });
        await prisma.neshasstMessage.create({
          data: {
            sessionId: session.id,
            senderId: user.id,
            senderName: "سیستم",
            roleSlot: myRoleSlot,
            messageType: "system",
            body: `جلسه نشست به‌صورت رسمی توسط ${user.fullName} شروع شد.`
          }
        });
        return NextResponse.json({ success: true, status: "live" });
      }

      if (action === "conclude") {
        await prisma.neshasstSession.update({
          where: { id: session.id },
          data: { status: "concluded", endedAt: new Date(), endedBy: user.fullName }
        });
        await prisma.neshasstParticipant.updateMany({
          where: { sessionId: session.id },
          data: { isOnline: false, isScreenSharing: false, leftAt: new Date() }
        });
        await prisma.neshasstMessage.create({
          data: {
            sessionId: session.id,
            senderId: user.id,
            senderName: "سیستم",
            roleSlot: myRoleSlot,
            messageType: "system",
            body: `جلسه نشست توسط ${user.fullName} با موفقیت خاتمه یافت.`
          }
        });
        return NextResponse.json({ success: true, status: "concluded" });
      }

      if (action === "cancel") {
        await prisma.neshasstSession.update({
          where: { id: session.id },
          data: { status: "cancelled", endedAt: new Date(), endedBy: user.fullName }
        });
        await prisma.neshasstMessage.create({
          data: {
            sessionId: session.id,
            senderId: user.id,
            senderName: "سیستم",
            roleSlot: myRoleSlot,
            messageType: "system",
            body: `این جلسه نشست توسط ${user.fullName} لغو شد.`
          }
        });
        return NextResponse.json({ success: true, status: "cancelled" });
      }

      if (action === "toggle_lock") {
        const nextLock = !session.isLocked;
        await prisma.neshasstSession.update({
          where: { id: session.id },
          data: { isLocked: nextLock }
        });
        await prisma.neshasstMessage.create({
          data: {
            sessionId: session.id,
            senderId: user.id,
            senderName: "سیستم",
            roleSlot: myRoleSlot,
            messageType: "system",
            body: nextLock ? "ورود افراد جدید به اتاق قفل شد." : "قفل اتاق نشست باز شد."
          }
        });
        return NextResponse.json({ success: true, isLocked: nextLock });
      }

      if (action === "set_privacy_mode") {
        if (session.roomMode !== "agency_4p") {
          return NextResponse.json(
            { error: "تغییر حالت محرمانگی فقط در نشست‌های تنظیم‌شده توسط مشاور یا مدیر املاک مجاز است." },
            { status: 400 }
          );
        }
        const nextMode: NeshasstPrivacyMode = normalizePrivacyMode(body.privacyMode);
        await prisma.neshasstSession.update({
          where: { id: session.id },
          data: { privacyMode: nextMode }
        });

        // If switching away from full_av, force buyer & seller cam/screenShare OFF in DB immediately
        if (nextMode !== "full_av") {
          await prisma.neshasstParticipant.updateMany({
            where: {
              sessionId: session.id,
              roleSlot: { in: ["buyer", "seller"] }
            },
            data: { isCamOn: false, isScreenSharing: false }
          });
        }

        await prisma.neshasstMessage.create({
          data: {
            sessionId: session.id,
            senderId: user.id,
            senderName: "سیستم",
            roleSlot: myRoleSlot,
            messageType: "system",
            body: `حالت محرمانگی نشست تغییر یافت به: «${getPrivacyModeLabel(nextMode)}».`
          }
        });

        return NextResponse.json({ success: true, privacyMode: nextMode });
      }
    }

    if (action === "update_minutes") {
      const current = parseMinutesJson(session.minutesJson);
      const m = body.minutes || {};
      const next: NeshasstMinutes = {
        version: current.version + 1,
        agreedPriceTomans: String(m.agreedPriceTomans ?? current.agreedPriceTomans).slice(0, 120),
        depositTomans: String(m.depositTomans ?? current.depositTomans).slice(0, 120),
        rentTomans: String(m.rentTomans ?? current.rentTomans).slice(0, 120),
        paymentSchedule: String(m.paymentSchedule ?? current.paymentSchedule).slice(0, 1200),
        handoverDate: String(m.handoverDate ?? current.handoverDate).slice(0, 120),
        deedTransferDate: String(m.deedTransferDate ?? current.deedTransferDate).slice(0, 120),
        specialConditions: String(m.specialConditions ?? current.specialConditions).slice(0, 2000),
        updatedBy: maskParticipantNameForViewer(user.fullName, myRoleSlot, myRoleSlot, privacyMode),
        updatedAt: new Date().toISOString()
      };

      await prisma.neshasstSession.update({
        where: { id: session.id },
        data: { minutesJson: JSON.stringify(next) }
      });

      await prisma.neshasstMessage.create({
        data: {
          sessionId: session.id,
          senderId: user.id,
          senderName: "سیستم",
          roleSlot: myRoleSlot,
          messageType: "system",
          body: `صورت‌جلسه توافقات به نسخه ${next.version.toLocaleString("fa-IR")} به‌روزرسانی شد (تأییدهای نسخه قبلی نیازمند تأیید مجدد هستند).`
        }
      });

      return NextResponse.json({ success: true, minutes: next });
    }

    if (action === "approve_minutes") {
      const current = parseMinutesJson(session.minutesJson);
      const approvals = parseApprovalsJson(session.approvalsJson);
      approvals[user.id] = {
        userId: user.id,
        fullName: user.fullName,
        roleSlot: myRoleSlot,
        approvedVersion: current.version,
        approvedAt: new Date().toISOString()
      };

      await prisma.neshasstSession.update({
        where: { id: session.id },
        data: { approvalsJson: JSON.stringify(approvals) }
      });

      await prisma.neshasstMessage.create({
        data: {
          sessionId: session.id,
          senderId: user.id,
          senderName: "سیستم",
          roleSlot: myRoleSlot,
          messageType: "system",
          body: `${getNeshasstRoleLabel(myRoleSlot)} نسخه ${current.version.toLocaleString("fa-IR")} صورت‌جلسه را به‌صورت دیجیتال تأیید کرد.`
        }
      });

      return NextResponse.json({
        success: true,
        approvals: Object.values(approvals).map((a) => ({
          ...a,
          fullName: maskParticipantNameForViewer(a.fullName, a.roleSlot, myRoleSlot, privacyMode),
          roleLabel: getNeshasstRoleLabel(a.roleSlot)
        }))
      });
    }

    return NextResponse.json({ error: "عملیات درخواستی نامعتبر است." }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/neshasst/[id] error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اتاق نشست." }, { status: 500 });
  }
}
