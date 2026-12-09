import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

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

    const { id: conversationId, messageId } = await params;
    const reqBody = await request.json().catch(() => ({}));
    const newBody = typeof reqBody?.body === "string" ? reqBody.body.trim() : "";

    if (!newBody) {
      return NextResponse.json({ error: "متن پیام نمی‌تواند خالی باشد." }, { status: 400 });
    }
    if (newBody.length > 2000) {
      return NextResponse.json({ error: "حداکثر طول هر پیام ۲۰۰۰ کاراکتر است." }, { status: 400 });
    }

    const msgRows = await prisma.$queryRaw<
      Array<{
        id: string;
        conversationId: string;
        senderId: string;
        messageType: string | null;
        deletedForAll: number | boolean;
      }>
    >`
      SELECT id, conversationId, senderId, messageType, deletedForAll
      FROM ChatMessage
      WHERE id = ${messageId} AND conversationId = ${conversationId}
      LIMIT 1
    `;

    const msg = msgRows[0];
    if (!msg || Boolean(msg.deletedForAll)) {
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

    const editedAtIso = new Date().toISOString();
    await prisma.$executeRaw`
      UPDATE ChatMessage
      SET body = ${newBody}, editedAt = ${editedAtIso}
      WHERE id = ${messageId} AND conversationId = ${conversationId}
    `;

    return NextResponse.json({
      success: true,
      message: {
        id: messageId,
        body: newBody,
        editedAt: editedAtIso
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

    const { id: conversationId, messageId } = await params;
    const reqBody = await request.json().catch(() => ({}));
    const scope = reqBody?.scope === "both" ? "both" : "me";

    const rows = await prisma.$queryRaw<
      Array<{
        msgId: string;
        senderId: string;
        buyerId: string;
        ownerId: string;
      }>
    >`
      SELECT
        m.id AS msgId,
        m.senderId,
        c.buyerId,
        c.ownerId
      FROM ChatMessage m
      INNER JOIN ChatConversation c ON c.id = m.conversationId
      WHERE m.id = ${messageId} AND m.conversationId = ${conversationId}
      LIMIT 1
    `;

    const row = rows[0];
    if (!row) {
      return NextResponse.json({ error: "پیام مورد نظر یافت نشد." }, { status: 404 });
    }

    if (row.buyerId !== user.id && row.ownerId !== user.id) {
      return NextResponse.json({ error: "دسترسی غیرمجاز." }, { status: 403 });
    }

    if (scope === "both") {
      if (row.senderId !== user.id) {
        return NextResponse.json(
          { error: "حذف دوطرفه فقط برای پیام‌های ارسالی خودتان امکان‌پذیر است." },
          { status: 403 }
        );
      }
      await prisma.$executeRaw`
        UPDATE ChatMessage
        SET deletedForAll = 1
        WHERE id = ${messageId} AND conversationId = ${conversationId}
      `;
    } else {
      const isOwner = row.ownerId === user.id;
      if (isOwner) {
        await prisma.$executeRaw`
          UPDATE ChatMessage
          SET deletedForOwner = 1
          WHERE id = ${messageId} AND conversationId = ${conversationId}
        `;
      } else {
        await prisma.$executeRaw`
          UPDATE ChatMessage
          SET deletedForBuyer = 1
          WHERE id = ${messageId} AND conversationId = ${conversationId}
        `;
      }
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
