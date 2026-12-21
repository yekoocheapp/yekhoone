"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Building2,
  Check,
  Loader2,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  Trash2,
  X
} from "lucide-react";
import {
  getCityCenter,
  MAJOR_CITY_NEIGHBORHOODS
} from "@/data/iranLocations";
import {
  ALL_TEHRAN_NEIGHBORHOODS,
  TEHRAN_DISTRICTS_DATA
} from "@/data/tehranDistricts";
import {
  normalizePersianLocationText,
  toPersianDigits
} from "@/lib/savedFilters";

const MAP_STYLE_URL = "/styles/bright-dark-style.json";
const COVERAGE_SOURCE_ID = "agency-coverage-zones-source";
const COVERAGE_FILL_LAYER_ID = "agency-coverage-zones-fill";
const COVERAGE_LINE_LAYER_ID = "agency-coverage-zones-line";

/**
 * Geographic centroids & approximate coverage radii for all 22 Tehran municipal districts.
 */
const TEHRAN_MUNICIPAL_CENTERS: Record<
  number,
  { lat: number; lng: number; radiusMeters: number }
> = {
  1: { lat: 35.8065, lng: 51.4385, radiusMeters: 2600 },
  2: { lat: 35.7525, lng: 51.3665, radiusMeters: 2500 },
  3: { lat: 35.7685, lng: 51.4325, radiusMeters: 2000 },
  4: { lat: 35.7515, lng: 51.5055, radiusMeters: 2900 },
  5: { lat: 35.7525, lng: 51.3095, radiusMeters: 2600 },
  6: { lat: 35.7215, lng: 51.4045, radiusMeters: 1700 },
  7: { lat: 35.7245, lng: 51.4485, radiusMeters: 1650 },
  8: { lat: 35.7265, lng: 51.4885, radiusMeters: 1600 },
  9: { lat: 35.6915, lng: 51.3295, radiusMeters: 1650 },
  10: { lat: 35.6905, lng: 51.3705, radiusMeters: 1200 },
  11: { lat: 35.6845, lng: 51.3995, radiusMeters: 1350 },
  12: { lat: 35.6815, lng: 51.4285, radiusMeters: 1500 },
  13: { lat: 35.7065, lng: 51.4945, radiusMeters: 1750 },
  14: { lat: 35.6845, lng: 51.4715, radiusMeters: 1850 },
  15: { lat: 35.6435, lng: 51.4665, radiusMeters: 2400 },
  16: { lat: 35.6465, lng: 51.4125, radiusMeters: 1800 },
  17: { lat: 35.6575, lng: 51.3675, radiusMeters: 1300 },
  18: { lat: 35.6515, lng: 51.3185, radiusMeters: 2300 },
  19: { lat: 35.6225, lng: 51.3615, radiusMeters: 2050 },
  20: { lat: 35.5915, lng: 51.4345, radiusMeters: 2400 },
  21: { lat: 35.7025, lng: 51.2365, radiusMeters: 2900 },
  22: { lat: 35.7475, lng: 51.2135, radiusMeters: 3100 }
};

function createCirclePolygon(
  lng: number,
  lat: number,
  radiusMeters: number,
  points = 40
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const distanceKm = Math.max(150, radiusMeters) / 1000;
  const dx = distanceKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const dy = distanceKm / 110.574;
  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    coords.push([lng + dx * Math.cos(theta), lat + dy * Math.sin(theta)]);
  }
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [coords] }
  };
}

function parseMunicipalDistrictLabel(entry: string): number | null {
  const norm = normalizePersianLocationText(entry);
  const m = norm.match(/^منطقه\s*(\d{1,2})(?:\s*تهران)?$/);
  if (!m) return null;
  const num = Number(m[1]);
  return Number.isInteger(num) && num >= 1 && num <= 22 ? num : null;
}

function buildDistrictChipLabel(num: number): string {
  return `منطقه ${toPersianDigits(num)}`;
}

interface CoverageMapPanelProps {
  province: string;
  city: string;
  isTehranCity: boolean;
  selected: string[];
  onToggleEntry: (entry: string) => void;
  onAddEntry: (entry: string) => void;
}

