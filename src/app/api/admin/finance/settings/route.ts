import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import { ensureFinanceBootstrap } from "@/lib/finance";
import { getGatewayConfigStatus } from "@/lib/paymentGateway";

export async function GET() {
  try {
    const auth = await requireAdminPermission("finance:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { settings, categories } = await ensureFinanceBootstrap();
    return NextResponse.json({
      success: true,
      settings,
      categories,
      gatewayStatus: getGatewayConfigStatus(),
    });
  } catch (error) {
    console.error("GET /api/admin/finance/settings error:", error);
    return NextResponse.json(
      { error: "خطا در بارگذاری تنظیمات مالی" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission("finance:write");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    await ensureFinanceBootstrap();
    const body = await request.json().catch(() => ({}));

    // Optional action: add a custom finance category
    if (body?.action === "add_category") {
      const type = body?.type === "income" ? "income" : "expense";
      const titleFa = typeof body?.titleFa === "string" ? body.titleFa.trim().slice(0, 80) : "";
      if (!titleFa) {
        return NextResponse.json({ error: "عنوان دسته‌بندی الزامی است." }, { status: 400 });
      }
      const slug = `custom_${type}_${Date.now().toString(36)}`;
      const category = await prisma.financeCategory.create({
        data: { type, slug, titleFa, isActive: true },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "FINANCE_CATEGORY_CREATE",
        targetType: "FinanceCategory",
        targetId: category.id,
        details: { type, titleFa },
      });
      return NextResponse.json({
        success: true,
        message: `دسته‌بندی «${titleFa}» اضافه شد.`,
        category,
      });
    }

    const updateData: Record<string, unknown> = {};

    if (typeof body?.vatPercent === "number" && Number.isFinite(body.vatPercent)) {
      updateData.vatPercent = Math.max(0, Math.min(50, body.vatPercent));
    }
    if (typeof body?.invoicePrefix === "string") {
      const cleaned = body.invoicePrefix.replace(/[^A-Za-z0-9_-]/g, "").toUpperCase().slice(0, 8);
      if (cleaned) updateData.invoicePrefix = cleaned;
    }
    if (typeof body?.smsUnitCostTomans === "number" && Number.isFinite(body.smsUnitCostTomans)) {
      updateData.smsUnitCostTomans = Math.max(0, Math.round(body.smsUnitCostTomans));
    }
    if (
      typeof body?.activeGateway === "string" &&
      ["zarinpal", "zibal", "sandbox"].includes(body.activeGateway)
    ) {
      updateData.activeGateway = body.activeGateway;
    }
    if (typeof body?.gatewaySandboxMode === "boolean") {
      updateData.gatewaySandboxMode = body.gatewaySandboxMode;
    }
    for (const field of [
      "companyLegalName",
      "companyNationalId",
      "companyEconomicCode",
      "companyAddress",
      "companyPhone",
    ] as const) {
      if (body?.[field] !== undefined) {
        updateData[field] =
          typeof body[field] === "string" && body[field].trim()
            ? body[field].trim().slice(0, 240)
            : null;
      }
    }

    const settings = await prisma.financeSettings.update({
      where: { id: "global" },
      data: updateData,
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "FINANCE_SETTINGS_UPDATE",
      targetType: "FinanceSettings",
      targetId: "global",
      details: updateData,
    });

    return NextResponse.json({
      success: true,
      message: "تنظیمات مالی و درگاه بانکی با موفقیت ذخیره شد.",
      settings,
      gatewayStatus: getGatewayConfigStatus(),
    });
  } catch (error) {
    console.error("PUT /api/admin/finance/settings error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیره تنظیمات مالی" },
      { status: 500 }
    );
  }
}
