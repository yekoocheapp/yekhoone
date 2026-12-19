import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";
    const targetType = searchParams.get("targetType")?.trim() || "";

    const whereClause: Record<string, unknown> = {};

    if (status && ["pending", "reviewing", "resolved", "dismissed"].includes(status)) {
      whereClause.status = status;
    }

    if (targetType && ["property", "user", "agency"].includes(targetType)) {
      whereClause.targetType = targetType;
    }

    const reports = await prisma.report.findMany({
      where: whereClause,
      include: {
        reporter: {
          select: {
            id: true,
            fullName: true,
            contact: true,
            role: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      count: reports.length,
      reports
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/reports error:", error);
    return NextResponse.json({ error: "خطا در واکشی صف گزارش‌های تخلف" }, { status: 500 });
  }
}
