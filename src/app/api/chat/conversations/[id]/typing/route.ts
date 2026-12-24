import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { setUserTyping } from "@/lib/chatTypingStore";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const isTyping = Boolean(body?.isTyping);

    // Verify user belongs to this conversation
    const conv = await prisma.chatConversation.findUnique({
      where: { id },
      select: { buyerId: true, ownerId: true }
    });
    if (!conv || (conv.buyerId !== user.id && conv.ownerId !== user.id)) {
      return NextResponse.json({ success: false }, { status: 403 });
    }

    setUserTyping(id, user.id, isTyping);

    // Keep user online presence fresh while actively typing
    try {
      await prisma.user.update({
        where: { id: user.id },
        data: { lastSeenAt: new Date() }
      });
    } catch {}

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
