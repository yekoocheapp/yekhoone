"use client";

import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, MapPin, Compass, AlertCircle, CheckCircle2 } from "lucide-react";

export const TEHRAN_DISTRICT_CENTERS: Record<string, { lat: number; lng: number }> = {
  "سعادت‌آباد": { lat: 35.7876, lng: 51.3734 },
  "شهرک غرب": { lat: 35.7582, lng: 51.3756 },
  "پونک": { lat: 35.7641, lng: 51.3318 },
  "نیاوران": { lat: 35.8165, lng: 51.4694 },
  "فرمانیه": { lat: 35.8022, lng: 51.4622 },
  "زعفرانیه": { lat: 35.8065, lng: 51.4168 },
  "ولنجک": { lat: 35.8058, lng: 51.3991 },
  "قیطریه": { lat: 35.7924, lng: 51.4446 },
  "الهیه": { lat: 35.7942, lng: 51.4258 },
  "محمودیه": { lat: 35.7995, lng: 51.4152 },
  "دروس": { lat: 35.7748, lng: 51.4549 },
  "پاسداران": { lat: 35.7725, lng: 51.4664 },
  "یوسف‌آباد": { lat: 35.7322, lng: 51.4048 },
  "تهرانپارس": { lat: 35.7385, lng: 51.5295 },
  "جنت‌آباد": { lat: 35.7575, lng: 51.3042 },
  "ستارخان": { lat: 35.7161, lng: 51.3638 },
  "مرزداران": { lat: 35.7368, lng: 51.3471 },
  "ونک": { lat: 35.7574, lng: 51.4099 },
  "میرداماد": { lat: 35.7604, lng: 51.4342 },
  "جردن": { lat: 35.7695, lng: 51.4192 },
  "اندرزگو": { lat: 35.8005, lng: 51.4525 },
  "کامرانیه": { lat: 35.8048, lng: 51.4665 },
  "اقدسیه": { lat: 35.7988, lng: 51.4848 },
  "شهرآرا": { lat: 35.7215, lng: 51.3712 },
  "تهرانسر": { lat: 35.6968, lng: 51.2584 },
  "چیتگر": { lat: 35.7478, lng: 51.2095 }
};

/**
 * Generates a true geographic GeoJSON Polygon circle in real-world meters.
 * Because it uses geographic coordinates (not fixed screen pixels), its real-world
 * radius remains 100% constant when zooming in or out!
 */
function createGeoJsonCircle(
  lng: number,
  lat: number,
  radiusMeters: number,
  points = 64
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const distanceKm = Math.max(50, radiusMeters) / 1000;
  const distanceX = distanceKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const distanceY = distanceKm / 110.574;

  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    const x = distanceX * Math.cos(theta);
    const y = distanceY * Math.sin(theta);
    coords.push([lng + x, lat + y]);
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [coords]
        }
      }
    ]
  };
}

