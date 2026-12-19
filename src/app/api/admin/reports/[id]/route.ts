import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "شناسه گزارش الزامی است." }, { status: 400 });
    }

    const report = await prisma.report.findUnique({
      where: { id }
    });

    if (!report) {
      return NextResponse.json({ error: "گزارش مورد نظر یافت نشد." }, { status: 404 });
    }

    const body = await request.json();
    const { status, resolutionNote } = body || {};

    const validStatuses = ["pending", "reviewing", "resolved", "dismissed"];
    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json({ error: "وضعیت جدید گزارش نامعتبر است." }, { status: 400 });
    }

    const updatedReport = await prisma.report.update({
      where: { id },
      data: {
        status,
        resolutionNote: resolutionNote !== undefined ? String(resolutionNote).trim() : report.resolutionNote,
        resolvedBy: status === "resolved" || status === "dismissed" ? auth.user.fullName : report.resolvedBy,
        resolvedAt: status === "resolved" || status === "dismissed" ? new Date() : report.resolvedAt
      }
    });

    // Record audit trail
    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "REPORT_RESOLVE",
      targetType: "Report",
      targetId: id,
      details: {
        reportId: id,
        targetType: report.targetType,
        targetId: report.targetId,
        before: { status: report.status, resolutionNote: report.resolutionNote },
        after: { status: updatedReport.status, resolutionNote: updatedReport.resolutionNote }
      }
    });

    return NextResponse.json({
      success: true,
      message: `گزارش با موفقیت به وضعیت «${
        status === "resolved"
          ? "رسیدگی و مختومه شده"
          : status === "dismissed"
          ? "رد شده / فاقد تخلف"
          : status === "reviewing"
          ? "در حال بررسی حقوقی"
          : "در انتظار"
      }» تغییر یافت.`,
      report: updatedReport
    });
  } catch (error: unknown) {
    console.error("PUT /api/admin/reports/:id error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی وضعیت گزارش" }, { status: 500 });
  }
}
