"use client";

import React, { useMemo } from "react";
import { MapPin, Compass } from "lucide-react";
import { IRAN_PROVINCES, getCitiesByProvince } from "@/data/iranLocations";

interface ProvinceCitySelectProps {
  province: string;
  city: string;
  onChange: (province: string, city: string) => void;
  compact?: boolean;
  showLabels?: boolean;
  accent?: "amber" | "emerald";
  required?: boolean;
}

export default function ProvinceCitySelect({
  province,
  city,
  onChange,
  compact = false,
  showLabels = true,
  accent = "amber",
  required = false
}: ProvinceCitySelectProps) {
  const cities = useMemo(() => {
    if (!province) return [];
    return getCitiesByProvince(province);
  }, [province]);

  const focusClass =
    accent === "emerald" ? "focus:border-emerald-500" : "focus:border-amber-500";
  const padClass = compact ? "px-3 py-2 text-xs rounded-xl" : "px-3.5 py-2.5 text-xs sm:text-sm rounded-2xl";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {/* Province Dropdown */}
      <div>
        {showLabels && (
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
            <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              استان {required && <span className="text-rose-400">*</span>}
            </span>
          </label>
        )}
        <select
          required={required}
          value={province}
          onChange={(e) => {
            const nextProv = e.target.value;
            if (!nextProv) {
              onChange("", "");
              return;
            }
            const nextCities = getCitiesByProvince(nextProv);
            onChange(nextProv, nextCities[0] || "");
          }}
          className={`w-full bg-slate-950/80 border border-slate-800 ${padClass} text-white font-bold focus:outline-none ${focusClass} transition-colors`}
        >
          <option value="">-- انتخاب استان --</option>
          {IRAN_PROVINCES.map((p) => (
            <option key={p.name} value={p.name}>
              استان {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* City / County Dropdown */}
      <div>
        {showLabels && (
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              شهر / شهرستان {required && <span className="text-rose-400">*</span>}
            </span>
          </label>
        )}
        <select
          required={required}
          disabled={!province}
          value={city}
          onChange={(e) => onChange(province, e.target.value)}
          className={`w-full bg-slate-950/80 border border-slate-800 ${padClass} text-white font-bold focus:outline-none ${focusClass} transition-colors disabled:opacity-50`}
        >
          <option value="">
            {province ? "-- انتخاب شهر / شهرستان --" : "ابتدا استان را انتخاب کنید"}
          </option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
