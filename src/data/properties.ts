export type PropertyCategory =
  | "آپارتمان"
  | "ویلایی"
  | "زمین"
  | "باغ"
  | "کلنگی"
  | "آپارتمان مسکونی"
  | "ویلایی / خانه"
  | "مستغلات"
  | "اداری و تجاری";

export type DealType = "rent" | "sale" | "barter" | "partnership";

export interface BarterTerms {
  targetAsset: "apartment" | "land" | "villa" | "car" | "demolition" | "other" | "any";
  targetAssetLabel: string; // e.g. "معاوضه با ۲ یا ۳ واحد آپارتمان نوساز" یا "معاوضه با خودروهای خارجی"
  cashDeltaTomans?: number; // سقف دریافت سرک نقدی (به تومان)
  isDirectSwap?: boolean;   // تهاتر سر به سر
  notes?: string;
}

export interface PartnershipTerms {
  ownerSharePercent: number;      // درصد سهم مالک (مثلاً ۶۰٪)
  builderSharePercent: number;    // درصد سهم سازنده (مثلاً ۴۰٪)
  belaAvazTomans?: number | string | null; // مبلغ بلاعوض به تومان
  belaAvazBasis?: "total" | "per_meter" | string | null;
  housingDepositTomans?: number | string | null;
  housingRentTomans?: number | string | null;
  projectDurationMonths?: number | null; // مدت زمان ساخت به ماه
  permitDurationMonths?: number | null;
  targetBuildingTier?: string | null;
  guaranteeTerms?: string | null;
  builderReputationNotes?: string | null; // شرایط رزومه و متریال

  // هندسه زمین و گذر
  landLengthMeters?: number | null;
  secondaryStreetWidth?: number | null;
  correctionMeters?: number | null;
  netAreaMeters?: number | null;
  landShape?: string | null;
  plotPosition?: string | null;
  landSlope?: string | null;
  hasSoilTest?: boolean | null;

  // ضوابط شهرسازی و طرح تفصیلی
  permitStatus?: string | null;          // وضعیت دستور نقشه یا پروانه
  zoningCode?: string | null;
  permittedFloors?: number | null;
  permittedBasements?: number | null;
  occupancyPercent?: number | null;
  isWornTexture?: boolean | null;
  canAggregate?: boolean | null;
  hasUtmMap?: boolean | null;
  constraintsJson?: string | null;
  constraints?: string[];

  // وضعیت بنای موجود
  existingFloors?: number | null;
  existingUnits?: number | null;
  occupancyStatus?: string | null;
  utilitiesJson?: string | null;
  utilities?: string[];

  // وضعیت حقوقی، مالکیت و امکانات هدف
  ownersCount?: number | null;
  inheritanceStatus?: string | null;
  legalIssuesJson?: string | null;
  legalIssues?: string[];
  targetAmenitiesJson?: string | null;
  targetAmenities?: string[];

  // مدارک فنی اختیاری (خصوصی - ویژه اعضای سایت)
  documentsJson?: string | null;
  documents?: Array<{
    filename: string;
    label: string;
    kind: "dastoor_naghsh" | "utm_map" | "permit" | "other_doc";
    mime: string;
    size: number;
  }>;

  // تقاضای مشارکت (برای همه نقش‌ها)
  desiredDistrictsJson?: string | null;
  desiredDistricts?: string[];
  minDesiredMeters?: number | null;
  maxDesiredMeters?: number | null;
}

