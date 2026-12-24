import assert from "node:assert/strict";
import crypto from "node:crypto";
import prisma from "../src/lib/prisma";
import {
  allocateEntryNumber,
  allocateInvoiceNumber,
  computeInvoiceTotals,
  computeVatTomans,
  ensureFinanceBootstrap,
  parseTomansBigInt,
  settleInvoiceAsPaid,
} from "../src/lib/finance";
import {
  getPermissionsForAdminRole,
  hasAdminPermission,
  isValidAdminRole,
} from "../src/lib/cms/permissions";

async function main() {
  console.log("=== YeKhoone Finance, Accounting & Gateway Test Suite ===\n");

  // 1. Pure BigInt parsing (Persian digits, commas, rejects decimals & negatives)
  assert.equal(parseTomansBigInt("۲,۵۰۰,۰۰۰ تومان"), BigInt(2_500_000));
  assert.equal(parseTomansBigInt("50000000000"), BigInt(50_000_000_000)); // > Int32 max!
  assert.equal(parseTomansBigInt("123.45"), null);
  assert.equal(parseTomansBigInt("-1000"), null);
  assert.equal(parseTomansBigInt("abc"), null);
  console.log("[PASS] 1. BigInt Toman parser (Persian digits, commas, >Int32, strict validation)");

  // 2. Exact basis-point VAT calculation (zero float drift)
  assert.equal(computeVatTomans(BigInt(1_000_000), 10), BigInt(100_000));
  assert.equal(computeVatTomans(BigInt(50_000_000_000), 10), BigInt(5_000_000_000));
  assert.equal(computeVatTomans(BigInt(1_234_567), 9), BigInt(111_111));
  assert.equal(computeVatTomans(BigInt(1_000_000), 0), BigInt(0));
  console.log("[PASS] 2. Exact BigInt VAT basis-point math");

  // 3. Multi-line invoice totals
  const invMath = computeInvoiceTotals(
    [
      { title: "اشتراک ماهانه دپارتمان", qty: 2, unitTomans: "1,500,000" },
      { title: "پکیج اضافه سازنده", qty: 1, unitTomans: "۲۵۰۰۰۰۰" },
    ],
    10
  );
  assert.equal(invMath.subtotalTomans, BigInt(5_500_000));
  assert.equal(invMath.vatTomans, BigInt(550_000));
  assert.equal(invMath.totalTomans, BigInt(6_050_000));
  assert.equal(invMath.normalizedItems.length, 2);
  console.log("[PASS] 3. Multi-line invoice totals calculation");

  // 4. RBAC matrix for finance_manager & isolation
  assert.equal(isValidAdminRole("finance_manager"), true);
  assert.equal(hasAdminPermission("super_admin", "finance:read"), true);
  assert.equal(hasAdminPermission("super_admin", "finance:write"), true);
  assert.equal(hasAdminPermission("super_admin", "finance:export"), true);
  assert.equal(hasAdminPermission("finance_manager", "finance:read"), true);
  assert.equal(hasAdminPermission("finance_manager", "finance:write"), true);
  assert.equal(hasAdminPermission("finance_manager", "finance:export"), true);
  assert.equal(hasAdminPermission("finance_manager", "admin:overview"), true);
  assert.equal(hasAdminPermission("finance_manager", "users:manage"), false);
  assert.equal(hasAdminPermission("finance_manager", "cms:publish"), false);
  assert.equal(hasAdminPermission("editor", "finance:read"), false);
  assert.equal(hasAdminPermission("moderator", "finance:read"), false);
  assert.equal(hasAdminPermission("seo_manager", "finance:read"), false);
  assert.equal(getPermissionsForAdminRole("finance_manager").length, 4);
  console.log("[PASS] 4. RBAC matrix & finance_manager isolation");

  // 5. Real PostgreSQL bootstrap + invoice settlement + reversal + idempotent payment guard
  const { settings: beforeSettings, categories } = await ensureFinanceBootstrap();
  assert.ok(categories.some((c) => c.slug === "agency_subscription"));
  assert.ok(categories.some((c) => c.slug === "developer_subscription"));
  assert.ok(categories.some((c) => c.slug === "sms_telecom"));

  const createdInvoiceIds: string[] = [];
  const createdEntryIds: string[] = [];
  const createdTxIds: string[] = [];
  const savedEntrySeq = beforeSettings.nextEntrySequence;
  const savedInvoiceSeq = beforeSettings.nextInvoiceSequence;

  try {
    // 5a. Create invoice atomically
    const inv = await prisma.$transaction(async (tx) => {
      const invoiceNumber = await allocateInvoiceNumber(tx);
      return tx.financeInvoice.create({
        data: {
          invoiceNumber: `${invoiceNumber}-TEST-${crypto.randomBytes(2).toString("hex")}`,
          planType: "agency_subscription",
          buyerName: "دپارتمان تست مالی",
          itemsJson: JSON.stringify([{ title: "اشتراک آزمایشی", qty: 1, unitTomans: "2000000" }]),
          subtotalTomans: BigInt(2_000_000),
          vatPercent: 10,
          vatTomans: BigInt(200_000),
          totalTomans: BigInt(2_200_000),
          status: "issued",
          issuedAt: new Date(),
          createdById: "test-actor",
          createdByName: "تست خودکار",
        },
      });
    });
    createdInvoiceIds.push(inv.id);

    // 5b. Settle via simulated gateway payment with idempotency check
    const authority = `SBX_TEST_${crypto.randomBytes(6).toString("hex")}`;
    const ptx = await prisma.paymentTransaction.create({
      data: {
        provider: "sandbox",
        status: "initiated",
        amountTomans: inv.totalTomans,
        amountRials: inv.totalTomans * BigInt(10),
        authority,
        description: "تست پرداخت خودکار",
        callbackUrl: "http://localhost:3000/api/payments/callback",
        invoiceId: inv.id,
      },
    });
    createdTxIds.push(ptx.id);

    // First verification claims transaction & settles invoice
    const firstClaim = await prisma.$transaction(async (tx) => {
      const claimed = await tx.paymentTransaction.updateMany({
        where: { id: ptx.id, status: "initiated" },
        data: { status: "verified", refId: "TEST-REF-1", verifiedAt: new Date() },
      });
      if (claimed.count !== 1) return { claimed: 0, entryId: null };
      const settled = await settleInvoiceAsPaid(tx, {
        invoiceId: inv.id,
        paymentMethod: "gateway",
        referenceCode: "TEST-REF-1",
        actorId: "system:gateway",
        actorName: "درگاه تست",
      });
      return { claimed: claimed.count, entryId: settled.entry?.id || null };
    });
    assert.equal(firstClaim.claimed, 1);
    assert.ok(firstClaim.entryId);
    createdEntryIds.push(firstClaim.entryId!);

    // Second concurrent/duplicate verification MUST claim 0 rows (no double credit!)
    const secondClaim = await prisma.paymentTransaction.updateMany({
      where: { id: ptx.id, status: "initiated" },
      data: { status: "verified", refId: "TEST-REF-2" },
    });
    assert.equal(secondClaim.count, 0);

    // Verify invoice is paid and linked to entry
    const paidInv = await prisma.financeInvoice.findUniqueOrThrow({ where: { id: inv.id } });
    assert.equal(paidInv.status, "paid");
    assert.equal(paidInv.paidEntryId, firstClaim.entryId);
    console.log("[PASS] 5. Atomic invoice settlement + idempotent gateway callback guard");

    // 5c. Immutable reversal test (original marked voided, reversal linked via reversedOfId)
    const revEntry = await prisma.$transaction(async (tx) => {
      const orig = await tx.financeEntry.findUniqueOrThrow({ where: { id: firstClaim.entryId! } });
      const entryNumber = await allocateEntryNumber(tx);
      const rev = await tx.financeEntry.create({
        data: {
          entryNumber: `${entryNumber}-REV-${crypto.randomBytes(2).toString("hex")}`,
          type: "refund",
          status: "confirmed",
          categoryId: orig.categoryId,
          amountTomans: orig.amountTomans,
          vatTomans: orig.vatTomans,
          totalTomans: orig.totalTomans,
          paymentMethod: orig.paymentMethod,
          referenceCode: orig.entryNumber,
          description: "سند برگشت تست",
          reversedOfId: orig.id,
          createdById: "test-actor",
          createdByName: "تست خودکار",
        },
      });
      await tx.financeEntry.update({ where: { id: orig.id }, data: { status: "voided" } });
      return rev;
    });
    createdEntryIds.push(revEntry.id);

    const checkOrig = await prisma.financeEntry.findUniqueOrThrow({ where: { id: firstClaim.entryId! } });
    assert.equal(checkOrig.status, "voided");
    assert.equal(revEntry.reversedOfId, checkOrig.id);
    console.log("[PASS] 6. Immutable ledger reversal (voided original + linked refund entry)");
  } finally {
    // Clean up all test rows & restore sequence counters
    if (createdTxIds.length > 0) {
      await prisma.paymentTransaction.deleteMany({ where: { id: { in: createdTxIds } } });
    }
    if (createdInvoiceIds.length > 0) {
      await prisma.financeInvoice.deleteMany({ where: { id: { in: createdInvoiceIds } } });
    }
    if (createdEntryIds.length > 0) {
      await prisma.financeEntry.deleteMany({ where: { id: { in: createdEntryIds } } });
    }
    await prisma.financeSettings.update({
      where: { id: "global" },
      data: {
        nextEntrySequence: savedEntrySeq,
        nextInvoiceSequence: savedInvoiceSeq,
      },
    });
    await prisma.$disconnect();
  }

  console.log("\nALL 6 FINANCE & GATEWAY TEST SUITES PASSED!");
}

main().catch((err) => {
  console.error("FINANCE TEST FAILED:", err);
  process.exit(1);
});
