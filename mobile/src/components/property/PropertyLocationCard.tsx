import React, { useMemo, useState } from "react";
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Camera, GeoJSONSource, Layer, Map } from "@maplibre/maplibre-react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import * as Haptics from "expo-haptics";
import {
  Compass,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Navigation,
  X,
} from "lucide-react-native";
import { toPersianDigits } from "@yekhoone/shared";
import brightDarkStyle from "../../assets/bright-dark-style.json";
import { COLORS, FONTS, RADIUS, SPACING } from "../../theme/tokens";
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

interface PropertyLocationCardProps {
  title: string;
  province: string;
  city: string;
  district: string;
  address?: string;
  lat: number;
  lng: number;
  locationVisibility?: string;
  locationRadiusMeters?: number;
}

export function PropertyLocationCard({
  title,
  province,
  city,
  district,
  address,
  lat,
  lng,
  locationVisibility,
  locationRadiusMeters,
}: PropertyLocationCardProps) {
  const [mapModalOpen, setMapModalOpen] = useState(false);

  const mode: "exact" | "approximate" | "hidden" =
    locationVisibility === "hidden"
      ? "hidden"
      : locationVisibility === "approximate"
        ? "approximate"
        : "exact";

  const radius = Math.max(100, Number(locationRadiusMeters) || 300);
  const areaLabel = [province, city, district].filter(Boolean).join(" · ");

  const circleGeoJson = useMemo(
    () => createGeoJsonCircle(lng, lat, radius),
    [lat, lng, radius],
  );

  const exactPointGeoJson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          properties: {},
          geometry: {
            type: "Point" as const,
            coordinates: [lng, lat] as [number, number],
          },
        },
      ],
    }),
    [lat, lng],
  );

  const handleOpenExternalNavigation = () => {
    const fallbackUrl = `https://maps.google.com/?q=${lat},${lng}`;
    const url =
      Platform.OS === "ios"
        ? `http://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(title)}`
        : `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(title)})`;
    void Linking.openURL(url).catch(() => {
      void Linking.openURL(fallbackUrl).catch(() => undefined);
    });
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headingWrap}>
          <MapPin size={16} color={COLORS.amber} />
          <Text style={styles.heading}>موقعیت مکانی و نقشه ملک</Text>
        </View>
        <View style={styles.modeTag}>
          {mode === "exact" ? (
            <MapPin size={12} color={COLORS.emeraldLight} />
          ) : mode === "approximate" ? (
            <Compass size={12} color={COLORS.amberLight} />
          ) : (
            <Lock size={12} color={COLORS.textMuted} />
          )}
          <Text style={styles.modeTagText}>
            {mode === "exact"
              ? "نقطه دقیق"
              : mode === "approximate"
                ? `شعاع ${formatRadiusFa(radius)}`
                : "مخفی"}
          </Text>
        </View>
      </View>

      <Text style={styles.areaText}>{areaLabel}</Text>

      {address && address.trim() ? (
        <View style={styles.addressBox}>
          <Text style={styles.addressLabel}>آدرس ثبت‌شده:</Text>
          <Text style={styles.addressValue}>{address.trim()}</Text>
        </View>
      ) : null}

      {mode === "hidden" ? (
        <View style={styles.hiddenBox}>
          <Lock size={20} color={COLORS.amberLight} />
          <Text style={styles.hiddenText}>
            موقعیت دقیق روی نقشه به درخواست آگهی‌دهنده مخفی شده است و تنها محدوده «{district || city}» نمایش داده می‌شود.
          </Text>
        </View>
      ) : (
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
            setMapModalOpen(true);
          }}
          style={({ pressed }) => [styles.previewCard, pressed && { opacity: 0.92 }]}
        >
          <View pointerEvents="none" style={styles.svgBg}>
            <Svg width="100%" height="100%" viewBox="0 0 360 154" preserveAspectRatio="xMidYMid slice">
              <Rect x="0" y="0" width="360" height="154" fill="#081122" />
              <Rect x="16" y="14" width="52" height="32" rx="5" fill="#0f1d36" />
              <Rect x="80" y="12" width="66" height="34" rx="5" fill="#132340" />
              <Rect x="158" y="14" width="44" height="32" rx="5" fill="#0f1d36" />
              <Rect x="214" y="14" width="58" height="32" rx="5" fill="#132340" />
              <Rect x="284" y="12" width="62" height="36" rx="5" fill="#0f1d36" />
              <Rect x="18" y="58" width="48" height="42" rx="5" fill="#132340" />
              <Rect x="78" y="56" width="68" height="44" rx="5" fill="#0f1d36" />
              <Rect
                x="156"
                y="56"
                width="48"
                height="44"
                rx="8"
                fill="rgba(16, 185, 129, 0.16)"
                stroke="rgba(52, 211, 153, 0.32)"
                strokeWidth="1"
              />
              <Rect x="216" y="58" width="54" height="40" rx="5" fill="#0f1d36" />
              <Rect x="282" y="60" width="64" height="38" rx="5" fill="#132340" />
              <Rect x="14" y="110" width="70" height="34" rx="5" fill="#0f1d36" />
              <Rect x="96" y="112" width="58" height="32" rx="5" fill="#132340" />
              <Rect x="166" y="110" width="64" height="34" rx="5" fill="#0f1d36" />
              <Rect x="242" y="112" width="102" height="32" rx="5" fill="#132340" />

              <Line x1="0" y1="51" x2="360" y2="51" stroke="#1b2c4a" strokeWidth="2.5" />
              <Line x1="0" y1="104" x2="360" y2="104" stroke="#1b2c4a" strokeWidth="2.5" />
              <Line x1="73" y1="0" x2="73" y2="154" stroke="#1b2c4a" strokeWidth="2" />
              <Line x1="152" y1="0" x2="152" y2="154" stroke="#1b2c4a" strokeWidth="2" />
              <Line x1="209" y1="0" x2="209" y2="154" stroke="#1b2c4a" strokeWidth="2" />
              <Line x1="278" y1="0" x2="278" y2="154" stroke="#1b2c4a" strokeWidth="2" />

              <Path d="M -10 124 Q 110 78, 180 54 T 370 26" fill="none" stroke="#2b4166" strokeWidth="5" />
              <Path d="M -10 124 Q 110 78, 180 54 T 370 26" fill="none" stroke="rgba(245, 158, 11, 0.34)" strokeWidth="1.5" />

              {mode === "approximate" ? (
                <Circle
                  cx="180"
                  cy="54"
                  r="38"
                  fill="rgba(245, 158, 11, 0.18)"
                  stroke="#fbbf24"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
              ) : (
                <>
                  <Circle cx="180" cy="54" r="28" fill="rgba(245, 158, 11, 0.1)" stroke="rgba(251, 191, 36, 0.35)" strokeWidth="1" />
                  <Circle cx="180" cy="54" r="16" fill="rgba(245, 158, 11, 0.18)" stroke="rgba(251, 191, 36, 0.5)" strokeWidth="1" />
                </>
              )}
            </Svg>
          </View>

          {mode === "exact" ? (
            <View pointerEvents="none" style={styles.coordsBadge}>
              <Text style={styles.coordsBadgeText}>{formatCoordsLtr(lat, lng)}</Text>
            </View>
          ) : null}

          <View pointerEvents="none" style={styles.centerPinWrap}>
            <View style={styles.pinCircle}>
              {mode === "approximate" ? (
                <Compass size={17} color={COLORS.bg} />
              ) : (
                <MapPin size={17} color={COLORS.bg} />
              )}
            </View>
            <View style={styles.pinStem} />
          </View>

          <View pointerEvents="none" style={styles.ctaBar}>
            <MapIcon size={15} color={COLORS.bg} />
            <Text style={styles.ctaBarText}>مشاهده موقعیت روی نقشه تمام‌صفحه</Text>
            <Maximize2 size={14} color={COLORS.bg} />
          </View>
        </Pressable>
      )}

      {/* Dedicated Read-Only Fullscreen Map Modal */}
      <Modal
        visible={mapModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setMapModalOpen(false)}
      >
        <SafeModalWrapper variant="fullscreen" backgroundColor={COLORS.bg}>
          <View style={styles.modalRoot}>
            <Map
              style={styles.fullMap}
              mapStyle={brightDarkStyle as React.ComponentProps<typeof Map>["mapStyle"]}
              dragPan
              touchZoom
              touchRotate={false}
              touchPitch={false}
              compass
              logo={false}
              attribution={false}
            >
              <Camera
                initialViewState={{
                  center: [lng, lat],
                  zoom: mode === "exact" ? 15.5 : 14,
                }}
              />

              {mode === "approximate" ? (
                <GeoJSONSource id="detail-approx-circle" data={circleGeoJson}>
                  <Layer
                    id="detail-approx-fill"
                    type="fill"
                    style={{ fillColor: "rgba(245, 158, 11, 0.22)" }}
                  />
                  <Layer
                    id="detail-approx-line"
                    type="line"
                    style={{ lineColor: "#fbbf24", lineWidth: 2 }}
                  />
                </GeoJSONSource>
              ) : (
                <GeoJSONSource id="detail-exact-point" data={exactPointGeoJson}>
                  <Layer
                    id="detail-exact-halo"
                    type="circle"
                    style={{
                      circleRadius: 20,
                      circleColor: "rgba(245, 158, 11, 0.26)",
                    }}
                  />
                  <Layer
                    id="detail-exact-pin"
                    type="circle"
                    style={{
                      circleRadius: 9,
                      circleColor: "#f59e0b",
                      circleStrokeWidth: 3,
                      circleStrokeColor: "#ffffff",
                    }}
                  />
                </GeoJSONSource>
              )}
            </Map>

            {/* Floating Top Header */}
            <View style={styles.modalTopBar}>
              <Pressable onPress={() => setMapModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={20} color={COLORS.textPrimary} />
              </Pressable>

              <View style={styles.modalTitlePill}>
                <Text style={styles.modalTitleText} numberOfLines={1}>
                  {district ? `${city} · ${district}` : city}
                </Text>
                {mode === "exact" ? (
                  <Text style={styles.modalCoords}>{formatCoordsLtr(lat, lng)}</Text>
                ) : null}
              </View>
            </View>

            {/* Floating Bottom Sheet */}
            <View style={styles.modalBottomCard}>
              {address?.trim() ? (
                <Text style={styles.modalAddressText}>{address.trim()}</Text>
              ) : null}

              {mode === "exact" ? (
                <Pressable onPress={handleOpenExternalNavigation} style={styles.navBtn}>
                  <Navigation size={16} color={COLORS.bg} />
                  <Text style={styles.navBtnText}>مسیریابی در نقشه گوشی</Text>
                </Pressable>
              ) : (
                <View style={styles.approxBanner}>
                  <Compass size={16} color={COLORS.amberLight} />
                  <Text style={styles.approxBannerText}>
                    محدوده تقریبی با شعاع {formatRadiusFa(radius)} برای حفظ حریم خصوصی مالک نمایش داده شده است.
                  </Text>
                </View>
              )}
            </View>
          </View>
        </SafeModalWrapper>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headingWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  heading: {
    fontFamily: FONTS.black,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  modeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeTagText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.textSecondary,
  },
  areaText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  addressBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    gap: 4,
  },
  addressLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  addressValue: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 20,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  hiddenBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 13,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  hiddenText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  previewCard: {
    height: 154,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    backgroundColor: "#081122",
    position: "relative",
  },
  svgBg: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  coordsBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  coordsBadgeText: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.textSecondary,
    writingDirection: "ltr",
  },
  centerPinWrap: {
    position: "absolute",
    top: 22,
    right: 0,
    left: 0,
    alignItems: "center",
  },
  pinCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.amber,
    borderWidth: 2.5,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  pinStem: {
    width: 2.5,
    height: 8,
    backgroundColor: COLORS.amber,
  },
  ctaBar: {
    position: "absolute",
    right: 10,
    left: 10,
    bottom: 10,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ctaBarText: {
    fontFamily: FONTS.black,
    fontSize: 12.5,
    color: COLORS.bg,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  fullMap: {
    flex: 1,
  },
  modalTopBar: {
    position: "absolute",
    top: 14,
    right: 14,
    left: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitlePill: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 2,
  },
  modalTitleText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  modalCoords: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.textMuted,
    textAlign: "right",
    writingDirection: "ltr",
  },
  modalBottomCard: {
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
  modalAddressText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 20,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  navBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  navBtnText: {
    fontFamily: FONTS.black,
    fontSize: 13.5,
    color: COLORS.bg,
  },
  approxBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  approxBannerText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.amberLight,
    textAlign: "right",
  },
});
