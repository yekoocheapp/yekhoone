import assert from "node:assert/strict";
import prisma from "../src/lib/prisma";
import {
  createMessengerLinkToken,
  dispatchPropertyAlerts,
  doesPropertyMatchSearch,
  formatPropertyPostCard,
  handleIncomingBotUpdate,
  parseNaturalPersianAlertQuery,
  parseRubikaWebhookUpdate,
  type FormattedPropertyMessage,
  type MessengerPlatform
} from "../src/lib/messenger";
import { rubikaAdapter } from "../src/lib/messenger/adapters/rubika";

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

  // 2. Test Rubika Adapter & Webhook Update Parser (plain text, start_id, button_id)
  const rubikaStatus = rubikaAdapter.getStatus();
  assert.equal(rubikaStatus.platform, "rubika");
  assert.equal(rubikaStatus.driver, "rubika-bot-api-v3");
  assert.equal(rubikaStatus.supportsTwoWay, true);

  const prevRubikaUser = process.env.RUBIKA_BOT_USERNAME;
  process.env.RUBIKA_BOT_USERNAME = "@YeKhooneRubikaBot";
  try {
    assert.equal(
      rubikaAdapter.buildDeepLink("YKTEST1234"),
      "https://rubika.ir/YeKhooneRubikaBot?start=link_YKTEST1234"
    );
  } finally {
    if (prevRubikaUser === undefined) delete process.env.RUBIKA_BOT_USERNAME;
    else process.env.RUBIKA_BOT_USERNAME = prevRubikaUser;
  }

  const parsedText = parseRubikaWebhookUpdate({
    update: {
      type: "NewMessage",
      chat_id: "rub_chat_1",
      new_message: { text: "/alerts", sender_id: "u_1" }
    }
  });
  assert.equal(parsedText?.platform, "rubika");
  assert.equal(parsedText?.chatId, "rub_chat_1");
  assert.equal(parsedText?.text, "/alerts");

  const parsedStart = parseRubikaWebhookUpdate({
    type: "NewMessage",
    chat_id: "rub_chat_2",
    new_message: { text: "", sender_id: "u_2", aux_data: { start_id: "link_YKABCD1234" } }
  });
  assert.equal(parsedStart?.platform, "rubika");
  assert.equal(parsedStart?.text, "/start link_YKABCD1234");

  const parsedCallback = parseRubikaWebhookUpdate({
    inline_message: {
      chat_id: "rub_chat_3",
      sender_id: "u_3",
      aux_data: { button_id: "pause_alert:srch_123" }
    }
  });
  assert.equal(parsedCallback?.platform, "rubika");
  assert.equal(parsedCallback?.callbackData, "pause_alert:srch_123");
  console.log("✅ 2. Rubika adapter status, deep link, and v3 update parser passed");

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

    // 4c. Generate & redeem Rubika 1-click magic link
    const rubikaToken = await createMessengerLinkToken(testUser.id, "rubika");
    const rubikaLinkRes = await handleIncomingBotUpdate(
      {
        platform: "rubika",
        chatId: `rubika_${testStamp}`,
        displayName: "کاربر تست روبیکا",
        text: `/start link_${rubikaToken.code}`
      },
      mockTransport
    );
    assert.equal(rubikaLinkRes.action, "linked");
    console.log("✅ 4. Telegram, Bale & Rubika linking + one-time token guard passed");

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
    assert.equal(dispatch1.messengerSent, 3); // Telegram + Bale + Rubika

    // Verify rich card payload
    const tgCard = sentCards.find((c) => c.platform === "telegram");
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

    // 4h. Verify card formatter standalone
    const previewCard = formatPropertyPostCard(testProperty, {
      matchedSearchTitle: "آپارتمان فروش سازمان برنامه شمالی"
    });
    assert.ok(previewCard.captionPlain.includes("۱۳٫۸ میلیارد تومان") || previewCard.captionPlain.includes("13"));
    console.log("✅ 8. Rich Persian post card formatter verified");

    console.log("\n🎉 ALL MESSENGER & REAL-TIME ALERT ENGINE TESTS PASSED (8/8)!");
  } finally {
    // Cleanup all temporary test records cleanly
    await prisma.property.delete({ where: { id: testProperty.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: testUser.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
