import type { NormalizedBotUpdate } from "../botHandler";
import { isPublicRoutableUrl, toLatinDigits } from "../formatter";
import type {
  FormattedPropertyMessage,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

export type WhatsAppDriverMode = "cloud" | "selfhosted";

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = toLatinDigits(raw).replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("09") && digits.length === 11) return `98${digits.slice(1)}`;
  if (digits.startsWith("9") && digits.length === 10) return `98${digits}`;
  return digits;
}

function getWhatsAppDriver(): WhatsAppDriverMode {
  const configured = (process.env.WHATSAPP_DRIVER || "").trim().toLowerCase();
  if (configured === "selfhosted" || configured === "evolution" || configured === "waha") {
    return "selfhosted";
  }
  if (
    !configured &&
    process.env.WHATSAPP_SELFHOSTED_URL?.trim() &&
    !process.env.WHATSAPP_CLOUD_TOKEN?.trim()
  ) {
    return "selfhosted";
  }
  return "cloud";
}

function getGraphApiVersion(): string {
  const ver = (process.env.WHATSAPP_GRAPH_API_VERSION || "v21.0").trim();
  return /^v\d+\.\d+$/.test(ver) ? ver : "v21.0";
}

function isCloudConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_CLOUD_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

function isSelfHostedConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_SELFHOSTED_URL?.trim());
}

function getSelfHostedInstance(engine: string): string {
  const explicit = (process.env.WHATSAPP_INSTANCE || "").trim();
  if (explicit) return explicit;
  // WAHA Core (free edition) only allows the "default" session name
  return engine === "waha" ? "default" : "yekhoone";
}

function normalizeWhatsAppRecipient(recipientId: string): string {
  const trimmed = String(recipientId || "").trim();
  // Preserve raw WhatsApp JIDs (e.g. `@lid` privacy IDs or explicit `@c.us`)
  if (trimmed.includes("@")) return trimmed;
  return normalizeWhatsAppPhone(trimmed);
}

function toWahaChatId(recipient: string): string {
  return recipient.includes("@") ? recipient : `${recipient}@c.us`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendViaMetaCloud(
  to: string,
  body: string,
  photoUrl?: string | null
): Promise<MessengerSendResult> {
  const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneId) {
    return {
      ok: false,
      skipped: true,
      reason: "WHATSAPP_CLOUD_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not configured"
    };
  }

  const endpoint = `https://graph.facebook.com/${getGraphApiVersion()}/${phoneId}/messages`;
  const payload =
    photoUrl && isPublicRoutableUrl(photoUrl)
      ? {
          messaging_product: "whatsapp",
          to,
          type: "image",
          image: {
            link: photoUrl,
            caption: body.slice(0, 1024)
          }
        }
      : {
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: {
            preview_url: true,
            body
          }
        };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000)
    });
    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        ok: false,
        error: data.error?.message || `WhatsApp Cloud HTTP ${res.status}`,
        raw: data
      };
    }
    return {
      ok: true,
      externalMessageId: data.messages?.[0]?.id,
      raw: data
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "WhatsApp Cloud request failed"
    };
  }
}