function CoverageMapPanel({
  province,
  city,
  isTehranCity,
  selected,
  onToggleEntry,
  onAddEntry
}: CoverageMapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<number, { marker: maplibregl.Marker; el: HTMLButtonElement }>>(
    new Map()
  );
  const mapLoadedRef = useRef(false);
  const selectedRef = useRef(selected);
  const onToggleRef = useRef(onToggleEntry);
  const onAddRef = useRef(onAddEntry);

  const [locating, setLocating] = useState(false);
  const [mapHint, setMapHint] = useState<{
    type: "info" | "ok" | "err";
    text: string;
    candidate?: string;
  } | null>(null);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    onToggleRef.current = onToggleEntry;
    onAddRef.current = onAddEntry;
  }, [onToggleEntry, onAddEntry]);

  const selectedMunicipalNumbers = useMemo(() => {
    const set = new Set<number>();
    if (!isTehranCity) return set;
    for (const item of selected) {
      const mun = parseMunicipalDistrictLabel(item);
      if (mun) set.add(mun);
    }
    return set;
  }, [selected, isTehranCity]);

  // Sync GeoJSON coverage circles and marker styles whenever selected changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(({ el }, distNum) => {
      const isActive = selectedMunicipalNumbers.has(distNum);
      if (isActive) {
        el.style.background = "linear-gradient(135deg, #a855f7, #7c3aed)";
        el.style.borderColor = "#f5d0fe";
        el.style.color = "#ffffff";
        el.style.boxShadow = "0 0 0 4px rgba(168,85,247,0.32), 0 8px 18px rgba(0,0,0,0.45)";
        el.style.transform = "scale(1.12)";
      } else {
        el.style.background = "rgba(15, 23, 42, 0.92)";
        el.style.borderColor = "rgba(148, 163, 184, 0.55)";
        el.style.color = "#e2e8f0";
        el.style.boxShadow = "0 4px 12px rgba(0,0,0,0.4)";
        el.style.transform = "scale(1)";
      }
    });

    if (!mapLoadedRef.current || !isTehranCity) return;

    const features: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
    selectedMunicipalNumbers.forEach((num) => {
      const center = TEHRAN_MUNICIPAL_CENTERS[num];
      if (center) {
        features.push(createCirclePolygon(center.lng, center.lat, center.radiusMeters));
      }
    });

    const collection: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
      type: "FeatureCollection",
      features
    };

    const src = map.getSource(COVERAGE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(collection);
    }
  }, [selectedMunicipalNumbers, isTehranCity]);

  useEffect(() => {
    if (!containerRef.current) return;
    mapLoadedRef.current = false;
    const markersMap = markersRef.current;

    let styleUrl = MAP_STYLE_URL;
    if (typeof window !== "undefined") {
      const origin = window.location.origin;
      const workerUrl = `${origin}/maplibre-gl-worker.js`;
      if (styleUrl.startsWith("/")) styleUrl = `${origin}${styleUrl}`;
      try {
        maplibregl.setWorkerUrl(workerUrl);
      } catch {}
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (maplibregl as any).workerUrl = workerUrl;
      } catch {}
      try {
        if (maplibregl.getRTLTextPluginStatus() === "unavailable") {
          maplibregl.setRTLTextPlugin(`${origin}/mapbox-gl-rtl-text.min.js`, true);
        }
      } catch {}
    }

    const cityCenter = getCityCenter(province || "تهران", city || "تهران");
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center: isTehranCity ? [51.395, 35.715] : [cityCenter.lng, cityCenter.lat],
      zoom: isTehranCity ? 10.6 : 12.2,
      pitch: 0,
      bearing: 0,
      maxPitch: 0,
      dragRotate: false,
      touchPitch: false,
      attributionControl: false
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");

    map.on("load", () => {
      mapLoadedRef.current = true;
      if (isTehranCity) {
        const initialFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
        for (const item of selectedRef.current) {
          const mun = parseMunicipalDistrictLabel(item);
          if (mun && TEHRAN_MUNICIPAL_CENTERS[mun]) {
            const c = TEHRAN_MUNICIPAL_CENTERS[mun];
            initialFeatures.push(createCirclePolygon(c.lng, c.lat, c.radiusMeters));
          }
        }
        map.addSource(COVERAGE_SOURCE_ID, {
          type: "geojson",
          data: { type: "FeatureCollection", features: initialFeatures }
        });
        map.addLayer({
          id: COVERAGE_FILL_LAYER_ID,
          type: "fill",
          source: COVERAGE_SOURCE_ID,
          paint: {
            "fill-color": "#a855f7",
            "fill-opacity": 0.22
          }
        });
        map.addLayer({
          id: COVERAGE_LINE_LAYER_ID,
          type: "line",
          source: COVERAGE_SOURCE_ID,
          paint: {
            "line-color": "#c084fc",
            "line-width": 2,
            "line-dasharray": [3, 2]
          }
        });
      }
    });

    // Place all 22 Tehran municipal district buttons using safe DOM APIs (no innerHTML)
    if (isTehranCity) {
      for (const dist of TEHRAN_DISTRICTS_DATA) {
        const center = TEHRAN_MUNICIPAL_CENTERS[dist.number];
        if (!center) continue;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = `${dist.title} — کلیک برای افزودن/حذف`;
        btn.setAttribute("aria-label", `انتخاب ${dist.label} تهران`);
        btn.textContent = `م${toPersianDigits(dist.number)}`;
        btn.style.cssText =
          "width:34px;height:34px;border-radius:9999px;border:2px solid rgba(148,163,184,0.55);background:rgba(15,23,42,0.92);color:#e2e8f0;font-size:11px;font-weight:900;cursor:pointer;transition:transform 0.15s ease,box-shadow 0.15s ease,background 0.15s ease;display:flex;align-items:center;justify-content:center;font-family:inherit;box-shadow:0 4px 12px rgba(0,0,0,0.4);";

        const isSelectedNow = selectedRef.current.some(
          (item) => parseMunicipalDistrictLabel(item) === dist.number
        );
        if (isSelectedNow) {
          btn.style.background = "linear-gradient(135deg, #a855f7, #7c3aed)";
          btn.style.borderColor = "#f5d0fe";
          btn.style.color = "#ffffff";
          btn.style.boxShadow =
            "0 0 0 4px rgba(168,85,247,0.32), 0 8px 18px rgba(0,0,0,0.45)";
          btn.style.transform = "scale(1.12)";
        }

        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const label = buildDistrictChipLabel(dist.number);
          onToggleRef.current(label);
          setMapHint({
            type: "ok",
            text: `${dist.title} به‌روزرسانی شد.`
          });
        });

        const marker = new maplibregl.Marker({ element: btn, anchor: "center" })
          .setLngLat([center.lng, center.lat])
          .addTo(map);
        markersMap.set(dist.number, { marker, el: btn });
      }
    }

    // Clicking empty map areas detects the neighborhood name via reverse geocoding
    map.on("click", async (e) => {
      const lat = Number(e.lngLat.lat.toFixed(6));
      const lng = Number(e.lngLat.lng.toFixed(6));
      setLocating(true);
      setMapHint({ type: "info", text: "در حال تشخیص محله نقطه انتخاب‌شده..." });
      try {
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          mode: "approximate",
          city: city || "تهران"
        });
        const res = await fetch(`/api/geocode/reverse?${params.toString()}`);
        const data = await res.json().catch(() => null);
        const rawAddr = typeof data?.address === "string" ? data.address : "";
        // Strip wrapper "محدوده تقریبی ... (شعاع ...)" to extract clean neighborhood token
        const cleaned = rawAddr
          .replace(/^محدوده\s*تقریبی\s*/g, "")
          .replace(/\(شعاع[^)]*\)/g, "")
          .trim();
        const parts = cleaned
          .split(/[،,]/)
          .map((p: string) => p.trim())
          .filter(Boolean);
        const detected =
          parts.find(
            (p: string) =>
              normalizePersianLocationText(p) !==
              normalizePersianLocationText(city || "تهران")
          ) || parts[0];

        if (detected && detected.length >= 2) {
          setMapHint({
            type: "info",
            text: `محله شناسایی‌شده روی نقشه: «${detected}»`,
            candidate: detected
          });
        } else {
          setMapHint({
            type: "err",
            text: "محله مشخصی برای این نقطه شناسایی نشد. از دکمه‌های م۱ تا م۲۲ یا لیست مناطق استفاده کنید."
          });
        }
      } catch {
        setMapHint({
          type: "err",
          text: "ارتباط با سرویس تشخیص محله برقرار نشد. از لیست مناطق انتخاب کنید."
        });
      } finally {
        setLocating(false);
      }
    });

    mapRef.current = map;

    return () => {
      mapLoadedRef.current = false;
      markersMap.forEach(({ marker }) => marker.remove());
      markersMap.clear();
      map.remove();
      mapRef.current = null;
    };
  }, [province, city, isTehranCity]);

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] text-slate-400 leading-relaxed">
        {isTehranCity
          ? "روی دایره‌های منطقه (م۱ تا م۲۲) کلیک کنید تا کل آن منطقه به پوشش دپارتمان اضافه یا حذف شود؛ همچنین می‌توانید روی هر نقطه دیگری از نقشه بزنید تا نام محله تشخیص داده شود."
          : `روی هر نقطه از نقشه ${city} کلیک کنید تا نام محله شناسایی و به مناطق تحت پوشش اضافه شود.`}
      </p>

      <div className="relative w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-purple-500/30 bg-slate-950 shadow-inner">
        <div ref={containerRef} className="w-full h-full" />

        <div className="absolute top-3 right-3 z-10 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/90 border border-slate-700/80 text-[11px] font-bold text-slate-200 backdrop-blur-md shadow-md">
          <MapIcon className="w-3.5 h-3.5 text-purple-400" />
          <span>
            {isTehranCity
              ? `${toPersianDigits(selectedMunicipalNumbers.size)} منطقه روی نقشه انتخاب شده`
              : `نقشه تعاملی ${city}`}
          </span>
        </div>

        {locating && (
          <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/95 border border-purple-500/40 text-purple-300 text-[11px] font-bold shadow-lg">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>در حال تشخیص محله...</span>
          </div>
        )}
      </div>

      {mapHint && (
        <div
          className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2 ${
            mapHint.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : mapHint.type === "err"
              ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
              : "bg-purple-500/10 border-purple-500/30 text-purple-200"
          }`}
        >
          <span>{mapHint.text}</span>
          {mapHint.candidate && (
            <button
              type="button"
              onClick={() => {
                onAddRef.current(mapHint.candidate!);
                setMapHint({
                  type: "ok",
                  text: `محله «${mapHint.candidate}» به مناطق تحت پوشش اضافه شد.`
                });
              }}
              className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black cursor-pointer flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>افزودن «{mapHint.candidate}»</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface AgencyCoveragePickerProps {
  province?: string | null;
  city?: string | null;
  value: string[];
  onChange: (next: string[]) => void;
}

export default function AgencyCoveragePicker({
  province,
  city,
  value,
  onChange
}: AgencyCoveragePickerProps) {
  const activeProvince = (province || "تهران").trim();
  const activeCity = (city || "تهران").trim();
  const isTehranCity =
    normalizePersianLocationText(activeProvince) === normalizePersianLocationText("تهران") &&
    normalizePersianLocationText(activeCity) === normalizePersianLocationText("تهران");

  const [mode, setMode] = useState<"list" | "map">("list");
  const [selectedDistrictNum, setSelectedDistrictNum] = useState<number | "all">("all");
  const [searchTerm, setSearchTerm] = useState("");

  const addEntry = (entry: string) => {
    const clean = entry.trim();
    if (!clean) return;
    const key = normalizePersianLocationText(clean);
    if (value.some((v) => normalizePersianLocationText(v) === key)) return;
    onChange([...value, clean]);
  };

  const removeEntry = (entry: string) => {
    const key = normalizePersianLocationText(entry);
    onChange(value.filter((v) => normalizePersianLocationText(v) !== key));
  };

  const toggleEntry = (entry: string) => {
    const clean = entry.trim();
    if (!clean) return;
    const key = normalizePersianLocationText(clean);
    const exists = value.some((v) => normalizePersianLocationText(v) === key);
    if (exists) {
      onChange(value.filter((v) => normalizePersianLocationText(v) !== key));
    } else {
      onChange([...value, clean]);
    }
  };

  const isSelected = (entry: string) => {
    const key = normalizePersianLocationText(entry);
    return value.some((v) => normalizePersianLocationText(v) === key);
  };

  const allEntries = useMemo(() => {
    if (isTehranCity) {
      const seen = new Set<string>();
      const out: Array<{ name: string; districtNumber: number }> = [];
      for (const item of ALL_TEHRAN_NEIGHBORHOODS) {
        const key = normalizePersianLocationText(item.name);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    }

    const curated = MAJOR_CITY_NEIGHBORHOODS[activeCity] || [];
    return curated.map((name) => ({ name, districtNumber: 0 }));
  }, [isTehranCity, activeCity]);

  const filteredEntries = useMemo(() => {
    let pool = allEntries;
    if (isTehranCity && selectedDistrictNum !== "all") {
      pool = pool.filter((item) => item.districtNumber === selectedDistrictNum);
    }

    const q = normalizePersianLocationText(searchTerm);
    if (!q) return pool;

    const hits = pool.filter((item) => normalizePersianLocationText(item.name).includes(q));
    if (hits.length === 0 && isTehranCity && selectedDistrictNum !== "all") {
      return allEntries.filter((item) => normalizePersianLocationText(item.name).includes(q));
    }
    return hits;
  }, [allEntries, isTehranCity, selectedDistrictNum, searchTerm]);

  const trimmedSearch = searchTerm.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedSearch) return true;
    const q = normalizePersianLocationText(trimmedSearch);
    return allEntries.some((e) => normalizePersianLocationText(e.name) === q);
  }, [trimmedSearch, allEntries]);

  const activeDistrictInfo =
    isTehranCity && selectedDistrictNum !== "all"
      ? TEHRAN_DISTRICTS_DATA.find((d) => d.number === selectedDistrictNum) ?? null
      : null;

  return (
    <div className="space-y-3 rounded-2xl bg-slate-950/60 border border-slate-800/90 p-3.5 sm:p-4">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-800/80">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-black text-white">
            <MapPin className="w-4 h-4 text-purple-400 shrink-0" />
            <span>مناطق و محله‌های تحت پوشش دپارتمان</span>
            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/35 text-purple-200 text-[10px] font-bold">
              {toPersianDigits(value.length)} انتخاب
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            {isTehranCity
              ? "دقیقاً مطابق ثبت آگهی: انتخاب از بین ۲۲ منطقه شهرداری و محله‌های تهران یا انتخاب مستقیم روی نقشه"
              : `انتخاب از لیست محله‌های ${activeCity} یا انتخاب مستقیم روی نقشه`}
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode("list")}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              mode === "list"
                ? "bg-purple-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>لیست مناطق و محله‌ها</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("map")}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              mode === "map"
                ? "bg-purple-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>انتخاب روی نقشه</span>
          </button>
        </div>
      </div>

      {/* Selected Coverage Chips */}
      {value.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-purple-500/[0.06] border border-purple-500/25">
          {value.map((entry) => {
            const munNum = parseMunicipalDistrictLabel(entry);
            return (
              <span
                key={entry}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  munNum
                    ? "bg-purple-600/30 border-purple-400/60 text-purple-100"
                    : "bg-slate-900 border-purple-500/35 text-purple-200"
                }`}
              >
                {munNum ? (
                  <Building2 className="w-3 h-3 text-purple-300 shrink-0" />
                ) : (
                  <MapPin className="w-3 h-3 text-purple-400 shrink-0" />
                )}
                <span>{munNum ? `کل ${entry}` : entry}</span>
                <button
                  type="button"
                  onClick={() => removeEntry(entry)}
                  aria-label={`حذف ${entry}`}
                  className="text-purple-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
          <button
            type="button"
            onClick={() => onChange([])}
            className="mr-auto inline-flex items-center gap-1 text-[10px] font-bold text-rose-300 hover:text-rose-200 px-1.5 py-0.5 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            <span>پاک کردن همه</span>
          </button>
        </div>
      ) : (
        <div className="p-2.5 rounded-xl bg-slate-900/70 border border-dashed border-slate-700 text-[11px] text-slate-400">
          هنوز منطقه یا محله‌ای انتخاب نشده است. از لیست زیر یا نقشه تعاملی انتخاب نمایید.
        </div>
      )}

      {/* Mode 1: Exact District & Neighborhood List (same data as Property Submission) */}
      {mode === "list" ? (
        <div className="space-y-3">
          {/* Tehran 22 Municipal District Quick Selector */}
          {isTehranCity && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-300">
                  انتخاب منطقه شهرداری تهران (۱ تا ۲۲):
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDistrictNum("all")}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                    selectedDistrictNum === "all"
                      ? "bg-purple-600/25 border-purple-400/50 text-purple-200"
                      : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  نمایش همه ۲۲ منطقه
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TEHRAN_DISTRICTS_DATA.map((dist) => {
                  const wholeLabel = buildDistrictChipLabel(dist.number);
                  const isWholeSelected = isSelected(wholeLabel);
                  const isBrowsing = selectedDistrictNum === dist.number;
                  return (
                    <button
                      key={dist.number}
                      type="button"
                      onClick={() => setSelectedDistrictNum(isBrowsing ? "all" : dist.number)}
                      title={dist.title}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                        isBrowsing
                          ? "bg-purple-600 border-purple-400 text-white shadow-sm"
                          : isWholeSelected
                          ? "bg-purple-500/25 border-purple-400/60 text-purple-200"
                          : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                      }`}
                    >
                      <span>م{toPersianDigits(dist.number)}</span>
                      {isWholeSelected && <Check className="w-3 h-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* 1-click toggle for whole municipal district */}
              {activeDistrictInfo && (
                <button
                  type="button"
                  onClick={() => toggleEntry(buildDistrictChipLabel(activeDistrictInfo.number))}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isSelected(buildDistrictChipLabel(activeDistrictInfo.number))
                      ? "bg-purple-600 border-purple-400 text-white shadow-sm"
                      : "bg-purple-500/10 border-purple-500/35 text-purple-200 hover:bg-purple-500/20"
                  }`}
                >
                  <span>
                    پوشش کامل {activeDistrictInfo.title} (همه{" "}
                    {toPersianDigits(activeDistrictInfo.neighborhoods.length)} محله)
                  </span>
                  {isSelected(buildDistrictChipLabel(activeDistrictInfo.number)) ? (
                    <span className="inline-flex items-center gap-1 text-[10px]">
                      <Check className="w-3.5 h-3.5" />
                      انتخاب‌شده
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px]">
                      <Plus className="w-3.5 h-3.5" />
                      افزودن کل منطقه
                    </span>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Search box */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isTehranCity
                  ? "جستجو در تمام محله‌های ۲۲ منطقه تهران... (سعادت‌آباد، پونک، سازمان برنامه...)"
                  : `جستجو یا افزودن محله دلخواه در ${activeCity}...`
              }
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pr-9 pl-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute left-2.5 text-slate-400 hover:text-white cursor-pointer"
                aria-label="پاک کردن جستجو"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Custom neighborhood entry */}
          {trimmedSearch.length >= 2 && !hasExactMatch && (
            <button
              type="button"
              onClick={() => {
                addEntry(trimmedSearch);
                setSearchTerm("");
              }}
              className="w-full px-3 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 text-purple-200 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="truncate">افزودن محله دلخواه «{trimmedSearch}»</span>
              <Plus className="w-4 h-4 shrink-0" />
            </button>
          )}

          {/* Neighborhood pills grid */}
          <div className="max-h-56 overflow-y-auto pl-1">
            {filteredEntries.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {filteredEntries.map((item) => {
                  const selected = isSelected(item.name);
                  return (
                    <button
                      key={`${item.districtNumber}-${item.name}`}
                      type="button"
                      onClick={() => toggleEntry(item.name)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                        selected
                          ? "bg-purple-600 border-purple-400 text-white font-bold shadow-sm"
                          : "bg-slate-900/90 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 shrink-0" />}
                      <span>{item.name}</span>
                      {isTehranCity && selectedDistrictNum === "all" && (
                        <span
                          className={`text-[9px] px-1 rounded ${
                            selected
                              ? "bg-purple-800/70 text-purple-100"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          م{toPersianDigits(item.districtNumber)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-5 text-center text-xs text-slate-400">
                محله‌ای با عنوان «{trimmedSearch}» یافت نشد.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Mode 2: Interactive Map Selection */
        <CoverageMapPanel
          province={activeProvince}
          city={activeCity}
          isTehranCity={isTehranCity}
          selected={value}
          onToggleEntry={toggleEntry}
          onAddEntry={addEntry}
        />
      )}
    </div>
  );
}
