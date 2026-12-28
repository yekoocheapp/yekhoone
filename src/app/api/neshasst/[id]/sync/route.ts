import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  authorizeNeshasstSession,
  getNeshasstRoleLabel,
  maskParticipantNameForViewer,
  parseApprovalsJson,
  parseMinutesJson
} from "@/lib/neshasstAuth";

export async function GET(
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

    const { session, myRoleSlot, isHost, privacyMode, mediaPolicy } = auth;
    const { searchParams } = new URL(request.url);
    const isMicOn = searchParams.get("isMicOn") !== "false";
    const isCamOnRaw = searchParams.get("isCamOn") !== "false";
    const isScreenSharingRaw = searchParams.get("isScreenSharing") === "true";

    // Server-side hard mutual-exclusion enforcement
    const isCamOn = mediaPolicy.allowVideo ? isCamOnRaw : false;
    const isScreenSharing = mediaPolicy.allowScreenShare ? isScreenSharingRaw : false;

    const now = new Date();
    const staleCutoff = new Date(now.getTime() - 18_000);

    await prisma.neshasstParticipant.upsert({
      where: { sessionId_userId: { sessionId: session.id, userId: user.id } },
      create: {
        sessionId: session.id,
        userId: user.id,
        fullName: user.fullName,
        roleSlot: myRoleSlot,
        isOnline: true,
        isMicOn,
        isCamOn,
        isScreenSharing,
        joinedAt: now,
        lastHeartbeatAt: now
      },
      update: {
        fullName: user.fullName,
        roleSlot: myRoleSlot,
        isOnline: true,
        isMicOn,
        isCamOn,
        isScreenSharing,
        lastHeartbeatAt: now,
        leftAt: null
      }
    });

    await prisma.neshasstParticipant.updateMany({
      where: {
        sessionId: session.id,
        isOnline: true,
        lastHeartbeatAt: { lt: staleCutoff }
      },
      data: { isOnline: false, isScreenSharing: false, leftAt: now }
    });

    // Atomically fetch & consume pending WebRTC signals for this user
    const pendingSignals = await prisma.neshasstSignal.findMany({
      where: {
        sessionId: session.id,
        toUserId: user.id,
        consumedAt: null
      },
      orderBy: { createdAt: "asc" },
      take: 80
    });

    if (pendingSignals.length > 0) {
      await prisma.neshasstSignal.updateMany({
        where: { id: { in: pendingSignals.map((s) => s.id) } },
        data: { consumedAt: now }
      });
    }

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
      id: p.id,
      userId: p.userId,
      fullName: maskParticipantNameForViewer(p.fullName, p.roleSlot, myRoleSlot, privacyMode),
      roleSlot: p.roleSlot,
      roleLabel: getNeshasstRoleLabel(p.roleSlot),
      isOnline: p.isOnline,
      isMicOn: p.isMicOn,
      isCamOn: p.isCamOn,
      isScreenSharing: p.isScreenSharing,
      joinedAt: p.joinedAt,
      lastHeartbeatAt: p.lastHeartbeatAt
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
      sessionState: {
        status: session.status,
        roomMode: session.roomMode,
        privacyMode,
        isLocked: session.isLocked,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        myRoleSlot,
        isHost,
        mediaPolicy
      },
      participants: maskedParticipants,
      messages: maskedMessages,
      minutes: parseMinutesJson(session.minutesJson),
      approvals: maskedApprovals,
      signals: pendingSignals.map((s) => {
        let payload: unknown = {};
        try {
          payload = JSON.parse(s.payloadJson);
        } catch {}
        return {
          id: s.id,
          fromUserId: s.fromUserId,
          signalType: s.signalType,
          payload
        };
      })
    });
  } catch (error) {
    console.error("GET /api/neshasst/[id]/sync error:", error);
    return NextResponse.json({ error: "خطا در همگام‌سازی اتاق نشست." }, { status: 500 });
  }
}
