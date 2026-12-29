import { unstable_cache } from "next/cache";
import prisma from "@/lib/prisma";
import {
  DEAL_SEO_META,
  type DealSeoSlug,
  SEO_CACHE_TAG,
  formatTomansCompactFa,
  isValidDealSeoSlug,
  toFaDigits,
} from "./seoConfig";

export interface ExploreScopeOptions {
  province?: string;
  city?: string;
  district?: string;
  deal?: DealSeoSlug;
  propertyType?: string;
  query?: string;
  page?: number;
  pageSize?: number;
  disabledDeals?: DealSeoSlug[];
}

export interface ExplorePropertyCard {
  id: number;
  title: string;
  province: string;
  city: string;
  district: string;
  type: string;
  propertyType: string;
  meters: number;
  bedrooms: number;
  totalPrice: string | null;
  pricePerMeter: string | null;
  deposit: string | null;
  rent: string | null;
  hasParking: boolean;
  hasElevator: boolean;
  hasStorage: boolean;
  isVerified: boolean;
  postKind: string;
  images: string;
  updatedAt: Date | string;
}

export interface ExploreScopeResult {
  properties: ExplorePropertyCard[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  countsByDeal: Record<DealSeoSlug, number>;
  avgPricePerMeter: number;
  minTotalPrice: number;
  maxTotalPrice: number;
  avgMeters: number;
  activeCities: Array<{ province: string; city: string; count: number }>;
  activeDistricts: Array<{ district: string; count: number }>;
  faqs: Array<{ question: string; answer: string }>;
}

export function parseNumericPrice(raw?: string | null): number {
  if (!raw) return 0;
  const normalized = String(raw)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^\d]/g, "");
  if (!normalized) return 0;
  const num = Number(normalized);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function buildScopeLabel(options: ExploreScopeOptions): string {
  if (options.district && options.city) {
    return `${options.district}، ${options.city}`;
  }
  if (options.city) return options.city;
  if (options.province) return `استان ${options.province}`;
  return "سراسر ایران";
}

function buildDynamicFaqs(params: {
  scopeLabel: string;
  deal?: DealSeoSlug;
  totalCount: number;
  countsByDeal: Record<DealSeoSlug, number>;
  avgPricePerMeter: number;
  minTotalPrice: number;
  maxTotalPrice: number;
  avgMeters: number;
  topDistricts: string[];
}): Array<{ question: string; answer: string }> {
  const faqs: Array<{ question: string; answer: string }> = [];
  const dealLabel = params.deal ? DEAL_SEO_META[params.deal].labelFa : "املاک و مسکن";

  faqs.push({
    question: `هم‌اکنون چند آگهی تأییدشده برای ${dealLabel} در ${params.scopeLabel} فعال است؟`,
    answer:
      params.totalCount > 0
        ? `در حال حاضر ${toFaDigits(params.totalCount)} فایل فعال و تأییدشده در ${params.scopeLabel} روی سامانه یه خونه ثبت شده است (${toFaDigits(params.countsByDeal.sale)} فروش، ${toFaDigits(params.countsByDeal.rent)} رهن و اجاره، ${toFaDigits(params.countsByDeal.barter)} تهاتر و ${toFaDigits(params.countsByDeal.partnership)} مشارکت در ساخت).`
        : `در حال حاضر فایلی در محدوده ${params.scopeLabel} منتشر نشده است، اما می‌توانید با ثبت گوش‌به‌زنگ هوشمند یا ثبت مستقیم آگهی و درخواست، اولین فایل این محدوده را فعال کنید.`,
  });

  if (params.avgPricePerMeter > 0) {
    faqs.push({
      question: `میانگین قیمت هر متر ملک در ${params.scopeLabel} چقدر است؟`,
      answer: `بر اساس فایل‌های فروش تأییدشده فعلی در ${params.scopeLabel}، میانگین قیمت هر متر حدود ${formatTomansCompactFa(params.avgPricePerMeter)} است.${
        params.minTotalPrice > 0 && params.maxTotalPrice > params.minTotalPrice
          ? ` بازه قیمت کل از ${formatTomansCompactFa(params.minTotalPrice)} تا ${formatTomansCompactFa(params.maxTotalPrice)} متغیر است.`
          : ""
      }`,
    });
  }

  if (params.topDistricts.length > 0) {
    faqs.push({
      question: `محله‌های فعال در ${params.scopeLabel} برای جستجوی ملک کدام‌اند؟`,
      answer: `بیشترین تمرکز آگهی‌های تأییدشده در محله‌های ${params.topDistricts.slice(0, 6).join("، ")} قرار دارد که می‌توانید هر محله را به‌صورت مجزا در سامانه یه خونه بررسی کنید.`,
    });
  }

  faqs.push({
    question: `چگونه در ${params.scopeLabel} معامله امن و بدون اتلاف وقت داشته باشیم؟`,
    answer: `در سامانه یه خونه تمامی آگهی‌ها پیش از انتشار بررسی می‌شوند، موقعیت مکانی با رعایت حریم خصوصی مالک روی نقشه نمایش داده می‌شود و امکان مذاکره مستقیم از طریق چت درون‌سایتی یا اتاق نشست آنلاین قرارداد با حضور مشاور و سرپرست آژانس فراهم است.`,
  });

  return faqs;
}

