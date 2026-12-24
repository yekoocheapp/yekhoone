import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { IRAN_PROVINCES } from "@/data/iranLocations";
import { normalizePersianFilterText } from "@yekhoone/shared";

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const SEARCH_CACHE_MAX = 1000;

export interface GeocodeSearchItem {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  type: string;
}

const searchCache = new Map<string, { items: GeocodeSearchItem[]; expiresAt: number }>();

function getCached(key: string): GeocodeSearchItem[] | null {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    searchCache.delete(key);
    return null;
  }
  return hit.items;
}

function setCached(key: string, items: GeocodeSearchItem[]) {
  if (searchCache.size >= SEARCH_CACHE_MAX) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
  }
  searchCache.set(key, { items, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS });
}

// Verified approximate centers for major Tehran neighborhoods & municipal districts (instant 0ms offline fallback)
const TEHRAN_PLACE_INDEX: ReadonlyArray<{
  label: string;
  aliases?: string[];
  subtitle: string;
  lat: number;
  lng: number;
}> = [
  // منطقه ۱
  { label: "تجریش", aliases: ["میدان تجریش", "منطقه ۱", "منطقه 1"], subtitle: "تهران • منطقه ۱", lat: 35.8065, lng: 51.4307 },
  { label: "نیاوران", aliases: ["میدان نیاوران", "کاشانک"], subtitle: "تهران • منطقه ۱", lat: 35.8169, lng: 51.4667 },
  { label: "زعفرانیه", aliases: ["مقدس اردبیلی"], subtitle: "تهران • منطقه ۱", lat: 35.8075, lng: 51.4143 },
  { label: "ولنجک", subtitle: "تهران • منطقه ۱", lat: 35.8027, lng: 51.3991 },
  { label: "الهیه", aliases: ["فرشته", "خیابان فرشته"], subtitle: "تهران • منطقه ۱", lat: 35.7885, lng: 51.4258 },
  { label: "فرمانیه", aliases: ["لواسانی"], subtitle: "تهران • منطقه ۱", lat: 35.8004, lng: 51.4547 },
  { label: "کامرانیه", subtitle: "تهران • منطقه ۱", lat: 35.8049, lng: 51.4601 },
  { label: "قیطریه", aliases: ["پارک قیطریه"], subtitle: "تهران • منطقه ۱", lat: 35.7929, lng: 51.4426 },
  { label: "اقدسیه", subtitle: "تهران • منطقه ۱", lat: 35.7995, lng: 51.4827 },
  { label: "محمودیه", subtitle: "تهران • منطقه ۱", lat: 35.7931, lng: 51.4152 },
  { label: "دزاشیب", subtitle: "تهران • منطقه ۱", lat: 35.8076, lng: 51.4487 },
  { label: "چیذر", subtitle: "تهران • منطقه ۱", lat: 35.7959, lng: 51.4535 },
  { label: "ازگل", subtitle: "تهران • منطقه ۱", lat: 35.7957, lng: 51.5011 },
  { label: "مینی‌سیتی", aliases: ["شهرک شهید محلاتی"], subtitle: "تهران • منطقه ۱", lat: 35.8012, lng: 51.5191 },
  // منطقه ۲
  { label: "سعادت‌آباد", aliases: ["میدان کاج", "بلوار سرو", "علامه", "منطقه ۲", "منطقه 2"], subtitle: "تهران • منطقه ۲", lat: 35.7876, lng: 51.3734 },
  { label: "شهرک غرب", aliases: ["شهرک قدس", "ایران‌زمین", "میدان صنعت"], subtitle: "تهران • منطقه ۲", lat: 35.7592, lng: 51.3654 },
  { label: "مرزداران", aliases: ["بلوار مرزداران"], subtitle: "تهران • منطقه ۲", lat: 35.7364, lng: 51.3489 },
  { label: "گیشا", aliases: ["کوی نصر"], subtitle: "تهران • منطقه ۲", lat: 35.7302, lng: 51.3774 },
  { label: "صادقیه", aliases: ["آریاشهر", "فلکه دوم صادقیه", "فلکه اول صادقیه"], subtitle: "تهران • منطقه ۲", lat: 35.7219, lng: 51.3358 },
  { label: "ستارخان", subtitle: "تهران • منطقه ۲", lat: 35.7165, lng: 51.3642 },
  { label: "شهرآرا", subtitle: "تهران • منطقه ۲", lat: 35.7204, lng: 51.3736 },
  { label: "طرشت", subtitle: "تهران • منطقه ۲", lat: 35.7069, lng: 51.3444 },
  { label: "فرحزاد", subtitle: "تهران • منطقه ۲", lat: 35.7852, lng: 51.3526 },
  // منطقه ۳
  { label: "جردن", aliases: ["نلسون ماندلا", "آفریقا", "منطقه ۳", "منطقه 3"], subtitle: "تهران • منطقه ۳", lat: 35.7689, lng: 51.4188 },
  { label: "ونک", aliases: ["میدان ونک"], subtitle: "تهران • منطقه ۳", lat: 35.7575, lng: 51.4100 },
  { label: "میرداماد", aliases: ["بلوار میرداماد"], subtitle: "تهران • منطقه ۳", lat: 35.7597, lng: 51.4307 },
  { label: "ظفر", aliases: ["دستگردی"], subtitle: "تهران • منطقه ۳", lat: 35.7662, lng: 51.4342 },
  { label: "پاسداران", aliases: ["چهارراه پاسداران"], subtitle: "تهران • منطقه ۳", lat: 35.7745, lng: 51.4646 },
  { label: "دروس", subtitle: "تهران • منطقه ۳", lat: 35.7759, lng: 51.4519 },
  { label: "قلهک", subtitle: "تهران • منطقه ۳", lat: 35.7741, lng: 51.4437 },
  { label: "دولت", aliases: ["کلاهدوز"], subtitle: "تهران • منطقه ۳", lat: 35.7793, lng: 51.4508 },
  { label: "اختیاریه", subtitle: "تهران • منطقه ۳", lat: 35.7848, lng: 51.4628 },
  // منطقه ۴
  { label: "تهرانپارس", aliases: ["فلکه اول تهرانپارس", "فلکه دوم تهرانپارس", "منطقه ۴", "منطقه 4"], subtitle: "تهران • منطقه ۴", lat: 35.7366, lng: 51.5295 },
  { label: "هروی", aliases: ["میدان هروی"], subtitle: "تهران • منطقه ۴", lat: 35.7687, lng: 51.4828 },
  { label: "لویزان", subtitle: "تهران • منطقه ۴", lat: 35.7746, lng: 51.4988 },
  { label: "حکیمیه", subtitle: "تهران • منطقه ۴", lat: 35.7351, lng: 51.5646 },
  { label: "مجیدیه", subtitle: "تهران • منطقه ۴", lat: 35.7393, lng: 51.4654 },
  { label: "سیدخندان", subtitle: "تهران • منطقه ۴", lat: 35.7448, lng: 51.4488 },
  // منطقه ۵
  { label: "پونک", aliases: ["سردار جنگل", "میدان پونک", "منطقه ۵", "منطقه 5"], subtitle: "تهران • منطقه ۵", lat: 35.7662, lng: 51.3315 },
  { label: "جنت‌آباد شمالی", subtitle: "تهران • منطقه ۵", lat: 35.7689, lng: 51.3008 },
  { label: "جنت‌آباد مرکزی", aliases: ["جنت آباد"], subtitle: "تهران • منطقه ۵", lat: 35.7568, lng: 51.3016 },
  { label: "جنت‌آباد جنوبی", subtitle: "تهران • منطقه ۵", lat: 35.7442, lng: 51.3025 },
  { label: "سازمان برنامه شمالی", aliases: ["سازمان برنامه"], subtitle: "تهران • منطقه ۵", lat: 35.7369, lng: 51.2981 },
  { label: "سازمان برنامه جنوبی", subtitle: "تهران • منطقه ۵", lat: 35.7273, lng: 51.2984 },
  { label: "باغ فیض", subtitle: "تهران • منطقه ۵", lat: 35.7495, lng: 51.3189 },
  { label: "شهران", aliases: ["شهران شمالی", "شهران جنوبی"], subtitle: "تهران • منطقه ۵", lat: 35.7629, lng: 51.2877 },
  { label: "شهر زیبا", subtitle: "تهران • منطقه ۵", lat: 35.7444, lng: 51.2827 },
  { label: "بلوار فردوس", aliases: ["فردوس شرق", "فردوس غرب"], subtitle: "تهران • منطقه ۵", lat: 35.7259, lng: 51.3142 },
  { label: "اکباتان", aliases: ["شهرک اکباتان"], subtitle: "تهران • منطقه ۵", lat: 35.7069, lng: 51.3069 },
  { label: "آیت‌الله کاشانی", aliases: ["کاشانی"], subtitle: "تهران • منطقه ۵", lat: 35.7275, lng: 51.3177 },
  { label: "کوهسار", subtitle: "تهران • منطقه ۵", lat: 35.7751, lng: 51.2821 },
  // منطقه ۶
  { label: "یوسف‌آباد", aliases: ["اسدآبادی", "منطقه ۶", "منطقه 6"], subtitle: "تهران • منطقه ۶", lat: 35.7327, lng: 51.4044 },
  { label: "امیرآباد", aliases: ["کارگر شمالی"], subtitle: "تهران • منطقه ۶", lat: 35.7278, lng: 51.3886 },
  { label: "فاطمی", aliases: ["میدان جهاد"], subtitle: "تهران • منطقه ۶", lat: 35.7192, lng: 51.3999 },
  { label: "ولیعصر", aliases: ["میدان ولیعصر", "خیابان ولیعصر"], subtitle: "تهران • منطقه ۶", lat: 35.7117, lng: 51.4071 },
  { label: "کریم‌خان", aliases: ["هفت‌تیر", "میدان هفت تیر"], subtitle: "تهران • منطقه ۶", lat: 35.7158, lng: 51.4256 },
  // منطقه ۷ و ۸
  { label: "عباس‌آباد", aliases: ["بهشتی", "مطهری", "منطقه ۷", "منطقه 7"], subtitle: "تهران • منطقه ۷", lat: 35.7272, lng: 51.4309 },
  { label: "سهروردی", aliases: ["سهروردی شمالی", "سهروردی جنوبی"], subtitle: "تهران • منطقه ۷", lat: 35.7244, lng: 51.4416 },
  { label: "نارمک", aliases: ["هفت‌حوض", "منطقه ۸", "منطقه 8"], subtitle: "تهران • منطقه ۸", lat: 35.7317, lng: 51.4912 },
  // منطقه ۹، ۱۰، ۱۱، ۱۲
  { label: "میدان آزادی", aliases: ["آزادی", "منطقه ۹", "منطقه 9"], subtitle: "تهران • منطقه ۹", lat: 35.6997, lng: 51.3381 },
  { label: "سلسبیل", aliases: ["نواب", "منطقه ۱۰", "منطقه 10"], subtitle: "تهران • منطقه ۱۰", lat: 35.6894, lng: 51.3702 },
  { label: "میدان انقلاب", aliases: ["انقلاب", "منطقه ۱۱", "منطقه 11"], subtitle: "تهران • منطقه ۱۱", lat: 35.7011, lng: 51.3912 },
  { label: "منیریه", subtitle: "تهران • منطقه ۱۱", lat: 35.6817, lng: 51.3982 },
  { label: "بهارستان", aliases: ["بازار بزرگ", "منطقه ۱۲", "منطقه 12"], subtitle: "تهران • منطقه ۱۲", lat: 35.6869, lng: 51.4308 },
  // منطقه ۱۳، ۱۴، ۱۶، ۲۰، ۲۲
  { label: "پیروزی", aliases: ["نیروهوایی", "منطقه ۱۳", "منطقه ۱۴"], subtitle: "تهران • شرق تهران", lat: 35.6929, lng: 51.4712 },
  { label: "نازی‌آباد", aliases: ["منطقه ۱۶", "منطقه 16"], subtitle: "تهران • منطقه ۱۶", lat: 35.6438, lng: 51.4046 },
  { label: "شهرری", aliases: ["ری", "منطقه ۲۰", "منطقه 20"], subtitle: "تهران • منطقه ۲۰", lat: 35.5935, lng: 51.4368 },
  { label: "چیتگر", aliases: ["دریاچه چیتگر", "دریاچه شهدای خلیج فارس", "منطقه ۲۲", "منطقه 22"], subtitle: "تهران • منطقه ۲۲", lat: 35.7478, lng: 51.2131 },
  { label: "شهرک گلستان", aliases: ["شهرک راه‌آهن", "المپیک", "دهکده المپیک"], subtitle: "تهران • منطقه ۲۲", lat: 35.7524, lng: 51.2422 },
  { label: "وردآورد", subtitle: "تهران • منطقه ۲۱", lat: 35.7365, lng: 51.1489 },
  { label: "تهرانسر", aliases: ["منطقه ۲۱", "منطقه 21"], subtitle: "تهران • منطقه ۲۱", lat: 35.6974, lng: 51.2586 },
  { label: "شریعتی", aliases: ["خیابان شریعتی"], subtitle: "تهران • محور مرکزی-شمال", lat: 35.7501, lng: 51.4457 },
  { label: "اشرفی اصفهانی", aliases: ["بزرگراه اشرفی"], subtitle: "تهران • غرب تهران", lat: 35.7504, lng: 51.3316 },
];

