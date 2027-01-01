import crypto from "crypto";
import prisma from "@/lib/prisma";
import { answerBaleCallback } from "./adapters/bale";
import { answerTelegramCallback } from "./adapters/telegram";
import {
  escapeHtml,
  formatPropertyPostCard,
  getPublicSiteUrl,
  toLatinDigits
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
  platform: "telegram" | "bale" | "whatsapp";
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
  platform: "telegram" | "bale" | "whatsapp"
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
    manualCommand: platform === "whatsapp" ? `link_${token.code}` : `/start link_${token.code}`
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

function buildMainMenuButtons(isLinked: boolean, siteUrl: string): InlineActionButton[][] {
  return [
    [
      { text: "🆕 جدیدترین آگهی‌ها", callbackData: "menu:latest" },
      { text: "🔎 فیلتر سریع آگهی", callbackData: "menu:filters" }
    ],
    isLinked
      ? [
          { text: "📋 گوش‌به‌زنگ‌های من", callbackData: "menu:alerts" },
          { text: "➕ ثبت گوش‌به‌زنگ جدید", callbackData: "menu:new_help" }
        ]
      : [{ text: "🔗 اتصال حساب در یه خونه", url: `${siteUrl}/profile?tab=alerts` }],
    [{ text: "🌐 ورود به سامانه یه خونه", url: siteUrl }]
  ];
}

function buildQuickFilterButtons(): InlineActionButton[][] {
  return [
    [
      { text: "🏠 خرید و فروش", callbackData: "quick_filter:sale" },
      { text: "🔑 رهن و اجاره", callbackData: "quick_filter:rent" }
    ],
    [
      { text: "🔄 تهاتر و معاوضه", callbackData: "quick_filter:barter" },
      { text: "🏗️ مشارکت در ساخت", callbackData: "quick_filter:partnership" }
    ],
    [{ text: "🔙 منوی اصلی", callbackData: "menu:home" }]
  ];
}

type LinkedConnectionWithUser = {
  userId: string;
  user: { id: string; fullName: string; province: string | null; city: string | null };
} | null;

async function sendMainMenu(
  update: NormalizedBotUpdate,
  connection: LinkedConnectionWithUser,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  const siteUrl = getPublicSiteUrl();
  const isHtml = update.platform === "telegram";
  const isLinked = Boolean(connection?.user);

  if (update.platform === "whatsapp") {
    const waLines = connection?.user
      ? [
          `سلام ${connection.user.fullName} عزیز 👋`,
          "ربات هوشمند یه خونه روی واتساپ آماده است. عدد گزینه یا دستور را ارسال کنید:",
          "",
          "1️⃣ جدیدترین آگهی‌های امروز (ارسال عدد 1 یا /latest)",
          "2️⃣ فیلتر سریع آگهی‌ها (ارسال عدد 2)",
          "3️⃣ گوش‌به‌زنگ‌های من (ارسال عدد 3 یا /alerts)",
          "4️⃣ راهنمای ثبت گوش‌به‌زنگ جدید (ارسال عدد 4 یا /new)",
          "",
          "🔎 جستجوی فوری: /search آپارتمان فروش سعادت آباد"
        ]
      : [
          "🏡 به ربات رسمی سامانه هوشمند معاملات مسکن «یه خونه» خوش آمدید!",
          "",
          "همین الان می‌توانید عدد گزینه را ارسال کنید:",
          "1️⃣ جدیدترین آگهی‌های امروز (ارسال عدد 1)",
          "2️⃣ فیلتر سریع نوع معامله (ارسال عدد 2)",
          "4️⃣ راهنمای ثبت گوش‌به‌زنگ (ارسال عدد 4)",
          "🔎 جستجوی فوری: /search آپارتمان فروش تهران",
          "",
          `🔗 برای اتصال حساب و دریافت آنی آگهی‌ها:\n${siteUrl}/profile?tab=alerts`
        ];
    const waMsg = waLines.join("\n");
    await replyText(update.platform, update.chatId, waMsg, {
      parseMode: "plain",
      transportOverride
    });
    return { handled: true, action: "help", replyText: waMsg };
  }

  const msg = connection?.user
    ? isHtml
      ? [
          `سلام <b>${escapeHtml(connection.user.fullName)}</b> عزیز 👋`,
          "ربات هوشمند یه خونه آماده خدمت‌رسانی است. یکی از دکمه‌های زیر را بزنید یا مستقیم دستور ارسال کنید:",
          "",
          "🆕 <code>/latest</code> — جدیدترین آگهی‌های ثبت‌شده",
          "🔎 <code>/search آپارتمان فروش سعادت آباد</code> — جستجوی فوری",
          "🔔 <code>/new آپارتمان فروش سازمان برنامه شمالی</code> — ثبت گوش‌به‌زنگ",
          "📋 <code>/alerts</code> — مدیریت، توقف و حذف گوش‌به‌زنگ‌ها"
        ].join("\n")
      : [
          `سلام ${connection.user.fullName} عزیز 👋`,
          "ربات هوشمند یه خونه آماده خدمت‌رسانی است:",
          "",
          "🆕 /latest (جدیدترین آگهی‌های ثبت‌شده)",
          "🔎 /search آپارتمان فروش سعادت آباد (جستجوی فوری)",
          "🔔 /new آپارتمان فروش سازمان برنامه شمالی (ثبت گوش‌به‌زنگ)",
          "📋 /alerts (مدیریت، توقف و حذف گوش‌به‌زنگ‌ها)"
        ].join("\n")
    : isHtml
      ? [
          "🏡 <b>به ربات رسمی سامانه هوشمند معاملات مسکن «یه خونه» خوش آمدید!</b>",
          "",
          "همین الان می‌توانید بدون نیاز به اتصال حساب، جدیدترین آگهی‌ها را ببینید یا جستجو کنید:",
          "• <code>/latest</code> — جدیدترین آگهی‌های امروز",
          "• <code>/search آپارتمان فروش تهران</code> — جستجوی فوری",
          "",
          "برای دریافت آنی آگهی‌ها مطابق سلیقه‌تان، از دکمه زیر حساب خود را در پروفایل یه خونه متصل کنید."
        ].join("\n")
      : [
          "🏡 به ربات رسمی سامانه هوشمند معاملات مسکن «یه خونه» خوش آمدید!",
          "",
          "برای دریافت آنی آگهی‌های جدید مطابق سلیقه شما:",
          `1️⃣ وارد پروفایل خود در ${siteUrl}/profile?tab=alerts شوید`,
          "2️⃣ در بخش «ربات‌های پیام‌رسان و گوش‌به‌زنگ فوری» دکمه اتصال را بزنید.",
          "",
          "یا همین الان از دکمه‌های زیر استفاده کنید:",
          "• /latest (جدیدترین آگهی‌های امروز)",
          "• /search آپارتمان فروش تهران (جستجوی فوری)"
        ].join("\n");

  await replyText(update.platform, update.chatId, msg, {
    parseMode: isHtml ? "HTML" : "plain",
    buttons: buildMainMenuButtons(isLinked, siteUrl),
    transportOverride
  });
  return { handled: true, action: "help", replyText: msg };
}

const DEAL_LABEL_MAP: Record<string, string> = {
  sale: "خرید و فروش",
  rent: "رهن و اجاره",
  barter: "تهاتر و معاوضه",
  partnership: "مشارکت در ساخت"
};

async function sendLatestProperties(
  update: NormalizedBotUpdate,
  dealTypeFilter?: string,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  const candidates = await prisma.property.findMany({
    where: {
      moderationStatus: "approved",
      postKind: "property_listing"
    },
    include: {
      barterTerms: true,
      partnershipTerms: true
    },
    orderBy: { createdAt: "desc" },
    take: 40
  });

  const pool =
    candidates.length > 0
      ? candidates
      : await prisma.property.findMany({
          where: { moderationStatus: "approved" },
          include: {
            barterTerms: true,
            partnershipTerms: true
          },
          orderBy: { createdAt: "desc" },
          take: 40
        });

  const matches = dealTypeFilter
    ? pool.filter((p) => doesPropertyMatchSearch(p, { dealType: dealTypeFilter })).slice(0, 3)
    : pool.slice(0, 3);

  const label = dealTypeFilter ? DEAL_LABEL_MAP[dealTypeFilter] || dealTypeFilter : "جدیدترین آگهی‌ها";

  if (matches.length === 0) {
    const msg = dealTypeFilter
      ? `🔍 فعلاً آگهی فعالی در دسته «${label}» ثبت نشده است.\nمی‌توانید با دستور /new یک گوش‌به‌زنگ بسازید تا به محض ثبت آگهی جدید باخبر شوید.`
      : "🔍 فعلاً آگهی تأییدشده‌ای برای نمایش وجود ندارد.";
    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      buttons: buildQuickFilterButtons(),
      transportOverride
    });
    return { handled: true, action: "latest_empty", replyText: msg, matchedCount: 0 };
  }

  for (const prop of matches) {
    const card = formatPropertyPostCard(prop, {
      matchedSearchTitle: dealTypeFilter ? `فیلتر سریع: ${label}` : "جدیدترین فایل‌های یه خونه"
    });
    await replyCard(update.platform, update.chatId, card, transportOverride);
  }

  await replyText(
    update.platform,
    update.chatId,
    `📌 ${matches.length.toLocaleString("fa-IR")} آگهی از «${label}» نمایش داده شد. می‌توانید دسته دیگری را انتخاب کنید:`,
    {
      parseMode: "plain",
      buttons: buildQuickFilterButtons(),
      transportOverride
    }
  );

  return {
    handled: true,
    action: dealTypeFilter ? "quick_filter_results" : "latest_results",
    matchedCount: matches.length
  };
}

