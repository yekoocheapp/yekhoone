import { isPublicRoutableUrl } from "../formatter";
import { resolveTelegramProxyUrl, telegramJsonPost } from "../telegramHttp";
import type {
  FormattedPropertyMessage,
  InlineActionButton,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

export const TELEGRAM_BOT_COMMANDS = [
  { command: "start", description: "منوی اصلی و راهنمای سریع یه خونه" },
  { command: "latest", description: "جدیدترین آگهی‌های ثبت‌شده امروز" },
  { command: "search", description: "جستجوی فوری (مثال: /search آپارتمان سعادت آباد)" },
  { command: "new", description: "ثبت گوش‌به‌زنگ جدید (مثال: /new آپارتمان فروش پونک)" },
  { command: "alerts", description: "مدیریت، توقف و حذف گوش‌به‌زنگ‌های من" },
  { command: "help", description: "راهنمای کامل دستورات ربات" }
] as const;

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

export function toTelegramInlineKeyboard(
  buttons?: InlineActionButton[][],
  options?: { callbackOnly?: boolean }
) {
  if (!buttons || buttons.length === 0) return undefined;
  const rows = buttons
    .map((row) =>
      row
        .map((btn) => {
          if (btn.url) {
            if (options?.callbackOnly || !isPublicRoutableUrl(btn.url)) {
              return null;
            }
            return { text: btn.text, url: btn.url };
          }
          return { text: btn.text, callback_data: btn.callbackData || "noop" };
        })
        .filter((b): b is { text: string; url: string } | { text: string; callback_data: string } => b !== null)
    )
    .filter((row) => row.length > 0);

  return rows.length > 0 ? { inline_keyboard: rows } : undefined;
}

const TELEGRAM_FORMAT_ERROR_RE = /Wrong HTTP URL|Unsupported URL|can't parse entities/i;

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
    const { status, data: rawData } = await telegramJsonPost(endpoint, payload, 20000);
    const data = rawData as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (status < 200 || status >= 300 || !data.ok) {
      return {
        ok: false,
        error: data.description || `Telegram HTTP ${status}`,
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

export async function syncTelegramBotCommands() {
  return callTelegramApi("setMyCommands", {
    commands: TELEGRAM_BOT_COMMANDS
  });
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
    const customBase = (process.env.TELEGRAM_API_BASE_URL || "").trim();
    const isRelay = Boolean(customBase && !customBase.includes("api.telegram.org"));
    const driver = resolveTelegramProxyUrl()
      ? "telegram-proxy"
      : isRelay
        ? "telegram-relay"
        : "telegram-bot-api";
    return {
      platform: "telegram",
      label: "تلگرام (Telegram)",
      configured,
      botUsername: getTelegramUsername(),
      driver,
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
    const parseMode = opts?.parseMode === "plain" ? undefined : "HTML";
    const replyMarkup = toTelegramInlineKeyboard(opts?.buttons);
    const res = await callTelegramApi("sendMessage", {
      chat_id: recipientId,
      text,
      parse_mode: parseMode,
      disable_web_page_preview: false,
      reply_markup: replyMarkup
    });
    if (
      !res.ok &&
      (parseMode || replyMarkup) &&
      res.error &&
      TELEGRAM_FORMAT_ERROR_RE.test(res.error)
    ) {
      return callTelegramApi("sendMessage", {
        chat_id: recipientId,
        text,
        disable_web_page_preview: true,
        reply_markup: toTelegramInlineKeyboard(opts?.buttons, { callbackOnly: true })
      });
    }
    return res;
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
    if (isPublicRoutableUrl(card.photoUrl) && card.captionHtml.length <= 1024) {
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
    const msgRes = await callTelegramApi("sendMessage", {
      chat_id: recipientId,
      text: card.captionHtml,
      parse_mode: "HTML",
      disable_web_page_preview: false,
      reply_markup: replyMarkup
    });
    if (
      !msgRes.ok &&
      msgRes.error &&
      TELEGRAM_FORMAT_ERROR_RE.test(msgRes.error)
    ) {
      return callTelegramApi("sendMessage", {
        chat_id: recipientId,
        text: card.captionPlain,
        disable_web_page_preview: true,
        reply_markup: toTelegramInlineKeyboard(card.buttons, { callbackOnly: true })
      });
    }
    return msgRes;
  }
};
