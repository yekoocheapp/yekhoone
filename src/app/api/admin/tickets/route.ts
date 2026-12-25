import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import { parseAttachmentList } from "@/lib/reportEvidence";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";

    const where: Record<string, unknown> = {};
    if (
      status &&
      ["open", "in_review", "answered", "approved_restored", "rejected", "closed"].includes(status)
    ) {
      where.status = status;
    }
    if (category) {
      where.category = category;
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      include: {
        user: {
          select: { id: true, fullName: true, contact: true, role: true, isVerified: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return NextResponse.json({
      success: true,
      count: tickets.length,
      openCount: tickets.filter((t) => t.status === "open" || t.status === "in_review").length,
      tickets: tickets.map((t) => ({
        ...t,
        attachmentFiles: parseAttachmentList(t.attachmentFiles),
      })),
    });
  } catch (error) {
    console.error("GET /api/admin/tickets error:", error);
    return NextResponse.json({ error: "خطا در دریافت تیکت‌ها و اعتراضات." }, { status: 500 });
  }
}
