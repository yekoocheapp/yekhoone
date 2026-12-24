import crypto from "node:crypto";
import { getSiteUrl } from "@/lib/env";
import type { PaymentProvider } from "@/lib/finance";

export interface GatewayConfigStatus {
  zarinpalConfigured: boolean;
  zibalConfigured: boolean;
  sandboxEnvForced: boolean;
  providers: Array<{
    key: PaymentProvider;
    labelFa: string;
    configured: boolean;
    supportsSandbox: boolean;
    noteFa: string;
  }>;
}

export function getGatewayConfigStatus(): GatewayConfigStatus {
  const zarinpalMerchant = (process.env.ZARINPAL_MERCHANT_ID || "").trim();
  const zibalMerchant = (process.env.ZIBAL_MERCHANT_ID || "").trim();
  const sandboxEnvForced =
    (process.env.PAYMENT_SANDBOX || "").trim().toLowerCase() === "true";

  const zarinpalConfigured = zarinpalMerchant.length >= 16;
  const zibalConfigured = zibalMerchant.length >= 4;

  return {
    zarinpalConfigured,
    zibalConfigured,
    sandboxEnvForced,
    providers: [
      {
        key: "sandbox",
        labelFa: "شبیه‌ساز محلی (Sandbox)",
        configured: true,
        supportsSandbox: true,
        noteFa: "آماده برای تست کامل چرخه صدور لینک، پرداخت و تأیید خودکار بدون کلید واقعی",
      },
      {
        key: "zarinpal",
        labelFa: "زرین‌پال (Zarinpal v4)",
        configured: zarinpalConfigured,
        supportsSandbox: true,
        noteFa: zarinpalConfigured
          ? "کلید ZARINPAL_MERCHANT_ID تنظیم شده است"
          : "در انتظار افزودن ZARINPAL_MERCHANT_ID به فایل .env.local",
      },
      {
        key: "zibal",
        labelFa: "زیبال (Zibal v1)",
        configured: zibalConfigured,
        supportsSandbox: true,
        noteFa: zibalConfigured
          ? "کلید ZIBAL_MERCHANT_ID تنظیم شده است"
          : "در انتظار افزودن ZIBAL_MERCHANT_ID به فایل .env.local (حالت سندباکس با کلید zibal قابل تست است)",
      },
    ],
  };
}

export async function requestGatewayPayment(params: {
  provider: PaymentProvider;
  amountTomans: bigint;
  description: string;
  callbackUrl: string;
  mobile?: string | null;
  orderId: string;
  sandboxMode: boolean;
  originFallback?: string;
}): Promise<{
  ok: boolean;
  authority?: string;
  paymentUrl?: string;
  raw?: unknown;
  error?: string;
}> {
  const amountRials = params.amountTomans * BigInt(10);
  if (amountRials < BigInt(10000)) {
    return {
      ok: false,
      error: "حداقل مبلغ قابل پرداخت درگاه بانکی ۱٬۰۰۰ تومان (۱۰٬۰۰۰ ریال) است.",
    };
  }

  // Local Sandbox Simulator
  if (params.provider === "sandbox") {
    const authority = `SBX_${crypto.randomBytes(12).toString("hex")}`;
    const baseUrl = getSiteUrl(params.originFallback || "http://localhost:3000");
    return {
      ok: true,
      authority,
      paymentUrl: `${baseUrl}/payment/sandbox/${authority}`,
      raw: { provider: "sandbox", mode: "local_simulator" },
    };
  }

  if (params.provider === "zarinpal") {
    const merchantId = (process.env.ZARINPAL_MERCHANT_ID || "").trim();
    const useSandbox = params.sandboxMode || !merchantId;
    if (!merchantId && !params.sandboxMode) {
      return {
        ok: false,
        error: "کلید ZARINPAL_MERCHANT_ID تنظیم نشده است. حالت Sandbox را فعال کنید یا کلید را در .env.local قرار دهید.",
      };
    }

    const endpoint = useSandbox
      ? "https://sandbox.zarinpal.com/pg/v4/payment/request.json"
      : "https://payment.zarinpal.com/pg/v4/payment/request.json";
    const startPayBase = useSandbox
      ? "https://sandbox.zarinpal.com/pg/StartPay/"
      : "https://www.zarinpal.com/pg/StartPay/";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          merchant_id: merchantId || "00000000-0000-0000-0000-000000000000",
          amount: Number(amountRials),
          currency: "IRR",
          callback_url: params.callbackUrl,
          description: params.description.slice(0, 250),
          metadata: {
            ...(params.mobile ? { mobile: params.mobile } : {}),
            order_id: params.orderId,
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { code?: number; authority?: string; message?: string };
        errors?: { message?: string; code?: number };
      };
      if (json?.data?.code === 100 && json.data.authority) {
        return {
          ok: true,
          authority: json.data.authority,
          paymentUrl: `${startPayBase}${json.data.authority}`,
          raw: json,
        };
      }
      return {
        ok: false,
        error:
          json?.errors?.message ||
          json?.data?.message ||
          "درگاه زرین‌پال درخواست ایجاد تراکنش را رد کرد.",
        raw: json,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? `خطای ارتباط با زرین‌پال: ${err.message}` : "خطای شبکه در اتصال به زرین‌پال",
      };
    }
  }

  if (params.provider === "zibal") {
    const envMerchant = (process.env.ZIBAL_MERCHANT_ID || "").trim();
    const merchant = params.sandboxMode || !envMerchant ? "zibal" : envMerchant;
    if (!envMerchant && !params.sandboxMode) {
      return {
        ok: false,
        error: "کلید ZIBAL_MERCHANT_ID تنظیم نشده است. حالت Sandbox را فعال کنید یا کلید را در .env.local قرار دهید.",
      };
    }

    try {
      const res = await fetch("https://gateway.zibal.ir/v1/request", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          merchant,
          amount: Number(amountRials),
          callbackUrl: params.callbackUrl,
          description: params.description.slice(0, 250),
          orderId: params.orderId,
          ...(params.mobile ? { mobile: params.mobile } : {}),
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        result?: number;
        trackId?: number | string;
        message?: string;
      };
      if (json?.result === 100 && json.trackId) {
        const trackIdStr = String(json.trackId);
        return {
          ok: true,
          authority: trackIdStr,
          paymentUrl: `https://gateway.zibal.ir/start/${trackIdStr}`,
          raw: json,
        };
      }
      return {
        ok: false,
        error: json?.message || "درگاه زیبال درخواست ایجاد تراکنش را رد کرد.",
        raw: json,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? `خطای ارتباط با زیبال: ${err.message}` : "خطای شبکه در اتصال به زیبال",
      };
    }
  }

  return { ok: false, error: "درگاه پرداخت انتخاب‌شده نامعتبر است." };
}

