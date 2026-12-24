import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import { getSiteUrl } from "@/lib/env";
import {
  ensureFinanceBootstrap,
  parseTomansBigInt,
  serializePaymentTx,
  type PaymentProvider,
} from "@/lib/finance";
import { getGatewayConfigStatus, requestGatewayPayment } from "@/lib/paymentGateway";

const VALID_PROVIDERS = new Set<PaymentProvider>(["zarinpal", "zibal", "sandbox"]);

export async function GET() {
  try {
    const auth = await requireAdminPermission("finance:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { settings } = await ensureFinanceBootstrap();
    const transactions = await prisma.paymentTransaction.findMany({
      include: {
        invoice: {
          select: { id: true, invoiceNumber: true, buyerName: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      success: true,
      transactions: transactions.map((t) => serializePaymentTx(t)),
      settings: {
        activeGateway: settings.activeGateway,
        gatewaySandboxMode: settings.gatewaySandboxMode,
      },
      gatewayStatus: getGatewayConfigStatus(),
    });
  } catch (error) {
    console.error("GET /api/admin/finance/payments error:", error);
    return NextResponse.json(
      { error: "خطا در بارگذاری تراکنش‌های درگاه بانکی" },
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

    const rawProvider =
      typeof body?.provider === "string" && body.provider.trim()
        ? body.provider.trim()
        : settings.activeGateway;
    const provider: PaymentProvider = VALID_PROVIDERS.has(rawProvider as PaymentProvider)
      ? (rawProvider as PaymentProvider)
      : "sandbox";

    const sandboxMode =
      provider === "sandbox"
        ? true
        : typeof body?.sandboxMode === "boolean"
        ? body.sandboxMode
        : settings.gatewaySandboxMode;

    const invoiceId =
      typeof body?.invoiceId === "string" && body.invoiceId.trim()
        ? body.invoiceId.trim()
        : null;

    let amountTomans: bigint | null = null;
    let description = "";
    let mobile: string | null = null;
    let agencyId: string | null = null;
    let orderId = `YK-${Date.now().toString(36).toUpperCase()}`;

    if (invoiceId) {
      const invoice = await prisma.financeInvoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) {
        return NextResponse.json({ error: "فاکتور مورد نظر یافت نشد." }, { status: 404 });
      }
      if (invoice.status === "paid") {
        return NextResponse.json({ error: "این فاکتور قبلاً پرداخت شده است." }, { status: 400 });
      }
      if (invoice.status === "cancelled") {
        return NextResponse.json({ error: "این فاکتور لغو شده است." }, { status: 400 });
      }
      amountTomans = invoice.totalTomans;
      description = `پرداخت فاکتور ${invoice.invoiceNumber} — ${invoice.buyerName}`;
      mobile = invoice.buyerPhone || null;
      agencyId = invoice.agencyId || null;
      orderId = invoice.invoiceNumber;

      if (invoice.status === "draft") {
        await prisma.financeInvoice.update({
          where: { id: invoice.id },
          data: { status: "issued", issuedAt: new Date() },
        });
      }
    } else {
      amountTomans = parseTomansBigInt(body?.amountTomans);
      description =
        typeof body?.description === "string" && body.description.trim()
          ? body.description.trim().slice(0, 220)
          : "پرداخت آنلاین سامانه یه‌خونه";
      mobile =
        typeof body?.mobile === "string" && body.mobile.trim()
          ? body.mobile.trim().slice(0, 20)
          : null;
    }

    if (amountTomans === null || amountTomans < BigInt(1000)) {
      return NextResponse.json(
        { error: "مبلغ لینک پرداخت باید حداقل ۱٬۰۰۰ تومان باشد." },
        { status: 400 }
      );
    }

    const reqOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return "http://localhost:3000";
      }
    })();
    const siteUrl = getSiteUrl(reqOrigin);
    const callbackUrl = `${siteUrl}/api/payments/callback`;

    const gwRes = await requestGatewayPayment({
      provider,
      amountTomans,
      description,
      callbackUrl,
      mobile,
      orderId,
      sandboxMode,
      originFallback: reqOrigin,
    });

    if (!gwRes.ok || !gwRes.authority || !gwRes.paymentUrl) {
      return NextResponse.json(
        { error: gwRes.error || "خطا در ایجاد درخواست درگاه پرداخت" },
        { status: 502 }
      );
    }

    const tx = await prisma.paymentTransaction.create({
      data: {
        provider,
        status: "initiated",
        amountTomans,
        amountRials: amountTomans * BigInt(10),
        authority: gwRes.authority,
        description,
        callbackUrl,
        invoiceId,
        agencyId,
        createdById: auth.user.id,
      },
      include: {
        invoice: {
          select: { id: true, invoiceNumber: true, buyerName: true, status: true },
        },
      },
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "FINANCE_PAYMENT_INITIATE",
      targetType: "PaymentTransaction",
      targetId: tx.id,
      details: {
        provider,
        sandboxMode,
        invoiceId,
        amountTomans: amountTomans.toString(),
        authority: gwRes.authority,
      },
    });

    return NextResponse.json({
      success: true,
      message: "لینک پرداخت آنلاین با موفقیت ایجاد شد.",
      transaction: serializePaymentTx(tx),
      paymentUrl: gwRes.paymentUrl,
    });
  } catch (error) {
    console.error("POST /api/admin/finance/payments error:", error);
    return NextResponse.json(
      { error: "خطا در صدور لینک پرداخت آنلاین" },
      { status: 500 }
    );
  }
}
