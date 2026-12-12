import type {
  FormattedPropertyMessage,
  InlineActionButton,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

function getTelegramBaseUrl(): string {
  const custom = process.env.TELEGRAM_API_BASE_URL?.trim();
  return (custom || "https://api.telegram.org").replace(/\/+$/, "");
}

function getTelegramToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN || "").trim();
}

function getTelegramUsername(): string | null {
  const raw = (process.env.TELEGRAM_BOT_USERNAME || "").trim().replace(/^@/, "");
  return raw || null;
}

function toTelegramInlineKeyboard(buttons?: InlineActionButton[][]) {
  if (!buttons || buttons.length === 0) return undefined;
  return {
    inline_keyboard: buttons.map((row) =>
      row.map((btn) =>
        btn.url
          ? { text: btn.text, url: btn.url }
          : { text: btn.text, callback_data: btn.callbackData || "noop" }
      )
    )
  };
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

async function callTelegramApi(
  method: string,
  payload: Record<string, unknown>
): Promise<MessengerSendResult> {
  const token = getTelegramToken();
  if (!token) {
    return {
      ok: false,
      skipped: true,
      reason: "TELEGRAM_BOT_TOKEN is not configured"
    };
  }

  const endpoint = `${getTelegramBaseUrl()}/bot${token}/${method}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000)
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.description || `Telegram HTTP ${res.status}`,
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
      error: err instanceof Error ? err.message : "Telegram request failed"
    };
  }
}

export async function answerTelegramCallback(callbackQueryId: string, text?: string) {
  return callTelegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text || "انجام شد",
    show_alert: false
  });
}

export const telegramAdapter: MessengerAdapter = {
  platform: "telegram",

  isConfigured() {
    return Boolean(getTelegramToken());
  },

  getStatus(): PlatformReadinessStatus {
    const configured = Boolean(getTelegramToken());
    return {
      platform: "telegram",
      label: "تلگرام (Telegram)",
      configured,
      botUsername: getTelegramUsername(),
      driver: process.env.TELEGRAM_API_BASE_URL ? "telegram-relay" : "telegram-bot-api",
      supportsTwoWay: true,
      channelBroadcastConfigured: configured && Boolean(process.env.TELEGRAM_CHANNEL_ID?.trim()),
      setupHint: "توکن BotFather را در TELEGRAM_BOT_TOKEN و نام کاربری ربات را در TELEGRAM_BOT_USERNAME قرار دهید."
    };
  },

  buildDeepLink(code: string) {
    const username = getTelegramUsername();
    if (!username) return null;
    return `https://t.me/${username}?start=link_${encodeURIComponent(code)}`;
  },

  async sendText(recipientId, text, opts) {
    return callTelegramApi("sendMessage", {
      chat_id: recipientId,
      text,
      parse_mode: opts?.parseMode === "plain" ? undefined : "HTML",
      disable_web_page_preview: false,
      reply_markup: toTelegramInlineKeyboard(opts?.buttons)
    });
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "TELEGRAM_BOT_TOKEN is not configured"
      };
    }

    const replyMarkup = toTelegramInlineKeyboard(card.buttons);
    // Telegram sendPhoto caption limit is 1024 chars
    if (isPublicHttpUrl(card.photoUrl) && card.captionHtml.length <= 1024) {
      const photoRes = await callTelegramApi("sendPhoto", {
        chat_id: recipientId,
        photo: card.photoUrl,
        caption: card.captionHtml,
        parse_mode: "HTML",
        reply_markup: replyMarkup
      });
      if (photoRes.ok) return photoRes;
    }

    // Reliable fallback to rich HTML message with link preview & inline buttons
    return callTelegramApi("sendMessage", {
      chat_id: recipientId,
      text: card.captionHtml,
      parse_mode: "HTML",
      disable_web_page_preview: false,
      reply_markup: replyMarkup
    });
  }
};
