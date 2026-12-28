import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { authorizeNeshasstSession } from "@/lib/neshasstAuth";

export async function POST(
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

    const now = new Date();
    await prisma.neshasstParticipant.updateMany({
      where: { sessionId: auth.session.id, userId: user.id },
      data: { isOnline: false, isScreenSharing: false, leftAt: now }
    });

    const peers = await prisma.neshasstParticipant.findMany({
      where: {
        sessionId: auth.session.id,
        isOnline: true,
        userId: { not: user.id }
      },
      select: { userId: true }
    });

    if (peers.length > 0) {
      await prisma.neshasstSignal.createMany({
        data: peers.map((p) => ({
          sessionId: auth.session.id,
          fromUserId: user.id,
          toUserId: p.userId,
          signalType: "bye",
          payloadJson: JSON.stringify({ leftAt: now.toISOString() })
        }))
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/neshasst/[id]/leave error:", error);
    return NextResponse.json({ error: "خطا در خروج از اتاق." }, { status: 500 });
  }
}
