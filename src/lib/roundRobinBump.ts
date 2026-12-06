/**
 * YeKhoone Production Fair Merit-Rotation Engine
 * «الگوریتم عدالت شایسته‌محور یه خونه»
 *
 * Combines 4 transparent pillars with ZERO paid boosting:
 *  1. Fresh Shield (سپر تازه‌واردی): 15-minute protected launch window (max 6 top slots = 2 rows).
 *  2. Merit Score (20–100):
 *     - Price Fairness vs District Median Price/m² (35 pts)
 *     - Listing Completeness & Media Quality (30 pts)
 *     - Real User Engagement: views & favorites with 24h cold-start protection (25 pts)
 *     - Verification & Clean Report Record (10 pts)
 *  3. Drip-Fed Weighted Round-Robin (چرخش عادلانه وزن‌دار با شیر تنظیم فشار):
 *     - Base tick: every 30 minutes (calm browsing, fresh results all day).
 *     - Gold (85–100): cycles back to peak every ~1.5 hours (3 ticks).
 *     - Fair (65–84): cycles back to peak every ~3.5 hours (7 ticks).
 *     - Medium (45–64): cycles back to peak every ~6 hours (12 ticks).
 *     - Low (20–44): cycles back to peak every ~10 hours (20 ticks).
 *  4. Deterministic per-listing phase offset (prevents thundering-herd spikes at 100k+ listings).
 */

export const ALGORITHMIC_BUMP_INTERVAL_MS = 30 * 60 * 1000; // 30-minute base rotation tick (production)
export const FRESH_SHIELD_DURATION_MS = 15 * 60 * 1000; // 15-minute initial protection for brand-new listings
export const MAX_FRESH_SLOTS_PER_PAGE = 6; // Max 2 top rows reserved for fresh listings
export const IS_EXPERIMENTAL_BUMP_MODE = false;

export type MeritTier = "gold" | "fair" | "medium" | "low";

export interface MeritBreakdown {
  priceFairness: number; // max 35
  completeness: number;  // max 30
  engagement: number;    // max 25
  trust: number;         // max 10
}

export interface MeritEvaluation {
  meritScore: number; // clamped 20..100
  meritTier: MeritTier;
  meritTierLabel: string;
  rotationHours: number;
  periodTicks: number;
  priceDiffPercent: number | null; // e.g. +42 means 42% above district median, -10 means 10% below
  meritBreakdown: MeritBreakdown;
  meritTips: string[];
}

export interface RankableProperty {
  id: number;
  type?: string;
  district?: string;
  meters?: number;
  totalPrice?: number | string | null;
  deposit?: number | string | null;
  rent?: number | string | null;
  images?: string[] | string;
  locationVisibility?: string | null;
  hasVirtualTour?: boolean;
  videoUrl?: string | null;
  videoTourUrl?: string | null;
  description?: string | null;
  orientation?: string | null;
  coolingSystem?: string | null;
  heatingSystem?: string | null;
  flooring?: string | null;
  deedStatus?: string | null;
  isVerified?: boolean;
  postKind?: string | null;
  agentRole?: string | null;
  agencyName?: string | null;
  tags?: string[] | string;
  viewsCount?: number;
  favoritesCount?: number;
  reportsCount?: number;
  createdAt?: string | Date;
  lastAlgorithmicBump?: string | null;
  nextAlgorithmicBump?: string | null;
  bumpIntervalHours?: number;
}

const DEFAULT_PLACEHOLDER_IMAGES = [
  "/property-default-cover.svg",
  "/buyer-request-search.jpg",
  "/buyer-request-cover.jpg"
];

function normalizeDigits(str: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  let out = str;
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(persian[i], String(i)).replaceAll(arabic[i], String(i));
  }
  return out;
}

export function parseMonetaryNumber(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : 0;
  if (typeof raw === "string") {
    const cleaned = normalizeDigits(raw).replace(/[^\d.]/g, "");
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }
  return 0;
}

function parseTimestampMs(raw: string | Date | undefined): number | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    const t = raw.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof raw === "string" && (raw.includes("T") || raw.includes("-"))) {
    const t = new Date(raw).getTime();
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

function parseStringArray(raw: string[] | string | undefined): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
      }
    } catch {}
  }
  return [];
}

