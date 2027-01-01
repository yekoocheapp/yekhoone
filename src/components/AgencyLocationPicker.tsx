"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlertCircle, Building2, CheckCircle2, Loader2, MapPin, Store } from "lucide-react";
import { getCityCenter } from "@/data/iranLocations";
import type { AgencyOfficeType } from "@/lib/authValidation";

const LocationMapPicker = dynamic(() => import("./LocationMapPicker"), {
  ssr: false,
  loading: () => (
    <div className="h-60 sm:h-64 w-full rounded-2xl border border-slate-800 bg-slate-950 flex items-center justify-center gap-2 text-xs text-slate-400">
      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
      <span>در حال بارگذاری نقشه دقیق...</span>
    </div>
  )
});

interface AgencyLocationPickerProps {
  province: string;
  city: string;
  officeType: AgencyOfficeType;
  onOfficeTypeChange: (next: AgencyOfficeType) => void;
  coords: { lat: number; lng: number } | null;
  onCoordsChange: (coords: { lat: number; lng: number }) => void;
  address: string;
  onAddressChange: (val: string) => void;
  buildingUnit: string;
  onBuildingUnitChange: (val: string) => void;
  fieldErrors: Record<string, string>;
  onFieldBlur?: (field: string) => void;
  compact?: boolean;
}

