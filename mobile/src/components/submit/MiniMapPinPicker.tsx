import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeSyntheticEvent,
} from "react-native";
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  type CameraRef,
  type ViewStateChangeEvent,
} from "@maplibre/maplibre-react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import {
  CheckCircle2,
  Compass,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  X,
} from "lucide-react-native";
import { LOCATION_RADIUS_PRESETS, toPersianDigits } from "@yekhoone/shared";
import brightDarkStyle from "../../assets/bright-dark-style.json";
import { reverseGeocodeLocation } from "../../services/api";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

function createGeoJsonCircle(lng: number, lat: number, radiusMeters: number, points = 64) {
  const coords: [number, number][] = [];
  const distanceKm = Math.max(50, radiusMeters) / 1000;
  const distanceX = distanceKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const distanceY = distanceKm / 110.574;

  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    coords.push([lng + distanceX * Math.cos(theta), lat + distanceY * Math.sin(theta)]);
  }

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

function formatRadiusFa(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${toPersianDigits(Number.isInteger(km) ? km : km.toFixed(1))} کیلومتر`;
  }
  return `${toPersianDigits(meters)} متر`;
}

function formatCoordsLtr(lat: number, lng: number): string {
  return `\u2066${lat.toFixed(5)}, ${lng.toFixed(5)}\u2069`;
}

interface MiniMapPinPickerProps {
  city: string;
  district: string;
  locationVisibility: "exact" | "approximate" | "hidden";
  onLocationVisibilityChange: (mode: "exact" | "approximate" | "hidden") => void;
  coords: { lat: number; lng: number };
  onCoordsChange: (next: { lat: number; lng: number }) => void;
  radiusMeters: number;
  onRadiusChange: (radius: number) => void;
  onSuggestedAddress: (suggested: string, autoApplyIfEmpty: boolean) => void;
}

export function MiniMapPinPicker({
  city,
  district,
  locationVisibility,
  onLocationVisibilityChange,
  coords,
  onCoordsChange,
  radiusMeters,
  onRadiusChange,
  onSuggestedAddress,
}: MiniMapPinPickerProps) {
  const modalCameraRef = useRef<CameraRef>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geocodeSeqRef = useRef(0);

  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [inlineGeocoding, setInlineGeocoding] = useState(false);
  const [inlineAddress, setInlineAddress] = useState<string>("");

  // Local draft states strictly isolated inside the Full-Screen Map Modal
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number }>(coords);
  const [draftRadius, setDraftRadius] = useState<number>(radiusMeters);
  const [draftAddress, setDraftAddress] = useState<string>("");
  const [isDraggingMap, setIsDraggingMap] = useState(false);
  const [modalGeocoding, setModalGeocoding] = useState(false);
  const [modalLocatingGps, setModalLocatingGps] = useState(false);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const runModalReverseGeocode = async (
    targetLat: number,
    targetLng: number,
    targetRadius: number,
  ) => {
    if (locationVisibility === "hidden") return;
    const seq = ++geocodeSeqRef.current;
    setModalGeocoding(true);
    try {
      const addr = await reverseGeocodeLocation({
        lat: targetLat,
        lng: targetLng,
        mode: locationVisibility,
        city,
        district,
        radius: targetRadius,
      });
      if (seq === geocodeSeqRef.current && addr) {
        setDraftAddress(addr);
      }
    } finally {
      if (seq === geocodeSeqRef.current) {
        setModalGeocoding(false);
      }
    }
  };

  const runInlineReverseGeocode = async (
    targetLat: number,
    targetLng: number,
    autoApply: boolean,
  ): Promise<string | null> => {
    if (locationVisibility === "hidden") return null;
    setInlineGeocoding(true);
    try {
      const addr = await reverseGeocodeLocation({
        lat: targetLat,
        lng: targetLng,
        mode: locationVisibility,
        city,
        district,
        radius: radiusMeters,
      });
      if (addr) {
        setInlineAddress(addr);
        onSuggestedAddress(addr, autoApply);
      }
      return addr;
    } finally {
      setInlineGeocoding(false);
    }
  };

  const openFullScreenMap = () => {
    if (locationVisibility === "hidden") return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDraftCoords({ lat: coords.lat, lng: coords.lng });
    setDraftRadius(radiusMeters);
    setDraftAddress(inlineAddress);
    setIsDraggingMap(false);
    setMapModalOpen(true);

    if (!inlineAddress) {
      void runModalReverseGeocode(coords.lat, coords.lng, radiusMeters);
    }
  };

  const closeFullScreenMap = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsDraggingMap(false);
    setMapModalOpen(false);
  };

  const handleRegionWillChange = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    if (e.nativeEvent?.userInteraction !== false) {
      setIsDraggingMap(true);
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  };

  const handleRegionDidChange = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    setIsDraggingMap(false);
    const center = e.nativeEvent?.center;
    if (!Array.isArray(center) || center.length < 2) return;

    const [lng, lat] = center;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    setDraftCoords({ lat, lng });

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      void runModalReverseGeocode(lat, lng, draftRadius);
    }, 350);
  };

  const handleInlineGps = async () => {
    if (locatingGps || locationVisibility === "hidden") return;
    setLocatingGps(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("دسترسی موقعیت مکانی", "لطفاً مجوز دسترسی به GPS را در تنظیمات گوشی فعال کنید.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      onCoordsChange(next);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await runInlineReverseGeocode(next.lat, next.lng, true);
    } catch {
      Alert.alert("خطا در GPS", "دریافت موقعیت فعلی ناموفق بود. لطفاً روی نقشه تمام‌صفحه انتخاب کنید.");
    } finally {
      setLocatingGps(false);
    }
  };

  const handleModalGps = async () => {
    if (modalLocatingGps) return;
    setModalLocatingGps(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("دسترسی موقعیت مکانی", "لطفاً مجوز دسترسی به GPS را در تنظیمات گوشی فعال کنید.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setDraftCoords(next);
      modalCameraRef.current?.flyTo({
        center: [next.lng, next.lat],
        zoom: locationVisibility === "exact" ? 16 : 14.2,
        duration: 600,
      });
      await runModalReverseGeocode(next.lat, next.lng, draftRadius);
    } catch {
      Alert.alert("خطا در GPS", "دریافت موقعیت مکانی فعلی با خطا مواجه شد.");
    } finally {
      setModalLocatingGps(false);
    }
  };

  const handleConfirmModalLocation = async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    onCoordsChange(draftCoords);
    if (draftRadius !== radiusMeters) {
      onRadiusChange(draftRadius);
    }

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setMapModalOpen(false);
    setIsDraggingMap(false);

    if (draftAddress) {
      setInlineAddress(draftAddress);
      onSuggestedAddress(draftAddress, true);
    } else {
      await runInlineReverseGeocode(draftCoords.lat, draftCoords.lng, true);
    }
  };

  const circleGeoJson = useMemo(
    () => createGeoJsonCircle(draftCoords.lng, draftCoords.lat, draftRadius),
    [draftCoords.lat, draftCoords.lng, draftRadius],
  );

  const areaLabel = district ? `${city}، ${district}` : city || "منطقه انتخاب‌شده";

  return (
    <View style={styles.container}>
      {/* Privacy Mode Selector */}
      <Text style={styles.label}>سطح نمایش موقعیت روی نقشه</Text>
      <View style={styles.modeGrid}>
        {(
          [
            { id: "exact", label: "نقطه دقیق", desc: "نمایش محل دقیق", Icon: MapPin },
            { id: "approximate", label: "محدوده تقریبی", desc: "دایره امنیتی", Icon: Compass },
            { id: "hidden", label: "مخفی", desc: "بدون نمایش پین", Icon: Lock },
          ] as const
        ).map((mode) => {
          const active = locationVisibility === mode.id;
          const IconComp = mode.Icon;
          return (
            <Pressable
              key={mode.id}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onLocationVisibilityChange(mode.id);
              }}
              style={[styles.modeCard, active && styles.modeCardActive]}
            >
              <IconComp
                size={18}
                color={active ? COLORS.amberLight : COLORS.textMuted}
              />
              <Text style={[styles.modeTitle, active && styles.modeTitleActive]}>
                {mode.label}
              </Text>
              <Text style={styles.modeDesc}>{mode.desc}</Text>
            </Pressable>
          );
        })}
      </View>

      {locationVisibility === "hidden" ? (
        <View style={styles.hiddenCard}>
          <Lock size={22} color={COLORS.amberLight} />
          <View style={styles.hiddenCopy}>
            <Text style={styles.hiddenTitle}>پین نقشه مخفی خواهد بود</Text>
            <Text style={styles.hiddenSub}>
              در آگهی فقط نام شهر و محله ({areaLabel}) نمایش داده می‌شود و مختصات دقیق منتشر نمی‌شود.
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.summaryCard}>
          {/* Status & Coordinates Header */}
          <View style={styles.summaryTopRow}>
            <View style={styles.statusBadge}>
              <CheckCircle2 size={14} color={COLORS.emeraldLight} />
              <Text style={styles.statusBadgeText}>
                {locationVisibility === "exact"
                  ? "پین دقیق نقشه"
                  : `محدوده ${formatRadiusFa(radiusMeters)}`}
              </Text>
            </View>

            <View style={styles.coordsPill}>
              <Text style={styles.coordsText}>{formatCoordsLtr(coords.lat, coords.lng)}</Text>
            </View>
          </View>

          {/* Current Street / Area Preview */}
          <View style={styles.previewBox}>
            <MapPin size={18} color={COLORS.amberLight} />
            <View style={styles.previewTextWrap}>
              <Text style={styles.previewArea}>{areaLabel}</Text>
              {inlineGeocoding ? (
                <View style={styles.inlineLoadingRow}>
                  <ActivityIndicator size="small" color={COLORS.amberLight} />
                  <Text style={styles.previewAddressMuted}>در حال دریافت آدرس پیشنهادی...</Text>
                </View>
              ) : (
                <Text style={styles.previewAddress} numberOfLines={2}>
                  {inlineAddress || "برای تنظیم دقیق پین ملک، نقشه تمام‌صفحه را باز کنید یا از GPS کمک بگیرید."}
                </Text>
              )}
            </View>
          </View>

          {/* Interactive Stylized Map Preview Trigger */}
          <Pressable
            onPress={openFullScreenMap}
            style={({ pressed }) => [styles.mapPreviewCard, pressed && { opacity: 0.92 }]}
          >
            <View pointerEvents="none" style={styles.mapSvgBg}>
              <Svg width="100%" height="100%" viewBox="0 0 360 162" preserveAspectRatio="xMidYMid slice">
                {/* Dark Slate Base */}
                <Rect x="0" y="0" width="360" height="162" fill="#081122" />

                {/* Urban City Blocks */}
                <Rect x="16" y="14" width="52" height="34" rx="5" fill="#0f1d36" />
                <Rect x="80" y="12" width="66" height="36" rx="5" fill="#132340" />
                <Rect x="158" y="14" width="44" height="34" rx="5" fill="#0f1d36" />
                <Rect x="214" y="16" width="58" height="32" rx="5" fill="#132340" />
                <Rect x="284" y="12" width="62" height="38" rx="5" fill="#0f1d36" />

                <Rect x="18" y="62" width="48" height="44" rx="5" fill="#132340" />
                <Rect x="78" y="60" width="68" height="46" rx="5" fill="#0f1d36" />
                <Rect x="216" y="62" width="54" height="42" rx="5" fill="#0f1d36" />
                <Rect x="282" y="64" width="64" height="40" rx="5" fill="#132340" />

                {/* Neighborhood Park Patch */}
                <Rect
                  x="156"
                  y="60"
                  width="48"
                  height="44"
                  rx="8"
                  fill="rgba(16, 185, 129, 0.16)"
                  stroke="rgba(52, 211, 153, 0.32)"
                  strokeWidth="1"
                />

                <Rect x="14" y="116" width="70" height="36" rx="5" fill="#0f1d36" />
                <Rect x="96" y="118" width="58" height="34" rx="5" fill="#132340" />
                <Rect x="166" y="116" width="64" height="36" rx="5" fill="#0f1d36" />
                <Rect x="242" y="118" width="102" height="34" rx="5" fill="#132340" />

                {/* Secondary Street Grid */}
                <Line x1="0" y1="54" x2="360" y2="54" stroke="#1b2c4a" strokeWidth="2.5" />
                <Line x1="0" y1="110" x2="360" y2="110" stroke="#1b2c4a" strokeWidth="2.5" />
                <Line x1="73" y1="0" x2="73" y2="162" stroke="#1b2c4a" strokeWidth="2" />
                <Line x1="152" y1="0" x2="152" y2="162" stroke="#1b2c4a" strokeWidth="2" />
                <Line x1="209" y1="0" x2="209" y2="162" stroke="#1b2c4a" strokeWidth="2" />
                <Line x1="278" y1="0" x2="278" y2="162" stroke="#1b2c4a" strokeWidth="2" />

                {/* Major Curved Avenues & Highway */}
                <Path
                  d="M -10 132 Q 110 82, 180 58 T 370 28"
                  fill="none"
                  stroke="#2b4166"
                  strokeWidth="5"
                />
                <Path
                  d="M -10 132 Q 110 82, 180 58 T 370 28"
                  fill="none"
                  stroke="rgba(245, 158, 11, 0.34)"
                  strokeWidth="1.5"
                />
                <Path
                  d="M 48 -8 Q 130 58, 180 58 T 326 170"
                  fill="none"
                  stroke="#2b4166"
                  strokeWidth="4"
                />

                {/* Mode-aware Target Overlay at (180, 58) */}
                {locationVisibility === "approximate" ? (
                  <Circle
                    cx="180"
                    cy="58"
                    r="40"
                    fill="rgba(245, 158, 11, 0.16)"
                    stroke="#fbbf24"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                ) : (
                  <>
                    <Circle
                      cx="180"
                      cy="58"
                      r="30"
                      fill="rgba(245, 158, 11, 0.08)"
                      stroke="rgba(251, 191, 36, 0.32)"
                      strokeWidth="1"
                    />
                    <Circle
                      cx="180"
                      cy="58"
                      r="18"
                      fill="rgba(245, 158, 11, 0.14)"
                      stroke="rgba(251, 191, 36, 0.45)"
                      strokeWidth="1"
                    />
                  </>
                )}
              </Svg>
            </View>

            {/* Floating Top-Right Map Badge */}
            <View pointerEvents="none" style={styles.mapPreviewBadge}>
              <MapIcon size={12} color={COLORS.amberLight} />
              <Text style={styles.mapPreviewBadgeText}>نمای نقشه</Text>
            </View>

            {/* Centered Floating Amber Pin */}
            <View pointerEvents="none" style={styles.mapPreviewPinWrap}>
              <View style={styles.mapPreviewPinCircle}>
                <MapPin size={18} color={COLORS.bg} />
              </View>
              <View style={styles.mapPreviewPinStem} />
              <View style={styles.mapPreviewPinDot} />
            </View>

            {/* Bottom Docked Primary CTA Bar */}
            <View pointerEvents="none" style={styles.mapPreviewCtaBar}>
              <MapIcon size={16} color={COLORS.bg} />
              <Text style={styles.mapPreviewCtaText}>انتخاب موقعیت روی نقشه تمام‌صفحه</Text>
              <Maximize2 size={15} color={COLORS.bg} />
            </View>
          </Pressable>

          <Pressable
            onPress={handleInlineGps}
            disabled={locatingGps}
            style={[styles.secondaryGpsBtn, locatingGps && { opacity: 0.7 }]}
          >
            {locatingGps ? (
              <ActivityIndicator size="small" color={COLORS.skyLight} />
            ) : (
              <LocateFixed size={16} color={COLORS.skyLight} />
            )}
            <Text style={styles.secondaryGpsBtnText}>
              {locatingGps ? "در حال دریافت موقعیت GPS..." : "موقعیت فعلی من (GPS)"}
            </Text>
          </Pressable>

          {/* Radius Selector when Approximate */}
          {locationVisibility === "approximate" ? (
            <View style={styles.radiusWrap}>
              <Text style={styles.radiusLabel}>
                شعاع تقریبی محله ({formatRadiusFa(radiusMeters)})
              </Text>
              <View style={styles.radiusChips}>
                {LOCATION_RADIUS_PRESETS.map((preset) => {
                  const active = radiusMeters === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        onRadiusChange(preset);
                      }}
                      style={[styles.radiusChip, active && styles.radiusChipActive]}
                    >
                      <Text style={[styles.radiusChipText, active && styles.radiusChipTextActive]}>
                        {formatRadiusFa(preset)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      )}

      {/* Full-Screen Dedicated MapLibre Pin Picker Modal (Isolated from ScrollView) */}
      <Modal
        visible={mapModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={closeFullScreenMap}
      >
        <SafeModalWrapper variant="fullscreen" backgroundColor={COLORS.bg}>
          <View style={styles.modalRoot}>
            {/* Full-Screen Interactive Map Surface */}
            <View style={styles.mapViewport}>
              <Map
                style={styles.fullMap}
                mapStyle={brightDarkStyle as React.ComponentProps<typeof Map>["mapStyle"]}
                dragPan={true}
                touchZoom={true}
                touchRotate={false}
                touchPitch={false}
                compass={true}
                logo={false}
                attribution={false}
                onRegionWillChange={handleRegionWillChange}
                onRegionDidChange={handleRegionDidChange}
              >
                <Camera
                  ref={modalCameraRef}
                  initialViewState={{
                    center: [draftCoords.lng, draftCoords.lat],
                    zoom: locationVisibility === "exact" ? 15.5 : 14,
                  }}
                />

                {locationVisibility === "approximate" ? (
                  <GeoJSONSource id="draft-radius-circle" data={circleGeoJson}>
                    <Layer
                      id="draft-radius-fill"
                      type="fill"
                      style={{
                        fillColor: "rgba(245, 158, 11, 0.22)",
                      }}
                    />
                    <Layer
                      id="draft-radius-line"
                      type="line"
                      style={{
                        lineColor: "#fbbf24",
                        lineWidth: 2,
                      }}
                    />
                  </GeoJSONSource>
                ) : null}
              </Map>

              {/* Center Snapp-Style Floating Pin */}
              <View pointerEvents="none" style={styles.centerPinOverlay}>
                <View
                  style={[
                    styles.pinHeadWrapper,
                    { transform: [{ translateY: isDraggingMap ? -28 : -18 }] },
                  ]}
                >
                  <View style={[styles.pinCircle, isDraggingMap && styles.pinCircleLifted]}>
                    <MapPin size={22} color={COLORS.bg} />
                  </View>
                  <View style={styles.pinStem} />
                </View>
                <View style={[styles.pinShadowDot, isDraggingMap && styles.pinShadowDotLifted]} />
              </View>
            </View>

            {/* Floating Top Header & Live Street Pill */}
            <View style={styles.floatingTopBar}>
              <Pressable onPress={closeFullScreenMap} style={styles.modalIconBtn}>
                <X size={20} color={COLORS.textPrimary} />
              </Pressable>

              <View style={styles.addressPill}>
                <View style={styles.addressPillTop}>
                  {modalGeocoding ? (
                    <ActivityIndicator size="small" color={COLORS.amberLight} />
                  ) : (
                    <MapPin size={14} color={COLORS.amberLight} />
                  )}
                  <Text style={styles.addressPillText} numberOfLines={1}>
                    {modalGeocoding
                      ? "در حال شناسایی خیابان..."
                      : draftAddress || areaLabel}
                  </Text>
                </View>
                <Text style={styles.addressPillCoords}>
                  {formatCoordsLtr(draftCoords.lat, draftCoords.lng)}
                </Text>
              </View>

              <Pressable
                onPress={handleModalGps}
                disabled={modalLocatingGps}
                style={[styles.modalIconBtn, modalLocatingGps && { opacity: 0.7 }]}
              >
                {modalLocatingGps ? (
                  <ActivityIndicator size="small" color={COLORS.skyLight} />
                ) : (
                  <LocateFixed size={20} color={COLORS.skyLight} />
                )}
              </Pressable>
            </View>

            {/* Floating Bottom Action Sheet */}
            <View style={styles.floatingBottomSheet}>
              <Text style={styles.modalHelperText}>
                {isDraggingMap
                  ? "نقشه را رها کنید تا موقعیت جدید ثبت شود..."
                  : "نقشه را به هر جهت بکشید تا نشانگر دقیقاً روی ملک قرار بگیرد"}
              </Text>

              {locationVisibility === "approximate" ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.modalRadiusScroll}
                >
                  {LOCATION_RADIUS_PRESETS.map((preset) => {
                    const active = draftRadius === preset;
                    return (
                      <Pressable
                        key={preset}
                        onPress={() => {
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setDraftRadius(preset);
                        }}
                        style={[styles.modalRadiusChip, active && styles.radiusChipActive]}
                      >
                        <Text
                          style={[
                            styles.radiusChipText,
                            active && styles.radiusChipTextActive,
                          ]}
                        >
                          {formatRadiusFa(preset)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <Pressable onPress={handleConfirmModalLocation} style={styles.confirmBtn}>
                <CheckCircle2 size={18} color={COLORS.bg} />
                <Text style={styles.confirmBtnText}>تأیید و ثبت همین موقعیت</Text>
              </Pressable>
            </View>
          </View>
        </SafeModalWrapper>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    marginTop: 8,
  },
  label: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: "right",
  },
  modeGrid: {
    flexDirection: "row-reverse",
    gap: 8,
  },
  modeCard: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  modeCardActive: {
    borderColor: COLORS.borderAmber,
    backgroundColor: COLORS.amberGlow,
  },
  modeTitle: {
    color: COLORS.textPrimary,
    fontFamily: FONTS.bold,
    fontSize: 12,
    textAlign: "center",
  },
  modeTitleActive: {
    color: COLORS.amberLight,
  },
  modeDesc: {
    color: COLORS.textMuted,
    fontFamily: FONTS.regular,
    fontSize: 10,
    textAlign: "center",
  },
  hiddenCard: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    backgroundColor: COLORS.surface,
  },
  hiddenCopy: {
    flex: 1,
    gap: 4,
  },
  hiddenTitle: {
    color: COLORS.textPrimary,
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: "right",
  },
  hiddenSub: {
    color: COLORS.textMuted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: "right",
    lineHeight: 19,
  },
  summaryCard: {
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  summaryTopRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statusBadge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  statusBadgeText: {
    color: COLORS.emeraldLight,
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  coordsPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  coordsText: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.regular,
    fontSize: 11,
    writingDirection: "ltr",
    textAlign: "left",
  },
  previewBox: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  previewTextWrap: {
    flex: 1,
    gap: 4,
  },
  previewArea: {
    color: COLORS.textPrimary,
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: "right",
  },
  previewAddress: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: "right",
    lineHeight: 19,
  },
  previewAddressMuted: {
    color: COLORS.amberLight,
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: "right",
  },
  inlineLoadingRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  mapPreviewCard: {
    height: 162,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    backgroundColor: "#081122",
    position: "relative",
  },
  mapSvgBg: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mapPreviewBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  mapPreviewBadgeText: {
    color: COLORS.amberLight,
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  mapPreviewPinWrap: {
    position: "absolute",
    top: 24,
    right: 0,
    left: 0,
    alignItems: "center",
  },
  mapPreviewPinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.amber,
    borderWidth: 2.5,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  mapPreviewPinStem: {
    width: 2.5,
    height: 9,
    backgroundColor: COLORS.amber,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  mapPreviewPinDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: "rgba(251, 191, 36, 0.92)",
    borderWidth: 1.5,
    borderColor: COLORS.bg,
    marginTop: -3,
  },
  mapPreviewCtaBar: {
    position: "absolute",
    right: 10,
    left: 10,
    bottom: 10,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  mapPreviewCtaText: {
    color: COLORS.bg,
    fontFamily: FONTS.black,
    fontSize: 13,
  },
  secondaryGpsBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  secondaryGpsBtnText: {
    color: COLORS.skyLight,
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  radiusWrap: {
    gap: 8,
    marginTop: 2,
  },
  radiusLabel: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.bold,
    fontSize: 12,
    textAlign: "right",
  },
  radiusChips: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  radiusChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  radiusChipActive: {
    borderColor: COLORS.borderAmber,
    backgroundColor: COLORS.amberGlow,
  },
  radiusChipText: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  radiusChipTextActive: {
    color: COLORS.amberLight,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  mapViewport: {
    flex: 1,
    position: "relative",
  },
  fullMap: {
    flex: 1,
  },
  centerPinOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  pinHeadWrapper: {
    alignItems: "center",
  },
  pinCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.amber,
    borderWidth: 3,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  pinCircleLifted: {
    backgroundColor: COLORS.amberLight,
  },
  pinStem: {
    width: 3,
    height: 14,
    backgroundColor: COLORS.amber,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  pinShadowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "rgba(251, 191, 36, 0.9)",
    borderWidth: 2,
    borderColor: COLORS.bg,
    marginTop: -6,
  },
  pinShadowDotLifted: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(245, 158, 11, 0.55)",
  },
  floatingTopBar: {
    position: "absolute",
    top: 14,
    right: 14,
    left: 14,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  modalIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  addressPill: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 2,
  },
  addressPillTop: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  addressPillText: {
    flexShrink: 1,
    color: COLORS.textPrimary,
    fontFamily: FONTS.bold,
    fontSize: 12,
    textAlign: "right",
  },
  addressPillCoords: {
    color: COLORS.textMuted,
    fontFamily: FONTS.regular,
    fontSize: 10,
    textAlign: "center",
    writingDirection: "ltr",
  },
  floatingBottomSheet: {
    position: "absolute",
    right: 14,
    bottom: 18,
    left: 14,
    padding: 14,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 10,
  },
  modalHelperText: {
    color: COLORS.textSecondary,
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: "center",
  },
  modalRadiusScroll: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 2,
  },
  modalRadiusChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  confirmBtn: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
  },
  confirmBtnText: {
    color: COLORS.bg,
    fontFamily: FONTS.black,
    fontSize: 14,
  },
});
