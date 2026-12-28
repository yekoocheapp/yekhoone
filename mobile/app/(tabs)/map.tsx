import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useRouter } from "expo-router";
import {
  Camera,
  GeoJSONSource,
  Layer,
  LogManager,
  Map,
  UserLocation,
  ViewAnnotation,
  type CameraRef,
  type MapRef,
  type ViewStateChangeEvent,
} from "@maplibre/maplibre-react-native";
import Svg, { Circle, Line, Path, Polygon } from "react-native-svg";
import BottomSheet, { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { Image } from "expo-image";
import {
  Compass,
  Info,
  LocateFixed,
  PenTool,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react-native";
import {
  EMPTY_UNIVERSAL_FILTER,
  MAP_PIN_LEGEND,
  buildActiveFilterChips,
  countActiveUniversalFilters,
  findProvinceShared,
  formatPriceCommas,
  formatPropertyPriceLabel,
  getEffectiveDealTypes,
  getEffectivePricePerMeter,
  getMapPinMeta,
  matchesUniversalPropertyFilter,
  toPersianDigits,
  type FilterableDealType,
  type MapPinItem,
  type PolygonPoint,
  type UniversalPropertyFilter,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { MobileModuleGate } from "../../src/components/MobileModuleGate";
import { apiClient } from "../../src/services/api";
import { FilterStudioModal } from "../../src/components/FilterStudioModal";
import { COLORS, FONTS, RADIUS, SPACING } from "../../src/theme/tokens";
import brightDarkStyle from "../../src/assets/bright-dark-style.json";

type ScreenPoint = { x: number; y: number };

const COMPASS_SIZE = 42;
const COMPASS_MARGIN = 12;

function normalizeBearing(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return mod > 180 ? mod - 360 : mod;
}

function perpendicularDistance(pt: ScreenPoint, lineStart: ScreenPoint, lineEnd: ScreenPoint): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const magSq = dx * dx + dy * dy;
  if (magSq === 0) {
    return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  }
  const numerator = Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x);
  return numerator / Math.sqrt(magSq);
}

function rdpSimplify(points: ScreenPoint[], epsilon: number): ScreenPoint[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const dist = perpendicularDistance(points[i], points[0], points[end]);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

function simplifyFreehandPath(points: ScreenPoint[], maxVertices = 48): ScreenPoint[] {
  if (points.length <= 3) return points;
  let epsilon = 4;
  let simplified = rdpSimplify(points, epsilon);
  while (simplified.length > maxVertices && epsilon < 64) {
    epsilon *= 1.5;
    simplified = rdpSimplify(points, epsilon);
  }
  return simplified;
}

function buildSvgPath(points: ScreenPoint[]): string {
  if (points.length === 0) return "";
  return points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
}

LogManager.onLog(({ level, message }) => {
  if (
    (level === "error" || level === "warn") &&
    (message.includes("Failed to load tile") ||
      message.includes("Read timed out") ||
      message.includes("Unable to resolve host") ||
      message.includes("Request failed"))
  ) {
    return true;
  }
  return false;
});

export default function AtlasMapScreen() {
  const router = useRouter();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);
  const sheetRef = useRef<BottomSheet>(null);
  const strokePointsRef = useRef<ScreenPoint[]>([]);
  const mapSizeRef = useRef({ width: 0, height: 0 });
  const { activeProvince, activeCity, isModuleEnabled } = useApp();
  const mapEnabled = isModuleEnabled("mapAtlas");

  const provinceMeta = useMemo(() => findProvinceShared(activeProvince), [activeProvince]);
  const [drawMode, setDrawMode] = useState(false);
  const [isDrawingStroke, setIsDrawingStroke] = useState(false);
  const [strokePoints, setStrokePoints] = useState<ScreenPoint[]>([]);
  const [polygon, setPolygon] = useState<PolygonPoint[]>([]);
  const [selectedPin, setSelectedPin] = useState<MapPinItem | null>(null);
  const [isRotated, setIsRotated] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [legendOpen, setLegendOpen] = useState(true);
  const [mapFilters, setMapFilters] = useState<UniversalPropertyFilter>(EMPTY_UNIVERSAL_FILTER);
  const [filterStudioOpen, setFilterStudioOpen] = useState(false);
  const isRotatedRef = useRef(false);

  const animatedSheetTop = useSharedValue(640);
  const topOverlayBottom = useSharedValue(96);
  const bearingDeg = useSharedValue(0);

  const { data, isFetching } = useQuery({
    queryKey: ["map-bounds", activeProvince, activeCity, polygon],
    queryFn: () =>
      apiClient.getMapBounds({
        province: activeProvince,
        city: activeCity,
        polygon: polygon.length >= 3 ? polygon : undefined,
      }),
    enabled: mapEnabled,
  });

  const rawPins = useMemo(() => data?.properties || [], [data?.properties]);
  const pins = useMemo(
    () => rawPins.filter((p) => matchesUniversalPropertyFilter(p, mapFilters)),
    [rawPins, mapFilters]
  );
  const activeDealTypes = useMemo(() => getEffectiveDealTypes(mapFilters), [mapFilters]);
  const activeFilterCount = useMemo(() => countActiveUniversalFilters(mapFilters), [mapFilters]);
  const activeFilterChips = useMemo(() => buildActiveFilterChips(mapFilters), [mapFilters]);

  const handleToggleDealFilter = useCallback((deal: FilterableDealType) => {
    Haptics.selectionAsync().catch(() => undefined);
    setMapFilters((prev) => {
      const curr = getEffectiveDealTypes(prev);
      const next = curr.includes(deal) ? curr.filter((d) => d !== deal) : [...curr, deal];
      return {
        ...prev,
        dealType: "all",
        dealTypes: next.length > 0 ? next : undefined,
      };
    });
  }, []);

  const polygonGeoJson = useMemo(() => {
    if (polygon.length < 2) return null;
    const coords = polygon.map((p) => [p.lng, p.lat]);
    if (polygon.length >= 3) {
      coords.push([polygon[0].lng, polygon[0].lat]);
      return {
        type: "FeatureCollection" as const,
        features: [
          {
            type: "Feature" as const,
            properties: {},
            geometry: {
              type: "Polygon" as const,
              coordinates: [coords],
            },
          },
        ],
      };
    }
    return {
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          properties: {},
          geometry: {
            type: "LineString" as const,
            coordinates: coords,
          },
        },
      ],
    };
  }, [polygon]);

  const handleMapPress = useCallback(() => {
    if (!drawMode) {
      setSelectedPin(null);
    }
  }, [drawMode]);

  const handleMapLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    mapSizeRef.current = { width, height };
  }, []);

  const handleTopOverlayLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      topOverlayBottom.value = y + height;
    },
    [topOverlayBottom]
  );

  const handleRegionChange = useCallback(
    (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
      const nextBearing = e.nativeEvent?.bearing ?? 0;
      bearingDeg.value = nextBearing;
      const rotated = Math.abs(normalizeBearing(nextBearing)) > 1.5;
      if (rotated !== isRotatedRef.current) {
        isRotatedRef.current = rotated;
        setIsRotated(rotated);
      }
    },
    [bearingDeg]
  );

  const handleResetNorth = useCallback(async () => {
    Haptics.selectionAsync().catch(() => undefined);
    try {
      await cameraRef.current?.setStop({
        bearing: 0,
        duration: 350,
        easing: "ease",
      });
    } catch {
      try {
        const vs = await mapRef.current?.getViewState();
        if (vs) {
          cameraRef.current?.easeTo({
            center: vs.center,
            zoom: vs.zoom,
            pitch: vs.pitch,
            bearing: 0,
            duration: 350,
          });
        }
      } catch {
        // Ignore if map is not ready
      }
    }
  }, []);

  const compassWrapStyle = useAnimatedStyle(() => {
    const desiredTop = animatedSheetTop.value - COMPASS_SIZE - COMPASS_MARGIN;
    const minVisibleTop = topOverlayBottom.value + COMPASS_MARGIN;
    const hasSpace = desiredTop >= minVisibleTop;
    const visible = isRotated && !drawMode && !sheetExpanded && hasSpace;
    return {
      transform: [{ translateY: Math.max(minVisibleTop, desiredTop) }],
      opacity: withTiming(visible ? 1 : 0, { duration: 180 }),
    };
  }, [isRotated, drawMode, sheetExpanded]);

  const compassNeedleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-bearingDeg.value}deg` }],
  }));

  const clampScreenPoint = useCallback((x: number, y: number): ScreenPoint => {
    const { width, height } = mapSizeRef.current;
    return {
      x: width > 0 ? Math.max(0, Math.min(width, x)) : Math.max(0, x),
      y: height > 0 ? Math.max(0, Math.min(height, y)) : Math.max(0, y),
    };
  }, []);

  const handleStrokeStart = useCallback(
    (e: GestureResponderEvent) => {
      const pt = clampScreenPoint(e.nativeEvent.locationX, e.nativeEvent.locationY);
      strokePointsRef.current = [pt];
      setStrokePoints([pt]);
      setIsDrawingStroke(true);
      setPolygon([]);
      setSelectedPin(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    },
    [clampScreenPoint]
  );

  const handleStrokeMove = useCallback(
    (e: GestureResponderEvent) => {
      const pt = clampScreenPoint(e.nativeEvent.locationX, e.nativeEvent.locationY);
      const list = strokePointsRef.current;
      const last = list[list.length - 1];
      if (!last) {
        strokePointsRef.current = [pt];
        setStrokePoints([pt]);
        return;
      }
      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      if (dx * dx + dy * dy >= 36) {
        list.push(pt);
        setStrokePoints([...list]);
      }
    },
    [clampScreenPoint]
  );

  const handleStrokeEnd = useCallback(async () => {
    setIsDrawingStroke(false);
    const raw = strokePointsRef.current;
    if (raw.length < 4) {
      strokePointsRef.current = [];
      setStrokePoints([]);
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of raw) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    if (Math.max(maxX - minX, maxY - minY) < 24 || !mapRef.current) {
      strokePointsRef.current = [];
      setStrokePoints([]);
      return;
    }

    try {
      const simplified = simplifyFreehandPath(raw, 48);
      const unprojected = await Promise.all(
        simplified.map((p) => mapRef.current!.unproject([p.x, p.y]))
      );
      const geoPoints: PolygonPoint[] = unprojected
        .filter((coord) => Array.isArray(coord) && Number.isFinite(coord[0]) && Number.isFinite(coord[1]))
        .map(([lng, lat]) => ({
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        }));

      if (geoPoints.length >= 3) {
        setPolygon(geoPoints);
        setDrawMode(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }
    } catch {
      Alert.alert("خطا", "تبدیل محدوده رسم‌شده روی نقشه انجام نشد.");
    } finally {
      strokePointsRef.current = [];
      setStrokePoints([]);
    }
  }, []);

  const handleFlyToGps = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("دسترسی موقعیت", "برای نمایش موقعیت فعلی روی نقشه، دسترسی GPS لازم است.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      cameraRef.current?.flyTo({
        center: [pos.coords.longitude, pos.coords.latitude],
        zoom: 14.5,
        duration: 900,
      });
      Haptics.selectionAsync().catch(() => undefined);
    } catch {
      Alert.alert("خطا", "دریافت موقعیت GPS انجام نشد.");
    }
  };

  const handleSelectPin = (pin: MapPinItem) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedPin(pin);
    cameraRef.current?.easeTo({
      center: [pin.lng, pin.lat],
      zoom: 14,
      duration: 500,
    });
    sheetRef.current?.snapToIndex(1);
  };

  const snapPoints = useMemo(() => ["18%", "45%", "82%"], []);
  const liveSvgPath = useMemo(() => buildSvgPath(strokePoints), [strokePoints]);

  if (!mapEnabled) {
    return (
      <MobileModuleGate moduleId="mapAtlas" backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.mapContainer} onLayout={handleMapLayout}>
        <Map
          ref={mapRef}
          style={styles.map}
          mapStyle={brightDarkStyle as never}
          onPress={handleMapPress}
          dragPan={!drawMode}
          touchZoom={!drawMode}
          touchRotate={!drawMode}
          touchPitch={!drawMode}
          compass={false}
          logo={false}
          attribution={false}
          onRegionIsChanging={handleRegionChange}
          onRegionDidChange={handleRegionChange}
        >
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: [provinceMeta.center.lng, provinceMeta.center.lat],
              zoom: 11.8,
              pitch: 32,
            }}
          />
          <UserLocation />

          {polygonGeoJson ? (
            <GeoJSONSource id="search-polygon-src" data={polygonGeoJson}>
              <Layer
                id="search-polygon-fill"
                type="fill"
                paint={{ "fill-color": "#f59e0b", "fill-opacity": 0.16 }}
              />
              <Layer
                id="search-polygon-line"
                type="line"
                paint={{ "line-color": "#fbbf24", "line-width": 2.5 }}
              />
            </GeoJSONSource>
          ) : null}

          {pins.map((pin) => {
            const isSelected = selectedPin?.id === pin.id;
            const meta = getMapPinMeta(pin);

            return (
              <ViewAnnotation
                key={`pin-${pin.id}-${meta.key}-${isSelected ? "1" : "0"}`}
                id={`pin-${pin.id}`}
                lngLat={[pin.lng, pin.lat]}
                anchor="center"
                onPress={() => handleSelectPin(pin)}
              >
                <View
                  style={[
                    styles.dotHalo,
                    {
                      backgroundColor: meta.glowColor,
                      borderColor: isSelected ? "#ffffff" : meta.ringColor,
                    },
                    isSelected && styles.dotHaloSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.dotCore,
                      { backgroundColor: meta.color },
                      isSelected && styles.dotCoreSelected,
                    ]}
                  />
                </View>
              </ViewAnnotation>
            );
          })}
        </Map>

        {!drawMode && activeFilterChips.length > 0 ? (
          <View pointerEvents="box-none" style={styles.activeChipsWrap}>
            {activeFilterChips.slice(0, 6).map((chip) => (
              <Pressable
                key={chip.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setMapFilters((prev) => chip.clear(prev));
                }}
                style={styles.activeChip}
              >
                <Text style={styles.activeChipText}>{chip.label}</Text>
                <X size={11} color={COLORS.textMuted} />
              </Pressable>
            ))}
            {activeFilterChips.length > 6 ? (
              <Pressable
                onPress={() => setFilterStudioOpen(true)}
                style={styles.activeChip}
              >
                <Text style={styles.activeChipText}>
                  +{toPersianDigits(activeFilterChips.length - 6)}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setMapFilters(EMPTY_UNIVERSAL_FILTER)}
              style={styles.clearAllChip}
            >
              <Text style={styles.clearAllChipText}>حذف همه</Text>
            </Pressable>
          </View>
        ) : null}

        {drawMode ? (
          <View
            style={styles.drawOverlay}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={handleStrokeStart}
            onResponderMove={handleStrokeMove}
            onResponderRelease={handleStrokeEnd}
            onResponderTerminate={handleStrokeEnd}
          >
            {strokePoints.length > 0 ? (
              <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Path
                  d={liveSvgPath}
                  stroke="rgba(251, 191, 36, 0.28)"
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <Path
                  d={liveSvgPath}
                  stroke="#fbbf24"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill={strokePoints.length >= 3 ? "rgba(245, 158, 11, 0.16)" : "none"}
                />
                {strokePoints.length >= 3 ? (
                  <Line
                    x1={strokePoints[strokePoints.length - 1].x}
                    y1={strokePoints[strokePoints.length - 1].y}
                    x2={strokePoints[0].x}
                    y2={strokePoints[0].y}
                    stroke="rgba(251, 191, 36, 0.6)"
                    strokeWidth={1.5}
                    strokeDasharray="6,6"
                  />
                ) : null}
                <Circle
                  cx={strokePoints[0].x}
                  cy={strokePoints[0].y}
                  r={5}
                  fill="#fbbf24"
                  stroke="#020617"
                  strokeWidth={1.5}
                />
              </Svg>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Top Floating Atlas Controls */}
      <View
        pointerEvents="box-none"
        style={styles.topOverlay}
        onLayout={handleTopOverlayLayout}
      >
        <View pointerEvents="box-none" style={styles.topRow}>
          <View style={styles.cityChip}>
            <Compass size={15} color={COLORS.amber} />
            <Text style={styles.cityChipText} numberOfLines={1} ellipsizeMode="tail">
              {polygon.length >= 3
                ? `محدوده · ${toPersianDigits(pins.length)} ملک`
                : `اطلس ${activeCity} · ${toPersianDigits(pins.length)} ملک`}
            </Text>
            {isFetching ? <ActivityIndicator size="small" color={COLORS.amber} /> : null}
          </View>

          <View style={styles.controlsGroup}>
            <Pressable
              onPress={handleFlyToGps}
              style={styles.circleControl}
              accessibilityLabel="موقعیت فعلی من"
            >
              <LocateFixed size={15} color={COLORS.amberLight} />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setFilterStudioOpen(true);
              }}
              style={[
                styles.circleControl,
                activeFilterCount > 0 && styles.filterControlActive,
              ]}
              accessibilityLabel="فیلترهای پیشرفته نقشه"
            >
              <SlidersHorizontal
                size={15}
                color={activeFilterCount > 0 ? "#020617" : COLORS.amberLight}
              />
              {activeFilterCount > 0 ? (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>
                    {toPersianDigits(activeFilterCount)}
                  </Text>
                </View>
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setDrawMode((prev) => {
                  const next = !prev;
                  if (next) {
                    sheetRef.current?.snapToIndex(0);
                  }
                  strokePointsRef.current = [];
                  setStrokePoints([]);
                  setIsDrawingStroke(false);
                  return next;
                });
              }}
              style={[styles.drawBtn, drawMode && styles.drawBtnActive]}
            >
              <PenTool size={13} color={drawMode ? "#020617" : COLORS.amberLight} />
              <Text style={[styles.drawBtnText, drawMode && styles.drawBtnTextActive]}>
                {drawMode ? "لغو" : "محدوده"}
              </Text>
            </Pressable>
          </View>
        </View>

        {!drawMode ? (
          <View pointerEvents="box-none" style={styles.secondaryRow}>
            {legendOpen ? (
              <View style={styles.legendCard}>
                <View style={styles.legendHeader}>
                  <View style={styles.legendTitleRow}>
                    <Info size={12} color={COLORS.amber} />
                    <Text style={styles.legendTitle}>راهنمای رنگ‌ها (لمس برای فیلتر)</Text>
                  </View>
                  <Pressable
                    onPress={() => setLegendOpen(false)}
                    hitSlop={8}
                    accessibilityLabel="بستن راهنمای رنگ‌ها"
                  >
                    <X size={13} color={COLORS.textMuted} />
                  </Pressable>
                </View>
                <View style={styles.legendItems}>
                  {MAP_PIN_LEGEND.map((item) => {
                    const active = activeDealTypes.includes(item.key);
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => handleToggleDealFilter(item.key)}
                        style={[
                          styles.legendItem,
                          active && {
                            backgroundColor: `${item.color}28`,
                            borderColor: item.color,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.legendDot,
                            {
                              backgroundColor: item.color,
                              shadowColor: item.color,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.legendLabel,
                            active && { color: "#ffffff", fontFamily: FONTS.black },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => setLegendOpen(true)}
                style={styles.legendToggleChip}
                accessibilityLabel="نمایش راهنمای رنگ‌های نقشه"
              >
                <Info size={13} color={COLORS.amber} />
                <Text style={styles.legendToggleText}>راهنمای رنگ‌ها</Text>
              </Pressable>
            )}

            {polygon.length > 0 ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  strokePointsRef.current = [];
                  setStrokePoints([]);
                  setPolygon([]);
                }}
                style={styles.clearBtn}
                accessibilityLabel="حذف محدوده رسم‌شده"
              >
                <Trash2 size={14} color={COLORS.rose} />
                <Text style={styles.clearBtnText}>حذف محدوده</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {!drawMode && activeFilterChips.length > 0 ? (
          <View pointerEvents="box-none" style={styles.activeChipsWrap}>
            {activeFilterChips.slice(0, 6).map((chip) => (
              <Pressable
                key={chip.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setMapFilters((prev) => chip.clear(prev));
                }}
                style={styles.activeChip}
              >
                <Text style={styles.activeChipText}>{chip.label}</Text>
                <X size={11} color={COLORS.textMuted} />
              </Pressable>
            ))}
            {activeFilterChips.length > 6 ? (
              <Pressable
                onPress={() => setFilterStudioOpen(true)}
                style={styles.activeChip}
              >
                <Text style={styles.activeChipText}>
                  +{toPersianDigits(activeFilterChips.length - 6)}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => setMapFilters(EMPTY_UNIVERSAL_FILTER)}
              style={styles.clearAllChip}
            >
              <Text style={styles.clearAllChipText}>حذف همه</Text>
            </Pressable>
          </View>
        ) : null}

        {drawMode ? (
          <View pointerEvents="none" style={styles.drawBanner}>
            <Text style={styles.drawBannerText}>
              {isDrawingStroke
                ? "در حال رسم... انگشت را بردارید تا محدوده ثبت شود"
                : "انگشت خود را روی نقشه بکشید و دور محدوده خط بکشید"}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Bottom-Left Physical North Reset Compass (follows BottomSheet edge) */}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.compassOverlay, compassWrapStyle]}
      >
        <Pressable
          onPress={handleResetNorth}
          disabled={!isRotated || drawMode || sheetExpanded}
          style={({ pressed }) => [
            styles.compassBtn,
            pressed && styles.compassBtnPressed,
          ]}
          accessibilityLabel="تنظیم شمال نقشه"
        >
          <Animated.View style={compassNeedleStyle}>
            <Svg width={26} height={26} viewBox="0 0 26 26">
              <Polygon points="13,2 17,13 9,13" fill="#f43f5e" />
              <Polygon points="13,24 17,13 9,13" fill="#e2e8f0" />
              <Circle cx="13" cy="13" r="2" fill="#0f172a" />
            </Svg>
          </Animated.View>
        </Pressable>
      </Animated.View>

      {/* Draggable Native Bottom Sheet Property Deck */}
      <BottomSheet
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        animatedPosition={animatedSheetTop}
        onChange={(idx) => setSheetExpanded(idx >= 2)}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>
            {selectedPin
              ? selectedPin.title
              : `${toPersianDigits(pins.length)} فایل در محدوده ${activeCity}`}
          </Text>
          {selectedPin ? (
            <Pressable onPress={() => setSelectedPin(null)}>
              <X size={18} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <BottomSheetFlatList
          data={selectedPin ? [selectedPin, ...pins.filter((p) => p.id !== selectedPin.id)] : pins}
          keyExtractor={(item: MapPinItem) => String(item.id)}
          contentContainerStyle={styles.sheetList}
          renderItem={({ item }: { item: MapPinItem }) => {
            const meta = getMapPinMeta(item);
            return (
            <Pressable
              onPress={() => router.push(`/property/${item.id}`)}
              style={[
                styles.deckRow,
                selectedPin?.id === item.id && styles.deckRowSelected,
              ]}
            >
              <Image
                source={{ uri: item.images?.[0] || "https://yekhoone.ir/tehran-night-hero.jpg" }}
                style={styles.deckThumb}
                contentFit="cover"
              />
              <View style={styles.deckInfo}>
                <View style={styles.deckTitleRow}>
                  <View
                    style={[
                      styles.deckCategoryDot,
                      { backgroundColor: meta.color },
                    ]}
                  />
                  <Text style={styles.deckTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                </View>
                <Text style={styles.deckMeta} numberOfLines={1}>
                  {meta.label} · {item.district} · {toPersianDigits(item.meters)} متر
                  {item.isPartnership ? (
                    <>
                      {item.frontageMeters ? ` · بر ${toPersianDigits(item.frontageMeters)}م` : ""}
                      {item.streetWidth ? ` · گذر ${toPersianDigits(item.streetWidth)}م` : ""}
                      {item.partnershipTerms?.netAreaMeters
                        ? ` · خالص ${toPersianDigits(item.partnershipTerms.netAreaMeters)}م`
                        : ""}
                      {item.partnershipTerms?.zoningCode ? ` · ${item.partnershipTerms.zoningCode}` : ""}
                    </>
                  ) : null}
                </Text>
                <Text style={styles.deckPrice}>
                  {formatPropertyPriceLabel(item)}
                  {!item.isPartnership && item.type !== "rent" && item.postKind !== "buyer_request"
                    ? (() => {
                        const ppm = getEffectivePricePerMeter(item.totalPrice, item.meters, item.pricePerMeter);
                        return ppm > 0 ? `  (متری ${formatPriceCommas(ppm)})` : "";
                      })()
                    : ""}
                </Text>
              </View>
            </Pressable>
            );
          }}
        />
      </BottomSheet>

      <FilterStudioModal
        visible={filterStudioOpen}
        onClose={() => setFilterStudioOpen(false)}
        value={mapFilters}
        onChange={setMapFilters}
        onReset={() => setMapFilters(EMPTY_UNIVERSAL_FILTER)}
        matchCount={pins.length}
        mode="map"
        activeCity={activeCity}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  mapContainer: { flex: 1, position: "relative" },
  map: { flex: 1 },
  drawOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "transparent",
    zIndex: 5,
  },
  topOverlay: {
    position: "absolute",
    top: SPACING.md,
    left: SPACING.md,
    right: SPACING.md,
    gap: SPACING.xs + 2,
    zIndex: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  cityChip: {
    flexShrink: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  cityChipText: {
    flexShrink: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  controlsGroup: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
  },
  circleControl: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  filterControlActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  filterBadge: {
    position: "absolute",
    top: -4,
    left: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    fontFamily: FONTS.black,
    fontSize: 9,
    color: "#020617",
  },
  drawBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  drawBtnActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  drawBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amberLight,
  },
  drawBtnTextActive: {
    color: "#020617",
    fontFamily: FONTS.black,
  },
  secondaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  legendCard: {
    flexShrink: 1,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 3,
    gap: 5,
  },
  legendHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  legendTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendTitle: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  legendItems: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 10,
    rowGap: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "rgba(15, 23, 42, 0.55)",
  },
  activeChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  activeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activeChipText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textPrimary,
  },
  clearAllChip: {
    backgroundColor: "rgba(30, 12, 20, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.6)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  clearAllChipText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.rose,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#ffffff",
  },
  legendLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textPrimary,
  },
  legendToggleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  legendToggleText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textPrimary,
  },
  clearBtn: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(30, 12, 20, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.65)",
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  clearBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.rose,
  },
  drawBanner: {
    alignSelf: "center",
    backgroundColor: "rgba(245, 158, 11, 0.94)",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
  },
  drawBannerText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: "#020617",
  },
  compassOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    direction: "ltr",
    alignItems: "flex-start",
    paddingHorizontal: SPACING.md,
    zIndex: 8,
  },
  compassBtn: {
    width: COMPASS_SIZE,
    height: COMPASS_SIZE,
    borderRadius: COMPASS_SIZE / 2,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  compassBtnPressed: {
    transform: [{ scale: 0.93 }],
    borderColor: COLORS.borderAmber,
  },
  dotHalo: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dotHaloSelected: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
  },
  dotCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  dotCoreSelected: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  sheetBg: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  sheetHandle: {
    backgroundColor: COLORS.textMuted,
    width: 44,
    height: 4,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: FONTS.black,
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  sheetList: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: 90,
    gap: SPACING.sm,
  },
  deckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    padding: SPACING.sm,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  deckRowSelected: {
    borderColor: COLORS.borderAmber,
    backgroundColor: COLORS.surfaceHigh,
  },
  deckThumb: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.md,
  },
  deckInfo: {
    flex: 1,
    gap: 3,
  },
  deckTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deckCategoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  deckTitle: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  deckMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  deckPrice: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: COLORS.amberLight,
    textAlign: "right",
  },
});
