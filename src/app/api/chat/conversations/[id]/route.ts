import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای حذف گفتگو، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const convId = (id || "").trim();
    if (!convId) {
      return NextResponse.json({ error: "شناسه گفتگو نامعتبر است." }, { status: 400 });
    }

    const rows = await prisma.$queryRaw<
      Array<{ id: string; buyerId: string; ownerId: string }>
    >`
      SELECT id, buyerId, ownerId
      FROM ChatConversation
      WHERE id = ${convId}
      LIMIT 1
    `;

    const conv = rows[0];
    if (!conv) {
      return NextResponse.json({ error: "گفتگو یافت نشد." }, { status: 404 });
    }

    const isOwner = conv.ownerId === user.id;
    const isBuyer = conv.buyerId === user.id;
    if (!isOwner && !isBuyer) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به گفتگو." }, { status: 403 });
    }

    if (isOwner) {
      await prisma.$executeRaw`
        UPDATE ChatConversation SET deletedForOwner = 1 WHERE id = ${conv.id}
      `;
      await prisma.$executeRaw`
        UPDATE ChatMessage SET deletedForOwner = 1 WHERE conversationId = ${conv.id}
      `;
    }

    if (isBuyer) {
      await prisma.$executeRaw`
        UPDATE ChatConversation SET deletedForBuyer = 1 WHERE id = ${conv.id}
      `;
      await prisma.$executeRaw`
        UPDATE ChatMessage SET deletedForBuyer = 1 WHERE conversationId = ${conv.id}
      `;
    }

    // Mark incoming unread messages as read so badges clear immediately
    await prisma.$executeRaw`
      UPDATE ChatMessage
      SET isRead = 1
      WHERE conversationId = ${conv.id}
        AND senderId != ${user.id}
        AND isRead = 0
    `;

    // Hard-delete conversation when both participants have deleted it
    await prisma.$executeRaw`
      DELETE FROM ChatConversation
      WHERE id = ${conv.id}
        AND deletedForBuyer = 1
        AND deletedForOwner = 1
    `;

    return NextResponse.json({ success: true, id: conv.id });
  } catch (error) {
    console.error("DELETE /api/chat/conversations/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در حذف گفتگو" },
      { status: 500 }
    );
  }
}
