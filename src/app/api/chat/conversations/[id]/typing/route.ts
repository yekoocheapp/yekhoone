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
    const rows = await prisma.$queryRaw<Array<{ buyerId: string; ownerId: string }>>`
      SELECT buyerId, ownerId FROM ChatConversation WHERE id = ${id} LIMIT 1
    `;
    const conv = rows[0];
    if (!conv || (conv.buyerId !== user.id && conv.ownerId !== user.id)) {
      return NextResponse.json({ success: false }, { status: 403 });
    }

    setUserTyping(id, user.id, isTyping);

    // Keep user online presence fresh while actively typing
    try {
      await prisma.$executeRaw`
        UPDATE User SET lastSeenAt = ${new Date().toISOString()} WHERE id = ${user.id}
      `;
    } catch {}

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