async function sendViaSelfHosted(
  to: string,
  body: string,
  photoUrl?: string | null
): Promise<MessengerSendResult> {
  const baseUrl = (process.env.WHATSAPP_SELFHOSTED_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    return {
      ok: false,
      skipped: true,
      reason: "WHATSAPP_SELFHOSTED_URL is not configured"
    };
  }

  const apiKey = (process.env.WHATSAPP_SELFHOSTED_API_KEY || "").trim();
  const engine = (process.env.WHATSAPP_SELFHOSTED_ENGINE || "evolution").trim().toLowerCase();
  const instance = getSelfHostedInstance(engine);

  if (engine === "waha") {
    const useImage = Boolean(photoUrl && isPublicRoutableUrl(photoUrl));
    const endpoint = useImage ? `${baseUrl}/api/sendImage` : `${baseUrl}/api/sendText`;
    const chatId = toWahaChatId(to);
    const payload = useImage
      ? {
          session: instance,
          chatId,
          file: { url: photoUrl },
          caption: body
        }
      : {
          session: instance,
          chatId,
          text: body
        };

    let lastErr = "WhatsApp WAHA request failed";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(apiKey ? { "X-Api-Key": apiKey } : {})
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000)
        });
        const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
        if (res.ok) {
          return { ok: true, externalMessageId: data.id, raw: data };
        }
        lastErr = data.message || `WAHA HTTP ${res.status}`;
        if (res.status >= 500 && attempt === 0) {
          await sleep(900);
          continue;
        }
        return { ok: false, error: lastErr, raw: data };
      } catch (err) {
        lastErr = err instanceof Error ? err.message : "WhatsApp WAHA request failed";
        if (attempt === 0) {
          await sleep(900);
          continue;
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  try {
    // Default: Evolution API v2
    const useMedia = Boolean(photoUrl && isPublicRoutableUrl(photoUrl));
    const endpoint = useMedia
      ? `${baseUrl}/message/sendMedia/${encodeURIComponent(instance)}`
      : `${baseUrl}/message/sendText/${encodeURIComponent(instance)}`;
    const evoNumber = to.includes("@") ? to.split("@")[0] : to;
    const payload = useMedia
      ? {
          number: evoNumber,
          mediatype: "image",
          caption: body,
          media: photoUrl
        }
      : {
          number: evoNumber,
          text: body
        };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { apikey: apiKey } : {})
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    const data = (await res.json().catch(() => ({}))) as {
      key?: { id?: string };
      message?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.message || `Evolution API HTTP ${res.status}`, raw: data };
    }
    return {
      ok: true,
      externalMessageId: data.key?.id,
      raw: data
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "WhatsApp self-hosted request failed"
    };
  }
}

export const whatsappAdapter: MessengerAdapter = {
  platform: "whatsapp",

  isConfigured() {
    return getWhatsAppDriver() === "selfhosted"
      ? isSelfHostedConfigured()
      : isCloudConfigured();
  },

  getStatus(): PlatformReadinessStatus {
    const driver = getWhatsAppDriver();
    const configured = this.isConfigured();
    const botPhone = process.env.WHATSAPP_PUBLIC_NUMBER?.trim() || null;
    return {
      platform: "whatsapp",
      label: "واتساپ (WhatsApp)",
      configured,
      botUsername: botPhone,
      driver: driver === "selfhosted" ? "whatsapp-selfhosted" : "whatsapp-cloud-api",
      supportsTwoWay: true,
      channelBroadcastConfigured: false,
      setupHint:
        "برای نسخه رسمی Meta مقادیر WHATSAPP_CLOUD_TOKEN و WHATSAPP_PHONE_NUMBER_ID، یا برای نسخه رایگان (Evolution/WAHA) مقدار WHATSAPP_DRIVER=selfhosted و WHATSAPP_SELFHOSTED_URL را تنظیم کنید."
    };
  },

  buildDeepLink(code: string) {
    const phone = normalizeWhatsAppPhone(process.env.WHATSAPP_PUBLIC_NUMBER || "");
    if (!phone) return null;
    return `https://wa.me/${phone}?text=${encodeURIComponent(`link_${code}`)}`;
  },

  async sendText(recipientId, text) {
    const recipient = normalizeWhatsAppRecipient(recipientId);
    if (!recipient) {
      return { ok: false, error: "Invalid WhatsApp recipient phone" };
    }
    return getWhatsAppDriver() === "selfhosted"
      ? sendViaSelfHosted(recipient, text)
      : sendViaMetaCloud(recipient, text);
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    const recipient = normalizeWhatsAppRecipient(recipientId);
    if (!recipient) {
      return { ok: false, error: "Invalid WhatsApp recipient phone" };
    }
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "WhatsApp adapter is not configured"
      };
    }

    const res =
      getWhatsAppDriver() === "selfhosted"
        ? await sendViaSelfHosted(recipient, card.captionPlain, card.photoUrl)
        : await sendViaMetaCloud(recipient, card.captionPlain, card.photoUrl);

    // If media failed, fallback to clean text message
    if (!res.ok && card.photoUrl) {
      return getWhatsAppDriver() === "selfhosted"
        ? sendViaSelfHosted(recipient, card.captionPlain, null)
        : sendViaMetaCloud(recipient, card.captionPlain, null);
    }
    return res;
  }
};