function formatRadiusLabel(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${km.toLocaleString("fa-IR", { maximumFractionDigits: 2 })} کیلومتر`;
  }
  return `${meters.toLocaleString("fa-IR")} متر`;
}

interface LocationMapPickerProps {
  lat: number;
  lng: number;
  visibility: "exact" | "approximate";
  radiusMeters?: number;
  onRadiusChange?: (meters: number) => void;
  onChange?: (coords: { lat: number; lng: number }) => void;
  readOnly?: boolean;
  heightClass?: string;
}

const MAP_STYLE_URL = "/styles/bright-dark-style.json";
const CIRCLE_SOURCE_ID = "approximate-radius-source";
const CIRCLE_FILL_LAYER_ID = "approximate-radius-fill";
const CIRCLE_OUTLINE_LAYER_ID = "approximate-radius-outline";

const RADIUS_PRESETS = [150, 300, 500, 1000];

export default function LocationMapPicker({
  lat,
  lng,
  visibility,
  radiusMeters = 300,
  onRadiusChange,
  onChange,
  readOnly = false,
  heightClass = "h-64 sm:h-72"
}: LocationMapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const mapLoadedRef = useRef<boolean>(false);

  const latRef = useRef(lat);
  const lngRef = useRef(lng);
  const radiusRef = useRef(radiusMeters);
  const visibilityRef = useRef(visibility);

  useEffect(() => {
    latRef.current = lat;
    lngRef.current = lng;
    radiusRef.current = radiusMeters;
    visibilityRef.current = visibility;
  }, [lat, lng, radiusMeters, visibility]);

  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const createMarkerElement = (mode: "exact" | "approximate") => {
    const el = document.createElement("div");
    if (mode === "approximate") {
      // Small center handle only (the true geodesic radius is drawn by MapLibre GeoJSON layer!)
      el.className = readOnly ? "pointer-events-none" : "cursor-grab active:cursor-grabbing";
      const dot = document.createElement("div");
      if (readOnly) {
        dot.style.cssText =
          "width:12px;height:12px;border-radius:9999px;background:#f59e0b;border:2px solid #020617;box-shadow:0 0 12px rgba(245,158,11,0.7);";
      } else {
        dot.title = "مرکز محدوده را بکشید";
        dot.style.cssText =
          "width:20px;height:20px;border-radius:9999px;background:#f59e0b;border:3px solid #020617;box-shadow:0 0 16px rgba(245,158,11,0.8);display:flex;align-items:center;justify-content:center;";
        const inner = document.createElement("div");
        inner.style.cssText = "width:6px;height:6px;border-radius:9999px;background:#020617;";
        dot.appendChild(inner);
      }
      el.appendChild(dot);
    } else {
      el.className = readOnly ? "cursor-default" : "cursor-grab active:cursor-grabbing";
      const col = document.createElement("div");
      col.style.cssText = "display:flex;flex-direction:column;align-items:center;";
      const head = document.createElement("div");
      head.style.cssText =
        "width:34px;height:34px;border-radius:9999px;background:#f59e0b;border:3px solid #020617;box-shadow:0 8px 20px rgba(245,158,11,0.45);display:flex;align-items:center;justify-content:center;";
      const core = document.createElement("div");
      core.style.cssText = "width:10px;height:10px;border-radius:9999px;background:#020617;";
      head.appendChild(core);
      const stem = document.createElement("div");
      stem.style.cssText =
        "width:3px;height:10px;background:#f59e0b;margin-top:-2px;border-radius:2px;";
      col.appendChild(head);
      col.appendChild(stem);
      el.appendChild(col);
    }
    return el;
  };

  const syncGeodesicCircle = (map: maplibregl.Map, cLng: number, cLat: number, rMeters: number, mode: "exact" | "approximate") => {
    if (!mapLoadedRef.current) return;
    const emptyCollection: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
      type: "FeatureCollection",
      features: []
    };
    const data = mode === "approximate" ? createGeoJsonCircle(cLng, cLat, rMeters) : emptyCollection;
    const existingSource = map.getSource(CIRCLE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;

    if (existingSource) {
      existingSource.setData(data);
    } else {
      map.addSource(CIRCLE_SOURCE_ID, {
        type: "geojson",
        data
      });
      map.addLayer({
        id: CIRCLE_FILL_LAYER_ID,
        type: "fill",
        source: CIRCLE_SOURCE_ID,
        paint: {
          "fill-color": "#f59e0b",
          "fill-opacity": 0.2
        }
      });
      map.addLayer({
        id: CIRCLE_OUTLINE_LAYER_ID,
        type: "line",
        source: CIRCLE_SOURCE_ID,
        paint: {
          "line-color": "#fbbf24",
          "line-width": 2.5,
          "line-dasharray": [3, 2]
        }
      });
    }
  };

  // Initialize MapLibre map
  useEffect(() => {
    if (!containerRef.current) return;
    mapLoadedRef.current = false;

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

    const initialZoom =
      visibility === "approximate"
        ? radiusMeters >= 1000
          ? 13
          : radiusMeters >= 500
          ? 13.8
          : 14.5
        : 15.5;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center: [lng, lat],
      zoom: initialZoom,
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
      syncGeodesicCircle(map, latLngSafe(lngRef.current, 51.37), latLngSafe(latRef.current, 35.79), radiusRef.current, visibilityRef.current);
    });

    const marker = new maplibregl.Marker({
      element: createMarkerElement(visibility),
      anchor: visibility === "approximate" ? "center" : "bottom",
      draggable: !readOnly
    })
      .setLngLat([lng, lat])
      .addTo(map);

    if (!readOnly && onChange) {
      marker.on("drag", () => {
        const pos = marker.getLngLat();
        syncGeodesicCircle(map, pos.lng, pos.lat, radiusRef.current, visibilityRef.current);
      });

      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        const nextLat = Number(pos.lat.toFixed(6));
        const nextLng = Number(pos.lng.toFixed(6));
        syncGeodesicCircle(map, nextLng, nextLat, radiusRef.current, visibilityRef.current);
        onChange({ lat: nextLat, lng: nextLng });
      });

      map.on("click", (e) => {
        const clicked = e.lngLat;
        const nextLat = Number(clicked.lat.toFixed(6));
        const nextLng = Number(clicked.lng.toFixed(6));
        marker.setLngLat([nextLng, nextLat]);
        syncGeodesicCircle(map, nextLng, nextLat, radiusRef.current, visibilityRef.current);
        onChange({ lat: nextLat, lng: nextLng });
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      mapLoadedRef.current = false;
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Re-init only when readOnly or visibility mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, visibility]);

  // Live update geodesic circle when radiusMeters changes (without resetting map zoom/pan!)
  useEffect(() => {
    if (!mapRef.current) return;
    syncGeodesicCircle(mapRef.current, lng, lat, radiusMeters, visibility);
  }, [radiusMeters, lat, lng, visibility]);

  // Smoothly sync marker & camera when lat/lng updates externally (e.g. district change or GPS)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    const currentPos = markerRef.current.getLngLat();
    const dist = Math.hypot(currentPos.lat - lat, currentPos.lng - lng);
    if (dist > 0.00005) {
      markerRef.current.setLngLat([lng, lat]);
      syncGeodesicCircle(mapRef.current, lng, lat, radiusMeters, visibility);
      mapRef.current.flyTo({
        center: [lng, lat],
        duration: 700
      });
    }
  }, [lat, lng, radiusMeters, visibility]);

  const handleUseCurrentGps = () => {
    if (!onChange) return;
    setGpsFeedback(null);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsFeedback({
        type: "error",
        text: "مرورگر شما از دریافت موقعیت مکانی (GPS) پشتیبانی نمی‌کند."
      });
      return;
    }

    if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setGpsFeedback({
        type: "error",
        text: "دریافت موقعیت GPS نیازمند اتصال امن HTTPS است."
      });
      return;
    }

    setLocatingGps(true);

    const onSuccess = (pos: GeolocationPosition) => {
      const nextLat = Number(pos.coords.latitude.toFixed(6));
      const nextLng = Number(pos.coords.longitude.toFixed(6));
      const acc = Math.round(pos.coords.accuracy || 0);
      onChange({ lat: nextLat, lng: nextLng });
      if (mapRef.current && markerRef.current) {
        markerRef.current.setLngLat([nextLng, nextLat]);
        syncGeodesicCircle(mapRef.current, nextLng, nextLat, radiusRef.current, visibilityRef.current);
        mapRef.current.flyTo({
          center: [nextLng, nextLat],
          zoom: visibilityRef.current === "exact" ? 16 : 14.5,
          duration: 800
        });
      }
      setLocatingGps(false);
      setGpsFeedback({
        type: "success",
        text: acc > 0 ? `موقعیت مکانی شما با دقت حدود ${acc.toLocaleString("fa-IR")} متر ثبت شد.` : "موقعیت مکانی شما با موفقیت ثبت شد."
      });
    };

    const onFinalError = (err: GeolocationPositionError) => {
      setLocatingGps(false);
      if (err.code === err.PERMISSION_DENIED) {
        setGpsFeedback({
          type: "error",
          text: "دسترسی به موقعیت مکانی مسدود شده است. لطفاً از تنظیمات مرورگر اجازه دسترسی (Allow Location) را فعال کنید."
        });
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        setGpsFeedback({
          type: "error",
          text: "سرویس مکان‌یاب دستگاه در دسترس نیست. لطفاً GPS یا سرویس Location سیستم را روشن کنید یا روی نقشه کلیک نمایید."
        });
      } else {
        setGpsFeedback({
          type: "error",
          text: "زمان دریافت موقعیت GPS به پایان رسید. لطفاً مجدداً تلاش کنید یا نقطه را دستی روی نقشه انتخاب نمایید."
        });
      }
    };

    // First try high accuracy (mobile GPS), then smoothly fall back to standard network location (Windows/desktop)
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (firstErr) => {
        if (firstErr.code === firstErr.PERMISSION_DENIED) {
          onFinalError(firstErr);
          return;
        }
        navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000
        });
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-3">
      {/* Editable Radius Control for Approximate Mode */}
      {visibility === "approximate" && !readOnly && onRadiusChange && (
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-amber-500/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-amber-400" />
              <span>تنظیم شعاع محدوده تقریبی (ثابت روی نقشه):</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-black">
              شعاع {formatRadiusLabel(radiusMeters)}
            </span>
          </div>

          <input
            type="range"
            min={100}
            max={2000}
            step={50}
            value={radiusMeters}
            onChange={(e) => onRadiusChange(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {RADIUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onRadiusChange(preset)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                    radiusMeters === preset
                      ? "bg-amber-500 text-slate-950 border-amber-400"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700"
                  }`}
                >
                  {formatRadiusLabel(preset)}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-slate-400">
              اندازه واقعی روی زمین با زوم تغییر نمی‌کند
            </span>
          </div>
        </div>
      )}

      {/* Map Viewport */}
      <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-700/80 bg-slate-950 shadow-inner`}>
        <div ref={containerRef} className="w-full h-full" />

        {/* Top-Right Status Pill */}
        <div className="absolute top-3 right-3 z-10 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/90 border border-slate-700/80 text-[11px] font-bold text-slate-200 backdrop-blur-md shadow-md">
          {visibility === "approximate" ? (
            <>
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              <span>محدوده تقریبی به شعاع {formatRadiusLabel(radiusMeters)}</span>
            </>
          ) : (
            <>
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>{readOnly ? "موقعیت دقیق ملک" : "روی نقشه کلیک کنید یا پین را جابه‌جا نمایید"}</span>
            </>
          )}
        </div>

        {/* GPS Button in editable mode */}
        {!readOnly && onChange && (
          <button
            type="button"
            onClick={handleUseCurrentGps}
            disabled={locatingGps}
            className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/95 hover:bg-slate-900 border border-amber-500/50 text-amber-300 text-[11px] font-bold shadow-lg backdrop-blur-md transition-all disabled:opacity-50"
          >
            <Crosshair className={`w-3.5 h-3.5 ${locatingGps ? "animate-spin" : ""}`} />
            <span>{locatingGps ? "در حال یافتن مکان..." : "موقعیت فعلی من (GPS)"}</span>
          </button>
        )}
      </div>

      {/* GPS Feedback Message */}
      {gpsFeedback && (
        <div
          className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-2 ${
            gpsFeedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          {gpsFeedback.type === "success" ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{gpsFeedback.text}</span>
        </div>
      )}
    </div>
  );
}

function latLngSafe(val: number, fallback: number): number {
  return Number.isFinite(val) ? val : fallback;
}