function isBuyerDemandItem(item: RankableProperty): boolean {
  if (item.postKind === "buyer_request") return true;
  if (item.agentRole === "متقاضی" || item.agencyName === "درخواست متقاضی") return true;
  const tags = parseStringArray(item.tags);
  return tags.includes("درخواست متقاضی");
}

function getEffectivePricePerMeter(item: RankableProperty): number | null {
  const meters = Number(item.meters) || 0;
  if (meters <= 0) return null;
  if (isBuyerDemandItem(item)) return null;
  if (item.type === "partnership") return null;

  if (item.type === "rent") {
    const deposit = parseMonetaryNumber(item.deposit);
    const rent = parseMonetaryNumber(item.rent);
    // Standard Iranian market 3% rule: 1M rent ≈ 33.33M full rahn equivalent
    const fullRahn = deposit + rent * (100 / 3);
    return fullRahn > 0 ? fullRahn / meters : null;
  }

  const totalPrice = parseMonetaryNumber(item.totalPrice);
  return totalPrice > 0 ? totalPrice / meters : null;
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function stableHash(id: number): number {
  // Deterministic multiplicative integer hash (Knuth) to spread phase offsets evenly
  const n = Math.abs(Math.floor(Number(id) || 1));
  return Math.imul(n ^ 0x9e3779b9, 2654435761) >>> 0;
}

export function formatTimeRemainingFa(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  if (totalSeconds < 60) {
    return `${totalSeconds.toLocaleString("fa-IR")} ثانیه دیگر`;
  }
  const totalMinutes = Math.ceil(totalSeconds / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes.toLocaleString("fa-IR")} دقیقه دیگر`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  return remMinutes > 0
    ? `${hours.toLocaleString("fa-IR")} ساعت و ${remMinutes.toLocaleString("fa-IR")} دقیقه دیگر`
    : `${hours.toLocaleString("fa-IR")} ساعت دیگر`;
}

export function formatTimeAgoFa(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds < 90) {
    return "لحظاتی پیش";
  }
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes.toLocaleString("fa-IR")} دقیقه پیش`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  return remMinutes >= 15
    ? `${hours.toLocaleString("fa-IR")} ساعت و ${remMinutes.toLocaleString("fa-IR")} دقیقه پیش`
    : `${hours.toLocaleString("fa-IR")} ساعت پیش`;
}

function buildMedianLookup(items: RankableProperty[]) {
  const byDistrictType = new Map<string, number[]>();
  const byType = new Map<string, number[]>();

  for (const item of items) {
    const ppm = getEffectivePricePerMeter(item);
    if (!ppm || ppm <= 0) continue;
    const tKey = item.type === "rent" ? "rent" : "sale";
    const dKey = `${(item.district || "").trim()}__${tKey}`;

    const dArr = byDistrictType.get(dKey) || [];
    dArr.push(ppm);
    byDistrictType.set(dKey, dArr);

    const tArr = byType.get(tKey) || [];
    tArr.push(ppm);
    byType.set(tKey, tArr);
  }

  return {
    getBaseline(item: RankableProperty): number | null {
      const tKey = item.type === "rent" ? "rent" : "sale";
      const dKey = `${(item.district || "").trim()}__${tKey}`;
      const dVals = byDistrictType.get(dKey) || [];
      if (dVals.length >= 3) {
        return computeMedian(dVals);
      }
      const tVals = byType.get(tKey) || [];
      if (tVals.length >= 2) {
        return computeMedian(tVals);
      }
      return null;
    }
  };
}

export function evaluatePropertyMerit(
  item: RankableProperty,
  referencePool: RankableProperty[],
  nowMs: number = Date.now(),
  precomputedLookup?: ReturnType<typeof buildMedianLookup>
): MeritEvaluation {
  const lookup = precomputedLookup || buildMedianLookup(referencePool);
  const tips: string[] = [];
  const isDemand = isBuyerDemandItem(item);

  // ==================== 1. PRICE FAIRNESS (max 35) ====================
  let priceFairness = 26; // Neutral fair baseline when no comparable benchmark exists
  let priceDiffPercent: number | null = null;

  const ppm = getEffectivePricePerMeter(item);
  const baseline = ppm ? lookup.getBaseline(item) : null;

  if (!isDemand && ppm && baseline && baseline > 0) {
    const ratio = ppm / baseline;
    priceDiffPercent = Math.round((ratio - 1) * 100);

    if (ratio < 0.25) {
      // Anti-spam guard against fake "1000 Toman" typo/clickbait prices
      priceFairness = 12;
      tips.push("قیمت ثبت‌شده به‌طور غیرعادی کمتر از عرف محله است؛ ثبت قیمت واقعی باعث افزایش امتیاز و اعتماد می‌شود.");
    } else if (ratio <= 0.92) {
      priceFairness = 35;
    } else if (ratio <= 1.08) {
      priceFairness = 32;
    } else if (ratio <= 1.2) {
      priceFairness = 26;
    } else if (ratio <= 1.35) {
      priceFairness = 19;
      tips.push(`قیمت متری این فایل حدود ${priceDiffPercent.toLocaleString("fa-IR")}٪ بالاتر از میانه محله است؛ تعدیل قیمت سرعت نمایش را افزایش می‌دهد.`);
    } else if (ratio <= 1.6) {
      priceFairness = 12;
      tips.push(`قیمت متری شما ${priceDiffPercent.toLocaleString("fa-IR")}٪ بالاتر از عرف محله است و باعث کندتر شدن چرخش نردبان شده است.`);
    } else {
      priceFairness = 5;
      tips.push(`قیمت متری بسیار بالاتر از عرف محله (${priceDiffPercent.toLocaleString("fa-IR")}٪+) است؛ برای بازگشت سریع‌تر به صدر، قیمت را واقعی‌تر کنید.`);
    }
  } else if (!isDemand && item.type !== "partnership" && !ppm) {
    priceFairness = 16;
    tips.push("ثبت دقیق قیمت یا رهن و اجاره، امتیاز شفافیت و سرعت نمایش آگهی را بالا می‌برد.");
  }

  // ==================== 2. COMPLETENESS & QUALITY (max 30) ====================
  let completeness = 0;
  const images = parseStringArray(item.images);
  const realImages = images.filter(
    (img) => !DEFAULT_PLACEHOLDER_IMAGES.some((ph) => img.includes(ph))
  );

  if (isDemand) {
    // Fair rubric for buyer demand posts (no real property photo expected)
    completeness += 12;
    const hasBudget = parseMonetaryNumber(item.totalPrice) > 0 || parseMonetaryNumber(item.deposit) > 0;
    if (hasBudget) completeness += 8;
    else tips.push("مشخص کردن بودجه پیشنهادی باعث دریافت پیشنهادهای دقیق‌تر و امتیاز بیشتر می‌شود.");
    const descLen = (item.description || "").trim().length;
    if (descLen >= 50) completeness += 10;
    else if (descLen >= 20) completeness += 6;
    else tips.push("توضیحات کامل‌تری درباره ویژگی‌های ملک مورد نیاز بنویسید.");
  } else {
    if (realImages.length >= 3) {
      completeness += 12;
    } else if (realImages.length >= 1) {
      completeness += 8;
      tips.push("افزودن حداقل ۳ تصویر واقعی از ملک امتیاز کیفیت را تا +۴ واحد افزایش می‌دهد.");
    } else {
      tips.push("افزودن تصاویر واقعی (به‌جای عکس پیش‌فرض) تا +۱۲ امتیاز و افزایش چشمگیر سرعت چرخش دارد.");
    }

    const vis = item.locationVisibility || "approximate";
    if (vis === "exact") {
      completeness += 6;
    } else if (vis === "approximate") {
      completeness += 4;
    } else {
      tips.push("نمایش محدوده تقریبی یا موقعیت دقیق روی نقشه باعث جذب خریداران واقعی و +۴ تا +۶ امتیاز می‌شود.");
    }

    if (item.hasVirtualTour || item.videoUrl || item.videoTourUrl) {
      completeness += 4;
    }

    const descLen = (item.description || "").trim().length;
    if (descLen >= 60) {
      completeness += 4;
    } else if (descLen >= 20) {
      completeness += 2;
      tips.push("تکمیل توضیحات ملک (حداقل ۶۰ کاراکتر) امتیاز کیفیت را بهبود می‌دهد.");
    } else {
      tips.push("نوشتن توضیحات شفاف و کامل درباره نور، دسترسی و امکانات ملک باعث افزایش امتیاز می‌شود.");
    }

    const detailFields = [
      item.orientation,
      item.coolingSystem,
      item.heatingSystem,
      item.flooring,
      item.deedStatus
    ].filter((f) => typeof f === "string" && f.trim().length > 0).length;
    completeness += Math.min(4, Math.round((detailFields / 5) * 4));
  }

  // ==================== 3. REAL USER ENGAGEMENT (max 25) ====================
  const views = Math.max(0, Number(item.viewsCount) || 0);
  const favs = Math.max(0, Number(item.favoritesCount) || 0);
  const createdMs = parseTimestampMs(item.createdAt);
  const ageHours = createdMs ? Math.max(0, (nowMs - createdMs) / (60 * 60 * 1000)) : 48;

  let engagement = 15; // Cold-start fair neutral baseline
  if (ageHours < 24 && views < 5) {
    // Cold-start protection: don't punish brand-new listings before users have seen them
    engagement = 15 + Math.min(5, favs * 2);
  } else {
    const viewScore = Math.min(12, Math.log2(views + 1) * 2.4);
    const favRate = views > 0 ? favs / views : 0;
    const favScore = Math.min(13, favs * 2.5 + favRate * 25);
    const rawEng = Math.round(viewScore + favScore);
    if (ageHours > 72 && views === 0 && favs === 0) {
      engagement = 7; // Mild decay for stale listings with zero interest after 3+ days
    } else {
      engagement = Math.max(8, Math.min(25, rawEng));
    }
  }

  // ==================== 4. TRUST & HEALTH (max 10) ====================
  let trust = item.isVerified === false ? 2 : 5;
  const reports = Math.max(0, Number(item.reportsCount) || 0);
  trust += Math.max(0, 5 - reports * 3);
  if (reports > 0) {
    tips.push("این آگهی دارای گزارش بررسی کاربر است؛ لطفاً صحت قیمت و اطلاعات آن را بازبینی کنید.");
  }

  // ==================== TOTAL SCORE & ROTATION TIER ====================
  const rawTotal = Math.round(priceFairness + completeness + engagement + trust);
  const meritScore = Math.max(20, Math.min(100, rawTotal));

  let meritTier: MeritTier;
  let meritTierLabel: string;
  let rotationHours: number;
  let periodTicks: number; // each tick = 30 minutes

  if (meritScore >= 85) {
    meritTier = "gold";
    meritTierLabel = "عالی (چرخش سریع)";
    rotationHours = 1.5;
    periodTicks = 3; // 1.5h
  } else if (meritScore >= 65) {
    meritTier = "fair";
    meritTierLabel = "منصفانه و استاندارد";
    rotationHours = 3.5;
    periodTicks = 7; // 3.5h
  } else if (meritScore >= 45) {
    meritTier = "medium";
    meritTierLabel = "متوسط (قابل بهبود)";
    rotationHours = 6;
    periodTicks = 12; // 6h
  } else {
    meritTier = "low";
    meritTierLabel = "چرخش کند (قیمت بالا یا ناقص)";
    rotationHours = 10;
    periodTicks = 20; // 10h
  }

  return {
    meritScore,
    meritTier,
    meritTierLabel,
    rotationHours,
    periodTicks,
    priceDiffPercent,
    meritBreakdown: {
      priceFairness,
      completeness,
      engagement,
      trust
    },
    meritTips: tips.slice(0, 3)
  };
}

export type RankedProperty<T> = T & {
  lastAlgorithmicBump: string;
  nextAlgorithmicBump: string;
  bumpIntervalHours: number;
  isFreshShield: boolean;
  freshShieldRemainingLabel: string | null;
  meritScore: number;
  meritTier: MeritTier;
  meritTierLabel: string;
  priceDiffPercent: number | null;
  meritTips: string[];
  meritBreakdown: MeritBreakdown;
};

/**
 * Ranks a list of listings using YeKhoone's Production Fair Merit-Rotation Algorithm:
 *  - Brand-new listings (< 15 min) receive a Fresh Shield (capped at MAX_FRESH_SLOTS_PER_PAGE = 6).
 *  - Remaining listings rotate smoothly every 30-minute tick via drip-fed merit-weighted cycles.
 *    Priority = MeritScore × (0.35 + 0.65 × (1 - ticksSinceBump / periodTicks))
 */
export function applyRoundRobinRanking<T extends RankableProperty>(
  items: T[],
  nowMs: number = Date.now(),
  fullReferencePool?: RankableProperty[]
): RankedProperty<T>[] {
  if (items.length === 0) return [];

  const lookup = buildMedianLookup(fullReferencePool || items);
  const currentTick = Math.floor(nowMs / ALGORITHMIC_BUMP_INTERVAL_MS);
  const elapsedInTickMs = nowMs % ALGORITHMIC_BUMP_INTERVAL_MS;
  const remainingInTickMs = ALGORITHMIC_BUMP_INTERVAL_MS - elapsedInTickMs;

  const freshCandidates: Array<{ item: RankedProperty<T>; createdMs: number }> = [];
  const regularCandidates: Array<{ item: RankedProperty<T>; priority: number }> = [];

  for (const raw of items) {
    const evaluation = evaluatePropertyMerit(raw, fullReferencePool || items, nowMs, lookup);
    const createdMs = parseTimestampMs(raw.createdAt);
    const ageMs = createdMs !== null ? nowMs - createdMs : Infinity;
    const isFresh = ageMs >= 0 && ageMs < FRESH_SHIELD_DURATION_MS;
    const freshRemMs = isFresh ? FRESH_SHIELD_DURATION_MS - ageMs : 0;

    // Drip-fed deterministic phase offset per listing
    const phaseTick = stableHash(raw.id) % evaluation.periodTicks;
    const ticksSinceBump = (currentTick + phaseTick) % evaluation.periodTicks;
    const ticksUntilNextBump = evaluation.periodTicks - ticksSinceBump;

    const msSinceBump = elapsedInTickMs + ticksSinceBump * ALGORITHMIC_BUMP_INTERVAL_MS;
    const msUntilNextBump =
      remainingInTickMs + Math.max(0, ticksUntilNextBump - 1) * ALGORITHMIC_BUMP_INTERVAL_MS;

    const waveFactor = 0.35 + 0.65 * (1 - ticksSinceBump / evaluation.periodTicks);
    const priority = evaluation.meritScore * waveFactor + (isFresh ? 25 : 0);

    const enriched: RankedProperty<T> = {
      ...raw,
      isFreshShield: isFresh,
      freshShieldRemainingLabel: isFresh ? formatTimeRemainingFa(freshRemMs) : null,
      lastAlgorithmicBump: isFresh
        ? "تازه ثبت‌شده (سپر نمایش اولیه)"
        : ticksSinceBump === 0
        ? "هم‌اکنون در اوج نوبت"
        : formatTimeAgoFa(msSinceBump),
      nextAlgorithmicBump: isFresh
        ? `پایان سپر: ${formatTimeRemainingFa(freshRemMs)}`
        : formatTimeRemainingFa(msUntilNextBump),
      bumpIntervalHours: Math.round(evaluation.rotationHours),
      meritScore: evaluation.meritScore,
      meritTier: evaluation.meritTier,
      meritTierLabel: evaluation.meritTierLabel,
      priceDiffPercent: evaluation.priceDiffPercent,
      meritTips: evaluation.meritTips,
      meritBreakdown: evaluation.meritBreakdown
    };

    if (isFresh) {
      freshCandidates.push({ item: enriched, createdMs: createdMs || nowMs });
    } else {
      regularCandidates.push({ item: enriched, priority });
    }
  }

  // Sort fresh listings newest first; cap top protected slots to MAX_FRESH_SLOTS_PER_PAGE (6 = 2 rows)
  freshCandidates.sort((a, b) => b.createdMs - a.createdMs);
  const pinnedFresh = freshCandidates.slice(0, MAX_FRESH_SLOTS_PER_PAGE).map((c) => c.item);
  const overflowFresh = freshCandidates.slice(MAX_FRESH_SLOTS_PER_PAGE).map((c) => ({
    item: c.item,
    priority: c.item.meritScore + 15
  }));

  const combinedRegular = [...regularCandidates, ...overflowFresh].sort((a, b) => {
    if (Math.abs(b.priority - a.priority) > 0.001) return b.priority - a.priority;
    return Number(b.item.id) - Number(a.item.id);
  });

  return [...pinnedFresh, ...combinedRegular.map((c) => c.item)];
}
