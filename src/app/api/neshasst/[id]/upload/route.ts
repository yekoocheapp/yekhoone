import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  authorizeNeshasstSession,
  getNeshasstRoleLabel,
  maskParticipantNameForViewer,
  saveNeshasstDoc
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

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "فایل مدرک ارسال نشده است." }, { status: 400 });
    }

    const saved = await saveNeshasstDoc(auth.session.id, file);
    const caption = String(formData.get("caption") || "").trim().slice(0, 400);
    const url = `/api/neshasst/${auth.session.id}/files/${encodeURIComponent(saved.fileName)}`;

    const created = await prisma.neshasstMessage.create({
      data: {
        sessionId: auth.session.id,
        senderId: user.id,
        senderName: user.fullName,
        roleSlot: auth.myRoleSlot,
        messageType: saved.category,
        body:
          caption ||
          (saved.category === "image"
            ? `تصویر مدرک: ${saved.originalName}`
            : `سند پیوست: ${saved.originalName}`),
        attachmentUrl: url,
        attachmentName: saved.originalName,
        attachmentMime: saved.mime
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
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "خطا در آپلود مدرک اتاق نشست.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
