import assert from "node:assert/strict";
import {
  analyzeListingPure,
  computeTextSimilarity,
  normalizePersianForModeration,
  parseMoneyTomans
} from "../src/lib/aiModerationLite";
import {
  buildAgencyNeutralNotice,
  buildContactNeutralNotice,
  partitionAlertRecipients
} from "../src/lib/offenderNetworkAlerts";

function run() {
  console.log("=== YeKhoone Lightweight AI Moderation Test Suite (v1-lite) ===\n");

  // 1. Persian Normalization
  const norm = normalizePersianForModeration("ك ل ا ه برداري ۰۹۱۲۳۴۵۶۷۸۹ ي‌خونه");
  assert.ok(norm.includes("کلاه"), `Expected collapsed 'کلاه', got: ${norm}`);
  assert.ok(norm.includes("09123456789"), `Expected ASCII phone, got: ${norm}`);
  console.log("[PASS] 1. Persian normalizer & anti-obfuscation");

  // 2. Money parser
  assert.equal(parseMoneyTomans("5,500,000,000"), 5_500_000_000);
  assert.equal(parseMoneyTomans("۱۲ میلیارد تومان"), 12_000_000_000);
  assert.equal(parseMoneyTomans("توافقی"), null);
  console.log("[PASS] 2. Persian money parser");

  // 3. Clean verified agency listing
  const clean = analyzeListingPure({
    title: "آپارتمان ۱۱۰ متری دو خواب نوساز در سعادت آباد",
    description: "فول امکانات، پارکینگ، انباری، آسانسور، سند تک‌برگ آماده انتقال. نورگیر عالی شمالی و جنوبی.",
    type: "sale",
    propertyType: "آپارتمان",
    meters: 110,
    bedrooms: 2,
    floor: 3,
    totalFloors: 5,
    totalPrice: "16500000000",
    district: "سعادت آباد",
    marketStats: { sampleCount: 25, medianPricePerMeter: 150_000_000, medianDeposit: null, scopeLabel: "محله سعادت آباد" },
    trustScore: 88
  });
  assert.equal(clean.verdict, "approve", `Expected approve, got ${clean.verdict} (${clean.riskScore})`);
  assert.equal(clean.riskScore, 0);
  console.log(`[PASS] 3. Clean verified listing => score=${clean.riskScore}, verdict=${clean.verdict}`);

  // 4. Deposit scam before visit (Hard Veto)
  const scam = analyzeListingPure({
    title: "اجاره فوری آپارتمان لوکس زیر قیمت",
    description: "برای رزرو و نگه داشتن واحد لطفاً بیعانه قبل از بازدید کارت به کارت کنید. ۰۹۱۲۱۱۱۲۲۳۳",
    type: "rent",
    propertyType: "آپارتمان",
    meters: 90,
    bedrooms: 2,
    floor: 2,
    totalFloors: 4,
    deposit: "100000000",
    rent: "5000000",
    trustScore: 30
  });
  assert.equal(scam.verdict, "block_pending_review", `Expected block_pending_review, got ${scam.verdict}`);
  assert.ok(scam.reasons.some((r) => r.code === "scam_deposit_request"));
  console.log(`[PASS] 4. Deposit scam => score=${scam.riskScore}, verdict=${scam.verdict}`);

  // 5. Spoken Persian phone number (soft hint ONLY — should still approve!)
  const spokenPhone = analyzeListingPure({
    title: "فروش واحد ۸۵ متری در پونک",
    description: "واحد خوش نقشه و تمیز، تماس بگیرید صفر نه دوازده سیصد و چهل پنج",
    type: "sale",
    propertyType: "آپارتمان",
    meters: 85,
    bedrooms: 2,
    floor: 2,
    totalFloors: 4,
    totalPrice: "9500000000",
    trustScore: 55
  });
  assert.ok(spokenPhone.reasons.some((r) => r.code === "off_platform_contact_hint"));
  assert.equal(spokenPhone.verdict, "approve");
  assert.ok(spokenPhone.userHintFa && spokenPhone.userHintFa.length > 0);
  console.log(`[PASS] 5. Spoken Persian phone soft hint => score=${spokenPhone.riskScore}, verdict=${spokenPhone.verdict}`);

  // 6. Zero-typo price helper
  const zeroTypo = analyzeListingPure({
    title: "آپارتمان ۱۰۰ متری فروشی پونک",
    description: "واحد دو خوابه پارکینگ دار آماده تحویل با نورگیر عالی.",
    type: "sale",
    propertyType: "آپارتمان",
    meters: 100,
    bedrooms: 2,
    floor: 1,
    totalFloors: 5,
    totalPrice: "1200000000", // 12M/m instead of 120M/m (missing 1 zero!)
    district: "پونک",
    marketStats: { sampleCount: 15, medianPricePerMeter: 120_000_000, medianDeposit: null, scopeLabel: "محله پونک" },
    trustScore: 50
  });
  assert.ok(zeroTypo.reasons.some((r) => r.code === "price_zero_typo_hint"));
  assert.ok(zeroTypo.userHintFa?.includes("صفر"));
  console.log(`[PASS] 6. Zero-typo price helper => score=${zeroTypo.riskScore}, hint="${zeroTypo.userHintFa}"`);

  // 7. Spam crypto / external link
  const spam = analyzeListingPure({
    title: "سود عالی تضمینی",
    description: "خرید و فروش ارز دیجیتال و تتر با سود تضمینی! https://t.me/fakechannel",
    type: "sale",
    propertyType: "آپارتمان",
    meters: 50,
    bedrooms: 1,
    floor: 1,
    totalFloors: 2,
    trustScore: 30
  });
  assert.equal(spam.verdict, "block_pending_review");
  assert.ok(spam.reasons.some((r) => r.code === "spam_non_real_estate"));
  console.log(`[PASS] 7. Crypto/spam ad => score=${spam.riskScore}, verdict=${spam.verdict}`);

  // 8. Partnership (JV) math sanity
  const badJv = analyzeListingPure({
    title: "مشارکت در ساخت زمین ۳۰۰ متری کلنگی",
    description: "بر ۱۲ متر گذر ۱۴ متری دستور نقشه آماده بررسی",
    type: "partnership",
    propertyType: "کلنگی",
    meters: 300,
    bedrooms: 0,
    floor: 0,
    totalFloors: 2,
    partnershipTerms: { ownerSharePercent: 70, builderSharePercent: 50, netAreaMeters: 350 },
    trustScore: 60
  });
  assert.ok(badJv.reasons.some((r) => r.code === "jv_share_sum_invalid"));
  assert.ok(badJv.reasons.some((r) => r.code === "jv_net_area_exceeds_total"));
  console.log(`[PASS] 8. Partnership math sanity => score=${badJv.riskScore}, reasons=${badJv.reasons.length}`);

  // 9. Duplicate text similarity
  const sim = computeTextSimilarity(
    "آپارتمان ۱۱۰ متری دو خواب نوساز در پونک با پارکینگ و انباری و آسانسور",
    "آپارتمان ۱۱۰ متری دو خواب نوساز در پونک با پارکینگ و انباری و بالکن"
  );
  assert.ok(sim >= 0.78, `Expected similarity >= 0.78, got ${sim.toFixed(2)}`);
  console.log(`[PASS] 9. Duplicate text Jaccard similarity => ${(sim * 100).toFixed(1)}%`);

  // 10. Spec contradiction
  const badSpec = analyzeListingPure({
    title: "آپارتمان نقلی",
    description: "واحد کوچک در طبقه بالا نزدیک مترو",
    type: "sale",
    propertyType: "آپارتمان",
    meters: 32,
    bedrooms: 4,
    floor: 8,
    totalFloors: 4,
    trustScore: 50
  });
  assert.ok(badSpec.reasons.some((r) => r.code === "spec_bedroom_meter_mismatch"));
  assert.ok(badSpec.reasons.some((r) => r.code === "spec_floor_mismatch"));
  console.log(`[PASS] 10. Spec mismatch => score=${badSpec.riskScore}, verdict=${badSpec.verdict}`);

  // 11. Network alert deduplication & privacy check (no violation type leaked!)
  const split = partitionAlertRecipients({
    offenderUserId: "u-bad",
    agencyManagerIds: ["u-mgr", "u-bad", "u-admin"],
    recentContactIds: ["u-mgr", "u-buyer1", "u-buyer1", "u-dev1", "u-bad", "u-admin"],
    adminIds: ["u-admin"]
  });
  assert.deepEqual(split.agencyRecipients, ["u-mgr"]);
  assert.deepEqual(split.contactRecipients, ["u-buyer1", "u-dev1"]);
  const agMsg = buildAgencyNeutralNotice("تست");
  const ctMsg = buildContactNeutralNotice("تست");
  assert.ok(agMsg.message.includes("نقض قوانین"));
  assert.ok(ctMsg.message.includes("نقض قوانین"));
  assert.ok(!/مستهجن|رکیک|فحش|کلاهبردار|مجرم/.test(agMsg.message + ctMsg.message));
  console.log("[PASS] 11. Neutral in-system network alerts & deduplication");

  console.log("\nALL 11 SCENARIOS PASSED!");
}

run();
