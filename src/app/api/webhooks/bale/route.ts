import { NextResponse } from "next/server";
import {
  handleIncomingBotUpdate,
  parseTelegramLikeWebhook
} from "@/lib/messenger";

export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.BALE_WEBHOOK_SECRET?.trim();
    if (expectedSecret) {
      const { searchParams } = new URL(request.url);
      const provided =
        request.headers.get("x-bale-bot-api-secret-token")?.trim() ||
        searchParams.get("secret")?.trim();
      if (provided !== expectedSecret) {
        return NextResponse.json({ ok: false, error: "Unauthorized webhook" }, { status: 401 });
      }
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const normalized = parseTelegramLikeWebhook("bale", body);
    if (!normalized) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const result = await handleIncomingBotUpdate(normalized);
    return NextResponse.json({ ok: true, action: result.action });
  } catch (error) {
    console.error("POST /api/webhooks/bale error:", error);
    return NextResponse.json({ ok: true, error: "handled" });
  }
}