function buildDistrictMatchVariants(raw: string): string[] {
  const cleaned = String(raw || "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];

  const spaced = cleaned.replace(/\u200c/g, " ").replace(/\s+/g, " ").trim();
  const zwnjAll = spaced.replace(/\s+/g, "\u200c");
  const zwnjCompound = spaced.replace(
    /\s+(آباد|شهر|محله|دره|باغ|تپه|کوه|نیا|سرا|رود|چای|دشت|کنار|بالا|پایین|شمالی|جنوبی|شرقی|غربی)/g,
    "\u200c$1"
  );

  return Array.from(new Set([raw.trim(), cleaned, spaced, zwnjCompound, zwnjAll].filter(Boolean)));
}

async function fetchExploreScopeDataUncached(
  options: ExploreScopeOptions
): Promise<ExploreScopeResult> {
  const pageSize = Math.min(48, Math.max(6, options.pageSize ?? 24));
  const currentPage = Math.max(1, Number(options.page) || 1);
  const disabledSet = new Set<string>(options.disabledDeals ?? []);

  const baseWhere: Record<string, unknown> = {
    moderationStatus: "approved",
  };
  if (options.province) baseWhere.province = options.province;
  if (options.city) baseWhere.city = options.city;
  if (options.district) {
    const variants = buildDistrictMatchVariants(options.district);
    if (variants.length > 1) baseWhere.district = { in: variants };
    else if (variants.length === 1) baseWhere.district = variants[0];
  }
  if (disabledSet.size > 0) {
    baseWhere.type = { notIn: Array.from(disabledSet) };
  }

  const listWhere: Record<string, unknown> = { ...baseWhere };
  if (options.deal && isValidDealSeoSlug(options.deal)) {
    listWhere.type = options.deal;
  }
  if (options.propertyType && options.propertyType.trim()) {
    listWhere.propertyType = {
      contains: options.propertyType.trim(),
      mode: "insensitive",
    };
  }
  if (options.query && options.query.trim()) {
    const q = options.query.trim().slice(0, 80);
    listWhere.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { district: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { propertyType: { contains: q, mode: "insensitive" } },
    ];
  }

  const emptyResult: ExploreScopeResult = {
    properties: [],
    totalCount: 0,
    totalPages: 1,
    currentPage,
    countsByDeal: { sale: 0, rent: 0, barter: 0, partnership: 0 },
    avgPricePerMeter: 0,
    minTotalPrice: 0,
    maxTotalPrice: 0,
    avgMeters: 0,
    activeCities: [],
    activeDistricts: [],
    faqs: buildDynamicFaqs({
      scopeLabel: buildScopeLabel(options),
      deal: options.deal,
      totalCount: 0,
      countsByDeal: { sale: 0, rent: 0, barter: 0, partnership: 0 },
      avgPricePerMeter: 0,
      minTotalPrice: 0,
      maxTotalPrice: 0,
      avgMeters: 0,
      topDistricts: [],
    }),
  };

  try {
    const [
      properties,
      totalCount,
      dealGroups,
      saleStatsSample,
      cityGroups,
      districtGroups,
    ] = await Promise.all([
      prisma.property.findMany({
        where: listWhere,
        select: {
          id: true,
          title: true,
          province: true,
          city: true,
          district: true,
          type: true,
          propertyType: true,
          meters: true,
          bedrooms: true,
          totalPrice: true,
          pricePerMeter: true,
          deposit: true,
          rent: true,
          hasParking: true,
          hasElevator: true,
          hasStorage: true,
          isVerified: true,
          postKind: true,
          images: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      prisma.property.count({ where: listWhere }),
      prisma.property.groupBy({
        by: ["type"],
        where: baseWhere,
        _count: { _all: true },
      }),
      // Compute price statistics strictly on actual property listings (exclude buyer requests)
      prisma.property.findMany({
        where: {
          ...baseWhere,
          postKind: "property_listing",
          type: options.deal && options.deal !== "rent" ? options.deal : "sale",
        },
        select: {
          meters: true,
          totalPrice: true,
          pricePerMeter: true,
        },
        take: 400,
        orderBy: { updatedAt: "desc" },
      }),
      !options.city
        ? prisma.property.groupBy({
            by: ["province", "city"],
            where: baseWhere,
            _count: { _all: true },
            orderBy: { _count: { city: "desc" } },
            take: 24,
          })
        : Promise.resolve([]),
      options.city
        ? prisma.property.groupBy({
            by: ["district"],
            where: {
              moderationStatus: "approved",
              ...(options.province ? { province: options.province } : {}),
              city: options.city,
              ...(disabledSet.size > 0 ? { type: { notIn: Array.from(disabledSet) } } : {}),
            },
            _count: { _all: true },
            orderBy: { _count: { district: "desc" } },
            take: 24,
          })
        : Promise.resolve([]),
    ]);

    const countsByDeal: Record<DealSeoSlug, number> = {
      sale: 0,
      rent: 0,
      barter: 0,
      partnership: 0,
    };
    for (const row of dealGroups) {
      if (isValidDealSeoSlug(row.type)) {
        countsByDeal[row.type] = row._count._all;
      }
    }

    const ppmValues: number[] = [];
    const totalPriceValues: number[] = [];
    const metersValues: number[] = [];
    for (const sample of saleStatsSample) {
      const m = Number(sample.meters) || 0;
      if (m > 0) metersValues.push(m);
      const tp = parseNumericPrice(sample.totalPrice);
      const storedPpm = parseNumericPrice(sample.pricePerMeter);
      if (tp > 0) totalPriceValues.push(tp);
      const effectivePpm = storedPpm > 0 ? storedPpm : tp > 0 && m > 0 ? Math.round(tp / m) : 0;
      if (effectivePpm > 0) ppmValues.push(effectivePpm);
    }

    const avgPricePerMeter =
      ppmValues.length > 0
        ? Math.round(ppmValues.reduce((acc, v) => acc + v, 0) / ppmValues.length)
        : 0;
    const minTotalPrice = totalPriceValues.length > 0 ? Math.min(...totalPriceValues) : 0;
    const maxTotalPrice = totalPriceValues.length > 0 ? Math.max(...totalPriceValues) : 0;
    const avgMeters =
      metersValues.length > 0
        ? Math.round(metersValues.reduce((acc, v) => acc + v, 0) / metersValues.length)
        : 0;

    const activeCities = cityGroups
      .filter((g) => g.city && g.city.trim())
      .map((g) => ({
        province: g.province,
        city: g.city,
        count: g._count._all,
      }));

    const activeDistricts = districtGroups
      .filter((g) => g.district && g.district.trim())
      .map((g) => ({
        district: g.district,
        count: g._count._all,
      }));

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    const faqs = buildDynamicFaqs({
      scopeLabel: buildScopeLabel(options),
      deal: options.deal,
      totalCount,
      countsByDeal,
      avgPricePerMeter,
      minTotalPrice,
      maxTotalPrice,
      avgMeters,
      topDistricts: activeDistricts.map((d) => d.district),
    });

    return {
      properties,
      totalCount,
      totalPages,
      currentPage,
      countsByDeal,
      avgPricePerMeter,
      minTotalPrice,
      maxTotalPrice,
      avgMeters,
      activeCities,
      activeDistricts,
      faqs,
    };
  } catch (error) {
    console.error("getExploreScopeData error:", error);
    return emptyResult;
  }
}

const fetchExploreScopeDataCached = unstable_cache(
  async (serializedOptions: string): Promise<ExploreScopeResult> => {
    const parsed = JSON.parse(serializedOptions) as ExploreScopeOptions;
    return fetchExploreScopeDataUncached(parsed);
  },
  ["explore-scope-data"],
  { revalidate: 300, tags: [SEO_CACHE_TAG] }
);

export async function getExploreScopeData(
  options: ExploreScopeOptions
): Promise<ExploreScopeResult> {
  if (options.query && options.query.trim()) {
    return fetchExploreScopeDataUncached(options);
  }
  const stableKey = JSON.stringify({
    province: options.province || "",
    city: options.city || "",
    district: options.district || "",
    deal: options.deal || "",
    propertyType: options.propertyType || "",
    page: Math.max(1, Number(options.page) || 1),
    pageSize: Math.min(48, Math.max(6, options.pageSize ?? 24)),
    disabledDeals: [...(options.disabledDeals ?? [])].sort(),
  });
  return fetchExploreScopeDataCached(stableKey);
}
