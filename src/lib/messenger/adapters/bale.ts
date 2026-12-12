import type {
  FormattedPropertyMessage,
  InlineActionButton,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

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

function toBaleInlineKeyboard(buttons?: InlineActionButton[][]) {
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
        error: data.description || `Bale HTTP ${res.status}`,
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
      error: err instanceof Error ? err.message : "Bale request failed"
    };
  }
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
    return callBaleApi("sendMessage", {
      chat_id: recipientId,
      text,
      reply_markup: toBaleInlineKeyboard(opts?.buttons)
    });
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "BALE_BOT_TOKEN is not configured"
      };
    }

    const replyMarkup = toBaleInlineKeyboard(card.buttons);
    if (isPublicHttpUrl(card.photoUrl) && card.captionPlain.length <= 1024) {
      const photoRes = await callBaleApi("sendPhoto", {
        chat_id: recipientId,
        photo: card.photoUrl,
        caption: card.captionPlain,
        reply_markup: replyMarkup
      });
      if (photoRes.ok) return photoRes;
    }

    return callBaleApi("sendMessage", {
      chat_id: recipientId,
      text: card.captionPlain,
      reply_markup: replyMarkup
    });
  }
};
