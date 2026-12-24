import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { normalizeDigits } from "@/lib/persianNumberWords";

export type FinanceEntryType = "income" | "expense" | "refund" | "adjustment";
export type FinanceEntryStatus = "pending" | "confirmed" | "voided";
export type FinancePaymentMethod =
  | "bank_transfer"
  | "card_to_card"
  | "gateway"
  | "cash"
  | "manual";
export type FinanceInvoiceStatus = "draft" | "issued" | "paid" | "cancelled";
export type FinanceInvoicePlanType =
  | "agency_subscription"
  | "developer_subscription"
  | "custom";
export type PaymentProvider = "zarinpal" | "zibal" | "sandbox";

export interface InvoiceLineItem {
  title: string;
  qty: number;
  unitTomans: string; // positive integer string
}

export const DEFAULT_FINANCE_CATEGORIES: Array<{
  type: "income" | "expense";
  slug: string;
  titleFa: string;
}> = [
  {
    type: "income",
    slug: "agency_subscription",
    titleFa: "اشتراک ماهانه دپارتمان املاک",
  },
  {
    type: "income",
    slug: "developer_subscription",
    titleFa: "اشتراک ماهانه شرکت سازنده (انبوه‌ساز)",
  },
  {
    type: "income",
    slug: "other_income",
    titleFa: "سایر درآمدهای عملیاتی",
  },
  {
    type: "expense",
    slug: "sms_telecom",
    titleFa: "پیامک و مخابرات (OTP / اخطار)",
  },
  {
    type: "expense",
    slug: "server_infra",
    titleFa: "سرور، هاستینگ و دامنه",
  },
  {
    type: "expense",
    slug: "marketing_ads",
    titleFa: "تبلیغات و بازاریابی",
  },
  {
    type: "expense",
    slug: "team_support",
    titleFa: "تیم، توسعه و پشتیبانی",
  },
  {
    type: "expense",
    slug: "legal_admin",
    titleFa: "هزینه‌های حقوقی، مالیاتی و اداری",
  },
];

/**
 * Strictly parses a Persian/Arabic/Latin integer Toman input into BigInt.
 * Rejects decimals, negative numbers, and non-numeric strings.
 */
export function parseTomansBigInt(input: unknown): bigint | null {
  if (typeof input === "bigint") {
    return input >= BigInt(0) ? input : null;
  }
  if (typeof input === "number") {
    if (!Number.isFinite(input) || !Number.isInteger(input) || input < 0) return null;
    return BigInt(input);
  }
  if (typeof input !== "string") return null;
  const normalized = normalizeDigits(input)
    .replace(/[,\s،٬_]/g, "")
    .replace(/تومان/g, "")
    .trim();
  if (!normalized || !/^\d+$/.test(normalized)) return null;
  try {
    return BigInt(normalized);
  } catch {
    return null;
  }
}

/**
 * Exact basis-point integer VAT calculation using BigInt (zero floating-point drift).
 * Rounds half-up to nearest Toman.
 */
export function computeVatTomans(subtotal: bigint, vatPercent: number): bigint {
  if (subtotal <= BigInt(0)) return BigInt(0);
  const safePercent = Number.isFinite(vatPercent)
    ? Math.max(0, Math.min(50, vatPercent))
    : 0;
  const basisPoints = BigInt(Math.round(safePercent * 100)); // e.g. 10% => 1000n
  if (basisPoints <= BigInt(0)) return BigInt(0);
  return (subtotal * basisPoints + BigInt(5000)) / BigInt(10000);
}

/**
 * Computes exact BigInt invoice subtotal, VAT, and grand total from line items.
 */
export function computeInvoiceTotals(
  items: InvoiceLineItem[],
  vatPercent: number
): {
  subtotalTomans: bigint;
  vatTomans: bigint;
  totalTomans: bigint;
  normalizedItems: InvoiceLineItem[];
} {
  let subtotalTomans = BigInt(0);
  const normalizedItems: InvoiceLineItem[] = [];

  for (const item of items) {
    const title = String(item?.title || "").trim();
    const qtyNum = Number(item?.qty ?? 1);
    const qty = Number.isFinite(qtyNum) && qtyNum > 0 ? Math.min(10000, Math.round(qtyNum)) : 0;
    const unit = parseTomansBigInt(item?.unitTomans);
    if (!title || qty <= 0 || unit === null || unit <= BigInt(0)) continue;
    subtotalTomans += unit * BigInt(qty);
    normalizedItems.push({
      title: title.slice(0, 180),
      qty,
      unitTomans: unit.toString(),
    });
  }

  const vatTomans = computeVatTomans(subtotalTomans, vatPercent);
  const totalTomans = subtotalTomans + vatTomans;
  return { subtotalTomans, vatTomans, totalTomans, normalizedItems };
}

