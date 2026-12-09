import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false }, { status: 401 });
    }

    const nowIso = new Date().toISOString();
    await prisma.$executeRaw`
      UPDATE User SET lastSeenAt = ${nowIso} WHERE id = ${user.id}
    `;

    return NextResponse.json({ success: true, lastSeenAt: nowIso });
  } catch (error) {
    console.warn("Heartbeat update warning:", error);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}
