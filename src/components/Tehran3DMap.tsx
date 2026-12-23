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
import {
  MAP_PIN_LEGEND,
  getMapPinMeta,
  type FilterableDealType,
} from "@yekhoone/shared";
import {
  Compass,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Info,
  MapPin,
  X
} from "lucide-react";

interface FocusLocation {
  lat: number;
  lng: number;
  label?: string;
  zoom?: number;
  nonce: number;
}

interface Tehran3DMapProps {
  onSelectBuilding: (building: TehranBuilding | null) => void;
  selectedBuildingId?: string | null;
  filterOnlyActive?: boolean;
  activeDistrictId?: string;
  onDistrictChange?: (districtId: string) => void;
  buildings?: TehranBuilding[];
  centerCoords?: { lat: number; lng: number };
  focusLocation?: FocusLocation | null;
  activeDealTypes?: FilterableDealType[];
  onToggleDealType?: (deal: FilterableDealType) => void;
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
  centerCoords,
  focusLocation = null,
  activeDealTypes = [],
  onToggleDealType
}: Tehran3DMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const searchMarkerRef = useRef<maplibregl.Marker | null>(null);
  const lastFittedBoundsKeyRef = useRef<string>("");
  const [mapLoaded, setMapLoaded] = useState<boolean>(false);
  const [compassBearing, setCompassBearing] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [legendOpen, setLegendOpen] = useState<boolean>(true);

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
      if (searchMarkerRef.current) {
        searchMarkerRef.current.remove();
        searchMarkerRef.current = null;
      }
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

      const resolvedType =
        bldg.listingType ??
        (rentUnits.length > 0 ? "rent" : saleUnits.length > 0 ? "sale" : null);
      const meta = getMapPinMeta({
        type: resolvedType,
        isPartnership: bldg.isPartnership,
        isBarter: bldg.isBarter
      });
      const isSelected = selectedBuildingId === bldg.id;

      const el = document.createElement("div");
      el.className = "group cursor-pointer select-none";
      el.title = `${meta.label} — ${bldg.name}`;
      el.setAttribute("aria-label", `${meta.label}: ${bldg.name}`);

      // Pure colored dot marker (shared color spec across Web & Mobile, zero innerHTML XSS)
      const outer = document.createElement("div");
      outer.style.width = isSelected ? "36px" : "28px";
      outer.style.height = isSelected ? "36px" : "28px";
      outer.style.borderRadius = "9999px";
      outer.style.display = "flex";
      outer.style.alignItems = "center";
      outer.style.justifyContent = "center";
      outer.style.backgroundColor = meta.glowColor;
      outer.style.border = isSelected ? `2px solid #ffffff` : `1px solid ${meta.ringColor}`;
      outer.style.boxShadow = isSelected
        ? `0 0 18px ${meta.color}`
        : `0 2px 10px rgba(2, 6, 23, 0.7)`;
      outer.style.transition = "transform 180ms ease, box-shadow 180ms ease";

      const dot = document.createElement("div");
      dot.style.width = isSelected ? "16px" : "13px";
      dot.style.height = isSelected ? "16px" : "13px";
      dot.style.borderRadius = "9999px";
      dot.style.backgroundColor = meta.color;
      dot.style.border = "2px solid #ffffff";
      dot.style.boxShadow = `0 0 8px ${meta.color}`;

      outer.appendChild(dot);
      el.appendChild(outer);

      el.addEventListener("mouseenter", () => {
        outer.style.transform = "scale(1.18)";
      });
      el.addEventListener("mouseleave", () => {
        outer.style.transform = "scale(1)";
      });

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

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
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

  // Fly to searched real place/street/neighborhood and drop a temporary focus pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusLocation) return;

    if (searchMarkerRef.current) {
      searchMarkerRef.current.remove();
      searchMarkerRef.current = null;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "yk-map-search-marker";
    if (focusLocation.label) {
      wrapper.title = `موقعیت جستجو‌شده: ${focusLocation.label}`;
      wrapper.setAttribute("aria-label", `موقعیت جستجو‌شده: ${focusLocation.label}`);
    }

    const ring1 = document.createElement("span");
    ring1.className = "yk-map-search-ring";

    const ring2 = document.createElement("span");
    ring2.className = "yk-map-search-ring yk-map-search-ring-delay";

    const pinBadge = document.createElement("div");
    pinBadge.className = "yk-map-search-pin";

    // Safe SVG MapPin icon via createElementNS (zero innerHTML)
    const svgNs = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "#ffffff");
    svg.setAttribute("stroke-width", "2.4");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    const path = document.createElementNS(svgNs, "path");
    path.setAttribute("d", "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z");
    const circle = document.createElementNS(svgNs, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "10");
    circle.setAttribute("r", "3");
    svg.appendChild(path);
    svg.appendChild(circle);

    pinBadge.appendChild(svg);
    wrapper.appendChild(ring1);
    wrapper.appendChild(ring2);
    wrapper.appendChild(pinBadge);

    searchMarkerRef.current = new maplibregl.Marker({ element: wrapper, anchor: "center" })
      .setLngLat([focusLocation.lng, focusLocation.lat])
      .addTo(map);

    map.flyTo({
      center: [focusLocation.lng, focusLocation.lat],
      zoom: focusLocation.zoom ?? 15.5,
      pitch: 0,
      bearing: 0,
      duration: 1100
    });
  }, [focusLocation]);

  const handleZoom = (delta: number) => {
    if (!mapRef.current) return;
    mapRef.current.easeTo({ zoom: mapRef.current.getZoom() + delta, duration: 300 });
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

      {/* Standard Bottom-Right Navigation Stack (Zoom, Fullscreen) */}
      <div className="absolute bottom-6 right-4 z-20 flex items-center gap-2 pointer-events-auto">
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

      {/* Unified Interactive Map Color Legend (visible on desktop & mobile web) */}
      <div className="absolute bottom-20 sm:bottom-6 left-4 z-20 pointer-events-auto">
        {legendOpen ? (
          <div className="bg-slate-950/92 backdrop-blur-md px-3 py-2.5 rounded-2xl border border-slate-700/80 shadow-2xl max-w-[280px] sm:max-w-none">
            <div className="flex items-center justify-between gap-3 mb-2 sm:mb-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  راهنمای رنگ نقاط{onToggleDealType ? " (کلیک برای فیلتر)" : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLegendOpen(false)}
                className="text-slate-400 hover:text-white transition-colors p-0.5 cursor-pointer"
                aria-label="بستن راهنمای رنگ‌ها"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 text-[11px]">
              {MAP_PIN_LEGEND.map((item) => {
                const isActive = activeDealTypes.includes(item.key);
                const interactive = Boolean(onToggleDealType);
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!interactive}
                    onClick={() => onToggleDealType?.(item.key)}
                    className={`flex items-center gap-1.5 whitespace-nowrap px-2 py-1 rounded-xl border transition-all ${
                      interactive ? "cursor-pointer hover:border-slate-500" : "cursor-default"
                    } ${
                      isActive
                        ? "bg-slate-800 text-white font-black border-white/80"
                        : "bg-slate-900/60 text-slate-200 font-semibold border-slate-800"
                    }`}
                    style={
                      isActive
                        ? { borderColor: item.color, boxShadow: `0 0 10px ${item.glowColor}` }
                        : undefined
                    }
                    title={interactive ? `فیلتر فقط ${item.label}` : item.label}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border-[1.5px] border-white"
                      style={{
                        backgroundColor: item.color,
                        boxShadow: `0 0 8px ${item.color}`
                      }}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {/* Web-only legend entry for animated blue search location marker */}
              <div
                className="col-span-2 sm:col-span-1 flex items-center gap-1.5 whitespace-nowrap px-2 py-1 rounded-xl border border-sky-500/35 bg-sky-950/40 text-sky-200 font-semibold sm:mr-1"
                title="نشانگر آبی‌رنگ منطقه یا خیابان جستجو‌شده در نقشه وب"
              >
                <span className="yk-map-search-legend-dot">
                  <span
                    className="w-3.5 h-3.5 rounded-full flex items-center justify-center border border-white"
                    style={{
                      background: "linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)",
                      boxShadow: "0 0 8px rgba(56, 189, 248, 0.8)"
                    }}
                  >
                    <MapPin className="w-2.5 h-2.5 text-white" />
                  </span>
                </span>
                <span>مکان جستجو‌شده</span>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLegendOpen(true)}
            className="flex items-center gap-1.5 bg-slate-950/92 hover:bg-slate-900 backdrop-blur-md px-3 py-2 rounded-2xl border border-slate-700/80 text-xs font-bold text-slate-200 shadow-xl cursor-pointer transition-colors"
            aria-label="نمایش راهنمای رنگ نقاط نقشه"
          >
            <Info className="w-3.5 h-3.5 text-amber-400" />
            <span>راهنمای رنگ‌ها</span>
          </button>
        )}
      </div>
    </div>
  );
}