async function sendNewAlertHelp(
  update: NormalizedBotUpdate,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  const isHtml = update.platform === "telegram";
  const msg = isHtml
    ? [
        "🔔 <b>راهنمای ثبت گوش‌به‌زنگ هوشمند</b>",
        "کافی است بعد از دستور <code>/new</code> شرایط دلخواهتان را به فارسی بنویسید:",
        "",
        "• <code>/new آپارتمان فروش سازمان برنامه شمالی</code>",
        "• <code>/new آپارتمان رهن و اجاره سعادت آباد بالای 100 متر</code>",
        "• <code>/new ویلایی فروش تا 15 میلیارد</code>",
        "",
        "به محض ثبت اولین آگهی مطابق، کارت کاملش فوراً همین‌جا ارسال می‌شود."
      ].join("\n")
    : [
        "🔔 راهنمای ثبت گوش‌به‌زنگ هوشمند",
        "کافی است بعد از دستور /new شرایط دلخواهتان را به فارسی بنویسید:",
        "",
        "• /new آپارتمان فروش سازمان برنامه شمالی",
        "• /new آپارتمان رهن و اجاره سعادت آباد بالای 100 متر",
        "• /new ویلایی فروش تا 15 میلیارد",
        "",
        "به محض ثبت اولین آگهی مطابق، کارت کاملش فوراً همین‌جا ارسال می‌شود."
      ].join("\n");

  await replyText(update.platform, update.chatId, msg, {
    parseMode: isHtml ? "HTML" : "plain",
    buttons: [
      [
        { text: "🆕 جدیدترین آگهی‌ها", callbackData: "menu:latest" },
        { text: "📋 گوش‌به‌زنگ‌های من", callbackData: "menu:alerts" }
      ],
      [{ text: "🔙 منوی اصلی", callbackData: "menu:home" }]
    ],
    transportOverride
  });
  return { handled: true, action: "new_alert_help", replyText: msg };
}