export function safeParseInvoiceItems(raw: string | null | undefined): InvoiceLineItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((it) => ({
        title: typeof it?.title === "string" ? it.title : "",
        qty: Number(it?.qty || 1),
        unitTomans: String(it?.unitTomans || "0"),
      }))
      .filter((it) => it.title.trim().length > 0);
  } catch {
    return [];
  }
}

/**
 * Idempotently creates the global FinanceSettings row and default categories.
 */
export async function ensureFinanceBootstrap() {
  const settings = await prisma.financeSettings.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      currency: "TOMAN",
      vatPercent: 10,
      invoicePrefix: "YK",
      nextEntrySequence: 1001,
      nextInvoiceSequence: 1001,
      smsUnitCostTomans: 180,
      activeGateway: "sandbox",
      gatewaySandboxMode: true,
    },
    update: {},
  });

  const existingCategories = await prisma.financeCategory.findMany({
    select: { slug: true },
  });
  const existingSlugs = new Set(existingCategories.map((c) => c.slug));
  const missing = DEFAULT_FINANCE_CATEGORIES.filter((c) => !existingSlugs.has(c.slug));

  if (missing.length > 0) {
    await prisma.financeCategory.createMany({
      data: missing,
      skipDuplicates: true,
    });
  }

  const categories = await prisma.financeCategory.findMany({
    orderBy: [{ type: "asc" }, { createdAt: "asc" }],
  });

  return { settings, categories };
}

/**
 * Atomically allocates a unique sequential ledger entry number inside a PostgreSQL transaction.
 */
export async function allocateEntryNumber(
  tx: Prisma.TransactionClient
): Promise<string> {
  const updated = await tx.financeSettings.upsert({
    where: { id: "global" },
    create: { id: "global", nextEntrySequence: 1002 },
    update: { nextEntrySequence: { increment: 1 } },
    select: { invoicePrefix: true, nextEntrySequence: true },
  });
  const prefix = (updated.invoicePrefix || "YK").replace(/[^A-Za-z0-9_-]/g, "").toUpperCase() || "YK";
  const seq = updated.nextEntrySequence - 1;
  return `${prefix}-E-${seq}`;
}

/**
 * Atomically allocates a unique sequential invoice number inside a PostgreSQL transaction.
 */
export async function allocateInvoiceNumber(
  tx: Prisma.TransactionClient
): Promise<string> {
  const updated = await tx.financeSettings.upsert({
    where: { id: "global" },
    create: { id: "global", nextInvoiceSequence: 1002 },
    update: { nextInvoiceSequence: { increment: 1 } },
    select: { invoicePrefix: true, nextInvoiceSequence: true },
  });
  const prefix = (updated.invoicePrefix || "YK").replace(/[^A-Za-z0-9_-]/g, "").toUpperCase() || "YK";
  const seq = updated.nextInvoiceSequence - 1;
  return `${prefix}-INV-${seq}`;
}

/**
 * Shared atomic settlement helper used by both manual admin settlement and gateway callback verification.
 */
