"use client";

import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Tehran3DMap from "@/components/Tehran3DMap";
import BuildingInspectorDrawer, { type MapListingDetail } from "@/components/BuildingInspectorDrawer";
import CityLocationModal from "@/components/CityLocationModal";
import PropertyFilterStudioModal from "@/components/PropertyFilterStudioModal";
import ActiveFilterChipsBar from "@/components/ActiveFilterChipsBar";
import ModuleGate from "@/components/modules/ModuleGate";
import { useUser } from "@/context/UserContext";
import { getCityCenter } from "@/data/iranLocations";
import { parsePositiveNumber } from "@/data/properties";
import {
  EMPTY_UNIVERSAL_FILTER,
  MAP_PIN_LEGEND,
  countActiveUniversalFilters,
  getEffectiveDealTypes,
  getMapPinMeta,
  matchesUniversalPropertyFilter,
  toPersianDigits,
  type FilterableDealType,
  type FilterableUniversalProperty,
  type UniversalPropertyFilter,
} from "@yekhoone/shared";
import { TehranBuilding } from "@/data/buildings";
import {
  Search,
  MapPin,
  ArrowRight,
  SlidersHorizontal,
  X,
  Layers,
  ChevronLeft,
  Loader2,
  Navigation
} from "lucide-react";

interface GeocodePlaceResult {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  type: string;
}

