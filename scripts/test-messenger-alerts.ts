import assert from "node:assert/strict";
import crypto from "node:crypto";
import prisma from "../src/lib/prisma";
import {
  BALE_BOT_COMMANDS,
  TELEGRAM_BOT_COMMANDS,
  createMessengerLinkToken,
  dispatchPropertyAlerts,
  doesPropertyMatchSearch,
  formatPropertyPostCard,
  handleIncomingBotUpdate,
  isPublicRoutableUrl,
  normalizeWhatsAppPhone,
  parseNaturalPersianAlertQuery,
  parseWhatsAppWebhookUpdates,
  type FormattedPropertyMessage,
  type MessengerPlatform
} from "../src/lib/messenger";
import { baleAdapter, toBaleInlineKeyboard } from "../src/lib/messenger/adapters/bale";
import {
  eitaaAdapter,
  normalizeEitaaChatId,
  resolveEitaaBroadcastChannels
} from "../src/lib/messenger/adapters/eitaa";
import { toTelegramInlineKeyboard } from "../src/lib/messenger/adapters/telegram";
import { whatsappAdapter } from "../src/lib/messenger/adapters/whatsapp";
import {
  verifyMetaHubSignature,
  verifyWahaHmacSignature
} from "../src/lib/webhookSecurity";
import {
  buildAndroidIntentUrl,
  buildNativeAppUrl,
  detectDeviceFromUserAgent,
  sanitizeInternalTargetPath
} from "../src/lib/appDeepLink";

