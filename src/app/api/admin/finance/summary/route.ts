import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import { ensureFinanceBootstrap } from "@/lib/finance";
import { getGatewayConfigStatus } from "@/lib/paymentGateway";

function getTehranYearMonthKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  return `${y}-${m}`;
}

function getTehranMonthLabel(date: Date): string {
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "short",
  }).format(date);
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("finance:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const url = new URL(request.url);
    const rangeParam = url.searchParams.get("range");
    const range: "30d" | "90d" | "365d" | "all" =
      rangeParam === "30d" || rangeParam === "365d" || rangeParam === "all"
        ? rangeParam
        : "90d";

    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const rangeStart =
      range === "30d"
        ? new Date(now.getTime() - 30 * dayMs)
        : range === "90d"
        ? new Date(now.getTime() - 90 * dayMs)
        : range === "365d"
        ? new Date(now.getTime() - 365 * dayMs)
        : null;

    const { settings, categories } = await ensureFinanceBootstrap();

    const [
      confirmedEntries,
      issuedInvoices,
      paymentTxList,
      otpCount,
      banSmsCount,
      totalEntriesCount,
      voidedEntriesCount,
    ] = await Promise.all([
      prisma.financeEntry.findMany({
        where: {
          status: "confirmed",
          ...(rangeStart ? { occurredAt: { gte: rangeStart } } : {}),
        },
        include: { category: { select: { id: true, slug: true, titleFa: true, type: true } } },
        orderBy: { occurredAt: "asc" },
      }),
      prisma.financeInvoice.findMany({
        where: { status: { in: ["issued", "draft", "paid"] } },
        select: { status: true, totalTomans: true, dueAt: true },
      }),
      prisma.paymentTransaction.findMany({
        select: { status: true, amountTomans: true, provider: true },
      }),
      prisma.otpCode.count({
        ...(rangeStart ? { where: { createdAt: { gte: rangeStart } } } : {}),
      }),
      prisma.blacklistedIdentifier.count({
        where: {
          smsSent: true,
          ...(rangeStart ? { createdAt: { gte: rangeStart } } : {}),
        },
      }),
      prisma.financeEntry.count(),
      prisma.financeEntry.count({ where: { status: "voided" } }),
    ]);

    let incomeTomans = BigInt(0);
    let expenseTomans = BigInt(0);
    let refundTomans = BigInt(0);
    let adjustmentTomans = BigInt(0);
    let vatCollectedTomans = BigInt(0);

    const byCategory = new Map<
      string,
      { id: string; titleFa: string; type: string; total: bigint; count: number }
    >();

    // Last 6 months buckets (Tehran timezone)
    const monthBuckets = new Map<
      string,
      { key: string; label: string; income: bigint; expense: bigint }
    >();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
      const key = getTehranYearMonthKey(d);
      monthBuckets.set(key, {
        key,
        label: getTehranMonthLabel(d),
        income: BigInt(0),
        expense: BigInt(0),
      });
    }

    for (const entry of confirmedEntries) {
      const mKey = getTehranYearMonthKey(entry.occurredAt);
      const bucket = monthBuckets.get(mKey);

      if (entry.type === "income") {
        incomeTomans += entry.totalTomans;
        vatCollectedTomans += entry.vatTomans;
        if (bucket) bucket.income += entry.totalTomans;
      } else if (entry.type === "expense") {
        expenseTomans += entry.totalTomans;
        if (bucket) bucket.expense += entry.totalTomans;
      } else if (entry.type === "refund") {
        refundTomans += entry.totalTomans;
        if (bucket) bucket.expense += entry.totalTomans;
      } else if (entry.type === "adjustment") {
        adjustmentTomans += entry.totalTomans;
      }

      const catId = entry.category?.id || `uncat-${entry.type}`;
      const existing = byCategory.get(catId);
      if (existing) {
        existing.total += entry.totalTomans;
        existing.count += 1;
      } else {
        byCategory.set(catId, {
          id: catId,
          titleFa:
            entry.category?.titleFa ||
            (entry.type === "income"
              ? "سایر درآمدها"
              : entry.type === "refund"
              ? "برگشت وجه / اصلاح"
              : entry.type === "adjustment"
              ? "سند تعدیلی"
              : "سایر هزینه‌ها"),
          type: entry.type,
          total: entry.totalTomans,
          count: 1,
        });
      }
    }

    const netProfitTomans =
      incomeTomans - expenseTomans - refundTomans + adjustmentTomans;

    let receivablesTomans = BigInt(0);
    let issuedInvoicesCount = 0;
    let paidInvoicesCount = 0;
    let draftInvoicesCount = 0;
    let overdueInvoicesCount = 0;

    for (const inv of issuedInvoices) {
      if (inv.status === "issued") {
        issuedInvoicesCount += 1;
        receivablesTomans += inv.totalTomans;
        if (inv.dueAt && inv.dueAt < now) overdueInvoicesCount += 1;
      } else if (inv.status === "paid") {
        paidInvoicesCount += 1;
      } else if (inv.status === "draft") {
        draftInvoicesCount += 1;
      }
    }

    let gatewayVerifiedTomans = BigInt(0);
    let gatewayVerifiedCount = 0;
    let gatewayInitiatedCount = 0;
    let gatewayFailedCount = 0;

    for (const ptx of paymentTxList) {
      if (ptx.status === "verified") {
        gatewayVerifiedCount += 1;
        gatewayVerifiedTomans += ptx.amountTomans;
      } else if (ptx.status === "initiated") {
        gatewayInitiatedCount += 1;
      } else if (ptx.status === "failed" || ptx.status === "cancelled") {
        gatewayFailedCount += 1;
      }
    }

    const estimatedSmsCount = otpCount + banSmsCount;
    const estimatedSmsCostTomans =
      BigInt(estimatedSmsCount) * BigInt(Math.max(0, settings.smsUnitCostTomans));

    return NextResponse.json({
      success: true,
      summary: {
        range,
        generatedAt: now.toISOString(),
        totals: {
          incomeTomans: incomeTomans.toString(),
          expenseTomans: expenseTomans.toString(),
          refundTomans: refundTomans.toString(),
          adjustmentTomans: adjustmentTomans.toString(),
          netProfitTomans: netProfitTomans.toString(),
          vatCollectedTomans: vatCollectedTomans.toString(),
          receivablesTomans: receivablesTomans.toString(),
          gatewayVerifiedTomans: gatewayVerifiedTomans.toString(),
        },
        counts: {
          totalEntries: totalEntriesCount,
          confirmedInRange: confirmedEntries.length,
          voidedEntries: voidedEntriesCount,
          issuedInvoices: issuedInvoicesCount,
          paidInvoices: paidInvoicesCount,
          draftInvoices: draftInvoicesCount,
          overdueInvoices: overdueInvoicesCount,
          gatewayVerified: gatewayVerifiedCount,
          gatewayInitiated: gatewayInitiatedCount,
          gatewayFailed: gatewayFailedCount,
        },
        smsEstimate: {
          otpCount,
          banSmsCount,
          totalEstimatedCount: estimatedSmsCount,
          unitCostTomans: settings.smsUnitCostTomans,
          estimatedCostTomans: estimatedSmsCostTomans.toString(),
        },
        monthlySeries: Array.from(monthBuckets.values()).map((b) => ({
          key: b.key,
          label: b.label,
          incomeTomans: b.income.toString(),
          expenseTomans: b.expense.toString(),
        })),
        categoryBreakdown: Array.from(byCategory.values())
          .sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0))
          .slice(0, 8)
          .map((c) => ({
            id: c.id,
            titleFa: c.titleFa,
            type: c.type,
            totalTomans: c.total.toString(),
            count: c.count,
          })),
        settings: {
          vatPercent: settings.vatPercent,
          invoicePrefix: settings.invoicePrefix,
          smsUnitCostTomans: settings.smsUnitCostTomans,
          activeGateway: settings.activeGateway,
          gatewaySandboxMode: settings.gatewaySandboxMode,
        },
        categoriesCount: categories.length,
        gatewayStatus: getGatewayConfigStatus(),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/finance/summary error:", error);
    return NextResponse.json(
      { error: "خطا در بارگذاری خلاصه مالی و حسابداری" },
      { status: 500 }
    );
  }
}
