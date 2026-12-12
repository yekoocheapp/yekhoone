import { normalizePersianText } from "../formatter";
import type {
  FormattedPropertyMessage,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

function getEitaaToken(): string {
  return (process.env.EITAA_BOT_TOKEN || "").trim();
}

function getEitaaBaseUrl(): string {
  const custom = process.env.EITAA_API_BASE_URL?.trim();
  return (custom || "https://eitaayar.ir/api").replace(/\/+$/, "");
}

export function resolveEitaaBroadcastChannels(province?: string, city?: string): string[] {
  const targets = new Set<string>();
  const defaultChat = (process.env.EITAA_DEFAULT_CHAT_ID || "").trim();
  if (defaultChat) targets.add(defaultChat);

  const rawMap = process.env.EITAA_CHANNEL_MAP_JSON?.trim();
  if (rawMap) {
    try {
      const parsed = JSON.parse(rawMap) as Record<string, string>;
      const normProv = normalizePersianText(province);
      const normCity = normalizePersianText(city);
      for (const [key, channelId] of Object.entries(parsed)) {
        const normKey = normalizePersianText(key);
        if (channelId && (normKey === normProv || normKey === normCity)) {
          targets.add(channelId.trim());
        }
      }
    } catch {
      // ignore invalid JSON map
    }
  }
  return Array.from(targets);
}

async function sendEitaaMessage(
  chatId: string,
  text: string
): Promise<MessengerSendResult> {
  const token = getEitaaToken();
  if (!token) {
    return {
      ok: false,
      skipped: true,
      reason: "EITAA_BOT_TOKEN is not configured"
    };
  }

  const endpoint = `${getEitaaBaseUrl()}/${encodeURIComponent(token)}/sendMessage`;
  const form = new URLSearchParams();
  form.set("chat_id", chatId);
  form.set("text", text);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(12000)
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        error: data.description || `Eitaa HTTP ${res.status}`,
        raw: data
      };
    }
    return {
      ok: true,
      externalMessageId: data.result?.message_id ? String(data.result.message_id) : undefined,
      raw: data
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Eitaa request failed"
    };
  }
}

export const eitaaAdapter: MessengerAdapter = {
  platform: "eitaa",

  isConfigured() {
    return Boolean(getEitaaToken());
  },

  getStatus(): PlatformReadinessStatus {
    const configured = Boolean(getEitaaToken());
    const defaultChannel = process.env.EITAA_DEFAULT_CHAT_ID?.trim() || null;
    return {
      platform: "eitaa",
      label: "ایتا (Eitaa)",
      configured,
      botUsername: defaultChannel,
      driver: "eitaayar-api",
      supportsTwoWay: false,
      channelBroadcastConfigured:
        configured &&
        Boolean(defaultChannel || process.env.EITAA_CHANNEL_MAP_JSON?.trim()),
      setupHint:
        "توکن سرویس ایتایار (eitaayar.ir) را در EITAA_BOT_TOKEN و شناسه کانال را در EITAA_DEFAULT_CHAT_ID قرار دهید. مشاوران و کاربران هم می‌توانند شناسه کانال/گروه خود را متصل کنند."
    };
  },

  buildDeepLink() {
    const channel = process.env.EITAA_DEFAULT_CHAT_ID?.trim().replace(/^@/, "");
    return channel ? `https://eitaa.com/${channel}` : null;
  },

  async sendText(recipientId, text) {
    return sendEitaaMessage(recipientId, text);
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "EITAA_BOT_TOKEN is not configured"
      };
    }
    // Eitaayar sendMessage supports rich Persian text + clickable links reliably across channels
    return sendEitaaMessage(recipientId, card.captionPlain);
  }
};
