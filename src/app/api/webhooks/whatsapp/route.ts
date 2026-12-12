import { NextResponse } from "next/server";
import {
  handleIncomingBotUpdate,
  type NormalizedBotUpdate
} from "@/lib/messenger";
import { normalizeWhatsAppPhone } from "@/lib/messenger/adapters/whatsapp";

/**
 * Meta WhatsApp Cloud API Webhook verification challenge
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" }
    });
  }

  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

function extractWhatsAppUpdates(body: Record<string, unknown>): NormalizedBotUpdate[] {
  const updates: NormalizedBotUpdate[] = [];

  // 1. Official Meta WhatsApp Business Cloud API format
  const entries = body.entry as Array<{
    changes?: Array<{
      value?: {
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: Array<{
          from?: string;
          type?: string;
          text?: { body?: string };
        }>;
      };
    }>;
  }> | undefined;

  if (Array.isArray(entries)) {
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const contacts = change.value?.contacts || [];
        const messages = change.value?.messages || [];
        for (const msg of messages) {
          if (msg.type === "text" && msg.from && msg.text?.body) {
            const phone = normalizeWhatsAppPhone(msg.from);
            const contact = contacts.find((c) => c.wa_id === msg.from);
            updates.push({
              platform: "whatsapp",
              chatId: phone,
              displayName: contact?.profile?.name || `+${phone}`,
              text: msg.text.body
            });
          }
        }
      }
    }
    return updates;
  }

  // 2. Evolution API v2 webhook format
  const evoData = body.data as
    | {
        key?: { remoteJid?: string; fromMe?: boolean };
        pushName?: string;
        message?: {
          conversation?: string;
          extendedTextMessage?: { text?: string };
        };
      }
    | undefined;

  if (evoData?.key?.remoteJid && !evoData.key.fromMe) {
    const rawText =
      evoData.message?.conversation || evoData.message?.extendedTextMessage?.text;
    if (rawText) {
      const phone = normalizeWhatsAppPhone(evoData.key.remoteJid.split("@")[0] || "");
      if (phone) {
        updates.push({
          platform: "whatsapp",
          chatId: phone,
          displayName: evoData.pushName || `+${phone}`,
          text: rawText
        });
      }
    }
    return updates;
  }

  // 3. WAHA webhook format
  const wahaPayload = body.payload as
    | { from?: string; fromMe?: boolean; body?: string; _data?: { notifyName?: string } }
    | undefined;
  if (wahaPayload?.from && !wahaPayload.fromMe && wahaPayload.body) {
    const phone = normalizeWhatsAppPhone(wahaPayload.from.split("@")[0] || "");
    if (phone) {
      updates.push({
        platform: "whatsapp",
        chatId: phone,
        displayName: wahaPayload._data?.notifyName || `+${phone}`,
        text: wahaPayload.body
      });
    }
  }

  return updates;
}

export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.WHATSAPP_WEBHOOK_SECRET?.trim();
    if (expectedSecret) {
      const { searchParams } = new URL(request.url);
      const provided =
        request.headers.get("x-webhook-secret")?.trim() ||
        request.headers.get("apikey")?.trim() ||
        searchParams.get("secret")?.trim();
      if (provided !== expectedSecret) {
        return NextResponse.json({ ok: false, error: "Unauthorized webhook" }, { status: 401 });
      }
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ ok: true, ignored: true });

    const updates = extractWhatsAppUpdates(body);
    const actions: string[] = [];
    for (const u of updates) {
      const res = await handleIncomingBotUpdate(u);
      actions.push(res.action);
    }

    return NextResponse.json({ ok: true, count: updates.length, actions });
  } catch (error) {
    console.error("POST /api/webhooks/whatsapp error:", error);
    return NextResponse.json({ ok: true, error: "handled" });
  }
}
