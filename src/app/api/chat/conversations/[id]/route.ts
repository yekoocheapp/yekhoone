import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";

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

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const { id } = await params;
    const convId = (id || "").trim();
    if (!convId) {
      return NextResponse.json({ error: "شناسه گفتگو نامعتبر است." }, { status: 400 });
    }

    const conv = await prisma.chatConversation.findUnique({
      where: { id: convId },
      select: { id: true, buyerId: true, ownerId: true }
    });

    if (!conv) {
      return NextResponse.json({ error: "گفتگو یافت نشد." }, { status: 404 });
    }

    const isOwner = conv.ownerId === user.id;
    const isBuyer = conv.buyerId === user.id;
    if (!isOwner && !isBuyer) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به گفتگو." }, { status: 403 });
    }

    if (isOwner) {
      await prisma.chatConversation.update({
        where: { id: conv.id },
        data: { deletedForOwner: true }
      });
      await prisma.chatMessage.updateMany({
        where: { conversationId: conv.id },
        data: { deletedForOwner: true }
      });
    }

    if (isBuyer) {
      await prisma.chatConversation.update({
        where: { id: conv.id },
        data: { deletedForBuyer: true }
      });
      await prisma.chatMessage.updateMany({
        where: { conversationId: conv.id },
        data: { deletedForBuyer: true }
      });
    }

    // Mark incoming unread messages as read so badges clear immediately
    await prisma.chatMessage.updateMany({
      where: {
        conversationId: conv.id,
        senderId: { not: user.id },
        isRead: false
      },
      data: { isRead: true }
    });

    // Hard-delete conversation when both participants have deleted it
    await prisma.chatConversation.deleteMany({
      where: {
        id: conv.id,
        deletedForBuyer: true,
        deletedForOwner: true
      }
    });

    return NextResponse.json({ success: true, id: conv.id });
  } catch (error) {
    console.error("DELETE /api/chat/conversations/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در حذف گفتگو" },
      { status: 500 }
    );
  }
}