interface NominatimItem {
  place_id?: number | string;
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  addresstype?: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    county?: string;
    state?: string;
  };
}

function normalizeText(input: string): string {
  return input
    .replace(/شهرک\s*قدس\s*\(غرب\)/g, "شهرک غرب")
    .replace(/شهرک\s*قدس/g, "شهرک غرب")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(request: Request) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit(`geocode-search:${clientIp}`, 40, 60 * 1000);
  if (!rate.success) {
    return NextResponse.json(
      { success: false, error: "تعداد جستجوها بیش از حد مجاز است. کمی بعد تلاش کنید.", results: [] },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawQuery = normalizeText(searchParams.get("q") || "");
  const city = normalizeText(searchParams.get("city") || "");
  const province = normalizeText(searchParams.get("province") || "");

  if (rawQuery.length < 2) {
    return NextResponse.json({ success: true, results: [] });
  }

  const cacheKey = `${city}|${province}|${rawQuery.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) {
    return NextResponse.json({ success: true, results: cached, source: "cache" });
  }

  const normQ = normalizePersianFilterText(rawQuery);
  const results: GeocodeSearchItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: GeocodeSearchItem) => {
    const key = `${normalizePersianFilterText(item.label)}|${item.lat.toFixed(3)}|${item.lng.toFixed(3)}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(item);
  };

  // 1) Instant local Tehran neighborhood/landmark index (0ms, works offline)
  if (!city || city === "تهران" || normQ.includes("تهران")) {
    for (const entry of TEHRAN_PLACE_INDEX) {
      const hay = normalizePersianFilterText(
        [entry.label, ...(entry.aliases || [])].join(" ")
      );
      if (hay.includes(normQ)) {
        pushUnique({
          id: `local-teh-${entry.label}`,
          label: entry.label,
          subtitle: entry.subtitle,
          lat: entry.lat,
          lng: entry.lng,
          type: "neighbourhood",
        });
      }
      if (results.length >= 8) break;
    }
  }

  // 2) Exact-location approved DB listings matching district/address
  try {
    const dbMatches = await prisma.property.findMany({
      where: {
        moderationStatus: "approved",
        locationVisibility: "exact",
        ...(city ? { city } : {}),
        OR: [
          { district: { contains: rawQuery, mode: "insensitive" } },
          { address: { contains: rawQuery, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, district: true, address: true, city: true, lat: true, lng: true },
    });
    for (const row of dbMatches) {
      if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng) || (row.lat === 0 && row.lng === 0)) {
        continue;
      }
      pushUnique({
        id: `db-loc-${row.id}`,
        label: row.district || row.address,
        subtitle: [row.city, row.address && row.address !== row.district ? row.address : ""]
          .filter(Boolean)
          .join(" • "),
        lat: Number(row.lat.toFixed(6)),
        lng: Number(row.lng.toFixed(6)),
        type: "address",
      });
    }
  } catch {
    // Non-fatal
  }

  // 3) Instant Iran provinces / capitals fallback
  for (const prov of IRAN_PROVINCES) {
    if (normalizePersianFilterText(prov.name).includes(normQ) || normalizePersianFilterText(prov.capital).includes(normQ)) {
      pushUnique({
        id: `local-prov-${prov.name}`,
        label: prov.capital,
        subtitle: `استان ${prov.name}`,
        lat: prov.center.lat,
        lng: prov.center.lng,
        type: "city",
      });
    }
  }

  // 4) Live OpenStreetMap Nominatim enrichment for exact streets/alleys (short timeout, never throws 502)
  let source = results.length > 0 ? "local" : "none";
  try {
    const scopedQuery =
      city && !rawQuery.includes(city)
        ? `${rawQuery}، ${city}${province && province !== city ? `، ${province}` : ""}`
        : rawQuery;
    const url =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(scopedQuery)}` +
      `&countrycodes=ir&accept-language=fa&addressdetails=1&limit=6`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "YekhooneRealEstate/1.0 (https://yekhoone.ir)",
        "Accept-Language": "fa,en;q=0.5",
      },
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const item of data as NominatimItem[]) {
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          const addr = item.address || {};
          const parts = (item.display_name || "")
            .split(/[،,]/)
            .map((p) => normalizeText(p))
            .filter((p) => p && p !== "ایران" && !/^\d{5,}$/.test(p));
          const label = normalizeText(
            item.name || addr.road || addr.neighbourhood || addr.suburb || parts[0] || rawQuery
          );
          const subtitle = Array.from(
            new Set(
              [addr.neighbourhood, addr.suburb, addr.city || addr.town || addr.county, addr.state]
                .map((s) => normalizeText(s || ""))
                .filter((s) => s && s !== label)
            )
          ).join(" • ") || parts.slice(1, 4).join(" • ");

          pushUnique({
            id: String(item.place_id ?? `${lat}-${lng}`),
            label,
            subtitle,
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
            type: String(item.addresstype || item.type || "place"),
          });
        }
        if (data.length > 0) source = results.length > data.length ? "hybrid" : "nominatim";
      }
    }
  } catch {
    // Graceful fallback to instant local + DB results when Nominatim is unreachable/slow
  }

  const finalResults = results.slice(0, 10);
  if (finalResults.length > 0) {
    setCached(cacheKey, finalResults);
  }
  return NextResponse.json({ success: true, results: finalResults, source });
}
