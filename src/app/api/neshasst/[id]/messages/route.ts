import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  authorizeNeshasstSession,
  getNeshasstRoleLabel,
  maskParticipantNameForViewer
} from "@/lib/neshasstAuth";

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
      body?: string;
    };
    const text = String(body.body || "").trim().slice(0, 2000);
    if (!text) {
      return NextResponse.json({ error: "متن پیام نمی‌تواند خالی باشد." }, { status: 400 });
    }

    const created = await prisma.neshasstMessage.create({
      data: {
        sessionId: auth.session.id,
        senderId: user.id,
        senderName: user.fullName,
        roleSlot: auth.myRoleSlot,
        messageType: "text",
        body: text
      }
    });

    return NextResponse.json({
      success: true,
      message: {
        ...created,
        senderName: maskParticipantNameForViewer(
          created.senderName,
          created.roleSlot,
          auth.myRoleSlot,
          auth.privacyMode
        ),
        roleLabel: getNeshasstRoleLabel(created.roleSlot)
      }
    });
  } catch (error) {
    console.error("POST /api/neshasst/[id]/messages error:", error);
    return NextResponse.json({ error: "خطا در ارسال پیام داخل اتاق." }, { status: 500 });
  }
}
