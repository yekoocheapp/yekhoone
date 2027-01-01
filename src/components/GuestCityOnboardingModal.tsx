"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  Search,
  Navigation,
  Sparkles,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  Globe,
  X
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import ProvinceCitySelect from "@/components/ProvinceCitySelect";
import {
  DEFAULT_CITY,
  DEFAULT_PROVINCE,
  POPULAR_IRAN_CITIES,
  searchIranCities
} from "@/data/iranLocations";

interface PassiveDetectResult {
  detected: boolean;
  vpnOrAbroadDetected: boolean;
  detectedCountry?: string;
  confidence: number;
  suggestion: { province: string; city: string } | null;
}

export default function GuestCityOnboardingModal({
  onCityConfirmed
}: {
  onCityConfirmed?: (province: string, city: string) => void;
}) {
  const {
    currentRole,
    baseUser,
    hasExplicitLocation,
    locationReady,
    updateActiveLocation
  } = useUser();

  const [dismissed, setDismissed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [manualProvince, setManualProvince] = useState("");
  const [manualCity, setManualCity] = useState("");

  // Tier 4 Passive Server IP/VPN Signal
  const [ipLookupDone, setIpLookupDone] = useState(false);
  const [ipSignal, setIpSignal] = useState<PassiveDetectResult | null>(null);

  // Tier 3 Active Browser GPS + Haversine/Nominatim Fusion
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const shouldShow =
    locationReady &&
    !dismissed &&
    !hasExplicitLocation &&
    (!baseUser || currentRole === "guest");

  const detectingIp = shouldShow && !ipLookupDone;

  // Run passive server IP + VPN detection once when modal opens
  useEffect(() => {
    if (!shouldShow || ipLookupDone) return;
    let active = true;
    fetch("/api/location/detect")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.success) {
          setIpSignal({
            detected: Boolean(data.detected),
            vpnOrAbroadDetected: Boolean(data.vpnOrAbroadDetected),
            detectedCountry: data.detectedCountry,
            confidence: Number(data.confidence) || 0,
            suggestion: data.suggestion || null
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIpLookupDone(true);
      });
    return () => {
      active = false;
    };
  }, [shouldShow, ipLookupDone]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchIranCities(searchQuery, 12);
  }, [searchQuery]);

  if (!shouldShow) return null;

  const handleChooseCity = async (
    province: string,
    city: string,
    source: "guest_explicit" | "gps" = "guest_explicit"
  ) => {
    await updateActiveLocation(province, city, source);
    setDismissed(true);
    onCityConfirmed?.(province, city);
  };

  const handleDetectGps = () => {
    setGpsError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("مرورگر شما از موقعیت‌یاب GPS پشتیبانی نمی‌کند. لطفاً شهر خود را انتخاب کنید.");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/location/detect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude
            })
          });
          const data = await res.json();
          if (res.ok && data?.success && data.province && data.city) {
            await handleChooseCity(data.province, data.city, "gps");
          } else {
            setGpsError(
              data?.error ||
                "امکان تشخیص دقیق شهر از GPS فراهم نشد؛ لطفاً شهر خود را از فهرست انتخاب کنید."
            );
          }
        } catch {
          setGpsError("خطا در پردازش موقعیت GPS. لطفاً شهر خود را دستی انتخاب کنید.");
        } finally {
          setGpsLoading(false);
        }
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("دسترسی موقعیت مکانی (GPS) در مرورگر رد شد. می‌توانید شهر خود را سریع جستجو یا انتخاب کنید.");
        } else {
          setGpsError("دریافت سیگنال GPS ناموفق بود. لطفاً شهر خود را از فهرست انتخاب کنید.");
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleDismissDefault = async () => {
    const fallbackProv = ipSignal?.suggestion?.province || DEFAULT_PROVINCE;
    const fallbackCity = ipSignal?.suggestion?.city || DEFAULT_CITY;
    await handleChooseCity(fallbackProv, fallbackCity, "guest_explicit");
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[130] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-amber-500/35 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-800 bg-gradient-to-l from-amber-500/10 via-slate-950/80 to-slate-950/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white">
                در کدام شهر ایران به دنبال ملک هستید؟
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                پوشش سراسری ۳۱ استان و تمام شهرستان‌ها — انتخاب شما ذخیره می‌شود و هر زمان قابل تغییر است.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismissDefault}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
            title="ادامه با شهر پیش‌فرض"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Smart Auto-Detection Strip: GPS (VPN-Immune) + Passive Network Suggestion */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* 1-Click VPN-Immune GPS Detection */}
              <button
                type="button"
                disabled={gpsLoading}
                onClick={handleDetectGps}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-l from-emerald-500/20 to-teal-500/15 hover:from-emerald-500/30 hover:to-teal-500/25 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-black transition-all cursor-pointer disabled:opacity-60"
              >
                {gpsLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>در حال تشخیص دقیق شهر با GPS...</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4 shrink-0" />
                    <span>تشخیص خودکار و دقیق شهر من (GPS)</span>
                  </>
                )}
              </button>

              {/* Passive GeoIP 1-Click Confirmation (Only if Iran IP matched) */}
              {detectingIp ? (
                <div className="px-4 py-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  <span>بررسی هوشمند شبکه...</span>
                </div>
              ) : ipSignal?.detected && ipSignal.suggestion ? (
                <button
                  type="button"
                  onClick={() =>
                    handleChooseCity(
                      ipSignal.suggestion!.province,
                      ipSignal.suggestion!.city,
                      "guest_explicit"
                    )
                  }
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-black transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    پیشنهاد شبکه: {ipSignal.suggestion.city} ({ipSignal.suggestion.province})
                  </span>
                </button>
              ) : null}
            </div>

            {ipSignal?.vpnOrAbroadDetected && (
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  اتصال شما از طریق VPN یا خارج از ایران ({ipSignal.detectedCountry}) تشخیص داده شد؛ برای تشخیص دقیق بدون اثر VPN از دکمه <strong>GPS</strong> بالا استفاده کنید یا شهر خود را انتخاب نمایید.
                </span>
              </div>
            )}

            {gpsError && (
              <div className="p-3 rounded-2xl bg-rose-950/50 border border-rose-500/35 text-[11px] text-rose-300 font-semibold">
                {gpsError}
              </div>
            )}
          </div>

          {/* Instant Live Search Across All 460+ Iranian Cities */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی سریع نام شهر، شهرستان یا استان (مثلاً: شیراز، رشت، کیش، بابل، پردیس)..."
                className="w-full pr-10 pl-9 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-semibold"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <div className="rounded-2xl bg-slate-950/90 border border-slate-800 overflow-hidden">
                <div className="p-2 max-h-52 overflow-y-auto yk-scroll-right">
                  <div dir="rtl" className="space-y-1">
                {searchResults.length === 0 ? (
                  <p className="text-center py-4 text-xs text-slate-500">
                    شهری با این نام یافت نشد.
                  </p>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={`${item.province}-${item.city}`}
                      type="button"
                      onClick={() => handleChooseCity(item.province, item.city, "guest_explicit")}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-amber-500/15 border border-transparent hover:border-amber-500/35 text-right transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="text-xs sm:text-sm font-black text-white group-hover:text-amber-300">
                          {item.city}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        استان {item.province}
                      </span>
                    </button>
                  ))
                )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 1-Tap Popular Iranian Cities */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
              <Globe className="w-3.5 h-3.5 text-amber-400" />
              <span>شهرهای پرتقاضا (انتخاب با یک کلیک):</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {POPULAR_IRAN_CITIES.map((item) => (
                <button
                  key={`${item.province}-${item.city}`}
                  type="button"
                  onClick={() => handleChooseCity(item.province, item.city, "guest_explicit")}
                  className="py-2.5 px-3 rounded-xl bg-slate-950/80 hover:bg-amber-500/15 border border-slate-800 hover:border-amber-500/50 text-xs font-bold text-slate-200 hover:text-amber-300 transition-all cursor-pointer text-center"
                >
                  {item.city}
                </button>
              ))}
            </div>
          </div>

          {/* Full 31-Province & All Counties Selector */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <div className="text-xs font-bold text-slate-300">
              یا انتخاب از بین تمامی ۳۱ استان و شهرستان‌های ایران:
            </div>
            <ProvinceCitySelect
              province={manualProvince}
              city={manualCity}
              onChange={(p, c) => {
                setManualProvince(p);
                setManualCity(c);
              }}
              compact={true}
            />
            {manualProvince && manualCity && (
              <button
                type="button"
                onClick={() => handleChooseCity(manualProvince, manualCity, "guest_explicit")}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  مشاهده آگهی‌های {manualCity} (استان {manualProvince})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
