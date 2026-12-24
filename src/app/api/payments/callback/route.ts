import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSiteUrl } from "@/lib/env";
import {
  allocateEntryNumber,
  ensureFinanceBootstrap,
  settleInvoiceAsPaid,
  type PaymentProvider,
} from "@/lib/finance";
import { verifyGatewayPayment } from "@/lib/paymentGateway";

/**
 * Public Iranian Payment Gateway Callback (Zarinpal / Zibal / Local Sandbox).
 * Strictly idempotent & concurrency-safe via conditional atomic updateMany.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const reqOrigin = url.origin;
  const baseUrl = getSiteUrl(reqOrigin);

  const authority =
    url.searchParams.get("Authority") ||
    url.searchParams.get("trackId") ||
    url.searchParams.get("authority") ||
    "";

  if (!authority.trim()) {
    return NextResponse.redirect(`${baseUrl}/payment/result?error=missing_authority`);
  }

  try {
    const paymentTx = await prisma.paymentTransaction.findUnique({
      where: { authority: authority.trim() },
    });

    if (!paymentTx) {
      return NextResponse.redirect(`${baseUrl}/payment/result?error=not_found`);
    }

    // Idempotency guard: already verified transactions never double-credit
    if (paymentTx.status === "verified") {
      return NextResponse.redirect(`${baseUrl}/payment/result?tx=${paymentTx.id}`);
    }

    const zarinpalStatus = (url.searchParams.get("Status") || "").toUpperCase();
    const sandboxStatus = (url.searchParams.get("status") || "").toUpperCase();
    const zibalSuccess = url.searchParams.get("success");

    const userCancelledOrFailed =
      zarinpalStatus === "NOK" ||
      sandboxStatus === "CANCEL" ||
      sandboxStatus === "NOK" ||
      zibalSuccess === "0";

    if (userCancelledOrFailed) {
      await prisma.paymentTransaction.updateMany({
        where: { id: paymentTx.id, status: "initiated" },
        data: {
          status: "cancelled",
          errorMessage: "پرداخت توسط کاربر لغو یا ناموفق اعلام شد.",
        },
      });
      return NextResponse.redirect(`${baseUrl}/payment/result?tx=${paymentTx.id}`);
    }

    const { settings } = await ensureFinanceBootstrap();
    const verifyRes = await verifyGatewayPayment({
      provider: paymentTx.provider as PaymentProvider,
      authority: paymentTx.authority || authority,
      amountRials: paymentTx.amountRials,
      sandboxMode: paymentTx.provider === "sandbox" ? true : settings.gatewaySandboxMode,
    });

    if (!verifyRes.verified) {
      await prisma.paymentTransaction.updateMany({
        where: { id: paymentTx.id, status: "initiated" },
        data: {
          status: "failed",
          errorMessage: verifyRes.error || "تأیید تراکنش بانکی ناموفق بود.",
          rawVerifyJson: verifyRes.raw ? JSON.stringify(verifyRes.raw) : null,
        },
      });
      return NextResponse.redirect(`${baseUrl}/payment/result?tx=${paymentTx.id}`);
    }

    // Atomic settlement: claim status initiated -> verified strictly once
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.paymentTransaction.updateMany({
        where: { id: paymentTx.id, status: "initiated" },
        data: {
          status: "verified",
          refId: verifyRes.refId || null,
          cardPan: verifyRes.cardPan || null,
          rawVerifyJson: verifyRes.raw ? JSON.stringify(verifyRes.raw) : null,
          verifiedAt: new Date(),
        },
      });

      if (claimed.count !== 1) {
        // Already processed concurrently by another callback hit
        return;
      }

      let financeEntryId: string | null = null;
      if (paymentTx.invoiceId) {
        const settled = await settleInvoiceAsPaid(tx, {
          invoiceId: paymentTx.invoiceId,
          paymentMethod: "gateway",
          referenceCode: verifyRes.refId || paymentTx.authority,
          actorId: "system:gateway",
          actorName: `درگاه ${paymentTx.provider}`,
        });
        financeEntryId = settled.entry?.id || null;
      } else {
        const entryNumber = await allocateEntryNumber(tx);
        const category = await tx.financeCategory.findUnique({
          where: { slug: "other_income" },
          select: { id: true },
        });
        const entry = await tx.financeEntry.create({
          data: {
            entryNumber,
            type: "income",
            status: "confirmed",
            categoryId: category?.id || null,
            amountTomans: paymentTx.amountTomans,
            vatTomans: BigInt(0),
            totalTomans: paymentTx.amountTomans,
            paymentMethod: "gateway",
            referenceCode: verifyRes.refId || paymentTx.authority,
            description: paymentTx.description,
            agencyId: paymentTx.agencyId,
            occurredAt: new Date(),
            createdById: "system:gateway",
            createdByName: `درگاه ${paymentTx.provider}`,
          },
        });
        financeEntryId = entry.id;
      }

      if (financeEntryId) {
        await tx.paymentTransaction.update({
          where: { id: paymentTx.id },
          data: { financeEntryId },
        });
      }
    });

    return NextResponse.redirect(`${baseUrl}/payment/result?tx=${paymentTx.id}`);
  } catch (error) {
    console.error("GET /api/payments/callback error:", error);
    return NextResponse.redirect(`${baseUrl}/payment/result?error=server_error`);
  }
}
