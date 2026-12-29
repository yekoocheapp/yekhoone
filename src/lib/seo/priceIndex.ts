import { unstable_cache } from "next/cache";
import prisma from "@/lib/prisma";
import { parseNumericPrice } from "./marketPulse";
import {
  SEO_CACHE_TAG,
  formatTomansCompactFa,
  toFaDigits,
} from "./seoConfig";

export interface CityPriceIndexRow {
  province: string;
  city: string;
  count: number;
  avgPricePerMeter: number;
  medianPricePerMeter: number;
  minPricePerMeter: number;
  maxPricePerMeter: number;
  avgMeters: number;
}

export interface DistrictPriceIndexRow {
  district: string;
  count: number;
  avgPricePerMeter: number;
  medianPricePerMeter: number;
  minPricePerMeter: number;
  maxPricePerMeter: number;
  deltaPercentVsCity: number;
}

export interface CityPriceIndexDetail {
  province: string;
  city: string;
  totalListings: number;
  avgPricePerMeter: number;
  medianPricePerMeter: number;
  minPricePerMeter: number;
  maxPricePerMeter: number;
  districts: DistrictPriceIndexRow[];
  mostExpensiveDistrict: DistrictPriceIndexRow | null;
  mostAffordableDistrict: DistrictPriceIndexRow | null;
  mostActiveDistrict: DistrictPriceIndexRow | null;
  faqs: Array<{ question: string; answer: string }>;
  updatedAtIso: string;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return Math.round(sorted[mid]);
}

function extractEffectivePpm(sample: {
  meters: number;
  totalPrice: string | null;
  pricePerMeter: string | null;
}): number {
  const m = Number(sample.meters) || 0;
  const stored = parseNumericPrice(sample.pricePerMeter);
  if (stored > 0) return stored;
  const tp = parseNumericPrice(sample.totalPrice);
  if (tp > 0 && m > 0) return Math.round(tp / m);
  return 0;
}

