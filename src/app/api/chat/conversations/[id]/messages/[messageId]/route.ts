import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ویرایش پیام، لطفاً وارد حساب کاربری شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const { id: conversationId, messageId } = await params;
    const reqBody = await request.json().catch(() => ({}));
    const newBody = typeof reqBody?.body === "string" ? reqBody.body.trim() : "";

    if (!newBody) {
      return NextResponse.json({ error: "متن پیام نمی‌تواند خالی باشد." }, { status: 400 });
    }
    if (newBody.length > 2000) {
      return NextResponse.json({ error: "حداکثر طول هر پیام ۲۰۰۰ کاراکتر است." }, { status: 400 });
    }

    const msg = await prisma.chatMessage.findFirst({
      where: { id: messageId, conversationId },
      select: {
        id: true,
        conversationId: true,
        senderId: true,
        messageType: true,
        deletedForAll: true
      }
    });

    if (!msg || msg.deletedForAll) {
      return NextResponse.json({ error: "پیام مورد نظر یافت نشد." }, { status: 404 });
    }

    if (msg.senderId !== user.id) {
      return NextResponse.json(
        { error: "شما فقط می‌توانید پیام‌های خودتان را ویرایش کنید." },
        { status: 403 }
      );
    }

    if (msg.messageType && msg.messageType !== "text") {
      return NextResponse.json(
        { error: "فقط پیام‌های متنی قابل ویرایش هستند." },
        { status: 400 }
      );
    }

    const editedAt = new Date();
    await prisma.chatMessage.updateMany({
      where: { id: messageId, conversationId },
      data: { body: newBody, editedAt }
    });

    return NextResponse.json({
      success: true,
      message: {
        id: messageId,
        body: newBody,
        editedAt: editedAt.toISOString()
      }
    });
  } catch (error) {
    console.error("PATCH /api/chat/conversations/[id]/messages/[messageId] error:", error);
    return NextResponse.json({ error: "خطا در ویرایش پیام" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای حذف پیام، لطفاً وارد حساب کاربری شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const { id: conversationId, messageId } = await params;
    const reqBody = await request.json().catch(() => ({}));
    const scope = reqBody?.scope === "both" ? "both" : "me";

    const msg = await prisma.chatMessage.findFirst({
      where: { id: messageId, conversationId },
      select: {
        id: true,
        senderId: true,
        conversation: {
          select: { buyerId: true, ownerId: true }
        }
      }
    });

    if (!msg) {
      return NextResponse.json({ error: "پیام مورد نظر یافت نشد." }, { status: 404 });
    }

    const { buyerId, ownerId } = msg.conversation;
    if (buyerId !== user.id && ownerId !== user.id) {
      return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
    }

    if (scope === "both") {
      if (msg.senderId !== user.id) {
        return NextResponse.json(
          { error: "حذف دوطرفه فقط برای پیام‌های ارسالی خودتان امکان‌پذیر است." },
          { status: 403 }
        );
      }
      await prisma.chatMessage.updateMany({
        where: { id: messageId, conversationId },
        data: { deletedForAll: true }
      });
    } else {
      const isOwner = ownerId === user.id;
      await prisma.chatMessage.updateMany({
        where: { id: messageId, conversationId },
        data: isOwner ? { deletedForOwner: true } : { deletedForBuyer: true }
      });
    }

    return NextResponse.json({
      success: true,
      messageId,
      scope
    });
  } catch (error) {
    console.error("DELETE /api/chat/conversations/[id]/messages/[messageId] error:", error);
    return NextResponse.json({ error: "خطا در حذف پیام" }, { status: 500 });
  }
}
