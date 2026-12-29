import React from "react";
import { cookies } from "next/headers";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";
import { loadInitialHomeProperties } from "@/lib/seo/ssrPropertyLoader";
import HomePageClient from "@/components/HomePageClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let province = DEFAULT_PROVINCE;
  let city = DEFAULT_CITY;

  try {
    const cookieStore = await cookies();
    const rawLoc = cookieStore.get("yekhoone_loc")?.value;
    if (rawLoc) {
      const parsed = JSON.parse(decodeURIComponent(rawLoc)) as {
        province?: string;
        city?: string;
      };
      if (parsed?.province && parsed?.city) {
        province = String(parsed.province).trim() || DEFAULT_PROVINCE;
        city = String(parsed.city).trim() || DEFAULT_CITY;
      }
    }
  } catch {
    // Fallback gracefully to defaults
  }

  const initialProperties = await loadInitialHomeProperties(province, city).catch(
    () => []
  );

  return (
    <HomePageClient
      initialProperties={initialProperties}
      initialProvince={province}
      initialCity={city}
    />
  );
}
