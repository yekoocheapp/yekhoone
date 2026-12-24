import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import {
  allocateEntryNumber,
  computeVatTomans,
  ensureFinanceBootstrap,
  parseTomansBigInt,
  serializeEntry,
  type FinanceEntryType,
  type FinancePaymentMethod,
} from "@/lib/finance";

const VALID_TYPES = new Set<FinanceEntryType>(["income", "expense", "refund", "adjustment"]);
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

    const { categories } = await ensureFinanceBootstrap();

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const categoryId = searchParams.get("categoryId")?.trim() || "";
    const paymentMethod = searchParams.get("paymentMethod")?.trim() || "";
    const q = searchParams.get("q")?.trim() || "";

    const whereClause: Record<string, unknown> = {};
    if (type && VALID_TYPES.has(type as FinanceEntryType)) whereClause.type = type;
    if (status && ["pending", "confirmed", "voided"].includes(status)) whereClause.status = status;
    if (categoryId) whereClause.categoryId = categoryId;
    if (paymentMethod && VALID_METHODS.has(paymentMethod as FinancePaymentMethod)) {
      whereClause.paymentMethod = paymentMethod;
    }
    if (q) {
      whereClause.OR = [
        { entryNumber: { contains: q, mode: "insensitive" } },
        { referenceCode: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const [entries, agencies] = await Promise.all([
      prisma.financeEntry.findMany({
        where: whereClause,
        include: { category: { select: { id: true, slug: true, titleFa: true, type: true } } },
        orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
        take: 150,
      }),
      prisma.agency.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 100,
      }),
    ]);

    return NextResponse.json({
      success: true,
      entries: entries.map((e) => serializeEntry(e)),
      categories,
      agencies,
    });
  } catch (error) {
    console.error("GET /api/admin/finance/entries error:", error);
    return NextResponse.json(
      { error: "خطا در بارگذاری دفتر کل اسناد مالی" },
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

    // Immutable Reversal Action (no hard-delete allowed in accounting)
    if (body?.action === "reverse") {
      const entryId = typeof body?.entryId === "string" ? body.entryId.trim() : "";
      const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";
      if (!entryId) {
        return NextResponse.json({ error: "شناسه سند اصلی نامعتبر است." }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const orig = await tx.financeEntry.findUnique({ where: { id: entryId } });
        if (!orig) throw new Error("NOT_FOUND");
        if (orig.status === "voided") throw new Error("ALREADY_VOIDED");
        if (orig.reversedOfId) throw new Error("CANNOT_REVERSE_REVERSAL");

        const entryNumber = await allocateEntryNumber(tx);
        const reversalType: FinanceEntryType =
          orig.type === "income" ? "refund" : "adjustment";

        const reversal = await tx.financeEntry.create({
          data: {
            entryNumber,
            type: reversalType,
            status: "confirmed",
            categoryId: orig.categoryId,
            amountTomans: orig.amountTomans,
            vatTomans: orig.vatTomans,
            totalTomans: orig.totalTomans,
            paymentMethod: orig.paymentMethod,
            referenceCode: orig.entryNumber,
            description: reason
              ? `سند معکوس/اصلاحی برای ${orig.entryNumber} — ${reason}`
              : `سند معکوس/اصلاحی برای ${orig.entryNumber}`,
            userId: orig.userId,
            agencyId: orig.agencyId,
            occurredAt: new Date(),
            createdById: auth.user!.id,
            createdByName: auth.user!.fullName,
            reversedOfId: orig.id,
          },
          include: { category: { select: { id: true, slug: true, titleFa: true, type: true } } },
        });

        await tx.financeEntry.update({
          where: { id: orig.id },
          data: { status: "voided" },
        });

        return { orig, reversal };
      });

      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "FINANCE_ENTRY_REVERSE",
        targetType: "FinanceEntry",
        targetId: result.orig.id,
        details: {
          originalNumber: result.orig.entryNumber,
          reversalNumber: result.reversal.entryNumber,
          totalTomans: result.reversal.totalTomans.toString(),
          reason,
        },
      });

      return NextResponse.json({
        success: true,
        message: `سند معکوس ${result.reversal.entryNumber} ثبت و سند اصلی باطل (Voided) شد.`,
        entry: serializeEntry(result.reversal),
      });
    }

    // Standard Create Ledger Entry
    const rawType = typeof body?.type === "string" ? body.type.trim() : "";
    if (!VALID_TYPES.has(rawType as FinanceEntryType)) {
      return NextResponse.json({ error: "نوع سند مالی نامعتبر است." }, { status: 400 });
    }
    const type = rawType as FinanceEntryType;

    const amountTomans = parseTomansBigInt(body?.amountTomans);
    if (amountTomans === null || amountTomans <= BigInt(0)) {
      return NextResponse.json(
        { error: "مبلغ باید یک عدد صحیح مثبت به تومان باشد." },
        { status: 400 }
      );
    }

    const description =
      typeof body?.description === "string" ? body.description.trim().slice(0, 400) : "";
    if (!description) {
      return NextResponse.json({ error: "شرح سند مالی الزامی است." }, { status: 400 });
    }

    const rawMethod = typeof body?.paymentMethod === "string" ? body.paymentMethod.trim() : "bank_transfer";
    const paymentMethod: FinancePaymentMethod = VALID_METHODS.has(rawMethod as FinancePaymentMethod)
      ? (rawMethod as FinancePaymentMethod)
      : "bank_transfer";

    const applyVat = Boolean(body?.applyVat);
    const explicitVat = body?.vatTomans !== undefined ? parseTomansBigInt(body.vatTomans) : null;
    const vatTomans =
      explicitVat !== null
        ? explicitVat
        : applyVat
        ? computeVatTomans(amountTomans, settings.vatPercent)
        : BigInt(0);
    const totalTomans = amountTomans + vatTomans;

    const categoryId =
      typeof body?.categoryId === "string" && body.categoryId.trim()
        ? body.categoryId.trim()
        : null;
    const agencyId =
      typeof body?.agencyId === "string" && body.agencyId.trim()
        ? body.agencyId.trim()
        : null;
    const referenceCode =
      typeof body?.referenceCode === "string" && body.referenceCode.trim()
        ? body.referenceCode.trim().slice(0, 100)
        : null;

    let occurredAt = new Date();
    if (typeof body?.occurredAt === "string" && body.occurredAt.trim()) {
      const parsed = new Date(body.occurredAt);
      if (!Number.isNaN(parsed.getTime())) occurredAt = parsed;
    }

    const created = await prisma.$transaction(async (tx) => {
      const entryNumber = await allocateEntryNumber(tx);
      return tx.financeEntry.create({
        data: {
          entryNumber,
          type,
          status: "confirmed",
          categoryId,
          amountTomans,
          vatTomans,
          totalTomans,
          paymentMethod,
          referenceCode,
          description,
          agencyId,
          occurredAt,
          createdById: auth.user!.id,
          createdByName: auth.user!.fullName,
        },
        include: { category: { select: { id: true, slug: true, titleFa: true, type: true } } },
      });
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "FINANCE_ENTRY_CREATE",
      targetType: "FinanceEntry",
      targetId: created.id,
      details: {
        entryNumber: created.entryNumber,
        type: created.type,
        totalTomans: created.totalTomans.toString(),
        paymentMethod: created.paymentMethod,
      },
    });

    return NextResponse.json({
      success: true,
      message: `سند مالی ${created.entryNumber} با موفقیت در دفتر کل ثبت شد.`,
      entry: serializeEntry(created),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "NOT_FOUND") {
      return NextResponse.json({ error: "سند مورد نظر یافت نشد." }, { status: 404 });
    }
    if (code === "ALREADY_VOIDED") {
      return NextResponse.json({ error: "این سند قبلاً باطل و معکوس شده است." }, { status: 400 });
    }
    if (code === "CANNOT_REVERSE_REVERSAL") {
      return NextResponse.json({ error: "امکان معکوس کردن مجدد یک سند اصلاحی وجود ندارد." }, { status: 400 });
    }
    console.error("POST /api/admin/finance/entries error:", error);
    return NextResponse.json({ error: "خطا در ثبت سند مالی" }, { status: 500 });
  }
}