export const getNationalPriceIndex = unstable_cache(
  async (): Promise<{
    cities: CityPriceIndexRow[];
    totalSaleListings: number;
    nationalAvgPpm: number;
    updatedAtIso: string;
  }> => {
    try {
      const rows = await prisma.property.findMany({
        where: {
          moderationStatus: "approved",
          postKind: "property_listing",
          type: "sale",
        },
        select: {
          province: true,
          city: true,
          meters: true,
          totalPrice: true,
          pricePerMeter: true,
        },
        take: 5000,
        orderBy: { updatedAt: "desc" },
      });

      const buckets = new Map<
        string,
        { province: string; city: string; ppms: number[]; meters: number[] }
      >();
      const allPpms: number[] = [];

      for (const r of rows) {
        const ppm = extractEffectivePpm(r);
        if (ppm <= 0 || !r.city || !r.province) continue;
        allPpms.push(ppm);
        const key = `${r.province}::${r.city}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = { province: r.province, city: r.city, ppms: [], meters: [] };
          buckets.set(key, bucket);
        }
        bucket.ppms.push(ppm);
        if (r.meters > 0) bucket.meters.push(r.meters);
      }

      const cities: CityPriceIndexRow[] = Array.from(buckets.values())
        .map((b) => ({
          province: b.province,
          city: b.city,
          count: b.ppms.length,
          avgPricePerMeter: Math.round(
            b.ppms.reduce((s, v) => s + v, 0) / b.ppms.length
          ),
          medianPricePerMeter: computeMedian(b.ppms),
          minPricePerMeter: Math.min(...b.ppms),
          maxPricePerMeter: Math.max(...b.ppms),
          avgMeters:
            b.meters.length > 0
              ? Math.round(b.meters.reduce((s, v) => s + v, 0) / b.meters.length)
              : 0,
        }))
        .sort((a, b) => b.count - a.count || b.avgPricePerMeter - a.avgPricePerMeter);

      return {
        cities,
        totalSaleListings: allPpms.length,
        nationalAvgPpm:
          allPpms.length > 0
            ? Math.round(allPpms.reduce((s, v) => s + v, 0) / allPpms.length)
            : 0,
        updatedAtIso: new Date().toISOString(),
      };
    } catch (error) {
      console.error("getNationalPriceIndex error:", error);
      return {
        cities: [],
        totalSaleListings: 0,
        nationalAvgPpm: 0,
        updatedAtIso: new Date().toISOString(),
      };
    }
  },
  ["national-price-index"],
  { revalidate: 300, tags: [SEO_CACHE_TAG] }
);

export const getCityPriceIndex = unstable_cache(
  async (province: string, city: string): Promise<CityPriceIndexDetail> => {
    try {
      const rows = await prisma.property.findMany({
        where: {
          moderationStatus: "approved",
          postKind: "property_listing",
          type: "sale",
          province,
          city,
        },
        select: {
          district: true,
          meters: true,
          totalPrice: true,
          pricePerMeter: true,
        },
        take: 3000,
        orderBy: { updatedAt: "desc" },
      });

      const cityPpms: number[] = [];
      const distBuckets = new Map<string, number[]>();

      for (const r of rows) {
        const ppm = extractEffectivePpm(r);
        if (ppm <= 0) continue;
        cityPpms.push(ppm);
        const dist = (r.district || "").trim() || "سایر محله‌ها";
        const arr = distBuckets.get(dist) || [];
        arr.push(ppm);
        distBuckets.set(dist, arr);
      }

      const avgCity =
        cityPpms.length > 0
          ? Math.round(cityPpms.reduce((s, v) => s + v, 0) / cityPpms.length)
          : 0;
      const medianCity = computeMedian(cityPpms);
      const minCity = cityPpms.length > 0 ? Math.min(...cityPpms) : 0;
      const maxCity = cityPpms.length > 0 ? Math.max(...cityPpms) : 0;

      const districts: DistrictPriceIndexRow[] = Array.from(distBuckets.entries())
        .map(([district, ppms]) => {
          const avg = Math.round(ppms.reduce((s, v) => s + v, 0) / ppms.length);
          const delta =
            avgCity > 0 ? Math.round(((avg - avgCity) / avgCity) * 100) : 0;
          return {
            district,
            count: ppms.length,
            avgPricePerMeter: avg,
            medianPricePerMeter: computeMedian(ppms),
            minPricePerMeter: Math.min(...ppms),
            maxPricePerMeter: Math.max(...ppms),
            deltaPercentVsCity: delta,
          };
        })
        .sort((a, b) => b.avgPricePerMeter - a.avgPricePerMeter);

      const mostExpensiveDistrict = districts[0] || null;
      const mostAffordableDistrict =
        districts.length > 0 ? districts[districts.length - 1] : null;
      const mostActiveDistrict =
        districts.length > 0
          ? [...districts].sort((a, b) => b.count - a.count)[0]
          : null;

      const faqs: Array<{ question: string; answer: string }> = [
        {
          question: `میانگین قیمت هر متر آپارتمان و ملک در ${city} چقدر است؟`,
          answer:
            avgCity > 0
              ? `بر اساس ${toFaDigits(cityPpms.length)} فایل فروش تأییدشده فعلی در ${city}، میانگین قیمت هر متر حدود ${formatTomansCompactFa(avgCity)} و میانه قیمت حدود ${formatTomansCompactFa(medianCity)} است.`
              : `در حال حاضر فایل فروش قیمت‌دار کافی برای محاسبه میانگین قیمت هر متر در ${city} ثبت نشده است.`,
        },
      ];
      if (mostExpensiveDistrict && mostAffordableDistrict && districts.length > 1) {
        faqs.push({
          question: `گران‌ترین و اقتصادی‌ترین محله ${city} در حال حاضر کدام‌اند؟`,
          answer: `در فایل‌های فعال فعلی ${city}، محله ${mostExpensiveDistrict.district} با میانگین ${formatTomansCompactFa(mostExpensiveDistrict.avgPricePerMeter)} در صدر و محله ${mostAffordableDistrict.district} با میانگین ${formatTomansCompactFa(mostAffordableDistrict.avgPricePerMeter)} اقتصادی‌ترین محله ثبت‌شده است.`,
        });
      }
      faqs.push({
        question: `شاخص قیمت مسکن یه‌خونه در ${city} چگونه محاسبه می‌شود؟`,
        answer: `این شاخص صرفاً از روی آگهی‌های فروش تأییدشده (بدون در نظر گرفتن درخواست‌های متقاضی یا آگهی‌های تعلیق‌شده) محاسبه می‌شود و هر زمان فایل جدیدی تأیید شود به‌صورت خودکار به‌روزرسانی می‌گردد.`,
      });

      return {
        province,
        city,
        totalListings: cityPpms.length,
        avgPricePerMeter: avgCity,
        medianPricePerMeter: medianCity,
        minPricePerMeter: minCity,
        maxPricePerMeter: maxCity,
        districts,
        mostExpensiveDistrict,
        mostAffordableDistrict,
        mostActiveDistrict,
        faqs,
        updatedAtIso: new Date().toISOString(),
      };
    } catch (error) {
      console.error("getCityPriceIndex error:", error);
      return {
        province,
        city,
        totalListings: 0,
        avgPricePerMeter: 0,
        medianPricePerMeter: 0,
        minPricePerMeter: 0,
        maxPricePerMeter: 0,
        districts: [],
        mostExpensiveDistrict: null,
        mostAffordableDistrict: null,
        mostActiveDistrict: null,
        faqs: [],
        updatedAtIso: new Date().toISOString(),
      };
    }
  },
  ["city-price-index"],
  { revalidate: 300, tags: [SEO_CACHE_TAG] }
);