async function sendUserAlertsList(
  update: NormalizedBotUpdate,
  connection: LinkedConnectionWithUser,
  transportOverride?: MessengerTransportOverride
): Promise<BotHandlerResult> {
  if (!connection?.user) {
    const msg =
      "🔒 برای مشاهده گوش‌به‌زنگ‌ها ابتدا حساب خود را از صفحه پروفایل یه خونه متصل کنید.";
    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      buttons: [[{ text: "🔗 اتصال حساب در یه خونه", url: `${getPublicSiteUrl()}/profile?tab=alerts` }]],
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
      buttons: [
        [{ text: "➕ راهنمای ثبت گوش‌به‌زنگ", callbackData: "menu:new_help" }],
        [{ text: "🔙 منوی اصلی", callbackData: "menu:home" }]
      ],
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
          ? `🔕 توقف: ${s.title.slice(0, 18)}`
          : `🔔 فعال‌سازی: ${s.title.slice(0, 18)}`,
        callbackData: s.isAlertEnabled
          ? `pause_alert:${s.id}`
          : `resume_alert:${s.id}`
      },
      {
        text: "🗑️ حذف",
        callbackData: `delete_alert:${s.id}`
      }
    ]);
  });
  buttons.push([{ text: "🔙 منوی اصلی", callbackData: "menu:home" }]);

  if (update.platform === "whatsapp" && searches.length > 0) {
    lines.push(
      "",
      "برای مدیریت هر مورد بنویسید:",
      "• توقف 1  |  فعال 1  |  حذف 1"
    );
  }

  const msg = lines.join("\n");
  await replyText(update.platform, update.chatId, msg, {
    parseMode: "plain",
    buttons,
    transportOverride
  });
  return { handled: true, action: "alerts_listed", replyText: msg };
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
        "• <code>/latest</code> — جدیدترین آگهی‌های ثبت‌شده",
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
        "• /latest (جدیدترین آگهی‌های ثبت‌شده)",
        "• /new آپارتمان فروش سازمان برنامه شمالی (ثبت گوش‌به‌زنگ جدید)",
        "• /search آپارتمان فروش سعادت آباد (جستجوی فوری)",
        "• /alerts (لیست گوش‌به‌زنگ‌های فعال)"
      ].join("\n");

  await replyText(update.platform, update.chatId, welcome, {
    parseMode: isHtml ? "HTML" : "plain",
    buttons: buildMainMenuButtons(true, siteUrl),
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
    },
    include: {
      user: {
        select: { id: true, fullName: true, province: true, city: true }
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

  // Guest-accessible menu callbacks
  const activeConn = connection && connection.isActive ? connection : null;
  if (data === "menu:home") {
    await answerCb("منوی اصلی");
    return sendMainMenu(update, activeConn, transportOverride);
  }
  if (data === "menu:latest") {
    await answerCb("در حال دریافت جدیدترین آگهی‌ها...");
    return sendLatestProperties(update, undefined, transportOverride);
  }
  if (data === "menu:filters") {
    await answerCb("نوع معامله را انتخاب کنید");
    const msg = "🔎 نوع معامله مورد نظرتان را انتخاب کنید تا جدیدترین فایل‌های آن نمایش داده شود:";
    await replyText(update.platform, update.chatId, msg, {
      parseMode: "plain",
      buttons: buildQuickFilterButtons(),
      transportOverride
    });
    return { handled: true, action: "filters_menu", replyText: msg };
  }
  if (data === "menu:new_help") {
    await answerCb("راهنمای ثبت گوش‌به‌زنگ");
    return sendNewAlertHelp(update, transportOverride);
  }
  if (data.startsWith("quick_filter:")) {
    const dealType = data.split(":")[1];
    if (dealType && ["sale", "rent", "barter", "partnership"].includes(dealType)) {
      await answerCb("در حال جستجو...");
      return sendLatestProperties(update, dealType, transportOverride);
    }
  }

  // Account-scoped callbacks require an active linked connection
  if (!activeConn) {
    await answerCb("ابتدا حساب یه خونه را متصل کنید.");
    return { handled: true, action: "callback_unlinked" };
  }

  if (data === "menu:alerts") {
    await answerCb("لیست گوش‌به‌زنگ‌ها");
    return sendUserAlertsList(update, activeConn, transportOverride);
  }

  if (data.startsWith("pause_alert:") || data.startsWith("resume_alert:")) {
    const enable = data.startsWith("resume_alert:");
    const searchId = data.split(":")[1];
    if (searchId) {
      const updated = await prisma.savedSearch.updateMany({
        where: { id: searchId, userId: activeConn.userId },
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

  if (data.startsWith("delete_alert:")) {
    const searchId = data.split(":")[1];
    if (searchId) {
      const deleted = await prisma.savedSearch.deleteMany({
        where: { id: searchId, userId: activeConn.userId }
      });
      if (deleted.count > 0) {
        const msg = "🗑️ این گوش‌به‌زنگ با موفقیت حذف شد.";
        await answerCb("حذف شد");
        await replyText(update.platform, update.chatId, msg, {
          parseMode: "plain",
          transportOverride
        });
        return {
          handled: true,
          action: "alert_deleted",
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

  const activeConn = connection?.isActive ? connection : null;
  const normalizedCmd = toLatinDigits(rawText).replace(/\s+/g, " ").trim();

  // 2. /start, /help, greeting, or menu
  if (/^(\/start|\/help|راهنما|شروع|منو|سلام)$/i.test(normalizedCmd)) {
    return sendMainMenu(update, activeConn, transportOverride);
  }

  // 2a. Numeric menu shortcuts (ideal for WhatsApp plain-text chat)
  if (normalizedCmd === "1") {
    return sendLatestProperties(update, undefined, transportOverride);
  }
  if (normalizedCmd === "2") {
    const filterMsg =
      update.platform === "whatsapp"
        ? [
            "🔎 نوع معامله مورد نظرتان را بنویسید:",
            "• فروش",
            "• اجاره",
            "• تهاتر",
            "• مشارکت",
            "",
            "یا بنویسید: /search آپارتمان فروش سعادت آباد"
          ].join("\n")
        : "🔎 نوع معامله مورد نظرتان را انتخاب کنید تا جدیدترین فایل‌های آن نمایش داده شود:";
    await replyText(update.platform, update.chatId, filterMsg, {
      parseMode: "plain",
      buttons: update.platform === "whatsapp" ? undefined : buildQuickFilterButtons(),
      transportOverride
    });
    return { handled: true, action: "filters_menu", replyText: filterMsg };
  }
  if (normalizedCmd === "3") {
    return sendUserAlertsList(update, activeConn, transportOverride);
  }
  if (normalizedCmd === "4") {
    return sendNewAlertHelp(update, transportOverride);
  }

  // 2a-bis. Single-word deal-type quick triggers
  if (/^(فروش|خرید\s+و\s+فروش)$/i.test(normalizedCmd)) {
    return sendLatestProperties(update, "sale", transportOverride);
  }
  if (/^(اجاره|رهن|رهن\s+و\s+اجاره)$/i.test(normalizedCmd)) {
    return sendLatestProperties(update, "rent", transportOverride);
  }
  if (/^(تهاتر|معاوضه)$/i.test(normalizedCmd)) {
    return sendLatestProperties(update, "barter", transportOverride);
  }
  if (/^(مشارکت|مشارکت\s+در\s+ساخت)$/i.test(normalizedCmd)) {
    return sendLatestProperties(update, "partnership", transportOverride);
  }

  // 2a-ter. Indexed alert management ("توقف 1", "فعال 1", "حذف 1")
  const indexedAlertMatch = normalizedCmd.match(/^(توقف|فعال|حذف)\s+(\d{1,2})$/);
  if (indexedAlertMatch) {
    if (!activeConn?.user) {
      const msg =
        "🔒 برای مدیریت گوش‌به‌زنگ‌ها ابتدا حساب خود را از صفحه پروفایل یه خونه متصل کنید.";
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "alerts_unlinked", replyText: msg };
    }
    const op = indexedAlertMatch[1];
    const index = Number(indexedAlertMatch[2]);
    const searches = await prisma.savedSearch.findMany({
      where: { userId: activeConn.user.id },
      orderBy: { createdAt: "desc" },
      take: 10
    });
    const target = index >= 1 && index <= searches.length ? searches[index - 1] : null;
    if (!target) {
      const msg =
        searches.length === 0
          ? "📭 هنوز گوش‌به‌زنگی ثبت نکرده‌اید."
          : `⚠️ شماره نامعتبر است. عددی بین 1 تا ${searches.length} وارد کنید (برای دیدن لیست بنویسید: /alerts).`;
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "alert_index_invalid", replyText: msg };
    }

    if (op === "حذف") {
      await prisma.savedSearch.delete({ where: { id: target.id } });
      const msg = `🗑️ گوش‌به‌زنگ «${target.title}» با موفقیت حذف شد.`;
      await replyText(update.platform, update.chatId, msg, {
        parseMode: "plain",
        transportOverride
      });
      return { handled: true, action: "alert_deleted", replyText: msg };
    }

    const enable = op === "فعال";
    await prisma.savedSearch.update({
      where: { id: target.id },
      data: { isAlertEnabled: enable }
    });
    const msg = enable
      ? `🔔 گوش‌به‌زنگ «${target.title}» دوباره فعال شد.`
      : `🔕 ارسال هشدار برای «${target.title}» متوقف شد.`;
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

  // 2b. /latest — latest approved property listings (guest-accessible)
  if (/^(\/latest|جدیدترین|آگهی\s+جدید|جدیدترین\s+آگهی[\u200c\s]?ها)$/i.test(rawText)) {
    return sendLatestProperties(update, undefined, transportOverride);
  }

  // 2c. Bare /new or /alert — show copyable examples instead of fallback error
  if (/^(\/new|\/alert|گوش[\u200c\s]?به[\u200c\s]?زنگ\s+جدید|ثبت\s+گوش[\u200c\s]?به[\u200c\s]?زنگ)$/i.test(rawText)) {
    return sendNewAlertHelp(update, transportOverride);
  }

  // 3. /alerts (list active saved searches)
  if (/^(\/alerts|گوش[\u200c\s]?به[\u200c\s]?زنگ[\u200c\s]?ها|هشدارها)$/i.test(rawText)) {
    return sendUserAlertsList(update, activeConn, transportOverride);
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
        notifyChannels: JSON.stringify(["in_app", "telegram", "bale", "whatsapp"])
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
          },
          {
            text: "🗑️ حذف",
            callbackData: `delete_alert:${created.id}`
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
    "🤖 متوجه دستور شما نشدم.\nمی‌توانید از دکمه‌های زیر یا این دستورها استفاده کنید:\n• /latest (جدیدترین آگهی‌ها)\n• /new آپارتمان فروش سازمان برنامه شمالی\n• /search آپارتمان فروش سعادت آباد\n• /alerts (مدیریت گوش‌به‌زنگ‌ها)";
  await replyText(update.platform, update.chatId, fallback, {
    parseMode: "plain",
    buttons: buildMainMenuButtons(Boolean(connection?.isActive && connection?.user), getPublicSiteUrl()),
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