export async function settleInvoiceAsPaid(
  tx: Prisma.TransactionClient,
  params: {
    invoiceId: string;
    paymentMethod: FinancePaymentMethod;
    referenceCode?: string | null;
    actorId: string;
    actorName: string;
    descriptionOverride?: string;
  }
) {
  const invoice = await tx.financeInvoice.findUnique({
    where: { id: params.invoiceId },
  });
  if (!invoice) {
    throw new Error("INVOICE_NOT_FOUND");
  }
  if (invoice.status === "paid" && invoice.paidEntryId) {
    const existingEntry = await tx.financeEntry.findUnique({
      where: { id: invoice.paidEntryId },
      include: { category: true },
    });
    return { invoice, entry: existingEntry, alreadyPaid: true };
  }
  if (invoice.status === "cancelled") {
    throw new Error("INVOICE_CANCELLED");
  }

  // Resolve matching income category by planType
  const categorySlug =
    invoice.planType === "agency_subscription"
      ? "agency_subscription"
      : invoice.planType === "developer_subscription"
      ? "developer_subscription"
      : "other_income";

  const category = await tx.financeCategory.findUnique({
    where: { slug: categorySlug },
    select: { id: true },
  });

  const entryNumber = await allocateEntryNumber(tx);
  const entry = await tx.financeEntry.create({
    data: {
      entryNumber,
      type: "income",
      status: "confirmed",
      categoryId: category?.id || null,
      amountTomans: invoice.subtotalTomans,
      vatTomans: invoice.vatTomans,
      totalTomans: invoice.totalTomans,
      paymentMethod: params.paymentMethod,
      referenceCode: params.referenceCode || null,
      description:
        params.descriptionOverride ||
        `وصول فاکتور ${invoice.invoiceNumber} — ${invoice.buyerName}`,
      userId: invoice.buyerUserId || null,
      agencyId: invoice.agencyId || null,
      occurredAt: new Date(),
      createdById: params.actorId,
      createdByName: params.actorName,
    },
    include: { category: true },
  });

  // Conditional atomic update avoids race conditions under simultaneous payment callbacks
  const updatedRes = await tx.financeInvoice.updateMany({
    where: { id: invoice.id, status: { in: ["draft", "issued"] } },
    data: {
      status: "paid",
      paidEntryId: entry.id,
      issuedAt: invoice.issuedAt || new Date(),
    },
  });

  if (updatedRes.count === 0) {
    throw new Error("INVOICE_CONCURRENT_UPDATE");
  }

  const updatedInvoice = await tx.financeInvoice.findUniqueOrThrow({
    where: { id: invoice.id },
  });

  return { invoice: updatedInvoice, entry, alreadyPaid: false };
}

export function serializeEntry<
  T extends {
    amountTomans: bigint;
    vatTomans: bigint;
    totalTomans: bigint;
    occurredAt: Date;
    createdAt: Date;
  }
>(entry: T) {
  return {
    ...entry,
    amountTomans: entry.amountTomans.toString(),
    vatTomans: entry.vatTomans.toString(),
    totalTomans: entry.totalTomans.toString(),
    occurredAt: entry.occurredAt.toISOString(),
    createdAt: entry.createdAt.toISOString(),
  };
}

export function serializeInvoice<
  T extends {
    subtotalTomans: bigint;
    vatTomans: bigint;
    totalTomans: bigint;
    itemsJson: string;
    dueAt: Date | null;
    issuedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    paymentTransactions?: Array<{
      id: string;
      provider: string;
      status: string;
      amountTomans: bigint;
      amountRials: bigint;
      authority: string | null;
      refId: string | null;
      createdAt: Date;
    }>;
  }
>(invoice: T) {
  return {
    ...invoice,
    items: safeParseInvoiceItems(invoice.itemsJson),
    subtotalTomans: invoice.subtotalTomans.toString(),
    vatTomans: invoice.vatTomans.toString(),
    totalTomans: invoice.totalTomans.toString(),
    dueAt: invoice.dueAt ? invoice.dueAt.toISOString() : null,
    issuedAt: invoice.issuedAt ? invoice.issuedAt.toISOString() : null,
    createdAt: invoice.createdAt.toISOString(),
    updatedAt: invoice.updatedAt.toISOString(),
    ...(invoice.paymentTransactions
      ? {
          paymentTransactions: invoice.paymentTransactions.map((pt) => ({
            ...pt,
            amountTomans: pt.amountTomans.toString(),
            amountRials: pt.amountRials.toString(),
            createdAt: pt.createdAt.toISOString(),
          })),
        }
      : {}),
  };
}

export function serializePaymentTx<
  T extends {
    amountTomans: bigint;
    amountRials: bigint;
    verifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    invoice?: {
      id: string;
      invoiceNumber: string;
      buyerName: string;
      status: string;
    } | null;
  }
>(tx: T) {
  return {
    ...tx,
    amountTomans: tx.amountTomans.toString(),
    amountRials: tx.amountRials.toString(),
    verifiedAt: tx.verifiedAt ? tx.verifiedAt.toISOString() : null,
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
  };
}
