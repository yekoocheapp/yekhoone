import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("audit:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action")?.trim() || "";
    const targetType = searchParams.get("targetType")?.trim() || "";
    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 50, 1), 200);

    const whereClause: Record<string, unknown> = {};

    if (action) {
      whereClause.action = action;
    }

    if (targetType) {
      whereClause.targetType = targetType;
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: whereClause,
      take: limit,
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      count: auditLogs.length,
      auditLogs
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/audit-logs error:", error);
    return NextResponse.json({ error: "خطا در واکشی دفترچه ثبت وقایع نظارتی" }, { status: 500 });
  }
}
