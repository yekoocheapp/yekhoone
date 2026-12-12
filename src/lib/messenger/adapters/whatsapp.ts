import { toLatinDigits } from "../formatter";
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

function isCloudConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_CLOUD_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

function isSelfHostedConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_SELFHOSTED_URL?.trim());
}

function isPublicHttpUrl(url: string | null): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (["localhost", "127.0.0.1", "0.0.0.0"].includes(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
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

  const endpoint = `https://graph.facebook.com/v21.0/${phoneId}/messages`;
  const payload =
    photoUrl && isPublicHttpUrl(photoUrl)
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
  const instance = (process.env.WHATSAPP_INSTANCE || "yekhoone").trim();
  const engine = (process.env.WHATSAPP_SELFHOSTED_ENGINE || "evolution").trim().toLowerCase();

  try {
    if (engine === "waha") {
      const useImage = Boolean(photoUrl && isPublicHttpUrl(photoUrl));
      const endpoint = useImage ? `${baseUrl}/api/sendImage` : `${baseUrl}/api/sendText`;
      const payload = useImage
        ? {
            session: instance,
            chatId: `${to}@c.us`,
            file: { url: photoUrl },
            caption: body
          }
        : {
            session: instance,
            chatId: `${to}@c.us`,
            text: body
          };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "X-Api-Key": apiKey } : {})
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000)
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!res.ok) {
        return { ok: false, error: data.message || `WAHA HTTP ${res.status}`, raw: data };
      }
      return { ok: true, externalMessageId: data.id, raw: data };
    }

    // Default: Evolution API v2
    const useMedia = Boolean(photoUrl && isPublicHttpUrl(photoUrl));
    const endpoint = useMedia
      ? `${baseUrl}/message/sendMedia/${encodeURIComponent(instance)}`
      : `${baseUrl}/message/sendText/${encodeURIComponent(instance)}`;
    const payload = useMedia
      ? {
          number: to,
          mediatype: "image",
          caption: body,
          media: photoUrl
        }
      : {
          number: to,
          text: body
        };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { apikey: apiKey } : {})
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000)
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
    const phone = normalizeWhatsAppPhone(recipientId);
    if (!phone) {
      return { ok: false, error: "Invalid WhatsApp recipient phone" };
    }
    return getWhatsAppDriver() === "selfhosted"
      ? sendViaSelfHosted(phone, text)
      : sendViaMetaCloud(phone, text);
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    const phone = normalizeWhatsAppPhone(recipientId);
    if (!phone) {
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
        ? await sendViaSelfHosted(phone, card.captionPlain, card.photoUrl)
        : await sendViaMetaCloud(phone, card.captionPlain, card.photoUrl);

    // If media failed, fallback to clean text message
    if (!res.ok && card.photoUrl) {
      return getWhatsAppDriver() === "selfhosted"
        ? sendViaSelfHosted(phone, card.captionPlain, null)
        : sendViaMetaCloud(phone, card.captionPlain, null);
    }
    return res;
  }
};
