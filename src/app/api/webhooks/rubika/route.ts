import { NextResponse } from "next/server";
import { handleIncomingBotUpdate } from "@/lib/messenger";
import { parseRubikaWebhookUpdate } from "@/lib/messenger/adapters/rubika";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { timingSafeEqualStrings } from "@/lib/webhookSecurity";
import { requireModule } from "@/lib/modules/moduleGuard";

export async function POST(request: Request) {
  try {
    const modBlock = await requireModule("messengerBots");
    if (modBlock) return modBlock;

    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`webhook-rubika:${clientIp}`, 120, 60000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { ok: false, error: "Rate limit exceeded" },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    // Fail-closed: reject webhook traffic if RUBIKA_WEBHOOK_SECRET is not configured
    const expectedSecret = process.env.RUBIKA_WEBHOOK_SECRET?.trim();
    if (!expectedSecret) {
      return NextResponse.json(
        { ok: false, error: "Webhook secret is not configured" },
        { status: 503 }
      );
    }

    // Header-only secret authentication (never accept secrets in URL query params)
    const provided =
      request.headers.get("x-rubika-webhook-secret")?.trim() ||
      request.headers.get("x-webhook-secret")?.trim();
    if (!timingSafeEqualStrings(provided, expectedSecret)) {
      return NextResponse.json({ ok: false, error: "Unauthorized webhook" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const normalized = parseRubikaWebhookUpdate(body);
    if (!normalized) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const result = await handleIncomingBotUpdate(normalized);
    return NextResponse.json({ ok: true, action: result.action });
  } catch (error) {
    console.error("POST /api/webhooks/rubika error:", error);
    // Return 200 after authenticated parsing failure to prevent infinite Rubika retry storms
    return NextResponse.json({ ok: true, error: "handled" });
  }
}
