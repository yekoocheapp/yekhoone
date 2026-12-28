import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { authorizeNeshasstSession } from "@/lib/neshasstAuth";

export async function POST(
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

    const { session, myRoleSlot, isHost, mediaPolicy } = auth;
    if (session.status === "cancelled" || session.status === "concluded") {
      return NextResponse.json(
        { error: "این جلسه نشست به پایان رسیده یا لغو شده است." },
        { status: 409 }
      );
    }
    if (session.isLocked && !isHost) {
      return NextResponse.json(
        { error: "این اتاق نشست توسط میزبان قفل شده است." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      isMicOn?: boolean;
      isCamOn?: boolean;
    };

    const isMicOn = body.isMicOn !== false;
    // Enforce server-side privacy policy: video MUST be false if disallowed!
    const isCamOn = mediaPolicy.allowVideo ? body.isCamOn !== false : false;
    const now = new Date();

    const participant = await prisma.neshasstParticipant.upsert({
      where: { sessionId_userId: { sessionId: session.id, userId: user.id } },
      create: {
        sessionId: session.id,
        userId: user.id,
        fullName: user.fullName,
        roleSlot: myRoleSlot,
        isOnline: true,
        isMicOn,
        isCamOn,
        isScreenSharing: false,
        joinedAt: now,
        lastHeartbeatAt: now,
        leftAt: null
      },
      update: {
        fullName: user.fullName,
        roleSlot: myRoleSlot,
        isOnline: true,
        isMicOn,
        isCamOn,
        isScreenSharing: false,
        lastHeartbeatAt: now,
        leftAt: null
      }
    });

    if (session.status === "scheduled" && isHost) {
      await prisma.neshasstSession.update({
        where: { id: session.id },
        data: { status: "live", startedAt: session.startedAt || now }
      });
    }

    return NextResponse.json({
      success: true,
      participant,
      myRoleSlot,
      mediaPolicy
    });
  } catch (error) {
    console.error("POST /api/neshasst/[id]/join error:", error);
    return NextResponse.json({ error: "خطا در ورود به اتاق نشست." }, { status: 500 });
  }
}
