"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  TehranBuilding,
  TEHRAN_BUILDINGS,
  TEHRAN_DISTRICTS,
  getActiveUnitsInBuilding
} from "@/data/buildings";
import { formatPersianNumber } from "@/data/properties";
import {
  Compass,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Building2,
  MapPin,
  Eye,
  Layers,
  Ruler,
  ShieldCheck
} from "lucide-react";

interface Tehran3DMapProps {
  onSelectBuilding: (building: TehranBuilding | null) => void;
  selectedBuildingId?: string | null;
  filterOnlyActive?: boolean;
  activeDistrictId?: string;
  onDistrictChange?: (districtId: string) => void;
  buildings?: TehranBuilding[];
  userRole?: "home_seeker" | "seller_agent";
  centerCoords?: { lat: number; lng: number };
}

// Middle-ground slate architectural style (balanced between dark and light, with crystal-clear street typography)
const MAP_STYLE_URL = "/styles/bright-dark-style.json";

export default function Tehran3DMap({
  onSelectBuilding,
  selectedBuildingId,
  filterOnlyActive = false,
  activeDistrictId,
  onDistrictChange,
  buildings = TEHRAN_BUILDINGS,
  userRole = "home_seeker",
  centerCoords
}: Tehran3DMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const lastFittedBoundsKeyRef = useRef<string>("");
  const [mapLoaded, setMapLoaded] = useState<boolean>(false);
  const [compassBearing, setCompassBearing] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Setup 2D Cadastral Footprints on MapLibre
  const configureBuildingLayers = useCallback((map: maplibregl.Map) => {
    // Style 2D Cadastral building layer with crisp, bright slate boundaries
    if (map.getLayer("building")) {
      try {
        map.setPaintProperty("building", "fill-color", [
          "interpolate",
          ["linear"],
          ["zoom"],
          13,
          "#1e293b",
          16,
          "#334155"
        ]);
        map.setPaintProperty("building", "fill-outline-color", "#64748b");
        map.setPaintProperty("building", "fill-opacity", 0.92);
      } catch (e) {
        console.warn("Could not set custom building paint:", e);
      }
    }
  }, []);

  // Initialize MapLibre GL in 2D Top-Down Mode
  useEffect(() => {
    if (!mapContainerRef.current) return;

    let styleUrl = MAP_STYLE_URL;
    if (typeof window !== "undefined") {
      const origin = window.location.origin;
      const workerUrl = `${origin}/maplibre-gl-worker.js`;
      if (styleUrl.startsWith("/")) {
        styleUrl = `${origin}${styleUrl}`;
      }
      try {
        maplibregl.setWorkerUrl(workerUrl);
      } catch (e) {
        console.warn("setWorkerUrl fallback:", e);
      }
      try {
        (maplibregl as unknown as { workerUrl?: string }).workerUrl = workerUrl;
      } catch {}
      try {
        if (maplibregl.getRTLTextPluginStatus() === "unavailable") {
          maplibregl.setRTLTextPlugin(`${origin}/mapbox-gl-rtl-text.min.js`, true);
        }
      } catch {}
    }

    // Strictly 2D Cadastral map: pitch 0, maxPitch 0
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: styleUrl,
      center: [51.3734, 35.7876], // Sa'adat Abad / Tehran
      zoom: 15.5,
      pitch: 0,
      bearing: 0,
      maxPitch: 0,
      dragRotate: false,
      touchPitch: false,
      attributionControl: false
    });

    mapRef.current = map;

    map.on("load", () => {
      setMapLoaded(true);
      configureBuildingLayers(map);
    });

    map.on("rotate", () => {
      setCompassBearing(map.getBearing());
    });

    // CLICK ON ANY BUILDING PLACEHOLDER
    map.on("click", (e) => {
      const clickedLng = e.lngLat.lng;
      const clickedLat = e.lngLat.lat;

      // 1. Check if clicked near an existing registered building
      let matchedBuilding: TehranBuilding | undefined;
      for (const bldg of buildings) {
        const dLng = Math.abs(bldg.coordinates.lng - clickedLng);
        const dLat = Math.abs(bldg.coordinates.lat - clickedLat);
        // Approx within ~60 meters
        if (dLng < 0.0007 && dLat < 0.0007) {
          matchedBuilding = bldg;
          break;
        }
      }

      // 2. Query vector building polygons
      const buildingFeatures = map.queryRenderedFeatures(e.point, {
        layers: ["building"].filter((l) => map.getLayer(l))
      });

      if (matchedBuilding) {
        onSelectBuilding(matchedBuilding);
        map.flyTo({
          center: [matchedBuilding.coordinates.lng, matchedBuilding.coordinates.lat],
          zoom: 17.5,
          pitch: 0,
          bearing: 0,
          duration: 1000
        });
      } else if (buildingFeatures && buildingFeatures.length > 0) {
        // Dynamic building on-the-fly for real cadastral plot in Tehran
        const feat = buildingFeatures[0];
        const height = feat.properties?.render_height || (feat.properties?.levels ? feat.properties.levels * 3.2 : 18);
        const estimatedFloors = Math.max(3, Math.min(15, Math.round(height / 3.2)));
        const estimatedWidth = Math.round(14 + (Math.abs(clickedLng * 1000) % 10));

        const dynamicBuilding: TehranBuilding = {
          id: `cadastre-${feat.id || Math.round(clickedLat * 10000)}`,
          name: `ساختمان پلاک ثبتی ${Math.round(clickedLng * 100) % 60 + 1}`,
          district: "تهران (محدوده شهری)",
          street: "خیابان و کوچه ثبتی مجاور",
          plaque: `پلاک ${Math.round(clickedLng * 100) % 60 + 1}`,
          fullAddress: `تهران، مختصات جغرافیایی ${clickedLat.toFixed(4)}°N, ${clickedLng.toFixed(4)}°E`,
          totalFloors: estimatedFloors,
          unitsCount: estimatedFloors * 2,
          age: 4,
          architecturalStyle: "modern-glass",
          amenities: {
            hasElevator: estimatedFloors > 3,
            hasParking: true,
            hasStorage: true,
            hasLobby: estimatedFloors > 5,
            hasLobbyMan: false,
            hasRoofGarden: false,
            hasPool: false,
            hasGym: false
          },
          coordinates: { lat: clickedLat, lng: clickedLng },
          worldPosition: { x: 0, z: 0 },
          dimensions: { width: estimatedWidth, depth: 20, height: height },
          floors: Array.from({ length: estimatedFloors }).map((_, idx) => {
            const fNum = estimatedFloors - idx;
            return {
              floorNumber: fNum,
              floorLabel: fNum === estimatedFloors ? `طبقه ${fNum} (بالاترین طبقه)` : `طبقه ${fNum}`,
              units: [
                {
                  id: `cad-u-${fNum}-1`,
                  unitNumber: `واحد ${fNum * 2 - 1} - شمالی`,
                  floor: fNum,
                  meters: 115,
                  bedrooms: 2,
                  status: "unlisted",
                  notes: "این واحد هنوز در سامانه قیمت‌گذاری نشده است"
                },
                {
                  id: `cad-u-${fNum}-2`,
                  unitNumber: `واحد ${fNum * 2} - جنوبی`,
                  floor: fNum,
                  meters: 120,
                  bedrooms: 2,
                  status: "occupied",
                  notes: "سکونت شخصی"
                }
              ]
            };
          })
        };

        onSelectBuilding(dynamicBuilding);
        map.flyTo({
          center: [clickedLng, clickedLat],
          zoom: 17.5,
          pitch: 0,
          bearing: 0,
          duration: 1000
        });
      }
    });

    // Hover cursor
    map.on("mousemove", "building", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "building", () => {
      map.getCanvas().style.cursor = "";
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
    };
  }, []);

  // Fly to custom city center or auto-fit loaded building markers into viewport (BUG-14)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || selectedBuildingId) return;

    const validCoords = buildings
      .filter((b) => Number.isFinite(b.coordinates?.lng) && Number.isFinite(b.coordinates?.lat))
      .map((b) => [b.coordinates.lng, b.coordinates.lat] as [number, number]);

    if (validCoords.length >= 2) {
      const boundsKey = `${centerCoords?.lat ?? "d"}:${centerCoords?.lng ?? "d"}:${validCoords.length}`;
      if (lastFittedBoundsKeyRef.current !== boundsKey) {
        lastFittedBoundsKeyRef.current = boundsKey;
        const bounds = new maplibregl.LngLatBounds(validCoords[0], validCoords[0]);
        for (const coord of validCoords) {
          bounds.extend(coord);
        }
        map.fitBounds(bounds, {
          padding: { top: 96, bottom: 96, left: 64, right: 64 },
          maxZoom: 13.5,
          duration: 900
        });
      }
      return;
    }

    if (validCoords.length === 1) {
      const singleKey = `single:${validCoords[0][0]}:${validCoords[0][1]}`;
      if (lastFittedBoundsKeyRef.current !== singleKey) {
        lastFittedBoundsKeyRef.current = singleKey;
        map.flyTo({
          center: validCoords[0],
          zoom: 13.5,
          pitch: 0,
          bearing: 0,
          duration: 900
        });
      }
      return;
    }

    if (centerCoords) {
      map.flyTo({
        center: [centerCoords.lng, centerCoords.lat],
        zoom: 12.2,
        pitch: 0,
        bearing: 0,
        duration: 1200
      });
    }
  }, [centerCoords?.lat, centerCoords?.lng, mapLoaded, buildings, selectedBuildingId]);

  // Update Custom HTML Cadastral Markers on the Map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    buildings.forEach((bldg) => {
      const { rentUnits, saleUnits } = getActiveUnitsInBuilding(bldg);
      const totalActive = rentUnits.length + saleUnits.length;
      if (filterOnlyActive && totalActive === 0) return;

      const hasRent = rentUnits.length > 0;
      const hasSale = saleUnits.length > 0;
      const isSelected = selectedBuildingId === bldg.id;
      const frontageWidth = bldg.dimensions?.width && bldg.dimensions.width > 0 ? bldg.dimensions.width : 0;
      const primaryUnit = rentUnits[0] || saleUnits[0];
      const unitMeters = primaryUnit?.meters && primaryUnit.meters > 0 ? primaryUnit.meters : 0;

      const el = document.createElement("div");
      el.className = "group cursor-pointer select-none";

      const badgeColor =
        hasRent && hasSale
          ? "bg-purple-500 text-white border-purple-300 shadow-purple-500/30"
          : hasRent
          ? "bg-emerald-500 text-slate-950 border-emerald-300 shadow-emerald-500/30 font-black"
          : hasSale
          ? "bg-amber-500 text-slate-950 border-amber-300 shadow-amber-500/30 font-black"
          : "bg-slate-800 text-slate-300 border-slate-700";

      let priceLabel = "";
      if (hasRent && rentUnits[0].deposit) {
        priceLabel = `${formatPersianNumber(Math.round(rentUnits[0].deposit / 1000000))}م ودیعه`;
      } else if (hasSale && saleUnits[0].totalPrice) {
        priceLabel = `${formatPersianNumber(Number((saleUnits[0].totalPrice / 1000000000).toFixed(1)))} میلیارد`;
      } else {
        priceLabel = bldg.name;
      }

      // Safe DOM construction (textContent only — zero innerHTML XSS risk)
      const wrapper = document.createElement("div");
      wrapper.className = `relative flex flex-col items-center transition-all duration-300 ${
        isSelected ? "scale-115 z-40" : "hover:scale-105 z-20"
      }`;

      const pill = document.createElement("div");
      pill.className = `px-2.5 py-1 rounded-xl shadow-2xl font-black text-[11px] whitespace-nowrap border flex items-center gap-1.5 ${badgeColor}`;

      const pulseDot = document.createElement("span");
      pulseDot.className = "w-1.5 h-1.5 rounded-full bg-white animate-pulse";

      const labelSpan = document.createElement("span");
      labelSpan.textContent = String(priceLabel || "");

      pill.appendChild(pulseDot);
      pill.appendChild(labelSpan);

      if (frontageWidth > 0) {
        const frontageSpan = document.createElement("span");
        frontageSpan.className = "text-[9px] opacity-80 border-r border-black/20 pr-1 mr-0.5";
        frontageSpan.textContent = `${formatPersianNumber(frontageWidth)}م بر`;
        pill.appendChild(frontageSpan);
      } else if (unitMeters > 0) {
        const metersSpan = document.createElement("span");
        metersSpan.className = "text-[9px] opacity-80 border-r border-black/20 pr-1 mr-0.5";
        metersSpan.textContent = `${formatPersianNumber(unitMeters)}م`;
        pill.appendChild(metersSpan);
      }

      const pinStem = document.createElement("div");
      pinStem.className = `w-2.5 h-2.5 rotate-45 -mt-1 shadow-md ${badgeColor}`;

      const cadastralDot = document.createElement("div");
      cadastralDot.className = `w-2.5 h-2.5 rounded-full ${
        isSelected ? "bg-amber-400 ring-4 ring-amber-400/50 scale-125" : "bg-amber-400"
      } mt-0.5 shadow-lg`;

      wrapper.appendChild(pill);
      wrapper.appendChild(pinStem);
      wrapper.appendChild(cadastralDot);
      el.appendChild(wrapper);

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectBuilding(bldg);
        map.flyTo({
          center: [bldg.coordinates.lng, bldg.coordinates.lat],
          zoom: 17.5,
          pitch: 0,
          bearing: 0,
          duration: 1000
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([bldg.coordinates.lng, bldg.coordinates.lat])
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [buildings, filterOnlyActive, selectedBuildingId, onSelectBuilding]);

  // Handle building focus from parent
  useEffect(() => {
    if (!selectedBuildingId || !mapRef.current) return;
    const bldg = buildings.find((b) => b.id === selectedBuildingId);
    if (!bldg) return;

    mapRef.current.flyTo({
      center: [bldg.coordinates.lng, bldg.coordinates.lat],
      zoom: 17.5,
      pitch: 0,
      bearing: 0,
      duration: 1000
    });
  }, [selectedBuildingId, buildings]);

  // Handle district jump
  useEffect(() => {
    if (!activeDistrictId || !mapRef.current) return;
    const district = TEHRAN_DISTRICTS.find((d) => d.id === activeDistrictId);
    if (!district) return;

    mapRef.current.flyTo({
      center: [district.centerCoordinates.lng, district.centerCoordinates.lat],
      zoom: district.zoom || 15.5,
      pitch: 0,
      bearing: 0,
      duration: 1500
    });
  }, [activeDistrictId]);

  const handleZoom = (delta: number) => {
    if (!mapRef.current) return;
    mapRef.current.easeTo({ zoom: mapRef.current.getZoom() + delta, duration: 300 });
  };

  const resetToFullTehran2D = () => {
    if (!mapRef.current) return;
    mapRef.current.flyTo({
      center: [51.3734, 35.7876],
      zoom: 14.5,
      pitch: 0, // Pure 2D
      bearing: 0,
      duration: 1500
    });
    onSelectBuilding(null);
  };

  const toggleFullscreen = () => {
    if (!mapContainerRef.current) return;
    if (!document.fullscreenElement) {
      mapContainerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId);

  return (
    <div
      ref={mapContainerRef}
      className="relative w-full h-full bg-slate-950 overflow-hidden select-none"
    >
      {/* Top Left Navigation (Moved to top-20 to sit comfortably below page header) */}
      <div className="absolute top-20 left-4 z-20 flex items-center gap-2 pointer-events-none">
        {/* Compass */}
        <div
          onClick={() => {
            if (mapRef.current) mapRef.current.resetNorthPitch({ duration: 800 });
          }}
          className="bg-slate-950/90 backdrop-blur-md p-2.5 rounded-2xl border border-slate-800 shadow-xl flex items-center gap-1.5 text-slate-300 text-xs font-mono pointer-events-auto cursor-pointer hover:bg-slate-900 transition-colors"
          title="جهت‌نمای جغرافیایی شمال تهران (قله توچال)"
        >
          <Compass
            className="w-4 h-4 text-amber-400 transition-transform duration-150"
            style={{ transform: `rotate(${-compassBearing}deg)` }}
          />
          <span className="font-bold text-amber-400">N</span>
        </div>
      </div>

      {/* Standard Bottom-Right Navigation Stack (Reset, Zoom, Fullscreen) */}
      <div className="absolute bottom-6 right-4 z-20 flex items-center gap-2 pointer-events-auto">
        {/* Reset to 2D Top View */}
        <button
          onClick={resetToFullTehran2D}
          className="p-2.5 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors backdrop-blur-md shadow-xl flex items-center gap-1.5 text-xs font-semibold"
          title="بازنشانی به دید ۲ بعدی کل تهران"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">دید کل تهران</span>
        </button>

        {/* Zoom In / Out Buttons */}
        <div className="flex items-center bg-slate-950/90 backdrop-blur-md rounded-2xl border border-slate-800 p-1 shadow-xl">
          <button
            onClick={() => handleZoom(1)}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white"
            title="بزرگ‌نمایی"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="w-[1px] h-3 bg-slate-800 mx-0.5" />
          <button
            onClick={() => handleZoom(-1)}
            className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white"
            title="کوچک‌نمایی"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>

        {/* Fullscreen Button */}
        <button
          onClick={toggleFullscreen}
          className="p-2.5 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors backdrop-blur-md shadow-xl"
          title={isFullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Bottom Map Legend (Placed at Bottom Left) */}
      <div className="absolute bottom-6 left-4 z-20 pointer-events-none hidden md:flex items-center gap-3 bg-slate-950/90 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-800 text-[11px] shadow-xl">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-emerald-400/20" />
          <span className="text-slate-300">رهن و اجاره</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-amber-400/20" />
          <span className="text-slate-300">فروش نقدی</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-400 ring-2 ring-purple-400/20" />
          <span className="text-slate-300">چندین واحد</span>
        </div>
      </div>
    </div>
  );
}
