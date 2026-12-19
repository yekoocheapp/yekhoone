"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  MapPin,
  Plus,
  Search,
  X
} from "lucide-react";
import { MAJOR_CITY_NEIGHBORHOODS } from "@/data/iranLocations";
import {
  ALL_TEHRAN_NEIGHBORHOODS,
  TEHRAN_DISTRICTS_DATA
} from "@/data/tehranDistricts";
import {
  matchesSingleNeighborhood,
  normalizePersianLocationText,
  toPersianDigits
} from "@/lib/savedFilters";

interface NeighborhoodFilterPickerProps {
  province: string;
  city: string;
  selectedDistricts: string[];
  selectedMunicipalDistrict: number | null;
  properties: Array<{ district: string }>;
  onChange: (next: { districts: string[]; municipalDistrict: number | null }) => void;
}

export default function NeighborhoodFilterPicker({
  province,
  city,
  selectedDistricts,
  selectedMunicipalDistrict,
  properties,
  onChange
}: NeighborhoodFilterPickerProps) {
  const isTehranCity =
    normalizePersianLocationText(province) === normalizePersianLocationText("تهران") &&
    normalizePersianLocationText(city) === normalizePersianLocationText("تهران");

  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [browseDistrict, setBrowseDistrict] = useState<number | "all">(
    selectedMunicipalDistrict ?? "all"
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input when opening
  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  // Sync browseDistrict when popover opens with an active municipal district
  const handleToggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setBrowseDistrict(selectedMunicipalDistrict ?? "all");
        setSearchTerm("");
      }
      return next;
    });
  };

  // Precompute live listing counts per district string from current city properties
  const liveDistrictNames = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const p of properties) {
      const d = (p.district || "").trim();
      if (!d) continue;
      const key = normalizePersianLocationText(d);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(d);
    }
    return out;
  }, [properties]);

  const countMatchesForNeighborhood = useCallback(
    (nbName: string): number => {
      let count = 0;
      for (const p of properties) {
        if (p.district && matchesSingleNeighborhood(p.district, nbName)) {
          count += 1;
        }
      }
      return count;
    },
    [properties]
  );

  const tehranDistrictCounts = useMemo(() => {
    if (!isTehranCity) return new Map<number, number>();
    const map = new Map<number, number>();
    for (const dist of TEHRAN_DISTRICTS_DATA) {
      let count = 0;
      const munRe = new RegExp(`منطقه\\s*${dist.number}(?!\\d)`);
      for (const p of properties) {
        const pd = p.district || "";
        if (!pd) continue;
        const normPd = normalizePersianLocationText(pd);
        if (
          munRe.test(normPd) ||
          dist.neighborhoods.some((nb) => matchesSingleNeighborhood(pd, nb))
        ) {
          count += 1;
        }
      }
      map.set(dist.number, count);
    }
    return map;
  }, [isTehranCity, properties]);

  // Build normalized candidate list
  const allNeighborhoodEntries = useMemo(() => {
    if (isTehranCity) {
      const seen = new Set<string>();
      const list: Array<{ name: string; districtNumber: number | null }> = [];
      for (const item of ALL_TEHRAN_NEIGHBORHOODS) {
        const key = normalizePersianLocationText(item.name);
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ name: item.name, districtNumber: item.districtNumber });
      }
      // Include any extra live listing neighborhoods not already in official Tehran list
      for (const liveName of liveDistrictNames) {
        const exists = list.some((entry) => matchesSingleNeighborhood(liveName, entry.name));
        if (!exists) {
          list.push({ name: liveName, districtNumber: null });
        }
      }
      return list;
    }

    const curated = MAJOR_CITY_NEIGHBORHOODS[city] || [];
    const seen = new Set<string>();
    const list: Array<{ name: string; districtNumber: number | null }> = [];
    for (const nb of curated) {
      const key = normalizePersianLocationText(nb);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({ name: nb, districtNumber: null });
    }
    for (const liveName of liveDistrictNames) {
      const key = normalizePersianLocationText(liveName);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({ name: liveName, districtNumber: null });
    }
    return list;
  }, [isTehranCity, city, liveDistrictNames]);

  const filteredEntries = useMemo(() => {
    let pool = allNeighborhoodEntries;
    if (isTehranCity && browseDistrict !== "all") {
      pool = pool.filter((e) => e.districtNumber === browseDistrict);
    }

    const q = normalizePersianLocationText(searchTerm);
    if (!q) return pool;

    const directMatches = pool.filter((e) =>
      normalizePersianLocationText(e.name).includes(q)
    );

    // If user is browsing a specific Tehran district and gets no hits, fall back to searching all 22 districts
    if (directMatches.length === 0 && isTehranCity && browseDistrict !== "all") {
      return allNeighborhoodEntries.filter((e) =>
        normalizePersianLocationText(e.name).includes(q)
      );
    }

    return directMatches;
  }, [allNeighborhoodEntries, isTehranCity, browseDistrict, searchTerm]);

  const trimmedSearch = searchTerm.trim();
  const hasExactMatchInAll = useMemo(() => {
    if (!trimmedSearch) return true;
    const q = normalizePersianLocationText(trimmedSearch);
    return allNeighborhoodEntries.some(
      (e) => normalizePersianLocationText(e.name) === q
    );
  }, [trimmedSearch, allNeighborhoodEntries]);

  const isNeighborhoodSelected = (name: string) => {
    const key = normalizePersianLocationText(name);
    return selectedDistricts.some((d) => normalizePersianLocationText(d) === key);
  };

  const handleToggleNeighborhood = (name: string) => {
    const key = normalizePersianLocationText(name);
    const exists = selectedDistricts.some((d) => normalizePersianLocationText(d) === key);
    const nextDistricts = exists
      ? selectedDistricts.filter((d) => normalizePersianLocationText(d) !== key)
      : [...selectedDistricts, name];
    onChange({
      districts: nextDistricts,
      municipalDistrict: null
    });
  };

  const handleSelectWholeMunicipalDistrict = (distNum: number) => {
    if (selectedMunicipalDistrict === distNum && selectedDistricts.length === 0) {
      onChange({ districts: [], municipalDistrict: null });
    } else {
      onChange({ districts: [], municipalDistrict: distNum });
    }
  };

  const handleAddCustomNeighborhood = () => {
    if (!trimmedSearch) return;
    if (!isNeighborhoodSelected(trimmedSearch)) {
      onChange({
        districts: [...selectedDistricts, trimmedSearch],
        municipalDistrict: null
      });
    }
    setSearchTerm("");
  };

  const handleClearAll = () => {
    onChange({ districts: [], municipalDistrict: null });
    setBrowseDistrict("all");
  };

  const hasSelection = selectedDistricts.length > 0 || selectedMunicipalDistrict !== null;

  const triggerLabel = useMemo(() => {
    if (selectedDistricts.length === 1) {
      return `محله ${selectedDistricts[0]}`;
    }
    if (selectedDistricts.length > 1) {
      return `${selectedDistricts[0]} + ${toPersianDigits(selectedDistricts.length - 1)} محله`;
    }
    if (selectedMunicipalDistrict !== null && isTehranCity) {
      return `منطقه ${toPersianDigits(selectedMunicipalDistrict)} تهران (کل منطقه)`;
    }
    return `همه محله‌های ${city}`;
  }, [selectedDistricts, selectedMunicipalDistrict, isTehranCity, city]);

  const activeBrowsedDistrictInfo =
    isTehranCity && browseDistrict !== "all"
      ? TEHRAN_DISTRICTS_DATA.find((d) => d.number === browseDistrict) ?? null
      : null;

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Button (Height & Glass matched to Row 2 search input) */}
      <div
        className={`w-full h-full min-h-[42px] bg-slate-950/70 border rounded-xl px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
          isOpen
            ? "border-amber-400/80 ring-2 ring-amber-500/20"
            : hasSelection
            ? "border-amber-400/60 hover:border-amber-300/80"
            : "border-white/10 hover:border-white/25"
        }`}
      >
        <button
          type="button"
          onClick={handleToggleOpen}
          className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
        >
          <MapPin
            className={`w-4 h-4 shrink-0 ${
              hasSelection ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span
            className={`text-xs sm:text-sm truncate ${
              hasSelection ? "text-amber-200 font-bold" : "text-slate-200 font-medium"
            }`}
          >
            {triggerLabel}
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {hasSelection && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClearAll();
              }}
              title="حذف فیلتر محله"
              aria-label="حذف فیلتر محله"
              className="p-0.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleOpen}
            aria-label="باز کردن لیست محله‌ها"
            className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-amber-400" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Popover Panel */}
      {isOpen && (
        <div
          className="absolute top-full right-0 mt-2 z-50 w-full sm:w-[440px] max-w-[calc(100vw-2rem)] bg-slate-900/98 backdrop-blur-2xl border border-slate-700/90 rounded-2xl shadow-[0_24px_70px_-15px_rgba(0,0,0,0.9)] p-3.5 space-y-3"
          role="dialog"
          aria-label={`انتخاب محله و منطقه در ${city}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate">
                  {isTehranCity ? "انتخاب دقیق منطقه و محله‌های تهران" : `انتخاب محله‌های ${city}`}
                </div>
                <div className="text-[10px] text-slate-400">
                  {isTehranCity
                    ? `۲۲ منطقه شهرداری • ${toPersianDigits(allNeighborhoodEntries.length)} محله (امکان انتخاب چندمحله‌ای)`
                    : `${toPersianDigits(allNeighborhoodEntries.length)} محله آماده + ثبت محله دلخواه`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="بستن"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Search Input */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isTehranCity
                  ? "جستجو در تمام محله‌های تهران... (سعادت‌آباد، پونک، گیشا...)"
                  : `جستجو یا تایپ نام محله در ${city}...`
              }
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pr-9 pl-8 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute left-2.5 p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="پاک کردن جستجو"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Active Selection Chips Strip */}
          {hasSelection && (
            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-slate-950/70 border border-amber-500/25">
              {selectedMunicipalDistrict !== null && isTehranCity && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold">
                  <span>کل منطقه {toPersianDigits(selectedMunicipalDistrict)} تهران</span>
                  <button
                    type="button"
                    onClick={() => onChange({ districts: [], municipalDistrict: null })}
                    className="hover:text-white cursor-pointer"
                    aria-label="حذف فیلتر منطقه"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedDistricts.map((nb) => (
                <span
                  key={nb}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold"
                >
                  <span>{nb}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleNeighborhood(nb)}
                    className="hover:text-white cursor-pointer"
                    aria-label={`حذف ${nb}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}

              <button
                type="button"
                onClick={handleClearAll}
                className="mr-auto text-[10px] font-bold text-rose-300 hover:text-rose-200 px-1.5 py-0.5 cursor-pointer"
              >
                پاک کردن همه
              </button>
            </div>
          )}

          {/* Tehran 22 Municipal Districts Selector */}
          {isTehranCity && (
            <div className="space-y-2">
              <div className="relative flex items-center">
                <Building2 className="w-3.5 h-3.5 text-amber-400 absolute right-3 pointer-events-none" />
                <select
                  value={browseDistrict}
                  onChange={(e) => {
                    const nextVal = e.target.value === "all" ? "all" : Number(e.target.value);
                    setBrowseDistrict(nextVal);
                  }}
                  aria-label="فیلتر بر اساس منطقه شهرداری تهران"
                  className="w-full appearance-none bg-slate-950 border border-slate-700/80 rounded-xl pr-9 pl-8 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  <option value="all" className="bg-slate-900">
                    همه ۲۲ منطقه تهران ({toPersianDigits(properties.length)} فایل فعال)
                  </option>
                  {TEHRAN_DISTRICTS_DATA.map((dist) => {
                    const count = tehranDistrictCounts.get(dist.number) || 0;
                    return (
                      <option key={dist.number} value={dist.number} className="bg-slate-900">
                        {dist.label} ({dist.region})
                        {count > 0 ? ` — ${toPersianDigits(count)} فایل` : ""}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              </div>

              {/* 1-click toggle for whole municipal district */}
              {activeBrowsedDistrictInfo && (
                <button
                  type="button"
                  onClick={() => handleSelectWholeMunicipalDistrict(activeBrowsedDistrictInfo.number)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                    selectedMunicipalDistrict === activeBrowsedDistrictInfo.number &&
                    selectedDistricts.length === 0
                      ? "bg-amber-500 text-slate-950 border-amber-400 shadow-sm"
                      : "bg-amber-500/10 text-amber-200 border-amber-500/30 hover:bg-amber-500/20"
                  }`}
                >
                  <span>
                    کل {activeBrowsedDistrictInfo.label} تهران (همه{" "}
                    {toPersianDigits(activeBrowsedDistrictInfo.neighborhoods.length)} محله)
                  </span>
                  <span className="flex items-center gap-1.5">
                    {(tehranDistrictCounts.get(activeBrowsedDistrictInfo.number) || 0) > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                          selectedMunicipalDistrict === activeBrowsedDistrictInfo.number &&
                          selectedDistricts.length === 0
                            ? "bg-slate-950/20 text-slate-950"
                            : "bg-slate-950/60 text-amber-300"
                        }`}
                      >
                        {toPersianDigits(
                          tehranDistrictCounts.get(activeBrowsedDistrictInfo.number) || 0
                        )}{" "}
                        فایل
                      </span>
                    )}
                    {selectedMunicipalDistrict === activeBrowsedDistrictInfo.number &&
                      selectedDistricts.length === 0 && <Check className="w-4 h-4 shrink-0" />}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Custom neighborhood entry for non-Tehran cities */}
          {!isTehranCity && trimmedSearch.length >= 2 && !hasExactMatchInAll && (
            <button
              type="button"
              onClick={handleAddCustomNeighborhood}
              className="w-full px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="truncate">افزودن فیلتر محله دلخواه «{trimmedSearch}»</span>
              <Plus className="w-4 h-4 shrink-0 text-amber-400" />
            </button>
          )}

          {/* List Header */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
            <span>
              {isTehranCity && browseDistrict !== "all"
                ? `محله‌های منطقه ${toPersianDigits(browseDistrict)}`
                : `محله‌های ${city}`}
            </span>
            <span className="text-amber-400 font-bold">
              {toPersianDigits(filteredEntries.length)} محله
            </span>
          </div>

          {/* Neighborhood Checkboxes List */}
          <div className="max-h-64 overflow-y-auto [direction:ltr] pr-1 pl-1">
            <div className="space-y-1 [direction:rtl]">
              {filteredEntries.length > 0 ? (
                filteredEntries.map((entry) => {
                  const selected = isNeighborhoodSelected(entry.name);
                  const liveCount = countMatchesForNeighborhood(entry.name);
                  return (
                    <button
                      key={`${entry.districtNumber ?? "x"}-${entry.name}`}
                      type="button"
                      onClick={() => handleToggleNeighborhood(entry.name)}
                      className={`w-full px-3 py-2 rounded-xl text-right text-xs sm:text-[13px] font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? "bg-amber-500/20 border border-amber-400/60 text-amber-100"
                          : "border border-transparent text-slate-200 hover:bg-slate-800/80 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            selected
                              ? "bg-amber-500 border-amber-400 text-slate-950"
                              : "bg-slate-950/70 border-slate-600"
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span className="truncate">{entry.name}</span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {liveCount > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                            {toPersianDigits(liveCount)} فایل
                          </span>
                        )}
                        {isTehranCity && browseDistrict === "all" && entry.districtNumber && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 font-bold">
                            م{toPersianDigits(entry.districtNumber)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="py-6 text-center text-xs text-slate-400 space-y-2">
                  <p>محله‌ای با عنوان «{trimmedSearch}» در لیست یافت نشد.</p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm("");
                        setBrowseDistrict("all");
                      }}
                      className="text-amber-400 hover:underline font-bold cursor-pointer"
                    >
                      نمایش همه محله‌ها
                    </button>
                    {trimmedSearch.length >= 2 && (
                      <button
                        type="button"
                        onClick={handleAddCustomNeighborhood}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold cursor-pointer"
                      >
                        + فیلتر با «{trimmedSearch}»
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Bar */}
          <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              همه محله‌های {city}
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer shadow-sm"
            >
              {hasSelection ? "اعمال و بستن" : "تایید"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