async function main() {
  console.log("🧪 Starting YeKhoone Omni-Channel Messenger & Alert Engine Tests...\n");

  // 1. Test Natural Persian Query Parser
  const parsed = parseNaturalPersianAlertQuery(
    "آپارتمان فروشی در سازمان برنامه شمالی بالای ۱۰۰ متر ۲ خواب تا ۱۵ میلیارد",
    "تهران"
  );
  assert.equal(parsed.filters.propertyType, "آپارتمان");
  assert.equal(parsed.filters.dealType, "sale");
  assert.equal(parsed.filters.district, "سازمان برنامه شمالی");
  assert.equal(parsed.filters.minMeters, 100);
  assert.equal(parsed.filters.minBedrooms, 2);
  assert.equal(parsed.filters.maxPrice, 15_000_000_000);
  console.log("✅ 1. Natural Persian query parser passed:", parsed.filters);

  // 2. Test WhatsApp Dual-Driver Adapter, Phone Normalizer, Webhook Parsers & HMAC Signature
  const waStatus = whatsappAdapter.getStatus();
  assert.equal(waStatus.platform, "whatsapp");
  assert.equal(waStatus.supportsTwoWay, true);
  assert.equal(normalizeWhatsAppPhone("۰۹۱۲۳۴۵۶۷۸۹"), "989123456789");
  assert.equal(normalizeWhatsAppPhone("00989123456789"), "989123456789");
  assert.equal(normalizeWhatsAppPhone("9123456789"), "989123456789");

  const prevWaNum = process.env.WHATSAPP_PUBLIC_NUMBER;
  process.env.WHATSAPP_PUBLIC_NUMBER = "09120001122";
  try {
    assert.equal(
      whatsappAdapter.buildDeepLink("YKTEST1234"),
      "https://wa.me/989120001122?text=link_YKTEST1234"
    );
  } finally {
    if (prevWaNum === undefined) delete process.env.WHATSAPP_PUBLIC_NUMBER;
    else process.env.WHATSAPP_PUBLIC_NUMBER = prevWaNum;
  }

  // Meta Cloud API text + interactive button reply
  const metaUpdates = parseWhatsAppWebhookUpdates({
    entry: [
      {
        changes: [
          {
            value: {
              contacts: [{ wa_id: "989121112233", profile: { name: "علی" } }],
              messages: [
                { id: "wamid.1", from: "989121112233", type: "text", text: { body: "/alerts" } },
                {
                  id: "wamid.2",
                  from: "989121112233",
                  type: "interactive",
                  interactive: {
                    type: "button_reply",
                    button_reply: { id: "pause_alert:srch_123", title: "توقف" }
                  }
                }
              ]
            }
          }
        ]
      }
    ]
  });
  assert.equal(metaUpdates.length, 2);
  assert.equal(metaUpdates[0].platform, "whatsapp");
  assert.equal(metaUpdates[0].chatId, "989121112233");
  assert.equal(metaUpdates[0].text, "/alerts");
  assert.equal(metaUpdates[1].callbackData, "pause_alert:srch_123");

  // Evolution API v2 (1:1 allowed, group @g.us ignored)
  const evoUpdates = parseWhatsAppWebhookUpdates({
    data: {
      key: { remoteJid: "989124445566@s.whatsapp.net", fromMe: false },
      pushName: "رضا",
      message: { conversation: "link_YKABCD1234" }
    }
  });
  assert.equal(evoUpdates.length, 1);
  assert.equal(evoUpdates[0].text, "link_YKABCD1234");
  const evoGroupIgnored = parseWhatsAppWebhookUpdates({
    data: {
      key: { remoteJid: "120363000000@g.us", fromMe: false },
      message: { conversation: "/start" }
    }
  });
  assert.equal(evoGroupIgnored.length, 0);

  // WAHA format
  const wahaUpdates = parseWhatsAppWebhookUpdates({
    payload: {
      from: "989127778899@c.us",
      fromMe: false,
      body: "/search سعادت آباد",
      _data: { notifyName: "سارا" }
    }
  });
  assert.equal(wahaUpdates.length, 1);
  assert.equal(wahaUpdates[0].chatId, "989127778899");

  // Meta X-Hub-Signature-256 verification
  const rawPayload = JSON.stringify({ test: true });
  const testSecret = "meta_test_secret_123";
  const goodSig =
    "sha256=" +
    crypto.createHmac("sha256", testSecret).update(rawPayload, "utf8").digest("hex");
  assert.equal(verifyMetaHubSignature(rawPayload, goodSig, testSecret), true);
  assert.equal(verifyMetaHubSignature(rawPayload, "sha256=bad", testSecret), false);

  // WAHA HMAC-SHA512 verification + event/status filtering + @lid preservation
  const wahaHmacGood = crypto
    .createHmac("sha512", testSecret)
    .update(rawPayload, "utf8")
    .digest("hex");
  assert.equal(verifyWahaHmacSignature(rawPayload, wahaHmacGood, testSecret, "sha512"), true);
  assert.equal(verifyWahaHmacSignature(rawPayload, "deadbeef", testSecret, "sha512"), false);
  assert.equal(
    parseWhatsAppWebhookUpdates({
      event: "session.status",
      payload: { from: "989127778899@c.us", fromMe: false, body: "hi" }
    }).length,
    0
  );
  assert.equal(
    parseWhatsAppWebhookUpdates({
      event: "message",
      payload: { from: "status@broadcast", fromMe: false, body: "story" }
    }).length,
    0
  );
  const wahaLid = parseWhatsAppWebhookUpdates({
    event: "message",
    payload: { from: "123456789012345@lid", fromMe: false, body: "سلام" }
  });
  assert.equal(wahaLid.length, 1);
  assert.equal(wahaLid[0].chatId, "123456789012345@lid");

  // Eitaa channel map resolution (including پارس/فارس normalization) + chat_id & deep link
  const prevEitaaDefault = process.env.EITAA_DEFAULT_CHAT_ID;
  const prevEitaaMap = process.env.EITAA_CHANNEL_MAP_JSON;
  const prevEitaaPublicUser = process.env.EITAA_PUBLIC_CHANNEL_USERNAME;
  process.env.EITAA_DEFAULT_CHAT_ID = "@yekhoone_ir";
  delete process.env.EITAA_PUBLIC_CHANNEL_USERNAME;
  process.env.EITAA_CHANNEL_MAP_JSON = JSON.stringify({
    تهران: "@yekhoone_tehran",
    فارس: "@yekhoone_shiraz"
  });
  try {
    const resolved = resolveEitaaBroadcastChannels("پارس", "شیراز");
    assert.ok(resolved.includes("@yekhoone_ir"));
    assert.ok(resolved.includes("@yekhoone_shiraz"));
    assert.ok(!resolved.includes("@yekhoone_tehran"));

    assert.equal(normalizeEitaaChatId("@yekhoone_ir"), "yekhoone_ir");
    assert.equal(normalizeEitaaChatId(" 11354247 "), "11354247");
    assert.equal(eitaaAdapter.buildDeepLink(""), "https://eitaa.com/yekhoone_ir");

    process.env.EITAA_DEFAULT_CHAT_ID = "11354247";
    assert.equal(eitaaAdapter.buildDeepLink(""), null);
  } finally {
    if (prevEitaaDefault === undefined) delete process.env.EITAA_DEFAULT_CHAT_ID;
    else process.env.EITAA_DEFAULT_CHAT_ID = prevEitaaDefault;
    if (prevEitaaMap === undefined) delete process.env.EITAA_CHANNEL_MAP_JSON;
    else process.env.EITAA_CHANNEL_MAP_JSON = prevEitaaMap;
    if (prevEitaaPublicUser === undefined) delete process.env.EITAA_PUBLIC_CHANNEL_USERNAME;
    else process.env.EITAA_PUBLIC_CHANNEL_USERNAME = prevEitaaPublicUser;
  }
  assert.equal(TELEGRAM_BOT_COMMANDS.length, 6);
  const cmdNames = TELEGRAM_BOT_COMMANDS.map((c) => c.command);
  for (const expected of ["start", "latest", "search", "new", "alerts", "help"]) {
    assert.ok(cmdNames.includes(expected as (typeof cmdNames)[number]), `Missing command ${expected}`);
  }

  // Bale adapter status, deep link, inline keyboard sanitizer & commands
  const baleStatus = baleAdapter.getStatus();
  assert.equal(baleStatus.platform, "bale");
  assert.equal(baleStatus.supportsTwoWay, true);
  assert.equal(BALE_BOT_COMMANDS.length, 6);
  const baleCmdNames = BALE_BOT_COMMANDS.map((c) => c.command);
  for (const expected of ["start", "latest", "search", "new", "alerts", "help"]) {
    assert.ok(
      baleCmdNames.includes(expected as (typeof baleCmdNames)[number]),
      `Missing Bale command ${expected}`
    );
  }
  const prevBaleUser = process.env.BALE_BOT_USERNAME;
  process.env.BALE_BOT_USERNAME = "YeKhooneBaleBot";
  try {
    assert.equal(
      baleAdapter.buildDeepLink("YKTEST1234"),
      "https://ble.ir/YeKhooneBaleBot?start=link_YKTEST1234"
    );
  } finally {
    if (prevBaleUser === undefined) delete process.env.BALE_BOT_USERNAME;
    else process.env.BALE_BOT_USERNAME = prevBaleUser;
  }
  const baleKb = toBaleInlineKeyboard([
    [{ text: "لوکال", url: "http://localhost:3000/property/1" }],
    [{ text: "توقف", callbackData: "pause_alert:srch_bale" }]
  ]);
  assert.ok(baleKb, "Bale callback buttons should be preserved when URL is localhost");
  const baleFlat = baleKb!.inline_keyboard.flat();
  assert.equal(baleFlat.length, 1);
  assert.ok("callback_data" in baleFlat[0] && baleFlat[0].callback_data === "pause_alert:srch_bale");
  const baleCbOnly = toBaleInlineKeyboard(
    [
      [{ text: "عمومی", url: "https://yekhoone.ir/property/1" }],
      [{ text: "توقف", callbackData: "pause_alert:srch_bale_2" }]
    ],
    { callbackOnly: true }
  );
  assert.ok(baleCbOnly);
  assert.equal(baleCbOnly!.inline_keyboard.flat().length, 1);
  console.log("✅ 2. WhatsApp, Bale & Eitaa adapters, parsers, HMAC & bot commands passed");

  // 3. Test Fuzzy Matching (Positive + Negative + پارس/فارس equivalence)
  const matchingProp = {
    id: 999001,
    title: "آپارتمان ۱۲۵ متری ۳ خواب فول امکانات سازمان برنامه شمالی",
    province: "تهران",
    city: "تهران",
    district: "سازمان برنامه شمالی",
    address: "تهران، سازمان برنامه شمالی، بلوار وحید، کوچه ۴",
    type: "sale",
    propertyType: "آپارتمان",
    meters: 125,
    bedrooms: 3,
    totalPrice: "14500000000",
    moderationStatus: "approved",
    postKind: "property_listing"
  };

  const nonMatchingVilla = {
    ...matchingProp,
    id: 999002,
    title: "ویلای ۴۰۰ متری نیاوران",
    district: "نیاوران",
    address: "تهران، نیاوران",
    propertyType: "ویلایی"
  };

  const nonMatchingRent = {
    ...matchingProp,
    id: 999003,
    type: "rent"
  };

  assert.equal(doesPropertyMatchSearch(matchingProp, parsed.filters), true);
  assert.equal(doesPropertyMatchSearch(nonMatchingVilla, parsed.filters), false);
  assert.equal(doesPropertyMatchSearch(nonMatchingRent, parsed.filters), false);
  assert.equal(
    doesPropertyMatchSearch(
      { ...matchingProp, province: "پارس", city: "شیراز", district: "معالی‌آباد" },
      { province: "فارس", district: "معالی اباد" }
    ),
    true
  );
  console.log("✅ 3. Fuzzy Persian matching & پارس/فارس normalization passed");

  // 4. End-to-End Database + Webhook + Dispatcher + Deduplication Test
  const testStamp = Date.now();
  const testUser = await prisma.user.create({
    data: {
      firstName: "تست",
      lastName: "پیامرسان",
      fullName: "تست پیامرسان یه خونه",
      contact: `099900${String(testStamp).slice(-5)}`,
      passwordHash: "test-hash-only",
      role: "buyer",
      province: "تهران",
      city: "تهران"
    }
  });

  const testProperty = await prisma.property.create({
    data: {
      title: "آپارتمان ۱۱۸ متری ۲ خواب نوساز سازمان برنامه شمالی",
      slug: `test-messenger-prop-${testStamp}`,
      province: "تهران",
      city: "تهران",
      district: "سازمان برنامه شمالی",
      address: "تهران، سازمان برنامه شمالی، خیابان شقایق",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 118,
      bedrooms: 2,
      floor: 3,
      totalFloors: 5,
      age: 0,
      totalPrice: "13800000000",
      hasParking: true,
      hasElevator: true,
      hasStorage: true,
      hasBalcony: true,
      hasVirtualTour: true,
      isVerified: true,
      images: JSON.stringify(["/tehran-night-hero.jpg"]),
      tags: JSON.stringify(["سازمان برنامه شمالی", "نوساز", "فول امکانات"]),
      description: "آپارتمان کلیدنخورده با نور عالی و دسترسی سریع به مترو",
      lat: 35.736,
      lng: 51.303,
      moderationStatus: "approved",
      postKind: "property_listing"
    }
  });

  const sentCards: Array<{
    platform: MessengerPlatform;
    recipientId: string;
    card: FormattedPropertyMessage;
  }> = [];
  const sentReplies: Array<{ platform: MessengerPlatform; chatId: string; text: string }> = [];

  const mockTransport = {
    async sendText(platform: MessengerPlatform, recipientId: string, text: string) {
      sentReplies.push({ platform, chatId: recipientId, text });
      return { ok: true, externalMessageId: `mock-txt-${sentReplies.length}` };
    },
    async sendPropertyCard(
      platform: MessengerPlatform,
      recipientId: string,
      card: FormattedPropertyMessage
    ) {
      sentCards.push({ platform, recipientId, card });
      return { ok: true, externalMessageId: `mock-card-${sentCards.length}` };
    }
  };

  try {
    // 4a. Generate & redeem Telegram 1-click magic link
    const tgToken = await createMessengerLinkToken(testUser.id, "telegram");
    const tgLinkRes = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `tg_${testStamp}`,
        username: "yekhoone_tester",
        displayName: "کاربر تست تلگرام",
        text: `/start link_${tgToken.code}`
      },
      mockTransport
    );
    assert.equal(tgLinkRes.action, "linked");
    assert.equal(tgLinkRes.linkedUserId, testUser.id);

    // Reusing the same token must fail
    const tgReuseRes = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `tg_${testStamp}`,
        text: `/start link_${tgToken.code}`
      },
      mockTransport
    );
    assert.equal(tgReuseRes.action, "link_invalid");

    // 4b. Generate & redeem Bale 1-click magic link
    const baleToken = await createMessengerLinkToken(testUser.id, "bale");
    const baleLinkRes = await handleIncomingBotUpdate(
      {
        platform: "bale",
        chatId: `bale_${testStamp}`,
        displayName: "کاربر تست بله",
        text: `/start link_${baleToken.code}`
      },
      mockTransport
    );
    assert.equal(baleLinkRes.action, "linked");

    // 4c. Generate & redeem WhatsApp 1-click magic link
    const waToken = await createMessengerLinkToken(testUser.id, "whatsapp");
    assert.equal(waToken.manualCommand, `link_${waToken.code}`);
    const waChatId = `98999${String(testStamp).slice(-7)}`;
    const waLinkRes = await handleIncomingBotUpdate(
      {
        platform: "whatsapp",
        chatId: waChatId,
        displayName: "کاربر تست واتساپ",
        text: `link_${waToken.code}`
      },
      mockTransport
    );
    assert.equal(waLinkRes.action, "linked");
    console.log("✅ 4. Telegram, Bale & WhatsApp linking + one-time token guard passed");

    // 4d. Create a SavedSearch directly from Telegram via "/new ..."
    const newAlertRes = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `tg_${testStamp}`,
        text: "/new آپارتمان فروش سازمان برنامه شمالی بالای ۱۰۰ متر"
      },
      mockTransport
    );
    assert.equal(newAlertRes.action, "alert_created");
    assert.ok(newAlertRes.createdSavedSearchId);
    const savedSearchId = newAlertRes.createdSavedSearchId!;
    console.log("✅ 5. Creating SavedSearch via /new Telegram command passed");

    // 4e. Dispatch real-time alerts for testProperty
    const dispatch1 = await dispatchPropertyAlerts(testProperty, {
      transportOverride: mockTransport,
      allowSelfAlert: true,
      skipChannelBroadcast: true
    });
    assert.ok(dispatch1.matchedSavedSearches >= 1);
    assert.ok(dispatch1.inAppSent >= 1);
    assert.ok(dispatch1.messengerSent >= 3); // At least Telegram + Bale + WhatsApp test connections
    const testRecipients = [
      `tg_${testStamp}`,
      `bale_${testStamp}`,
      `98999${String(testStamp).slice(-7)}`
    ];
    for (const r of testRecipients) {
      assert.ok(
        sentCards.some((c) => c.recipientId === r),
        `Expected property card sent to test recipient ${r}`
      );
    }

    // Verify rich card payload
    const tgCard = sentCards.find(
      (c) => c.platform === "telegram" && c.recipientId === `tg_${testStamp}`
    );
    assert.ok(tgCard, "Expected Telegram property post card");
    assert.ok(tgCard.card.captionHtml.includes("سازمان برنامه شمالی"));
    assert.ok(tgCard.card.propertyUrl.endsWith(`/property/${testProperty.id}`));
    assert.ok(
      tgCard.card.buttons.flat().some((b) => b.callbackData === `pause_alert:${savedSearchId}`)
    );

    // 4f. Verify deduplication on 2nd dispatch (0 new sends!)
    const cardsBeforeSecondRun = sentCards.length;
    const dispatch2 = await dispatchPropertyAlerts(testProperty, {
      transportOverride: mockTransport,
      allowSelfAlert: true,
      skipChannelBroadcast: true
    });
    assert.equal(dispatch2.messengerSent, 0);
    assert.equal(sentCards.length, cardsBeforeSecondRun);
    console.log("✅ 6. Real-time omni-channel dispatch + AlertDeliveryLog deduplication passed");

    // 4g. Verify inline button callback pauses the alert
    const pauseRes = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `tg_${testStamp}`,
        callbackQueryId: "cb_123",
        callbackData: `pause_alert:${savedSearchId}`
      },
      mockTransport
    );
    assert.equal(pauseRes.action, "alert_paused");
    const updatedSearch = await prisma.savedSearch.findUnique({ where: { id: savedSearchId } });
    assert.equal(updatedSearch?.isAlertEnabled, false);
    console.log("✅ 7. Inline button pause_alert callback passed");

    // 4h. Verify bare /new, guest /latest, menu callbacks, quick_filter, and delete_alert
    const bareNewRes = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `guest_${testStamp}`,
        text: "/new"
      },
      mockTransport
    );
    assert.equal(bareNewRes.action, "new_alert_help");

    const guestLatestRes = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `guest_${testStamp}`,
        text: "/latest"
      },
      mockTransport
    );
    assert.equal(guestLatestRes.action, "latest_results");
    assert.ok((guestLatestRes.matchedCount ?? 0) >= 1);

    const menuLatestCb = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `guest_${testStamp}`,
        callbackQueryId: "cb_latest",
        callbackData: "menu:latest"
      },
      mockTransport
    );
    assert.equal(menuLatestCb.action, "latest_results");
    assert.ok((menuLatestCb.matchedCount ?? 0) >= 1);

    const quickFilterCb = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `guest_${testStamp}`,
        callbackQueryId: "cb_qf",
        callbackData: "quick_filter:sale"
      },
      mockTransport
    );
    assert.equal(quickFilterCb.action, "quick_filter_results");
    assert.ok((quickFilterCb.matchedCount ?? 0) >= 1);

    const deleteCb = await handleIncomingBotUpdate(
      {
        platform: "telegram",
        chatId: `tg_${testStamp}`,
        callbackQueryId: "cb_del",
        callbackData: `delete_alert:${savedSearchId}`
      },
      mockTransport
    );
    assert.equal(deleteCb.action, "alert_deleted");
    const afterDelete = await prisma.savedSearch.findUnique({ where: { id: savedSearchId } });
    assert.equal(afterDelete, null);

    // WhatsApp numeric menu & indexed alert controls (سلام, 1, فروش, 3, 4, توقف 1, فعال 1, حذف 1)
    const waGreeting = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "سلام" },
      mockTransport
    );
    assert.equal(waGreeting.action, "help");
    assert.ok(waGreeting.replyText?.includes("1️⃣"));

    const waLatest = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "1" },
      mockTransport
    );
    assert.equal(waLatest.action, "latest_results");

    const waSale = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "فروش" },
      mockTransport
    );
    assert.equal(waSale.action, "quick_filter_results");

    const waHelp4 = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "4" },
      mockTransport
    );
    assert.equal(waHelp4.action, "new_alert_help");

    const waCreated = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "/new آپارتمان فروش پونک" },
      mockTransport
    );
    assert.equal(waCreated.action, "alert_created");

    const waAlerts3 = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "3" },
      mockTransport
    );
    assert.equal(waAlerts3.action, "alerts_listed");
    assert.ok(waAlerts3.replyText?.includes("توقف 1"));

    const waPause1 = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "توقف 1" },
      mockTransport
    );
    assert.equal(waPause1.action, "alert_paused");

    const waResume1 = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "فعال ۱" },
      mockTransport
    );
    assert.equal(waResume1.action, "alert_resumed");

    const waDelete1 = await handleIncomingBotUpdate(
      { platform: "whatsapp", chatId: waChatId, text: "حذف 1" },
      mockTransport
    );
    assert.equal(waDelete1.action, "alert_deleted");
    console.log("✅ 8. Interactive menus, guest /latest, WA numeric menu & indexed controls passed");

    // 4i. Verify card formatter standalone + localhost URL guard for Telegram/Bale
    const previewCard = formatPropertyPostCard(testProperty, {
      matchedSearchTitle: "آپارتمان فروش سازمان برنامه شمالی"
    });
    assert.ok(previewCard.captionPlain.includes("۱۳٫۸ میلیارد تومان") || previewCard.captionPlain.includes("13"));

    assert.equal(isPublicRoutableUrl("http://localhost:3000/property/20"), false);
    assert.equal(isPublicRoutableUrl("http://127.0.0.1:3000/property/20"), false);
    assert.equal(isPublicRoutableUrl("https://yekhoone.ir/property/20"), true);

    const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    const prevMsgUrl = process.env.MESSENGER_PUBLIC_URL;
    const mutableEnv = process.env as Record<string, string | undefined>;
    const prevNodeEnv = mutableEnv.NODE_ENV;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.MESSENGER_PUBLIC_URL;
    mutableEnv.NODE_ENV = "production";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    try {
      const localCard = formatPropertyPostCard(testProperty, {
        matchedSearchTitle: "تست لوکال",
        savedSearchId: "srch_local_1"
      });
      assert.ok(!localCard.captionHtml.includes('<a href="http://localhost'));
      assert.ok(localCard.captionHtml.includes("<code>http://localhost:3000/open?to=%2Fproperty%2F"));
      const tgKb = toTelegramInlineKeyboard(localCard.buttons);
      assert.ok(tgKb, "Callback buttons should remain even when URLs are localhost");
      const flatKb = tgKb!.inline_keyboard.flat();
      assert.ok(flatKb.every((b) => !("url" in b)), "Localhost URL buttons must be stripped");
      assert.ok(flatKb.some((b) => "callback_data" in b && b.callback_data === "pause_alert:srch_local_1"));
    } finally {
      if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
      if (prevAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
      if (prevMsgUrl === undefined) delete process.env.MESSENGER_PUBLIC_URL;
      else process.env.MESSENGER_PUBLIC_URL = prevMsgUrl;
      if (prevNodeEnv === undefined) delete mutableEnv.NODE_ENV;
      else mutableEnv.NODE_ENV = prevNodeEnv;
    }

    // Smart /open link + deep-link security & device detection
    assert.equal(sanitizeInternalTargetPath("https://evil.com/phish"), "/");
    assert.equal(sanitizeInternalTargetPath("//evil.com"), "/");
    assert.equal(sanitizeInternalTargetPath("/property/23"), "/property/23");
    assert.equal(buildNativeAppUrl("/property/23/slug-test"), "yekhoone://property/23");
    const intentUrl = buildAndroidIntentUrl("/property/23", "https://yekhoone.ir/property/23");
    assert.ok(intentUrl.includes("package=ir.yekhoone.app"));
    assert.ok(intentUrl.includes("S.browser_fallback_url="));
    assert.equal(detectDeviceFromUserAgent("Mozilla/5.0 (Linux; Android 14)").os, "android");
    assert.equal(detectDeviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)").os, "ios");
    assert.equal(detectDeviceFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)").isMobile, false);
    assert.equal(detectDeviceFromUserAgent("TelegramBot (like TwitterBot)").isPreviewBot, true);

    const prevMessengerPub = process.env.MESSENGER_PUBLIC_URL;
    process.env.MESSENGER_PUBLIC_URL = "https://yekhoone.ir";
    try {
      const pubCard = formatPropertyPostCard(testProperty, {
        matchedSearchTitle: "تست لینک واقعی",
        savedSearchId: "srch_pub_1"
      });
      assert.ok(
        pubCard.captionHtml.includes('<a href="https://yekhoone.ir/open?to=%2Fproperty%2F')
      );
      const pubKb = toTelegramInlineKeyboard(pubCard.buttons);
      assert.ok(pubKb);
      const pubFlat = pubKb!.inline_keyboard.flat();
      assert.ok(
        pubFlat.some(
          (b) => "url" in b && b.url.startsWith("https://yekhoone.ir/open?to=%2Fproperty%2F")
        )
      );
    } finally {
      if (prevMessengerPub === undefined) delete process.env.MESSENGER_PUBLIC_URL;
      else process.env.MESSENGER_PUBLIC_URL = prevMessengerPub;
    }
    console.log("✅ 9. Rich Persian post card formatter, localhost guard & smart /open deep links verified");

    console.log("\n🎉 ALL MESSENGER & REAL-TIME ALERT ENGINE TESTS PASSED (9/9)!");
  } finally {
    // Cleanup all temporary test records cleanly
    await prisma.notification.deleteMany({ where: { propertyId: testProperty.id } }).catch(() => {});
    await prisma.property.delete({ where: { id: testProperty.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: testUser.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
