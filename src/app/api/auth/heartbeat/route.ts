import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false }, { status: 401 });
    }

    const now = new Date();
    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: now }
    });

    return NextResponse.json({ success: true, lastSeenAt: now.toISOString() });
  } catch (error) {
    console.warn("Heartbeat update warning:", error);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
