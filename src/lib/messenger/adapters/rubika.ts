import type { NormalizedBotUpdate } from "../botHandler";
import type {
  FormattedPropertyMessage,
  InlineActionButton,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

function getRubikaBaseUrl(): string {
  const custom = process.env.RUBIKA_API_BASE_URL?.trim();
  return (custom || "https://botapi.rubika.ir/v3").replace(/\/+$/, "");
}

function getRubikaToken(): string {
  return (process.env.RUBIKA_BOT_TOKEN || "").trim();
}

function getRubikaUsername(): string | null {
  const raw = (process.env.RUBIKA_BOT_USERNAME || "").trim().replace(/^@/, "");
  return raw || null;
}

interface RubikaKeypadButton {
  id: string;
  type: "Link" | "Simple";
  button_text: string;
  url?: string;
}

interface RubikaInlineKeypad {
  rows: Array<{ buttons: RubikaKeypadButton[] }>;
}

export function toRubikaInlineKeypad(
  buttons?: InlineActionButton[][]
): RubikaInlineKeypad | undefined {
  if (!buttons || buttons.length === 0) return undefined;
  return {
    rows: buttons.map((row, rIdx) => ({
      buttons: row.map((btn, bIdx) =>
        btn.url
          ? {
              id: `link_${rIdx}_${bIdx}`,
              type: "Link" as const,
              button_text: btn.text,
              url: btn.url
            }
          : {
              id: btn.callbackData || `cb_${rIdx}_${bIdx}`,
              type: "Simple" as const,
              button_text: btn.text
            }
      )
    }))
  };
}

async function callRubikaApi(
  method: string,
  payload: Record<string, unknown>
): Promise<MessengerSendResult> {
  const token = getRubikaToken();
  if (!token) {
    return {
      ok: false,
      skipped: true,
      reason: "RUBIKA_BOT_TOKEN is not configured"
    };
  }

  const endpoint = `${getRubikaBaseUrl()}/${encodeURIComponent(token)}/${method}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000)
    });
    const data = (await res.json().catch(() => ({}))) as {
      status?: string;
      status_det?: string;
      message?: string;
      message_id?: string | number;
      data?: { message_id?: string | number };
    };

    // Rubika Bot API v3 may return HTTP 200 even on logical errors (e.g. INVALID_ACCESS / INVALID_INPUT)
    if (!res.ok || data.status !== "OK") {
      return {
        ok: false,
        error:
          data.message ||
          data.status_det ||
          data.status ||
          `Rubika HTTP ${res.status}`,
        raw: data
      };
    }

    const msgId = data.data?.message_id ?? data.message_id;
    return {
      ok: true,
      externalMessageId: msgId !== undefined && msgId !== null ? String(msgId) : undefined,
      raw: data
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Rubika request failed"
    };
  }
}

export const rubikaAdapter: MessengerAdapter = {
  platform: "rubika",

  isConfigured() {
    return Boolean(getRubikaToken());
  },

  getStatus(): PlatformReadinessStatus {
    const configured = Boolean(getRubikaToken());
    return {
      platform: "rubika",
      label: "روبیکا (Rubika)",
      configured,
      botUsername: getRubikaUsername(),
      driver: "rubika-bot-api-v3",
      supportsTwoWay: true,
      channelBroadcastConfigured: configured && Boolean(process.env.RUBIKA_CHANNEL_ID?.trim()),
      setupHint:
        "توکن ربات روبیکا (@BotFather در روبیکا) را در RUBIKA_BOT_TOKEN و شناسه ربات را در RUBIKA_BOT_USERNAME ثبت کنید."
    };
  },

  buildDeepLink(code: string) {
    const username = getRubikaUsername();
    if (!username) return null;
    return `https://rubika.ir/${username}?start=link_${encodeURIComponent(code)}`;
  },

  async sendText(recipientId, text, opts) {
    const inlineKeypad = toRubikaInlineKeypad(opts?.buttons);
    return callRubikaApi("sendMessage", {
      chat_id: recipientId,
      text,
      ...(inlineKeypad ? { inline_keypad: inlineKeypad } : {})
    });
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "RUBIKA_BOT_TOKEN is not configured"
      };
    }

    const inlineKeypad = toRubikaInlineKeypad(card.buttons);
    return callRubikaApi("sendMessage", {
      chat_id: recipientId,
      text: card.captionPlain,
      ...(inlineKeypad ? { inline_keypad: inlineKeypad } : {})
    });
  }
};

/**
 * Parses incoming Rubika Bot API v3 webhook or getUpdates payloads into NormalizedBotUpdate.
 * Handles:
 * 1. Inline keypad button clicks (`inline_message`)
 * 2. Wrapped (`update.new_message`) or unwrapped (`new_message`) NewMessage updates,
 *    including `aux_data.button_id` and `aux_data.start_id` deep-link payloads.
 */
export function parseRubikaWebhookUpdate(
  body: Record<string, unknown>
): NormalizedBotUpdate | null {
  // 1. Inline callback shape
  const inlineMessage = body.inline_message as
    | {
        chat_id?: string | number;
        sender_id?: string | number;
        text?: string;
        aux_data?: { button_id?: string | number };
      }
    | undefined;

  if (
    inlineMessage &&
    inlineMessage.chat_id !== undefined &&
    inlineMessage.chat_id !== null &&
    inlineMessage.aux_data?.button_id !== undefined &&
    inlineMessage.aux_data?.button_id !== null
  ) {
    const btnId = String(inlineMessage.aux_data.button_id).trim();
    if (btnId) {
      return {
        platform: "rubika",
        chatId: String(inlineMessage.chat_id),
        displayName:
          inlineMessage.sender_id !== undefined && inlineMessage.sender_id !== null
            ? String(inlineMessage.sender_id)
            : null,
        callbackData: btnId
      };
    }
  }

  // 2. Wrapped or unwrapped NewMessage shape
  const update = (
    body.update && typeof body.update === "object" ? body.update : body
  ) as {
    type?: string;
    chat_id?: string | number;
    new_message?: {
      message_id?: string | number;
      text?: string;
      sender_id?: string | number;
      aux_data?: {
        start_id?: string | number;
        button_id?: string | number;
      };
    };
  };

  if (update.type !== undefined && update.type !== "NewMessage") {
    return null;
  }

  const msg = update.new_message;
  if (!msg || update.chat_id === undefined || update.chat_id === null) {
    return null;
  }

  const chatId = String(update.chat_id);
  const displayName =
    msg.sender_id !== undefined && msg.sender_id !== null
      ? String(msg.sender_id)
      : null;

  const buttonId =
    msg.aux_data?.button_id !== undefined && msg.aux_data?.button_id !== null
      ? String(msg.aux_data.button_id).trim()
      : "";
  if (buttonId) {
    return {
      platform: "rubika",
      chatId,
      displayName,
      callbackData: buttonId
    };
  }

  const startId =
    msg.aux_data?.start_id !== undefined && msg.aux_data?.start_id !== null
      ? String(msg.aux_data.start_id).trim()
      : "";
  if (startId) {
    return {
      platform: "rubika",
      chatId,
      displayName,
      text: `/start ${startId}`
    };
  }

  if (typeof msg.text === "string" && msg.text.trim()) {
    return {
      platform: "rubika",
      chatId,
      displayName,
      text: msg.text
    };
  }

  return null;
}
