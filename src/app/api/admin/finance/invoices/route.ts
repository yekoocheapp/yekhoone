import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import {
  allocateInvoiceNumber,
  computeInvoiceTotals,
  ensureFinanceBootstrap,
  serializeEntry,
  serializeInvoice,
  settleInvoiceAsPaid,
  type FinanceInvoicePlanType,
  type FinancePaymentMethod,
  type InvoiceLineItem,
} from "@/lib/finance";

const VALID_PLAN_TYPES = new Set<FinanceInvoicePlanType>([
  "agency_subscription",
  "developer_subscription",
  "custom",
]);
const VALID_METHODS = new Set<FinancePaymentMethod>([
  "bank_transfer",
  "card_to_card",
  "gateway",
  "cash",
  "manual",
]);

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("finance:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { settings } = await ensureFinanceBootstrap();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";

    const whereClause: Record<string, unknown> = {};
    if (status && ["draft", "issued", "paid", "cancelled"].includes(status)) {
      whereClause.status = status;
    }

    const [invoices, agencies] = await Promise.all([
      prisma.financeInvoice.findMany({
        where: whereClause,
        include: {
          paymentTransactions: {
            select: {
              id: true,
              provider: true,
              status: true,
              amountTomans: true,
              amountRials: true,
              authority: true,
              refId: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.agency.findMany({
        select: { id: true, name: true, phone: true },
        orderBy: { name: "asc" },
        take: 100,
      }),
    ]);

    return NextResponse.json({
      success: true,
      invoices: invoices.map((inv) => serializeInvoice(inv)),
      settings,
      agencies,
    });
  } catch (error) {
    console.error("GET /api/admin/finance/invoices error:", error);
    return NextResponse.json(
      { error: "خطا در بارگذاری لیست فاکتورها" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission("finance:write");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const { settings } = await ensureFinanceBootstrap();

    const buyerName =
      typeof body?.buyerName === "string" ? body.buyerName.trim().slice(0, 150) : "";
    if (!buyerName) {
      return NextResponse.json({ error: "نام خریدار / دپارتمان الزامی است." }, { status: 400 });
    }

    const buyerPhone =
      typeof body?.buyerPhone === "string" && body.buyerPhone.trim()
        ? body.buyerPhone.trim().slice(0, 40)
        : null;
    const agencyId =
      typeof body?.agencyId === "string" && body.agencyId.trim()
        ? body.agencyId.trim()
        : null;
    const rawPlanType = typeof body?.planType === "string" ? body.planType.trim() : "custom";
    const planType: FinanceInvoicePlanType = VALID_PLAN_TYPES.has(
      rawPlanType as FinanceInvoicePlanType
    )
      ? (rawPlanType as FinanceInvoicePlanType)
      : "custom";

    const rawItems = Array.isArray(body?.items) ? (body.items as InvoiceLineItem[]) : [];
    const applyVat = body?.applyVat !== false;
    const vatPercent = applyVat
      ? typeof body?.vatPercent === "number" && Number.isFinite(body.vatPercent)
        ? Math.max(0, Math.min(50, body.vatPercent))
        : settings.vatPercent
      : 0;

    const { subtotalTomans, vatTomans, totalTomans, normalizedItems } =
      computeInvoiceTotals(rawItems, vatPercent);

    if (normalizedItems.length === 0 || subtotalTomans <= BigInt(0)) {
      return NextResponse.json(
        { error: "حداقل یک ردیف معتبر با مبلغ مثبت در فاکتور الزامی است." },
        { status: 400 }
      );
    }

    const issueImmediately = body?.status === "issued";
    let dueAt: Date | null = null;
    if (typeof body?.dueAt === "string" && body.dueAt.trim()) {
      const parsed = new Date(body.dueAt);
      if (!Number.isNaN(parsed.getTime())) dueAt = parsed;
    }

    const created = await prisma.$transaction(async (tx) => {
      const invoiceNumber = await allocateInvoiceNumber(tx);
      return tx.financeInvoice.create({
        data: {
          invoiceNumber,
          planType,
          buyerName,
          buyerPhone,
          agencyId,
          itemsJson: JSON.stringify(normalizedItems),
          subtotalTomans,
          vatPercent,
          vatTomans,
          totalTomans,
          status: issueImmediately ? "issued" : "draft",
          issuedAt: issueImmediately ? new Date() : null,
          dueAt,
          createdById: auth.user!.id,
          createdByName: auth.user!.fullName,
        },
        include: { paymentTransactions: true },
      });
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "FINANCE_INVOICE_CREATE",
      targetType: "FinanceInvoice",
      targetId: created.id,
      details: {
        invoiceNumber: created.invoiceNumber,
        planType: created.planType,
        totalTomans: created.totalTomans.toString(),
        status: created.status,
      },
    });

    return NextResponse.json({
      success: true,
      message: `فاکتور ${created.invoiceNumber} با موفقیت ایجاد شد.`,
      invoice: serializeInvoice(created),
    });
  } catch (error) {
    console.error("POST /api/admin/finance/invoices error:", error);
    return NextResponse.json({ error: "خطا در صدور فاکتور" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission("finance:write");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const invoiceId = typeof body?.invoiceId === "string" ? body.invoiceId.trim() : "";
    const action = typeof body?.action === "string" ? body.action.trim() : "";

    if (!invoiceId || !["issue", "mark_paid", "cancel"].includes(action)) {
      return NextResponse.json(
        { error: "درخواست تغییر وضعیت فاکتور نامعتبر است." },
        { status: 400 }
      );
    }

    if (action === "issue") {
      const existing = await prisma.financeInvoice.findUnique({ where: { id: invoiceId } });
      if (!existing) {
        return NextResponse.json({ error: "فاکتور یافت نشد." }, { status: 404 });
      }
      if (existing.status !== "draft") {
        return NextResponse.json({ error: "فقط فاکتور پیش‌نویس قابل صدور است." }, { status: 400 });
      }
      const updated = await prisma.financeInvoice.update({
        where: { id: invoiceId },
        data: { status: "issued", issuedAt: new Date() },
        include: { paymentTransactions: true },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "FINANCE_INVOICE_ISSUE",
        targetType: "FinanceInvoice",
        targetId: updated.id,
        details: { invoiceNumber: updated.invoiceNumber },
      });
      return NextResponse.json({
        success: true,
        message: `فاکتور ${updated.invoiceNumber} رسماً صادر شد.`,
        invoice: serializeInvoice(updated),
      });
    }

    if (action === "cancel") {
      const existing = await prisma.financeInvoice.findUnique({ where: { id: invoiceId } });
      if (!existing) {
        return NextResponse.json({ error: "فاکتور یافت نشد." }, { status: 404 });
      }
      if (existing.status === "paid") {
        return NextResponse.json(
          { error: "فاکتور پرداخت‌شده قابل لغو نیست؛ برای برگشت وجه از دفتر کل سند معکوس ثبت کنید." },
          { status: 400 }
        );
      }
      const updated = await prisma.financeInvoice.update({
        where: { id: invoiceId },
        data: { status: "cancelled" },
        include: { paymentTransactions: true },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "FINANCE_INVOICE_CANCEL",
        targetType: "FinanceInvoice",
        targetId: updated.id,
        details: { invoiceNumber: updated.invoiceNumber },
      });
      return NextResponse.json({
        success: true,
        message: `فاکتور ${updated.invoiceNumber} لغو شد.`,
        invoice: serializeInvoice(updated),
      });
    }

    // mark_paid: atomic settlement creating confirmed FinanceEntry
    const rawMethod = typeof body?.paymentMethod === "string" ? body.paymentMethod.trim() : "bank_transfer";
    const paymentMethod: FinancePaymentMethod = VALID_METHODS.has(rawMethod as FinancePaymentMethod)
      ? (rawMethod as FinancePaymentMethod)
      : "bank_transfer";
    const referenceCode =
      typeof body?.referenceCode === "string" && body.referenceCode.trim()
        ? body.referenceCode.trim().slice(0, 100)
        : null;

    const settled = await prisma.$transaction((tx) =>
      settleInvoiceAsPaid(tx, {
        invoiceId,
        paymentMethod,
        referenceCode,
        actorId: auth.user!.id,
        actorName: auth.user!.fullName,
      })
    );

    if (!settled.alreadyPaid) {
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "FINANCE_INVOICE_PAID",
        targetType: "FinanceInvoice",
        targetId: settled.invoice.id,
        details: {
          invoiceNumber: settled.invoice.invoiceNumber,
          entryNumber: settled.entry?.entryNumber,
          paymentMethod,
          referenceCode,
          totalTomans: settled.invoice.totalTomans.toString(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      alreadyPaid: settled.alreadyPaid,
      message: settled.alreadyPaid
        ? "این فاکتور قبلاً به‌عنوان پرداخت‌شده ثبت شده بود."
        : `وصول فاکتور ${settled.invoice.invoiceNumber} ثبت و سند درآمد ${settled.entry?.entryNumber} در دفتر کل ایجاد شد.`,
      invoice: serializeInvoice(settled.invoice),
      entry: settled.entry ? serializeEntry(settled.entry) : null,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "INVOICE_NOT_FOUND") {
      return NextResponse.json({ error: "فاکتور یافت نشد." }, { status: 404 });
    }
    if (code === "INVOICE_CANCELLED") {
      return NextResponse.json({ error: "امکان ثبت وصول برای فاکتور لغوشده وجود ندارد." }, { status: 400 });
    }
    if (code === "INVOICE_CONCURRENT_UPDATE") {
      return NextResponse.json({ error: "وضعیت این فاکتور همزمان تغییر کرده است؛ صفحه را تازه‌سازی کنید." }, { status: 409 });
    }
    console.error("PATCH /api/admin/finance/invoices error:", error);
    return NextResponse.json({ error: "خطا در تغییر وضعیت فاکتور" }, { status: 500 });
  }
}
