"use client";

import React, { useMemo } from "react";
import { MapPin } from "lucide-react";
import ProvinceCitySelect from "@/components/ProvinceCitySelect";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import { MAJOR_CITY_NEIGHBORHOODS } from "@/data/iranLocations";

interface IranLocationSelectProps {
  province: string;
  city: string;
  district: string;
  onProvinceCityChange: (province: string, city: string) => void;
  onDistrictChange: (district: string) => void;
  accent?: "amber" | "emerald";
}

/**
 * Unified nationwide location selector:
 * 1) Province + City/County dropdowns (all 31 provinces of Iran)
 * 2) If city === "تهران" -> full 22-district Tehran neighborhood selector
 * 3) For any other city in Iran -> curated city neighborhoods + custom neighborhood input
 */
export default function IranLocationSelect({
  province,
  city,
  district,
  onProvinceCityChange,
  onDistrictChange,
  accent = "amber"
}: IranLocationSelectProps) {
  const isTehranCity = province === "تهران" && city === "تهران";
  const curatedNeighborhoods = useMemo(() => {
    return MAJOR_CITY_NEIGHBORHOODS[city] || [];
  }, [city]);

  const focusClass =
    accent === "emerald" ? "focus:border-emerald-500" : "focus:border-amber-500";

  return (
    <div className="space-y-4">
      <ProvinceCitySelect
        province={province}
        city={city}
        onChange={(nextProv, nextCity) => {
          onProvinceCityChange(nextProv, nextCity);
        }}
        accent={accent}
        required={true}
      />

      {isTehranCity ? (
        <TehranDistrictSelect
          value={district}
          onChange={(selectedNeighborhood) => onDistrictChange(selectedNeighborhood)}
        />
      ) : (
        <div className="space-y-2.5">
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              محله یا منطقه در {city || "شهر انتخابی"} <span className="text-rose-400">*</span>
            </span>
          </label>

          {curatedNeighborhoods.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {curatedNeighborhoods.map((nb) => {
                const active = district === nb;
                return (
                  <button
                    key={nb}
                    type="button"
                    onClick={() => onDistrictChange(nb)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-amber-500/20 border-amber-500 text-amber-300"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    {nb}
                  </button>
                );
              })}
            </div>
          )}

          <input
            type="text"
            required
            placeholder={
              curatedNeighborhoods.length > 0
                ? `انتخاب از بالا یا تایپ نام محله در ${city}...`
                : `نام محله، بلوار یا شهرک در ${city || "شهر"} را وارد کنید...`
            }
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none ${focusClass} font-semibold`}
          />
        </div>
      )}
    </div>
  );
}
