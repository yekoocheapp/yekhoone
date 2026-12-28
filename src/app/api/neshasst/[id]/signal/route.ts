import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { authorizeNeshasstSession } from "@/lib/neshasstAuth";

const VALID_SIGNALS = new Set(["offer", "answer", "ice", "bye", "renegotiate"]);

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

    const body = (await request.json().catch(() => ({}))) as {
      toUserId?: string;
      signalType?: string;
      payload?: unknown;
    };

    const toUserId = String(body.toUserId || "").trim();
    const signalType = String(body.signalType || "").trim();

    if (!toUserId || toUserId === user.id) {
      return NextResponse.json({ error: "گیرنده سیگنال نامعتبر است." }, { status: 400 });
    }
    if (!VALID_SIGNALS.has(signalType)) {
      return NextResponse.json({ error: "نوع سیگنال نامعتبر است." }, { status: 400 });
    }

    const targetPeer = await prisma.neshasstParticipant.findUnique({
      where: { sessionId_userId: { sessionId: auth.session.id, userId: toUserId } },
      select: { id: true }
    });
    if (!targetPeer) {
      return NextResponse.json(
        { error: "کاربر مقصد در این اتاق نشست عضو نیست." },
        { status: 404 }
      );
    }

    const payloadJson = JSON.stringify(body.payload ?? {});
    if (payloadJson.length > 64_000) {
      return NextResponse.json({ error: "حجم سیگنال بیش از حد مجاز است." }, { status: 413 });
    }

    await prisma.neshasstSignal.create({
      data: {
        sessionId: auth.session.id,
        fromUserId: user.id,
        toUserId,
        signalType,
        payloadJson
      }
    });

    // Opportunistic cleanup of signals older than 5 minutes
    const cutoff = new Date(Date.now() - 5 * 60 * 1000);
    void prisma.neshasstSignal
      .deleteMany({
        where: { sessionId: auth.session.id, createdAt: { lt: cutoff } }
      })
      .catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/neshasst/[id]/signal error:", error);
    return NextResponse.json({ error: "خطا در ارسال سیگنال WebRTC." }, { status: 500 });
  }
}
