import { NextResponse } from "next/server";
import {
  handleIncomingBotUpdate,
  parseWhatsAppWebhookUpdates
} from "@/lib/messenger";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  timingSafeEqualStrings,
  verifyMetaHubSignature,
  verifyWahaHmacSignature
} from "@/lib/webhookSecurity";
import { requireModule } from "@/lib/modules/moduleGuard";

/**
 * Meta WhatsApp Business Cloud API Webhook verification challenge
 */
export async function GET(request: Request) {
  const modBlock = await requireModule("messengerBots");
  if (modBlock) return modBlock;

  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "Webhook verify token is not configured" },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    challenge &&
    timingSafeEqualStrings(token, expected)
  ) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" }
    });
  }

  return NextResponse.json(
    { ok: false, error: "Webhook verification failed" },
    { status: 403 }
  );
}

/**
 * Fail-closed dual-driver WhatsApp incoming webhook handler.
 * Supports:
 * - Official Meta Cloud API (`X-Hub-Signature-256` with `WHATSAPP_APP_SECRET`)
 * - Self-hosted WAHA HMAC (`X-Webhook-Hmac` + `X-Webhook-Hmac-Algorithm` with `WHATSAPP_WEBHOOK_SECRET`)
 * - Self-hosted Evolution API v2 / WAHA header secret (`x-whatsapp-webhook-secret`, `x-webhook-secret`, or `apikey` with `WHATSAPP_WEBHOOK_SECRET`)
 */
export async function POST(request: Request) {
  try {
    const modBlock = await requireModule("messengerBots");
    if (modBlock) return modBlock;

    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`webhook-wa:${clientIp}`, 120, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { ok: false, error: "Rate limit exceeded" },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
    const webhookSecret = process.env.WHATSAPP_WEBHOOK_SECRET?.trim();

    // Fail-closed: reject traffic if neither Meta App Secret nor Webhook Secret is configured
    if (!appSecret && !webhookSecret) {
      return NextResponse.json(
        { ok: false, error: "Webhook secret is not configured" },
        { status: 503 }
      );
    }

    const rawBody = await request.text();

    // Header-only authentication (never accept secrets in URL query params)
    const hubSig = request.headers.get("x-hub-signature-256");
    const isMetaAuthorized = Boolean(
      appSecret && hubSig && verifyMetaHubSignature(rawBody, hubSig, appSecret)
    );

    const wahaHmac = request.headers.get("x-webhook-hmac");
    const wahaAlgo = request.headers.get("x-webhook-hmac-algorithm");
    const isWahaHmacAuthorized = Boolean(
      webhookSecret &&
        wahaHmac &&
        verifyWahaHmacSignature(rawBody, wahaHmac, webhookSecret, wahaAlgo)
    );

    const providedSecret =
      request.headers.get("x-whatsapp-webhook-secret")?.trim() ||
      request.headers.get("x-webhook-secret")?.trim() ||
      request.headers.get("apikey")?.trim();
    const isSecretAuthorized = Boolean(
      webhookSecret && timingSafeEqualStrings(providedSecret, webhookSecret)
    );

    if (!isMetaAuthorized && !isWahaHmacAuthorized && !isSecretAuthorized) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized webhook" },
        { status: 401 }
      );
    }

    let body: Record<string, unknown> | null = null;
    try {
      body = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : null;
    } catch {
      return NextResponse.json({ ok: true, ignored: true });
    }
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const updates = parseWhatsAppWebhookUpdates(body);
    const actions: string[] = [];
    for (const u of updates) {
      const res = await handleIncomingBotUpdate(u);
      actions.push(res.action);
    }

    return NextResponse.json({ ok: true, count: updates.length, actions });
  } catch (error) {
    console.error("POST /api/webhooks/whatsapp error:", error);
    // Return 200 after authenticated parsing failure to prevent infinite webhook retry storms
    return NextResponse.json({ ok: true, error: "handled" });
  }
}
