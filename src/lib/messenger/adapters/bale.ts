import { isPublicRoutableUrl } from "../formatter";
import { postJsonDirectWithRetry } from "../telegramHttp";
import type {
  FormattedPropertyMessage,
  InlineActionButton,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

export const BALE_BOT_COMMANDS = [
  { command: "start", description: "منوی اصلی و راهنمای سریع یه خونه" },
  { command: "latest", description: "جدیدترین آگهی‌های ثبت‌شده امروز" },
  { command: "search", description: "جستجوی فوری (مثال: /search آپارتمان سعادت آباد)" },
  { command: "new", description: "ثبت گوش‌به‌زنگ جدید (مثال: /new آپارتمان فروش پونک)" },
  { command: "alerts", description: "مدیریت، توقف و حذف گوش‌به‌زنگ‌های من" },
  { command: "help", description: "راهنمای کامل دستورات بازو" }
] as const;

const MARKUP_ERROR_RE = /Wrong HTTP URL|Unsupported URL|reply_markup|keyboard|button/i;

function getBaleBaseUrl(): string {
  const custom = process.env.BALE_API_BASE_URL?.trim();
  return (custom || "https://tapi.bale.ai").replace(/\/+$/, "");
}

function getBaleToken(): string {
  return (process.env.BALE_BOT_TOKEN || "").trim();
}

function getBaleUsername(): string | null {
  const raw = (process.env.BALE_BOT_USERNAME || "").trim().replace(/^@/, "");
  return raw || null;
}

export function toBaleInlineKeyboard(
  buttons?: InlineActionButton[][],
  options?: { callbackOnly?: boolean }
) {
  if (!buttons || buttons.length === 0) return undefined;
  const callbackOnly = Boolean(options?.callbackOnly);
  const rows = buttons
    .map((row) =>
      row
        .map((btn) => {
          if (btn.url) {
            if (callbackOnly || !isPublicRoutableUrl(btn.url)) {
              return null;
            }
            return { text: btn.text, url: btn.url };
          }
          return { text: btn.text, callback_data: btn.callbackData || "noop" };
        })
        .filter(
          (b): b is { text: string; url: string } | { text: string; callback_data: string } =>
            b !== null
        )
    )
    .filter((row) => row.length > 0);
  return rows.length > 0 ? { inline_keyboard: rows } : undefined;
}

async function callBaleApi(
  method: string,
  payload: Record<string, unknown>
): Promise<MessengerSendResult> {
  const token = getBaleToken();
  if (!token) {
    return {
      ok: false,
      skipped: true,
      reason: "BALE_BOT_TOKEN is not configured"
    };
  }

  const endpoint = `${getBaleBaseUrl()}/bot${token}/${method}`;
  try {
    const { status, data } = await postJsonDirectWithRetry(endpoint, payload, 20000, {
      maxRetries: 2,
      label: "Bale"
    });
    const parsed = data as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (status < 200 || status >= 300 || !parsed.ok) {
      return {
        ok: false,
        error: parsed.description || `Bale HTTP ${status}`,
        raw: parsed
      };
    }
    return {
      ok: true,
      externalMessageId: parsed.result?.message_id
        ? String(parsed.result.message_id)
        : undefined,
      raw: parsed
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Bale request failed"
    };
  }
}

async function sendBaleWithMarkupFallback(
  method: "sendMessage" | "sendPhoto",
  basePayload: Record<string, unknown>,
  buttons?: InlineActionButton[][]
): Promise<MessengerSendResult> {
  const fullMarkup = toBaleInlineKeyboard(buttons);
  const firstRes = await callBaleApi(method, {
    ...basePayload,
    ...(fullMarkup ? { reply_markup: fullMarkup } : {})
  });
  if (firstRes.ok || !fullMarkup || !MARKUP_ERROR_RE.test(firstRes.error || "")) {
    return firstRes;
  }

  const callbackOnlyMarkup = toBaleInlineKeyboard(buttons, { callbackOnly: true });
  if (callbackOnlyMarkup) {
    const secondRes = await callBaleApi(method, {
      ...basePayload,
      reply_markup: callbackOnlyMarkup
    });
    if (secondRes.ok || !MARKUP_ERROR_RE.test(secondRes.error || "")) {
      return secondRes;
    }
  }

  return callBaleApi(method, basePayload);
}

export async function syncBaleBotCommands(): Promise<MessengerSendResult> {
  return callBaleApi("setMyCommands", {
    commands: BALE_BOT_COMMANDS
  });
}

export async function answerBaleCallback(callbackQueryId: string, text?: string) {
  return callBaleApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text || "انجام شد"
  });
}

export const baleAdapter: MessengerAdapter = {
  platform: "bale",

  isConfigured() {
    return Boolean(getBaleToken());
  },

  getStatus(): PlatformReadinessStatus {
    const configured = Boolean(getBaleToken());
    return {
      platform: "bale",
      label: "بله (Bale)",
      configured,
      botUsername: getBaleUsername(),
      driver: "bale-bot-api",
      supportsTwoWay: true,
      channelBroadcastConfigured: configured && Boolean(process.env.BALE_CHANNEL_ID?.trim()),
      setupHint: "توکن بازوی بله (@botfather در بله) را در BALE_BOT_TOKEN و شناسه بازو را در BALE_BOT_USERNAME ثبت کنید."
    };
  },

  buildDeepLink(code: string) {
    const username = getBaleUsername();
    if (!username) return null;
    return `https://ble.ir/${username}?start=link_${encodeURIComponent(code)}`;
  },

  async sendText(recipientId, text, opts) {
    return sendBaleWithMarkupFallback(
      "sendMessage",
      {
        chat_id: recipientId,
        text
      },
      opts?.buttons
    );
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "BALE_BOT_TOKEN is not configured"
      };
    }

    if (isPublicRoutableUrl(card.photoUrl) && card.captionPlain.length <= 1024) {
      const photoRes = await sendBaleWithMarkupFallback(
        "sendPhoto",
        {
          chat_id: recipientId,
          photo: card.photoUrl,
          caption: card.captionPlain
        },
        card.buttons
      );
      if (photoRes.ok) return photoRes;
    }

    return sendBaleWithMarkupFallback(
      "sendMessage",
      {
        chat_id: recipientId,
        text: card.captionPlain
      },
      card.buttons
    );
  }
};