export async function verifyGatewayPayment(params: {
  provider: PaymentProvider;
  authority: string;
  amountRials: bigint;
  sandboxMode: boolean;
}): Promise<{
  verified: boolean;
  refId?: string;
  cardPan?: string;
  raw?: unknown;
  error?: string;
}> {
  if (params.provider === "sandbox") {
    const refId = `SBX-REF-${Date.now().toString().slice(-8)}`;
    return {
      verified: true,
      refId,
      cardPan: "6219-86**-****-1234",
      raw: { provider: "sandbox", verified: true, refId },
    };
  }

  if (params.provider === "zarinpal") {
    const merchantId = (process.env.ZARINPAL_MERCHANT_ID || "").trim();
    const useSandbox = params.sandboxMode || !merchantId;
    const endpoint = useSandbox
      ? "https://sandbox.zarinpal.com/pg/v4/payment/verify.json"
      : "https://payment.zarinpal.com/pg/v4/payment/verify.json";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          merchant_id: merchantId || "00000000-0000-0000-0000-000000000000",
          amount: Number(params.amountRials),
          authority: params.authority,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { code?: number; ref_id?: number | string; card_pan?: string; message?: string };
        errors?: { message?: string };
      };
      if (json?.data?.code === 100 || json?.data?.code === 101) {
        return {
          verified: true,
          refId: json.data.ref_id ? String(json.data.ref_id) : undefined,
          cardPan: json.data.card_pan || undefined,
          raw: json,
        };
      }
      return {
        verified: false,
        error: json?.errors?.message || json?.data?.message || "تأیید تراکنش توسط زرین‌پال انجام نشد.",
        raw: json,
      };
    } catch (err) {
      return {
        verified: false,
        error: err instanceof Error ? err.message : "خطای ارتباط در تأیید زرین‌پال",
      };
    }
  }

  if (params.provider === "zibal") {
    const envMerchant = (process.env.ZIBAL_MERCHANT_ID || "").trim();
    const merchant = params.sandboxMode || !envMerchant ? "zibal" : envMerchant;
    try {
      const res = await fetch("https://gateway.zibal.ir/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          merchant,
          trackId: Number(params.authority) || params.authority,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        result?: number;
        refNumber?: number | string;
        cardNumber?: string;
        amount?: number;
        message?: string;
      };
      if (json?.result === 100 || json?.result === 201) {
        // Verify exact amount matches when returned by gateway
        if (
          typeof json.amount === "number" &&
          BigInt(Math.round(json.amount)) !== params.amountRials
        ) {
          return {
            verified: false,
            error: "مبلغ بازگشتی از درگاه با مبلغ تراکنش مطابقت ندارد.",
            raw: json,
          };
        }
        return {
          verified: true,
          refId: json.refNumber ? String(json.refNumber) : undefined,
          cardPan: json.cardNumber || undefined,
          raw: json,
        };
      }
      return {
        verified: false,
        error: json?.message || "تأیید تراکنش توسط زیبال انجام نشد.",
        raw: json,
      };
    } catch (err) {
      return {
        verified: false,
        error: err instanceof Error ? err.message : "خطای ارتباط در تأیید زیبال",
      };
    }
  }

  return { verified: false, error: "ارائه‌دهنده درگاه نامعتبر است." };
}
