"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  MapPin,
  Search,
  X,
  ChevronDown,
  Check,
  Building2
} from "lucide-react";
import {
  TEHRAN_DISTRICTS_DATA,
  ALL_TEHRAN_NEIGHBORHOODS,
  getDistrictByNeighborhood
} from "@/data/tehranDistricts";

interface TehranDistrictSelectProps {
  value: string;
  onChange: (neighborhood: string, districtNumber?: number) => void;
  selectedValues?: string[];
  placeholder?: string;
  keepOpenOnSelect?: boolean;
  className?: string;
  showLabels?: boolean;
}

export default function TehranDistrictSelect({
  value,
  onChange,
  selectedValues,
  placeholder,
  keepOpenOnSelect = false,
  className = "",
  showLabels = true
}: TehranDistrictSelectProps) {
  // Sync selected district with current value if exists
  const initialDistrictNumber = useMemo(() => {
    if (!value) return "all";
    const found = getDistrictByNeighborhood(value);
    return found ? found.number : "all";
  }, [value]);

  const [selectedDistrict, setSelectedDistrict] = useState<number | "all">(initialDistrictNumber);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    if (value) {
      const found = getDistrictByNeighborhood(value);
      if (found) setSelectedDistrict(found.number);
    }
  }
  const [isNeighborhoodOpen, setIsNeighborhoodOpen] = useState(false);
  const [neighborhoodSearch, setNeighborhoodSearch] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close neighborhood menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsNeighborhoodOpen(false);
        setNeighborhoodSearch("");
      }
    }
    if (isNeighborhoodOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isNeighborhoodOpen]);

  // Focus search input when opening dropdown
  useEffect(() => {
    if (isNeighborhoodOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isNeighborhoodOpen]);

  // Filter neighborhoods based on selected district and search query
  const availableNeighborhoods = useMemo(() => {
    let pool: string[] = [];

    if (selectedDistrict === "all") {
      pool = ALL_TEHRAN_NEIGHBORHOODS.map((n) => n.name);
    } else {
      const dist = TEHRAN_DISTRICTS_DATA.find((d) => d.number === selectedDistrict);
      pool = dist ? dist.neighborhoods : [];
    }

    const q = neighborhoodSearch.trim().toLowerCase();
    if (!q) return pool;

    // Filter by search query
    const directMatches = pool.filter((name) =>
      name.toLowerCase().includes(q)
    );

    // If no match in this district, search across all districts
    if (directMatches.length === 0 && selectedDistrict !== "all") {
      return ALL_TEHRAN_NEIGHBORHOODS.map((n) => n.name).filter((name) =>
        name.toLowerCase().includes(q)
      );
    }

    return directMatches;
  }, [selectedDistrict, neighborhoodSearch]);

  const handleDistrictChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value === "all" ? "all" : Number(e.target.value);
    setSelectedDistrict(val);
    setNeighborhoodSearch("");
    // Automatically open neighborhood dropdown to pick from this district
    setIsNeighborhoodOpen(true);
  };

  const handleSelectNeighborhood = (name: string) => {
    const distInfo = getDistrictByNeighborhood(name);
    if (distInfo && !keepOpenOnSelect) {
      setSelectedDistrict(distInfo.number);
    }
    onChange(name, distInfo?.number);
    if (!keepOpenOnSelect) {
      setIsNeighborhoodOpen(false);
      setNeighborhoodSearch("");
    }
  };

  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${className}`} ref={containerRef}>
      {/* 1. DISTRICT DROPDOWN (دراپ‌داون انتخاب منطقه شهرداری) */}
      <div>
        {showLabels && (
          <label className="block text-xs sm:text-sm font-bold text-slate-200 mb-1.5">
            منطقه شهرداری
          </label>
        )}
        <div className="relative flex items-center">
          <Building2 className="w-4 h-4 text-slate-400 absolute right-4 pointer-events-none" />
          <select
            value={selectedDistrict}
            onChange={handleDistrictChange}
            className="w-full appearance-none bg-slate-950 border border-slate-800 rounded-2xl pr-11 pl-9 py-3.5 min-h-[52px] text-sm sm:text-base font-bold text-white focus:outline-none focus:border-amber-500 cursor-pointer transition-colors shadow-sm"
          >
            <option value="all">همه مناطق تهران (کل شهر)</option>
            {TEHRAN_DISTRICTS_DATA.map((dist) => (
              <option key={dist.number} value={dist.number} className="bg-slate-900 text-white">
                {dist.label} {dist.region ? `(${dist.region})` : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
        </div>
      </div>

      {/* 2. NEIGHBORHOOD DROPDOWN (دراپ‌داون سرچ‌دار انتخاب محله) */}
      <div className="relative">
        {showLabels && (
          <label className="block text-xs sm:text-sm font-bold text-slate-200 mb-1.5">
            نام محله
          </label>
        )}
        <button
          type="button"
          onClick={() => setIsNeighborhoodOpen(!isNeighborhoodOpen)}
          className={`w-full px-4 py-3.5 min-h-[52px] rounded-2xl bg-slate-950 border text-right text-sm sm:text-base font-bold flex items-center justify-between transition-all select-none shadow-sm ${
            isNeighborhoodOpen
              ? "border-amber-500 ring-2 ring-amber-500/30 text-white"
              : "border-slate-800 text-slate-200 hover:border-slate-700"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold text-sm sm:text-base text-white truncate">
              {value || placeholder || (selectedDistrict === "all" ? "انتخاب محله..." : `انتخاب محله در منطقه ${selectedDistrict}...`)}
            </span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              isNeighborhoodOpen ? "rotate-180 text-amber-400" : ""
            }`}
          />
        </button>

        {/* POPOVER MENU FOR NEIGHBORHOODS */}
        {isNeighborhoodOpen && (
          <div className="absolute top-full right-0 left-0 mt-2 z-50 bg-slate-900/98 backdrop-blur-2xl border border-slate-700/80 rounded-2xl shadow-2xl p-3.5 space-y-3">
            
            {/* Search Input inside the Dropdown */}
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={neighborhoodSearch}
                onChange={(e) => setNeighborhoodSearch(e.target.value)}
                placeholder="جستجوی نام محله... (مثلاً سعادت‌آباد، پونک)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-10 pl-8 py-2.5 text-sm sm:text-base text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-semibold"
              />
              {neighborhoodSearch && (
                <button
                  type="button"
                  onClick={() => setNeighborhoodSearch("")}
                  className="absolute left-2.5 text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* List Header */}
            <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-semibold border-b border-slate-800/80 pb-2">
              <span>
                {selectedDistrict === "all"
                  ? "همه محله‌های تهران"
                  : `محله‌های منطقه ${selectedDistrict}`}
              </span>
              <span className="text-amber-400 font-bold">{availableNeighborhoods.length} محله</span>
            </div>

            {/* Neighborhoods List (Single Column, Full Width, Highly Legible, NO Numbers, Scrollbar on the RIGHT) */}
            <div className="max-h-72 overflow-y-auto [direction:ltr] pr-1 pl-1 scrollbar-thin scrollbar-thumb-slate-700">
              <div className="space-y-1 [direction:rtl]">
                {availableNeighborhoods.length > 0 ? (
                  availableNeighborhoods.map((name) => {
                    const isSelected = selectedValues ? selectedValues.includes(name) : name === value;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => handleSelectNeighborhood(name)}
                        className={`w-full px-4 py-3 rounded-xl text-right text-sm sm:text-base font-bold flex items-center justify-between transition-colors select-none ${
                          isSelected
                            ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                            : "text-slate-200 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        {/* Name Only - Fully visible without truncation and without district number */}
                        <span>{name}</span>
                        {isSelected && <Check className="w-4 h-4 text-slate-950 shrink-0" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="py-4 text-center text-xs text-slate-400 space-y-1">
                    <p>محله‌ای با عنوان «{neighborhoodSearch}» یافت نشد.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setNeighborhoodSearch("");
                        setSelectedDistrict("all");
                      }}
                      className="text-amber-400 hover:underline font-bold"
                    >
                      نمایش تمام محله‌های تهران
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
