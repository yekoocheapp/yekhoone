import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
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
} from "@maplibre/maplibre-react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import BottomSheet, { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { Image } from "expo-image";
import {
  Compass,
  LocateFixed,
  PenTool,
  Trash2,
  X,
} from "lucide-react-native";
import {
  findProvinceShared,
  formatPriceCommas,
  formatPropertyPriceLabel,
  getEffectivePricePerMeter,
  toPersianDigits,
  type MapPinItem,
  type PolygonPoint,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { COLORS, FONTS, RADIUS, SPACING } from "../../src/theme/tokens";
import brightDarkStyle from "../../src/assets/bright-dark-style.json";

type ScreenPoint = { x: number; y: number };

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
  const { activeProvince, activeCity } = useApp();

  const provinceMeta = useMemo(() => findProvinceShared(activeProvince), [activeProvince]);
  const [drawMode, setDrawMode] = useState(false);
  const [isDrawingStroke, setIsDrawingStroke] = useState(false);
  const [strokePoints, setStrokePoints] = useState<ScreenPoint[]>([]);
  const [polygon, setPolygon] = useState<PolygonPoint[]>([]);
  const [selectedPin, setSelectedPin] = useState<MapPinItem | null>(null);

  const { data, isFetching } = useQuery({
    queryKey: ["map-bounds", activeProvince, activeCity, polygon],
    queryFn: () =>
      apiClient.getMapBounds({
        province: activeProvince,
        city: activeCity,
        polygon: polygon.length >= 3 ? polygon : undefined,
      }),
  });

  const pins = useMemo(() => data?.properties || [], [data?.properties]);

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

  return (
    <SafeAreaView style={styles.root}>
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
          compass
          logo={false}
          attribution={false}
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
            const borderColor = pin.isPartnership
              ? COLORS.emerald
              : pin.isBarter
                ? COLORS.sky
                : COLORS.amber;
            const textColor = pin.isPartnership
              ? COLORS.emeraldLight
              : pin.isBarter
                ? COLORS.skyLight
                : COLORS.amberLight;

            return (
              <ViewAnnotation
                key={pin.id}
                id={`pin-${pin.id}`}
                lngLat={[pin.lng, pin.lat]}
                onPress={() => handleSelectPin(pin)}
              >
                <View
                  style={[
                    styles.pinPill,
                    { borderColor },
                    isSelected && styles.pinPillSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.pinText,
                      { color: isSelected ? "#020617" : textColor },
                    ]}
                  >
                    {formatPropertyPriceLabel(pin)}
                  </Text>
                </View>
              </ViewAnnotation>
            );
          })}
        </Map>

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
      <View style={styles.topOverlay}>
        <View style={styles.cityChip}>
          <Compass size={15} color={COLORS.amber} />
          <Text style={styles.cityChipText}>
            {polygon.length >= 3
              ? `محدوده انتخابی · ${toPersianDigits(pins.length)} ملک`
              : `اطلس ${activeCity} · ${toPersianDigits(pins.length)} ملک`}
          </Text>
          {isFetching ? <ActivityIndicator size="small" color={COLORS.amber} /> : null}
        </View>

        <View style={styles.controlsRight}>
          <Pressable onPress={handleFlyToGps} style={styles.circleControl}>
            <LocateFixed size={16} color={COLORS.amberLight} />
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
            <PenTool size={14} color={drawMode ? "#020617" : COLORS.amberLight} />
            <Text style={[styles.drawBtnText, drawMode && styles.drawBtnTextActive]}>
              {drawMode ? "لغو رسم" : "رسم محدوده"}
            </Text>
          </Pressable>

          {polygon.length > 0 ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                strokePointsRef.current = [];
                setStrokePoints([]);
                setPolygon([]);
              }}
              style={styles.clearBtn}
            >
              <Trash2 size={15} color={COLORS.rose} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {drawMode ? (
        <View pointerEvents="none" style={styles.drawBanner}>
          <Text style={styles.drawBannerText}>
            {isDrawingStroke
              ? "در حال رسم... انگشت را بردارید تا محدوده ثبت شود"
              : "انگشت خود را روی نقشه بکشید و دور محدوده خط بکشید"}
          </Text>
        </View>
      ) : null}

      {/* Draggable Native Bottom Sheet Property Deck */}
      <BottomSheet
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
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
          renderItem={({ item }: { item: MapPinItem }) => (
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
                <Text style={styles.deckTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.deckMeta} numberOfLines={1}>
                  {item.district} · {toPersianDigits(item.meters)} متر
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
          )}
        />
      </BottomSheet>
    </SafeAreaView>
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
    top: 44,
    left: SPACING.md,
    right: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  cityChip: {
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
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  controlsRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
  },
  circleControl: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  drawBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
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
  clearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  drawBanner: {
    position: "absolute",
    top: 94,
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
  pinPill: {
    backgroundColor: "#0f172a",
    borderWidth: 1.5,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pinPillSelected: {
    backgroundColor: COLORS.amber,
    borderColor: "#ffffff",
  },
  pinText: {
    fontFamily: FONTS.black,
    fontSize: 11,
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
  deckTitle: {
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