function MapPageContent() {
  const searchParams = useSearchParams();
  const { activeProvince, activeCity } = useUser();
  const [cityModalOpen, setCityModalOpen] = useState<boolean>(false);
  const [buildingsList, setBuildingsList] = useState<TehranBuilding[]>([]);
  const [listingsByBuildingId, setListingsByBuildingId] = useState<Record<string, MapListingDetail>>({});
  const [selectedBuilding, setSelectedBuilding] = useState<TehranBuilding | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [geoResults, setGeoResults] = useState<GeocodePlaceResult[]>([]);
  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [focusLocation, setFocusLocation] = useState<{
    lat: number;
    lng: number;
    label?: string;
    zoom?: number;
    nonce: number;
  } | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const [mapFilters, setMapFilters] = useState<UniversalPropertyFilter>(EMPTY_UNIVERSAL_FILTER);
  const [filterStudioOpen, setFilterStudioOpen] = useState<boolean>(false);
  const [rawFilterMap, setRawFilterMap] = useState<Record<string, FilterableUniversalProperty>>({});

  // Load real database properties onto the 2D map scoped to activeProvince & activeCity
  useEffect(() => {
    let mounted = true;
    const params = new URLSearchParams();
    if (activeProvince) params.set("province", activeProvince);
    if (activeCity) params.set("city", activeCity);
    fetch(`/api/properties?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (!mounted || !data?.success || !Array.isArray(data.properties)) return;
        const rawProperties = data.properties as Array<
          Partial<MapListingDetail> &
            FilterableUniversalProperty & { id: number | string; title: string }
        >;
        const nextListingsMap: Record<string, MapListingDetail> = {};
        const nextFilterMap: Record<string, FilterableUniversalProperty> = {};
        const mapped: TehranBuilding[] = rawProperties
          .filter(
            (p): p is Partial<MapListingDetail> &
              FilterableUniversalProperty & {
                id: number | string;
                title: string;
                coordinates: { lat: number; lng: number };
              } =>
              p.locationVisibility === "exact" &&
              Boolean(p.coordinates) &&
              typeof p.coordinates?.lat === "number" &&
              typeof p.coordinates?.lng === "number" &&
              !(p.coordinates.lat === 0 && p.coordinates.lng === 0)
          )
          .map((p) => {
            const buildingId = `prop-bldg-${p.id}`;
            nextFilterMap[buildingId] = p;
            const realListing: MapListingDetail = {
              id: p.id,
              title: p.title,
              type: p.type ?? null,
              propertyType: p.propertyType ?? null,
              province: p.province ?? null,
              city: p.city ?? null,
              district: p.district ?? null,
              address: p.address ?? null,
              meters: p.meters ?? null,
              bedrooms: p.bedrooms ?? null,
              floor: p.floor ?? null,
              totalFloors: p.totalFloors ?? null,
              unitsPerFloor: p.unitsPerFloor ?? null,
              age: p.age ?? null,
              frontageMeters: p.frontageMeters ?? null,
              streetWidth: p.streetWidth ?? null,
              totalPrice: p.totalPrice ?? null,
              pricePerMeter: p.pricePerMeter ?? null,
              deposit: p.deposit ?? null,
              rent: p.rent ?? null,
              orientation: p.orientation ?? null,
              deedStatus: p.deedStatus ?? null,
              coolingSystem: p.coolingSystem ?? null,
              heatingSystem: p.heatingSystem ?? null,
              flooring: p.flooring ?? null,
              hasParking: Boolean(p.hasParking),
              hasElevator: Boolean(p.hasElevator),
              hasStorage: Boolean(p.hasStorage),
              hasBalcony: Boolean(p.hasBalcony),
              hasRoofGarden: Boolean(p.hasRoofGarden),
              hasPoolSaunaJacuzzi: Boolean(p.hasPoolSaunaJacuzzi),
              hasFiberInternet: Boolean(p.hasFiberInternet),
              hasCentralAntenna: Boolean(p.hasCentralAntenna),
              hasWaterPumpTank: Boolean(p.hasWaterPumpTank),
              hasVirtualTour: Boolean(p.hasVirtualTour),
              isBarter: Boolean(p.isBarter),
              isPartnership: Boolean(p.isPartnership),
              isVerified: Boolean(p.isVerified),
              images: Array.isArray(p.images) ? p.images : null,
              description: p.description ?? null,
              agencyName: p.agencyName ?? null,
              agentName: p.agentName ?? null,
              agency: p.agency ?? null,
              barterTerms: p.barterTerms ?? null,
              partnershipTerms: p.partnershipTerms ?? null,
              locationVisibility: p.locationVisibility ?? "exact",
              locationRadiusMeters: p.locationRadiusMeters ?? null,
              coordinates: {
                lat: p.coordinates.lat,
                lng: p.coordinates.lng
              }
            };
            nextListingsMap[buildingId] = realListing;

            const unitStatus = p.type === "rent" ? "rent" : "sale";
            const totalFloors = parsePositiveNumber(p.totalFloors);
            const floorNum = parsePositiveNumber(p.floor);
            const frontageNum = parsePositiveNumber(p.frontageMeters);
            const metersNum = parsePositiveNumber(p.meters);
            const bedroomsNum = parsePositiveNumber(p.bedrooms);

            return {
              id: buildingId,
              name: p.title,
              district: p.district || activeCity || "تهران",
              street: p.address || p.district || activeCity || "تهران",
              plaque: `کد YK-${Number(p.id) + 1040}`,
              fullAddress: p.address || p.district || activeCity || "تهران",
              totalFloors,
              unitsCount: totalFloors > 0 && parsePositiveNumber(p.unitsPerFloor) > 0
                ? totalFloors * parsePositiveNumber(p.unitsPerFloor)
                : 0,
              age: p.age !== undefined && p.age !== null && Number.isFinite(Number(p.age)) ? Number(p.age) : 0,
              architecturalStyle: "modern-glass" as const,
              amenities: {
                hasElevator: Boolean(p.hasElevator),
                hasParking: Boolean(p.hasParking),
                hasStorage: Boolean(p.hasStorage),
                hasLobby: false,
                hasLobbyMan: false,
                hasRoofGarden: Boolean(p.hasRoofGarden),
                hasPool: Boolean(p.hasPoolSaunaJacuzzi),
                hasGym: false
              },
              coordinates: {
                lat: p.coordinates.lat,
                lng: p.coordinates.lng
              },
              worldPosition: { x: 0, z: 0 },
              dimensions: { width: frontageNum, depth: 0, height: totalFloors * 3.5 },
              listingType: p.type ?? null,
              isBarter: Boolean(p.isBarter),
              isPartnership: Boolean(p.isPartnership),
              floors: [
                {
                  floorNumber: floorNum || 0,
                  floorLabel: floorNum > 0 ? `طبقه ${floorNum}` : "",
                  units: [
                    {
                      id: `unit-prop-${p.id}`,
                      unitNumber: p.propertyType || "واحد آگهی‌شده",
                      floor: floorNum || 0,
                      meters: metersNum,
                      bedrooms: bedroomsNum,
                      status: unitStatus,
                      propertyId: Number(p.id),
                      deposit: parsePositiveNumber(p.deposit),
                      rent: parsePositiveNumber(p.rent),
                      totalPrice: parsePositiveNumber(p.totalPrice),
                      hasVirtualTour: Boolean(p.hasVirtualTour)
                    }
                  ]
                }
              ]
            };
          });
        setListingsByBuildingId(nextListingsMap);
        setRawFilterMap(nextFilterMap);
        setBuildingsList(mapped);

        const propertyIdParam = searchParams.get("propertyId");
        const buildingIdParam = searchParams.get("buildingId");
        if (propertyIdParam) {
          const match = mapped.find((b) => b.id === `prop-bldg-${Number(propertyIdParam)}`);
          if (match) setSelectedBuilding(match);
        } else if (buildingIdParam) {
          const match = mapped.find((b) => b.id === buildingIdParam);
          if (match) setSelectedBuilding(match);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [searchParams, activeProvince, activeCity]);

  // Real debounced location/street/neighborhood search via /api/geocode/search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setGeoLoading(true);
      try {
        const params = new URLSearchParams({
          q,
          city: activeCity || "",
          province: activeProvince || "",
        });
        const res = await fetch(`/api/geocode/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (data?.success && Array.isArray(data.results)) {
          setGeoResults(data.results as GeocodePlaceResult[]);
        } else {
          setGeoResults([]);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setGeoResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setGeoLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, activeCity, activeProvince]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  const activeFilterCount = useMemo(
    () => countActiveUniversalFilters(mapFilters),
    [mapFilters]
  );

  // Keep map dots filtered strictly by mapFilters (never hide dots when searching a street/place)
  const filteredBuildingsList = useMemo(
    () =>
      buildingsList.filter((b) => {
        const raw = rawFilterMap[b.id];
        if (!raw) return true;
        return matchesUniversalPropertyFilter(raw, mapFilters);
      }),
    [buildingsList, rawFilterMap, mapFilters]
  );

  const handleToggleDealType = (deal: FilterableDealType) => {
    setMapFilters((prev) => {
      const curr = getEffectiveDealTypes(prev);
      const next = curr.includes(deal) ? curr.filter((d) => d !== deal) : [...curr, deal];
      return {
        ...prev,
        dealType: "all",
        dealTypes: next.length > 0 ? next : undefined,
      };
    });
  };

  // Search filtered exact listings
  const listingResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return filteredBuildingsList.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.district.toLowerCase().includes(q) ||
        b.street.toLowerCase().includes(q) ||
        b.plaque.toLowerCase().includes(q)
    );
  }, [filteredBuildingsList, searchQuery]);

  const handleSelectBuildingFromSearch = (building: TehranBuilding) => {
    setSelectedBuilding(building);
    setSearchOpen(false);
    setSearchQuery("");
    setGeoResults([]);
  };

  const handleSelectPlaceFromSearch = (place: GeocodePlaceResult) => {
    setSelectedBuilding(null);
    setFocusLocation({
      lat: place.lat,
      lng: place.lng,
      label: place.label,
      zoom: 15.5,
      nonce: Date.now(),
    });
    setSearchOpen(false);
    setSearchQuery(place.label);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setSearchOpen(false);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (listingResults.length > 0) {
        handleSelectBuildingFromSearch(listingResults[0]);
      } else if (geoResults.length > 0) {
        handleSelectPlaceFromSearch(geoResults[0]);
      }
    }
  };

  const handleSelectBuildingFromMap = (bldg: TehranBuilding | null) => {
    setSelectedBuilding(bldg);
  };

  return (
    <div className="relative w-screen h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans select-none">
      {/* ==================== TOP NAVIGATION OVERLAY ==================== */}
      <header className="absolute top-0 inset-x-0 z-30 pointer-events-none p-2.5 sm:p-4 transition-all duration-300 opacity-100 translate-y-0">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Right Section: Logo, Home, and City Switcher */}
          <div className="flex items-center gap-2 pointer-events-auto shrink-0">
            <Link
              href="/"
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-all backdrop-blur-md shadow-xl group"
              title="بازگشت به صفحه اصلی یه خونه"
            >
              <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
              <span className="text-xs font-bold hidden md:inline">صفحه اصلی</span>
            </Link>

            <Link
              href="/"
              className="flex items-center gap-2 bg-slate-950/90 backdrop-blur-md px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl border border-slate-800 shadow-xl"
            >
              <div className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-xl overflow-hidden border border-amber-500/30">
                <Image src="/logo.jpg" alt="یه خونه" fill className="object-cover" />
              </div>
              <span className="text-xs sm:text-sm font-extrabold bg-gradient-to-l from-amber-400 to-white bg-clip-text text-transparent">
                یه خونه
              </span>
            </Link>

            {/* Nationwide Active City Switcher Button */}
            <button
              type="button"
              onClick={() => setCityModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-amber-500/40 text-amber-300 hover:text-amber-200 transition-all backdrop-blur-md shadow-xl text-xs font-bold cursor-pointer"
              title="تغییر استان و شهر نقشه"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="max-w-[90px] sm:max-w-none truncate">{activeCity}</span>
            </button>
          </div>

          {/* Left Section: Real Location & Listing Search + Filter Studio */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pointer-events-auto min-w-0">
            {/* Search Box */}
            <div ref={searchBoxRef} className="relative">
              <div className="flex items-center bg-slate-950/90 backdrop-blur-md rounded-2xl border border-slate-800 px-2.5 sm:px-3 py-1.5 sm:py-2 shadow-xl w-44 sm:w-64 md:w-80 focus-within:border-amber-500/60 transition-all">
                {geoLoading ? (
                  <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0 ml-1.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 shrink-0 ml-1.5" />
                )}
                <input
                  type="text"
                  placeholder={`جستجوی خیابان، محله یا ملک در ${activeCity}...`}
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={handleSearchKeyDown}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSearchQuery(next);
                    setSearchOpen(true);
                    if (next.trim().length < 2) {
                      setGeoResults([]);
                      setGeoLoading(false);
                    }
                  }}
                  className="bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none w-full"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setGeoResults([]);
                      setGeoLoading(false);
                      setSearchOpen(false);
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label="پاک کردن جستجو"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Combined Real Search Dropdown (Listings + Geocoded Places) */}
              {searchOpen && searchQuery.trim().length >= 2 && (
                <div className="absolute top-full left-0 mt-2 w-72 sm:w-96 bg-slate-950/95 backdrop-blur-2xl border border-slate-700/80 rounded-2xl overflow-hidden shadow-2xl z-50">
                  <div className="p-2 max-h-80 overflow-y-auto yk-scroll-right">
                  <div dir="rtl" className="space-y-2">
                  {listingResults.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2 py-1 text-[10px] font-bold text-slate-400">
                        آگهی‌های ثبت‌شده روی نقشه:
                      </div>
                      {listingResults.map((b) => {
                        const meta = getMapPinMeta({
                          type: b.listingType,
                          isPartnership: b.isPartnership,
                          isBarter: b.isBarter,
                        });
                        const legend = MAP_PIN_LEGEND.find((m) => m.key === meta.key);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => handleSelectBuildingFromSearch(b)}
                            className="w-full text-right p-2 rounded-xl hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/80"
                                style={{ backgroundColor: legend?.color || meta.color }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-white group-hover:text-amber-400 truncate">
                                    {b.name}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300 shrink-0">
                                    {meta.label}
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                  {b.district}
                                  {b.floors[0]?.units[0]?.meters
                                    ? ` • ${toPersianDigits(b.floors[0].units[0].meters)} متر`
                                    : ""}
                                </p>
                              </div>
                            </div>
                            <ChevronLeft className="w-4 h-4 text-slate-500 group-hover:text-amber-400 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="px-2 py-1 text-[10px] font-bold text-slate-400 flex items-center justify-between">
                      <span>محله‌ها، خیابان‌ها و مکان‌ها در {activeCity}:</span>
                      {geoLoading ? <Loader2 className="w-3 h-3 text-amber-400 animate-spin" /> : null}
                    </div>
                    {geoResults.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectPlaceFromSearch(place)}
                        className="w-full text-right p-2 rounded-xl hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                            <Navigation className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white group-hover:text-amber-300 truncate">
                              {place.label}
                            </div>
                            {place.subtitle ? (
                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                {place.subtitle}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-slate-500 group-hover:text-amber-400 shrink-0" />
                      </button>
                    ))}
                    {!geoLoading && listingResults.length === 0 && geoResults.length === 0 && (
                      <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                        مکانی با عنوان «{searchQuery.trim()}» پیدا نشد.
                      </div>
                    )}
                  </div>
                  </div>
                  </div>
                </div>
              )}
            </div>

            {/* Advanced Filter Studio Trigger */}
            <button
              type="button"
              onClick={() => setFilterStudioOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl border backdrop-blur-md shadow-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeFilterCount > 0
                  ? "bg-amber-500 border-amber-400 text-slate-950 font-black"
                  : "bg-slate-950/90 hover:bg-slate-900 border-slate-800 hover:border-amber-500/50 text-amber-300"
              }`}
              title="استودیو فیلتر جامع نقشه"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">فیلترها</span>
              {activeFilterCount > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full bg-slate-950 text-amber-300 text-[10px] font-black">
                  {toPersianDigits(activeFilterCount)}
                </span>
              ) : null}
            </button>
          </div>
        </div>
        {activeFilterCount > 0 && (
          <div className="max-w-7xl mx-auto mt-2 pointer-events-auto">
            <ActiveFilterChipsBar
              value={mapFilters}
              onChange={setMapFilters}
              onResetAll={() => setMapFilters(EMPTY_UNIVERSAL_FILTER)}
              compact
            />
          </div>
        )}
      </header>

      {/* ==================== 2D CADASTRAL MAP ==================== */}
      <main className="flex-1 w-full h-full relative">
        <Tehran3DMap
          onSelectBuilding={handleSelectBuildingFromMap}
          selectedBuildingId={selectedBuilding?.id}
          centerCoords={getCityCenter(activeProvince, activeCity)}
          focusLocation={focusLocation}
          buildings={filteredBuildingsList}
          activeDealTypes={getEffectiveDealTypes(mapFilters)}
          onToggleDealType={handleToggleDealType}
        />
      </main>

      {/* ==================== REAL LISTING INSPECTOR DRAWER ==================== */}
      <BuildingInspectorDrawer
        listing={selectedBuilding ? listingsByBuildingId[selectedBuilding.id] || null : null}
        onClose={() => setSelectedBuilding(null)}
      />

      <PropertyFilterStudioModal
        isOpen={filterStudioOpen}
        onClose={() => setFilterStudioOpen(false)}
        value={mapFilters}
        onChange={setMapFilters}
        onReset={() => setMapFilters(EMPTY_UNIVERSAL_FILTER)}
        matchCount={filteredBuildingsList.length}
        mode="map"
        activeCity={activeCity}
      />

      <CityLocationModal
        isOpen={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        onChanged={() => setSelectedBuilding(null)}
      />
    </div>
  );
}

export default function MapPage() {
  return (
    <ModuleGate moduleId="mapAtlas">
      <Suspense
        fallback={
          <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 animate-spin">
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-xs text-slate-400 font-bold">
              در حال بارگذاری نقشه هوشمند تهران...
            </span>
          </div>
        }
      >
        <MapPageContent />
      </Suspense>
    </ModuleGate>
  );
}