/**
 * Parses incoming WhatsApp webhooks from:
 * 1. Official Meta WhatsApp Business Cloud API (`text` + `interactive.button_reply`)
 * 2. Self-hosted Evolution API v2 (ignoring `fromMe` and group `@g.us`)
 * 3. Self-hosted WAHA (ignoring `fromMe` and group `@g.us`)
 */
export function parseWhatsAppWebhookUpdates(
  body: Record<string, unknown>
): NormalizedBotUpdate[] {
  const updates: NormalizedBotUpdate[] = [];

  // 1. Official Meta WhatsApp Business Cloud API format
  const entries = body.entry as
    | Array<{
        changes?: Array<{
          value?: {
            contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
            messages?: Array<{
              id?: string;
              from?: string;
              type?: string;
              text?: { body?: string };
              interactive?: {
                type?: string;
                button_reply?: { id?: string; title?: string };
              };
            }>;
          };
        }>;
      }>
    | undefined;

  if (Array.isArray(entries)) {
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const contacts = change.value?.contacts || [];
        const messages = change.value?.messages || [];
        for (const msg of messages) {
          if (!msg.from) continue;
          const phone = normalizeWhatsAppPhone(msg.from);
          if (!phone) continue;
          const contact = contacts.find((c) => c.wa_id === msg.from);
          const displayName = contact?.profile?.name || `+${phone}`;

          if (msg.type === "text" && msg.text?.body) {
            updates.push({
              platform: "whatsapp",
              chatId: phone,
              displayName,
              text: msg.text.body
            });
          } else if (
            msg.type === "interactive" &&
            msg.interactive?.button_reply?.id
          ) {
            updates.push({
              platform: "whatsapp",
              chatId: phone,
              displayName,
              callbackQueryId: msg.id || null,
              callbackData: msg.interactive.button_reply.id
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
    const remoteJid = evoData.key.remoteJid;
    if (!remoteJid.endsWith("@g.us")) {
      const rawText =
        evoData.message?.conversation || evoData.message?.extendedTextMessage?.text;
      if (rawText) {
        const phone = normalizeWhatsAppPhone(remoteJid.split("@")[0] || "");
        if (phone) {
          updates.push({
            platform: "whatsapp",
            chatId: phone,
            displayName: evoData.pushName || `+${phone}`,
            text: rawText
          });
        }
      }
    }
    return updates;
  }

  // 3. WAHA webhook format
  const wahaEvent = typeof body.event === "string" ? body.event : null;
  if (wahaEvent && wahaEvent !== "message" && wahaEvent !== "message.any") {
    return updates;
  }
  const wahaPayload = body.payload as
    | {
        from?: string;
        fromMe?: boolean;
        body?: string;
        _data?: {
          notifyName?: string;
          Info?: { SenderAlt?: string };
          key?: { remoteJidAlt?: string };
        };
      }
    | undefined;
  if (
    wahaPayload?.from &&
    !wahaPayload.fromMe &&
    !wahaPayload.from.endsWith("@g.us") &&
    wahaPayload.from !== "status@broadcast" &&
    wahaPayload.body
  ) {
    let chatId = "";
    if (wahaPayload.from.endsWith("@lid")) {
      const altJid =
        wahaPayload._data?.Info?.SenderAlt ||
        wahaPayload._data?.key?.remoteJidAlt ||
        "";
      const altPhone = altJid ? normalizeWhatsAppPhone(altJid.split("@")[0] || "") : "";
      chatId = altPhone || wahaPayload.from;
    } else {
      chatId = normalizeWhatsAppPhone(wahaPayload.from.split("@")[0] || "");
    }
    if (chatId) {
      updates.push({
        platform: "whatsapp",
        chatId,
        displayName: wahaPayload._data?.notifyName || (chatId.includes("@") ? chatId : `+${chatId}`),
        text: wahaPayload.body
      });
    }
  }

  return updates;
}