export interface Property {
  id: number;
  title: string;
  slug: string;
  province?: string;
  city?: string;
  district: string;
  address: string;
  type: DealType;
  propertyType: PropertyCategory;
  meters: number;
  bedrooms: number;
  floor: number;
  totalFloors: number;
  unitsPerFloor: number;
  age: number; // Building age in years (0 = نوساز)
  orientation: "شمالی" | "جنوبی" | "دوکله" | "شرقی-غربی" | "شمالی-جنوبی" | "چهارجهت";
  hasParking: boolean;
  hasElevator: boolean;
  hasStorage: boolean;
  hasBalcony: boolean;
  hasRoofGarden?: boolean;
  hasPoolSaunaJacuzzi?: boolean;
  hasFiberInternet?: boolean;
  hasCentralAntenna?: boolean;
  hasWaterPumpTank?: boolean;
  coolingSystem: string;
  heatingSystem: string;
  flooring: string;
  deedStatus: string; // e.g. سند تک‌برگ شخصی
  deposit: number; // in Tomans
  rent: number;    // in Tomans
  totalPrice?: number;
  pricePerMeter?: number;
  agencyName: string;
  agencyPhone: string;
  agentName: string;
  agentRole: string;
  agentPhone: string;
  agentRating: number;
  agentDealsCount: number;
  isVerified: boolean;
  images: string[];
  tags: string[];
  description: string;
  coordinates: { lat: number; lng: number };
  locationVisibility?: "exact" | "approximate" | "hidden";
  locationRadiusMeters?: number;
  contactPreference?: "both" | "phone_only" | "chat_only";
  callHoursAllDay?: boolean;
  callStartHour?: number;
  callEndHour?: number;
  chatHoursAllDay?: boolean;
  chatStartHour?: number;
  chatEndHour?: number;
  userId?: string | null;
  createdAt: string;
  lastAlgorithmicBump?: string;
  nextAlgorithmicBump?: string;
  bumpIntervalHours?: number; // dynamic merit-weighted rotation cycle in hours
  viewsCount?: number;
  favoritesCount?: number;
  isFreshShield?: boolean;
  freshShieldRemainingLabel?: string | null;
  meritScore?: number;
  meritTier?: "gold" | "fair" | "medium" | "low";
  meritTierLabel?: string;
  priceDiffPercent?: number | null;
  meritTips?: string[];
  meritBreakdown?: {
    priceFairness: number;
    completeness: number;
    engagement: number;
    trust: number;
  };
  hasVirtualTour?: boolean;
  videoUrl?: string;
  virtualTour?: VirtualTourData;
  // فیلدهای تخصصی تهاتر و معاوضه
  isBarter?: boolean;
  barterTerms?: BarterTerms;
  // فیلدهای تخصصی مشارکت در ساخت
  isPartnership?: boolean;
  partnershipTerms?: PartnershipTerms;
  // فیلدهای تخصصی زمین، باغ و کلنگی
  frontageMeters?: number; // طول بر زمین / گذر
  streetWidth?: number;    // عرض کوچه یا خیابان (گذر)
  densityPermit?: string;  // تراکم مصوب / جواز ساخت / دستور نقشه
  waterQuota?: string;     // سهمیه آب چاه یا قنات (برای باغ)
  buildingArea?: number;   // متراژ ویلا یا بنای احداثی در باغ
  treesCount?: number;     // تعداد درختان مثمر
}

export interface TourHotspot {
  id: string;
  title: string;
  description: string;
  type: "info" | "portal";
  targetRoomId?: string;
  pitch: number; // vertical angle (-85 to +85)
  yaw: number;   // horizontal angle (-180 to +180)
}

export interface TourRoom {
  id: string;
  name: string;
  panoramaUrl: string;
  thumbnail?: string;
  description: string;
  hotspots: TourHotspot[];
}

export interface VirtualTourData {
  enabled: boolean;
  startingRoomId: string;
  rooms: TourRoom[];
}

// No hardcoded sample properties — all listings come live from SQLite via /api/properties
export const initialProperties: Property[] = [];

export function getPropertyById(id: number): Property | undefined {
  return initialProperties.find(p => p.id === id);
}

export function formatPersianNumber(num: number | string): string {
  if (num === undefined || num === null || num === "") return "۰";
  const str = String(num).trim();
  const cleaned = str.replace(/[,،]/g, "").trim();
  const parsed = Number(cleaned);
  if (isNaN(parsed)) return str;
  return new Intl.NumberFormat("fa-IR").format(parsed);
}

/**
 * Parses a numeric value safely across Persian/Arabic digits, commas, underscores, and spaces.
 */
export function parsePositiveNumber(value: unknown): number {
  if (value === undefined || value === null || value === "") return 0;
  const normalized = String(value)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[,،_\s]/g, "")
    .trim();
  const num = Number(normalized);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

/**
 * Returns the explicit pricePerMeter if valid (> 0), otherwise computes Math.round(totalPrice / meters).
 */
export function getEffectivePricePerMeter(
  totalPrice: unknown,
  meters: unknown,
  explicitPricePerMeter?: unknown
): number {
  const explicit = parsePositiveNumber(explicitPricePerMeter);
  if (explicit > 0) return Math.round(explicit);
  const total = parsePositiveNumber(totalPrice);
  const area = parsePositiveNumber(meters);
  if (total > 0 && area > 0) return Math.round(total / area);
  return 0;
}

export function formatMillionsToPersian(millions: number): string {
  if (!Number.isFinite(millions) || millions <= 0) return "۰ تومان";
  if (millions < 1) {
    const thousands = Math.round(millions * 1000);
    if (thousands <= 0) return "۰ تومان";
    return `${formatPersianNumber(thousands)} هزار تومان`;
  }
  if (millions < 1000) {
    const rounded = Math.round(millions * 10) / 10;
    if (rounded >= 1000) return "۱ میلیارد تومان";
    return `${formatPersianNumber(rounded)} میلیون تومان`;
  }
  const roundedMillions = Math.round(millions);
  const billions = Math.floor(roundedMillions / 1000);
  const remMillions = roundedMillions % 1000;
  if (remMillions === 0) {
    return `${formatPersianNumber(billions)} میلیارد تومان`;
  }
  return `${formatPersianNumber(billions)} میلیارد و ${formatPersianNumber(remMillions)} میلیون تومان`;
}