export default function AgencyLocationPicker({
  province,
  city,
  officeType,
  onOfficeTypeChange,
  coords,
  onCoordsChange,
  address,
  onAddressChange,
  buildingUnit,
  onBuildingUnitChange,
  fieldErrors,
  onFieldBlur,
  compact = false
}: AgencyLocationPickerProps) {
  const [geocoding, setGeocoding] = useState(false);
  const [suggestedAddress, setSuggestedAddress] = useState<string | null>(null);
  const lastAutoAddressRef = useRef<string>("");
  const addressRef = useRef(address);
  const cityRef = useRef(city);
  const requestIdRef = useRef(0);

  useEffect(() => {
    addressRef.current = address;
  }, [address]);

  useEffect(() => {
    cityRef.current = city;
  }, [city]);

  const fallbackCenter = useMemo(
    () => getCityCenter(province || "تهران", city || "تهران"),
    [province, city]
  );

  const mapLat = coords?.lat ?? fallbackCenter.lat;
  const mapLng = coords?.lng ?? fallbackCenter.lng;

  const handleMapChange = async (next: {
    lat: number;
    lng: number;
    roadHint?: string;
    majorRoadHint?: string;
  }) => {
    onCoordsChange({ lat: next.lat, lng: next.lng });
    const reqId = ++requestIdRef.current;
    setGeocoding(true);
    try {
      const params = new URLSearchParams({
        lat: String(next.lat),
        lng: String(next.lng),
        mode: "exact",
        city: cityRef.current || "تهران"
      });
      if (next.roadHint) params.set("roadHint", next.roadHint);
      if (next.majorRoadHint) params.set("majorRoadHint", next.majorRoadHint);
      const res = await fetch(`/api/geocode/reverse?${params.toString()}`);
      const data = await res.json().catch(() => null);
      if (reqId !== requestIdRef.current) return;
      const resolved = typeof data?.address === "string" ? data.address.trim() : "";
      if (resolved) {
        const currentTrimmed = addressRef.current.trim();
        if (!currentTrimmed || currentTrimmed === lastAutoAddressRef.current) {
          onAddressChange(resolved);
          lastAutoAddressRef.current = resolved;
          setSuggestedAddress(null);
        } else if (currentTrimmed !== resolved) {
          setSuggestedAddress(resolved);
        }
      }
    } catch {
      // Keep manual address input intact if reverse-geocoding fails
    } finally {
      if (reqId === requestIdRef.current) {
        setGeocoding(false);
      }
    }
  };

  const applySuggestedAddress = () => {
    if (!suggestedAddress) return;
    onAddressChange(suggestedAddress);
    lastAutoAddressRef.current = suggestedAddress;
    setSuggestedAddress(null);
  };

  const isDepartment = officeType === "office_department";

  return (
    <div
      className={`${
        compact ? "p-3 space-y-2.5" : "p-4 space-y-3.5"
      } rounded-2xl bg-purple-500/[0.04] border border-purple-500/25`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-purple-300">
          <MapPin className="w-4 h-4 text-purple-400 shrink-0" />
          <span>موقعیت دقیق دفتر املاک روی نقشه</span>
          <span className="text-red-400">*</span>
        </div>
        {coords ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>نقطه دقیق ثبت شد</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
            روی نقشه کلیک کنید
          </span>
        )}
      </div>

      {/* 1. Premises Type Selector: Street Shop vs Office Department */}
      <div className="space-y-1.5" data-field-error={fieldErrors.agencyOfficeType ? "true" : undefined}>
        <label className="block text-[11px] font-bold text-slate-300">
          نوع محل فعالیت املاک:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOfficeTypeChange("street_shop")}
            className={`p-2.5 rounded-xl border text-right transition-all flex items-start gap-2.5 cursor-pointer ${
              officeType === "street_shop"
                ? "bg-purple-500/20 border-purple-400 text-white ring-1 ring-purple-400/40"
                : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            <div
              className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                officeType === "street_shop"
                  ? "bg-purple-500 text-white"
                  : "bg-slate-900 text-slate-400"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs font-black ${
                  officeType === "street_shop" ? "text-purple-200" : "text-slate-300"
                }`}
              >
                مغازه / دفتر بر خیابان
              </div>
              <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                واحد تجاری همکف با تابلو و دسترسی مستقیم از خیابان
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOfficeTypeChange("office_department")}
            className={`p-2.5 rounded-xl border text-right transition-all flex items-start gap-2.5 cursor-pointer ${
              isDepartment
                ? "bg-purple-500/20 border-purple-400 text-white ring-1 ring-purple-400/40"
                : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            <div
              className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                isDepartment ? "bg-purple-500 text-white" : "bg-slate-900 text-slate-400"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-xs font-black ${
                  isDepartment ? "text-purple-200" : "text-slate-300"
                }`}
              >
                دپارتمان اداری / برج
              </div>
              <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                دفتر داخل ساختمان اداری، مجتمع یا برج (با طبقه و واحد)
              </div>
            </div>
          </button>
        </div>
        {fieldErrors.agencyOfficeType && (
          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 pt-0.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{fieldErrors.agencyOfficeType}</span>
          </p>
        )}
      </div>

      {/* 2. Interactive Exact Map Picker */}
      <div className="space-y-1.5" data-field-error={fieldErrors.agencyLocation ? "true" : undefined}>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          {isDepartment
            ? "دقیقاً روی ساختمان اداری یا برج محل دپارتمان خود کلیک کنید یا پین را بکشید (دکمه GPS نیز در دسترس است)."
            : "دقیقاً روی محل مغازه املاک در خیابان کلیک کنید یا پین را بکشید (دکمه GPS نیز در دسترس است)."}
        </p>

        <div
          className={`rounded-2xl p-0.5 transition-colors ${
            fieldErrors.agencyLocation
              ? "ring-2 ring-red-500/80"
              : coords
              ? "ring-1 ring-emerald-500/50"
              : ""
          }`}
        >
          <LocationMapPicker
            lat={mapLat}
            lng={mapLng}
            visibility="exact"
            onChange={handleMapChange}
            heightClass={compact ? "h-52 sm:h-56" : "h-60 sm:h-64"}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] px-1">
          {geocoding ? (
            <span className="text-amber-300 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>در حال استخراج آدرس از روی نقشه...</span>
            </span>
          ) : coords ? (
            <span className="text-emerald-300/90 font-mono" dir="ltr">
              {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            </span>
          ) : (
            <span className="text-slate-500">هنوز نقطه‌ای روی نقشه تایید نشده است.</span>
          )}

          {suggestedAddress && (
            <button
              type="button"
              onClick={applySuggestedAddress}
              className="text-amber-300 hover:text-amber-200 underline underline-offset-2 font-semibold cursor-pointer text-right"
            >
              جایگزینی با آدرس نقشه
            </button>
          )}
        </div>

        {fieldErrors.agencyLocation && (
          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{fieldErrors.agencyLocation}</span>
          </p>
        )}
      </div>

      {/* 3. Exact Street Address */}
      <div className="space-y-1" data-field-error={fieldErrors.agencyAddress ? "true" : undefined}>
        <label className="block text-[11px] font-bold text-slate-300">
          نشانی دقیق خیابان و کوچه <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          placeholder="مثال: تهران، سعادت‌آباد، بلوار فرهنگ، خیابان سرو غربی"
          value={address}
          onChange={(e) => {
            onAddressChange(e.target.value);
            setSuggestedAddress(null);
          }}
          onBlur={() => onFieldBlur?.("agencyAddress")}
          aria-invalid={Boolean(fieldErrors.agencyAddress)}
          className={`w-full bg-slate-950/80 border rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none font-medium transition-colors ${
            fieldErrors.agencyAddress
              ? "border-red-500 bg-red-950/15 focus:border-red-400"
              : "border-slate-800 focus:border-purple-500"
          }`}
        />
        {fieldErrors.agencyAddress && (
          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{fieldErrors.agencyAddress}</span>
          </p>
        )}
      </div>

      {/* 4. Building / Floor / Unit or Shop Plaque */}
      <div className="space-y-1" data-field-error={fieldErrors.agencyBuildingUnit ? "true" : undefined}>
        <label className="block text-[11px] font-bold text-slate-300">
          {isDepartment ? (
            <>
              نام ساختمان / برج، طبقه و شماره واحد <span className="text-red-400">*</span>
            </>
          ) : (
            "پلاک و نشانه دقیق مغازه (اختیاری)"
          )}
        </label>
        <input
          type="text"
          placeholder={
            isDepartment
              ? "مثال: برج نگین، طبقه ۴، واحد ۴۰۲"
              : "مثال: پلاک ۲۴، جنب بانک ملت"
          }
          value={buildingUnit}
          onChange={(e) => onBuildingUnitChange(e.target.value)}
          onBlur={() => onFieldBlur?.("agencyBuildingUnit")}
          aria-invalid={Boolean(fieldErrors.agencyBuildingUnit)}
          className={`w-full bg-slate-950/80 border rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none font-medium transition-colors ${
            fieldErrors.agencyBuildingUnit
              ? "border-red-500 bg-red-950/15 focus:border-red-400"
              : "border-slate-800 focus:border-purple-500"
          }`}
        />
        {fieldErrors.agencyBuildingUnit && (
          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{fieldErrors.agencyBuildingUnit}</span>
          </p>
        )}
      </div>
    </div>
  );
}
