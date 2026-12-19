import crypto from "crypto";
import prisma from "@/lib/prisma";
import { answerBaleCallback } from "./adapters/bale";
import { answerTelegramCallback } from "./adapters/telegram";
import {
  escapeHtml,
  formatPropertyPostCard,
  getPublicSiteUrl
} from "./formatter";
import {
  doesPropertyMatchSearch,
  parseNaturalPersianAlertQuery
} from "./matcher";
import { getMessengerAdapter } from "./registry";
import type {
  FormattedPropertyMessage,
  InlineActionButton,
  MessengerPlatform,
  MessengerSendResult,
  MessengerTransportOverride
} from "./types";

export interface NormalizedBotUpdate {
  platform: "telegram" | "bale" | "rubika";
  chatId: string;
  username?: string | null;
  displayName?: string | null;
  text?: string | null;
  callbackQueryId?: string | null;
  callbackData?: string | null;
}

export interface BotHandlerResult {
  handled: boolean;
  action: string;
  replyText?: string;
  linkedUserId?: string;
  createdSavedSearchId?: string;
  matchedCount?: number;
}

export function generateLinkCode(): string {
  // 10-char URL-safe uppercase code, e.g. YK7A9F2C4D
  return `YK${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createMessengerLinkToken(
  userId: string,
  platform: "telegram" | "bale" | "rubika"
) {
  const code = generateLinkCode();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

  // Clean up old expired tokens for this user
  await prisma.messengerLinkToken.deleteMany({
    where: {
      userId,
      platform,
      expiresAt: { lt: new Date() }
    }
  });

  const token = await prisma.messengerLinkToken.create({
    data: {
      userId,
      platform,
      code,
      expiresAt
    }
  });

  const adapter = getMessengerAdapter(platform);
  const deepLink = adapter.buildDeepLink(code);

  return {
    code: token.code,
    expiresAt: token.expiresAt,
    deepLink,
    manualCommand: `/start link_${token.code}`
  };
}

async function replyText(
  platform: MessengerPlatform,
  chatId: string,
  text: string,
  opts?: {
    parseMode?: "HTML" | "plain";
    buttons?: InlineActionButton[][];
    transportOverride?: MessengerTransportOverride;
  }
): Promise<MessengerSendResult> {
  if (opts?.transportOverride?.sendText) {
    return opts.transportOverride.sendText(platform, chatId, text, {
      parseMode: opts.parseMode,
      buttons: opts.buttons
    });
  }
  return getMessengerAdapter(platform).sendText(chatId, text, {
    parseMode: opts?.parseMode,
    buttons: opts?.buttons
  });
}

async function replyCard(
  platform: MessengerPlatform,
  chatId: string,
  card: FormattedPropertyMessage,
  transportOverride?: MessengerTransportOverride
): Promise<MessengerSendResult> {
  if (transportOverride?.sendPropertyCard) {
    return transportOverride.sendPropertyCard(platform, chatId, card);
  }
  return getMessengerAdapter(platform).sendPropertyCard(chatId, card);
}

async function handleLinkCode(
  update: NormalizedBotUpdate,
  rawCode: string,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  const code = rawCode.trim().replace(/^link_/i, "").toUpperCase();
  const token = await prisma.messengerLinkToken.findUnique({
    where: { code },
    include: {
      user: {
        select: { id: true, fullName: true, city: true }
      }
    }
  });

  const now = new Date();
  if (!token || token.usedAt || token.expiresAt <= now) {
    const msg =
      "⛔ کد اتصال نامعتبر یا منقضی شده است.\nلطفاً از بخش «پروفایل ← ربات‌های پیام‌رسان» در سایت یه خونه، کد اتصال جدید دریافت کنید.";
    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      transportOverride
    });
    return { handled: true, action: "link_invalid", replyText: msg };
  }

  // Atomic compare-and-swap prevents concurrent redemption of the same link code (SEC-MED-02)
  const linked = await prisma.$transaction(async (tx) => {
    const claimed = await tx.messengerLinkToken.updateMany({
      where: {
        id: token.id,
        usedAt: null,
        expiresAt: { gt: now }
      },
      data: { usedAt: now }
    });

    if (claimed.count !== 1) {
      return false;
    }

    await tx.messengerConnection.upsert({
      where: {
        platform_externalChatId: {
          platform: update.platform,
          externalChatId: update.chatId
        }
      },
      update: {
        userId: token.userId,
        externalUsername: update.username || undefined,
        displayLabel: update.displayName || undefined,
        isVerified: true,
        isActive: true
      },
      create: {
        userId: token.userId,
        platform: update.platform,
        externalChatId: update.chatId,
        externalUsername: update.username || null,
        displayLabel: update.displayName || null,
        isVerified: true,
        isActive: true
      }
    });
    return true;
  });

  if (!linked) {
    const msg =
      "⛔ این کد اتصال قبلاً استفاده شده یا منقضی شده است.\nلطفاً کد اتصال جدید دریافت کنید.";
    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      transportOverride
    });
    return { handled: true, action: "link_invalid", replyText: msg };
  }

  const siteUrl = getPublicSiteUrl();
  const isHtml = update.platform === "telegram";
  const welcome = isHtml
    ? [
        `✅ <b>حساب یه خونه شما با موفقیت متصل شد!</b>`,
        "",
        `سلام <b>${escapeHtml(token.user.fullName)}</b> عزیز 👋`,
        "از این لحظه به محض ثبت آگهی جدید مطابق جستجوهای ذخیره‌شده شما، کارت کامل آگهی (عکس، مشخصات، قیمت و لینک مستقیم) فوراً همین‌جا ارسال می‌شود.",
        "",
        "📌 <b>دستورهای کاربردی:</b>",
        "• <code>/new آپارتمان فروش سازمان برنامه شمالی</code> — ثبت گوش‌به‌زنگ جدید",
        "• <code>/search آپارتمان فروش سعادت آباد</code> — جستجوی فوری در آگهی‌ها",
        "• <code>/alerts</code> — مدیریت گوش‌به‌زنگ‌های فعال شما"
      ].join("\n")
    : [
        "✅ حساب یه خونه شما با موفقیت متصل شد!",
        "",
        `سلام ${token.user.fullName} عزیز 👋`,
        "از این لحظه به محض ثبت آگهی جدید مطابق جستجوهای شما، کارت کامل آگهی همین‌جا ارسال می‌شود.",
        "",
        "📌 دستورهای کاربردی:",
        "• /new آپارتمان فروش سازمان برنامه شمالی (ثبت گوش‌به‌زنگ جدید)",
        "• /search آپارتمان فروش سعادت آباد (جستجوی فوری)",
        "• /alerts (لیست گوش‌به‌زنگ‌های فعال)"
      ].join("\n");

  await replyText(update.platform, update.chatId, welcome, {
    parseMode: isHtml ? "HTML" : "plain",
    buttons: [[{ text: "🌐 ورود به سامانه یه خونه", url: siteUrl }]],
    transportOverride
  });

  return {
    handled: true,
    action: "linked",
    replyText: welcome,
    linkedUserId: token.userId
  };
}

async function handleCallback(
  update: NormalizedBotUpdate,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  const data = (update.callbackData || "").trim();
  const connection = await prisma.messengerConnection.findUnique({
    where: {
      platform_externalChatId: {
        platform: update.platform,
        externalChatId: update.chatId
      }
    }
  });

  const answerCb = async (toast: string) => {
    if (!update.callbackQueryId || transportOverride) return;
    if (update.platform === "telegram") {
      await answerTelegramCallback(update.callbackQueryId, toast);
    } else if (update.platform === "bale") {
      await answerBaleCallback(update.callbackQueryId, toast);
    }
  };

  if (!connection || !connection.isActive) {
    await answerCb("ابتدا حساب یه خونه را متصل کنید.");
    return { handled: true, action: "callback_unlinked" };
  }

  if (data.startsWith("pause_alert:") || data.startsWith("resume_alert:")) {
    const enable = data.startsWith("resume_alert:");
    const searchId = data.split(":")[1];
    if (searchId) {
      const updated = await prisma.savedSearch.updateMany({
        where: { id: searchId, userId: connection.userId },
        data: { isAlertEnabled: enable }
      });
      if (updated.count > 0) {
        const msg = enable
          ? "🔔 این گوش‌به‌زنگ دوباره فعال شد."
          : "🔕 ارسال هشدار برای این گوش‌به‌زنگ متوقف شد. هر زمان خواستید از دستور /alerts دوباره فعالش کنید.";
        await answerCb(enable ? "فعال شد" : "متوقف شد");
        await replyText(update.platform, update.chatId, msg, {
          parseMode: "plain",
          transportOverride
        });
        return {
          handled: true,
          action: enable ? "alert_resumed" : "alert_paused",
          replyText: msg
        };
      }
    }
  }

  await answerCb("دستور انجام شد");
  return { handled: true, action: "callback_noop" };
}

export async function handleIncomingBotUpdate(
  update: NormalizedBotUpdate,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  if (update.callbackData) {
    return handleCallback(update, transportOverride);
  }

  const rawText = (update.text || "").trim();
  if (!rawText) {
    return { handled: false, action: "empty" };
  }

  // 1. Account linking via "/start link_XXXX" or "link_XXXX"
  const linkMatch = rawText.match(/^(?:\/start\s+)?link_([A-Za-z0-9_-]{4,32})$/i);
  if (linkMatch) {
    return handleLinkCode(update, linkMatch[1], transportOverride);
  }

  // Lookup existing linked user
  const connection = await prisma.messengerConnection.findUnique({
    where: {
      platform_externalChatId: {
        platform: update.platform,
        externalChatId: update.chatId
      }
    },
    include: {
      user: {
        select: { id: true, fullName: true, province: true, city: true }
      }
    }
  });

  // 2. /start or /help
  if (/^(\/start|\/help|راهنما|شروع)$/i.test(rawText)) {
    const siteUrl = getPublicSiteUrl();
    const msg = connection?.user
      ? [
          `سلام ${connection.user.fullName} عزیز 👋`,
          "ربات هوشمند یه خونه آماده خدمت‌رسانی است:",
          "",
          "🔔 ثبت گوش‌به‌زنگ فوری:",
          "/new آپارتمان فروش سازمان برنامه شمالی",
          "",
          "🔎 جستجوی فوری آگهی‌ها:",
          "/search آپارتمان فروش سعادت آباد",
          "",
          "📋 لیست و مدیریت گوش‌به‌زنگ‌ها:",
          "/alerts"
        ].join("\n")
      : [
          "🏡 به ربات رسمی سامانه هوشمند معاملات مسکن «یه خونه» خوش آمدید!",
          "",
          "برای دریافت آنی آگهی‌های جدید مطابق سلیقه شما:",
          `1️⃣ وارد پروفایل خود در ${siteUrl}/profile شوید`,
          "2️⃣ در بخش «ربات‌های پیام‌رسان و گوش‌به‌زنگ فوری» دکمه اتصال را بزنید.",
          "",
          "یا همین الان می‌توانید به صورت آزاد جستجو کنید:",
          "/search آپارتمان فروش تهران"
        ].join("\n");

    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      buttons: [[{ text: "🔗 اتصال حساب در یه خونه", url: `${siteUrl}/profile` }]],
      transportOverride
    });
    return { handled: true, action: "help", replyText: msg };
  }

  // 3. /alerts (list active saved searches)
  if (/^(\/alerts|گوش[\u200c\s]?به[\u200c\s]?زنگ[\u200c\s]?ها|هشدارها)$/i.test(rawText)) {
    if (!connection?.user) {
      const msg =
        "🔒 برای مشاهده گوش‌به‌زنگ‌ها ابتدا حساب خود را از صفحه پروفایل یه خونه متصل کنید.";
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "alerts_unlinked", replyText: msg };
    }

    const searches = await prisma.savedSearch.findMany({
      where: { userId: connection.user.id },
      orderBy: { createdAt: "desc" },
      take: 10
    });

    if (searches.length === 0) {
      const msg =
        "📭 هنوز گوش‌به‌زنگی ثبت نکرده‌اید.\nبرای ساخت گوش‌به‌زنگ جدید بنویسید:\n/new آپارتمان فروش سازمان برنامه شمالی";
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "alerts_empty", replyText: msg };
    }

    const lines = ["📋 گوش‌به‌زنگ‌های ثبت‌شده شما:", ""];
    const buttons: InlineActionButton[][] = [];
    searches.forEach((s, i) => {
      const statusIcon = s.isAlertEnabled ? "🟢" : "⚪";
      lines.push(`${i + 1}. ${statusIcon} ${s.title}`);
      buttons.push([
        {
          text: s.isAlertEnabled
            ? `🔕 توقف: ${s.title.slice(0, 24)}`
            : `🔔 فعال‌سازی: ${s.title.slice(0, 24)}`,
          callbackData: s.isAlertEnabled
            ? `pause_alert:${s.id}`
            : `resume_alert:${s.id}`
        }
      ]);
    });

    const msg = lines.join("\n");
    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      buttons,
      transportOverride
    });
    return { handled: true, action: "alerts_listed", replyText: msg };
  }

  // 4. /new <query> or "گوش‌به‌زنگ <query>"
  const newAlertMatch = rawText.match(
    /^(?:\/new|\/alert|گوش[\u200c\s]?به[\u200c\s]?زنگ|هشدار)\s+(.+)$/i
  );
  if (newAlertMatch) {
    if (!connection?.user) {
      const msg =
        "🔒 برای ثبت گوش‌به‌زنگ اختصاصی ابتدا حساب خود را از بخش پروفایل سایت یه خونه متصل کنید.";
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "new_alert_unlinked", replyText: msg };
    }

    const parsed = parseNaturalPersianAlertQuery(
      newAlertMatch[1],
      connection.user.city || undefined
    );

    const created = await prisma.savedSearch.create({
      data: {
        userId: connection.user.id,
        title: parsed.title,
        filtersJson: JSON.stringify(parsed.filters),
        isAlertEnabled: true,
        notifyChannels: JSON.stringify(["in_app", "telegram", "bale", "rubika"])
      }
    });

    const summaryParts: string[] = [];
    if (parsed.filters.propertyType) summaryParts.push(`نوع ملک: ${parsed.filters.propertyType}`);
    if (parsed.filters.dealType) summaryParts.push(`معامله: ${parsed.filters.dealType}`);
    if (parsed.filters.district) summaryParts.push(`محدوده: ${parsed.filters.district}`);
    if (parsed.filters.minMeters) summaryParts.push(`حداقل متراژ: ${parsed.filters.minMeters} متر`);
    if (parsed.filters.minBedrooms) summaryParts.push(`حداقل خواب: ${parsed.filters.minBedrooms}`);

    const msg = [
      "✅ گوش‌به‌زنگ هوشمند با موفقیت ثبت شد!",
      `📌 عنوان: ${created.title}`,
      summaryParts.length > 0 ? `🎯 فیلترهای تشخیص‌داده‌شده: ${summaryParts.join(" | ")}` : "",
      "",
      "به محض ثبت اولین آگهی مطابق در سامانه یه خونه، کارت کامل آگهی فوراً برایتان ارسال می‌شود."
    ]
      .filter(Boolean)
      .join("\n");

    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      buttons: [
        [
          {
            text: "🔕 توقف این گوش‌به‌زنگ",
            callbackData: `pause_alert:${created.id}`
          }
        ]
      ],
      transportOverride
    });

    return {
      handled: true,
      action: "alert_created",
      replyText: msg,
      createdSavedSearchId: created.id
    };
  }

  // 5. /search <query> or "جستجو <query>"
  const searchMatch = rawText.match(/^(?:\/search|جستجو|بگرد)\s+(.+)$/i);
  if (searchMatch) {
    const parsed = parseNaturalPersianAlertQuery(searchMatch[1]);
    const candidates = await prisma.property.findMany({
      where: { moderationStatus: "approved" },
      include: {
        barterTerms: true,
        partnershipTerms: true
      },
      orderBy: { createdAt: "desc" },
      take: 100
    });

    const matches = candidates
      .filter((p) => doesPropertyMatchSearch(p, parsed.filters))
      .slice(0, 3);

    if (matches.length === 0) {
      const msg =
        "🔍 در حال حاضر آگهی مطابقی یافت نشد.\n💡 می‌توانید با دستور /new همین جستجو را به عنوان گوش‌به‌زنگ ثبت کنید تا به محض ثبت آگهی جدید فوراً باخبر شوید!";
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "search_empty", replyText: msg, matchedCount: 0 };
    }

    for (const prop of matches) {
      const card = formatPropertyPostCard(prop, {
        matchedSearchTitle: parsed.title
      });
      await replyCard(update.platform, update.chatId, card, transportOverride);
    }

    return {
      handled: true,
      action: "search_results",
      matchedCount: matches.length
    };
  }

  // Fallback friendly guidance
  const fallback =
    "🤖 متوجه دستور شما نشدم.\nمی‌توانید از این دستورها استفاده کنید:\n• /new آپارتمان فروش سازمان برنامه شمالی\n• /search آپارتمان فروش سعادت آباد\n• /alerts (مدیریت گوش‌به‌زنگ‌ها)";
  await replyText(update.platform, update.chatId, fallback, {
    parseMode: "plain",
    transportOverride
  });
  return { handled: true, action: "unknown", replyText: fallback };
}

/**
 * Helper to parse raw Telegram or Bale webhook JSON into NormalizedBotUpdate.
 */
export function parseTelegramLikeWebhook(
  platform: "telegram" | "bale",
  body: Record<string, unknown>
): NormalizedBotUpdate | null {
  const cb = body.callback_query as
    | {
        id?: string;
        data?: string;
        from?: { id?: number | string; username?: string; first_name?: string; last_name?: string };
        message?: { chat?: { id?: number | string } };
      }
    | undefined;

  if (cb?.message?.chat?.id !== undefined) {
    const displayName = [cb.from?.first_name, cb.from?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    return {
      platform,
      chatId: String(cb.message.chat.id),
      username: cb.from?.username || null,
      displayName: displayName || null,
      callbackQueryId: cb.id || null,
      callbackData: cb.data || null
    };
  }

  const msg = body.message as
    | {
        text?: string;
        chat?: { id?: number | string };
        from?: { username?: string; first_name?: string; last_name?: string };
      }
    | undefined;

  if (msg?.chat?.id !== undefined && typeof msg.text === "string") {
    const displayName = [msg.from?.first_name, msg.from?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    return {
      platform,
      chatId: String(msg.chat.id),
      username: msg.from?.username || null,
      displayName: displayName || null,
      text: msg.text
    };
  }

  return null;
}
