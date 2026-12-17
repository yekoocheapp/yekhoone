export const PROPERTY_TYPE_OPTIONS = [
  "آپارتمان",
  "ویلایی / باغ‌ویلا",
  "زمین مسکونی",
  "کلنگی تجمیعی",
  "مستغلات",
  "دفتر کار اداری",
  "مغازه و تجاری",
] as const;

export const ORIENTATION_OPTIONS = [
  "شمالی / جنوبی",
  "شمالی",
  "جنوبی",
  "دو نبش",
  "شرقی / غربی",
] as const;

export const COOLING_OPTIONS = [
  "داکت اسپلیت اینورتر",
  "کولر گازی",
  "کولر آبی و کولر گازی",
  "اسپلیت",
  "کولر آبی",
  "چیلر مرکزی",
  "ندارد",
] as const;

export const HEATING_OPTIONS = [
  "پکیج و رادیاتور",
  "گرمایش از کف",
  "موتورخانه مرکزی",
  "شوفاژ",
  "بخاری",
] as const;

export const FLOORING_OPTIONS = [
  "سنگ ممتاز",
  "سرامیک",
  "پارکت چوب",
  "لمینت",
  "موزاییک",
] as const;

export const DEED_STATUS_OPTIONS = [
  "سند تک‌برگ شخصی",
  "سند منگوله‌دار",
  "قولنامه‌ای / مبایعه‌نامه",
  "در دست اقدام",
  "اوقافی",
] as const;

export type AmenityKey =
  | "hasParking"
  | "hasElevator"
  | "hasStorage"
  | "hasBalcony"
  | "hasRoofGarden"
  | "hasPoolSaunaJacuzzi"
  | "hasFiberInternet"
  | "hasCentralAntenna"
  | "hasWaterPumpTank";

export const AMENITY_ITEMS: ReadonlyArray<{ key: AmenityKey; label: string }> = [
  { key: "hasParking", label: "پارکینگ سندی" },
  { key: "hasElevator", label: "آسانسور" },
  { key: "hasStorage", label: "انباری سندی" },
  { key: "hasBalcony", label: "بالکن / تراس" },
  { key: "hasRoofGarden", label: "روف گاردن" },
  { key: "hasPoolSaunaJacuzzi", label: "استخر، سونا و جکوزی" },
  { key: "hasFiberInternet", label: "اینترنت فیبر نوری" },
  { key: "hasCentralAntenna", label: "آنتن مرکزی" },
  { key: "hasWaterPumpTank", label: "پمپ و مخزن آب" },
];

export const BUILDING_AGE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "0", label: "نوساز (کلیدنخورده)" },
  ...Array.from({ length: 30 }, (_, i) => {
    const year = i + 1;
    const fa = String(year).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
    return { value: String(year), label: `${fa} ساله` };
  }),
  { value: "35", label: "بالای ۳۰ سال" },
];

export function formatHourLabelFa(hour: number): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return `${String(normalized).padStart(2, "0")}:00`.replace(/[0-9]/g, (d) =>
    "۰۱۲۳۴۵۶۷۸۹"[Number(d)]
  );
}

export const CONTACT_HOUR_OPTIONS: ReadonlyArray<{ value: number; label: string }> = Array.from(
  { length: 24 },
  (_, h) => ({
    value: h,
    label: formatHourLabelFa(h),
  })
);

export const LOCATION_RADIUS_PRESETS = [100, 200, 300, 500, 1000, 1500, 2000] as const;

export const TOUR_ROOM_NAME_PRESETS = [
  "سالن اصلی و نشیمن",
  "آشپزخانه و مطبخ",
  "اتاق خواب مستر",
  "تراس و چشم‌انداز",
  "لابی و ورودی",
  "اتاق کار / سوئیت",
] as const;

export interface TourRoomItem {
  id: string;
  name: string;
  panoramaUrl: string;
  description?: string;
  hotspots?: unknown[];
}

export interface VirtualTourPayload {
  enabled: boolean;
  startingRoomId?: string;
  externalUrl?: string;
  rooms: TourRoomItem[];
}
