import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import {
  BedDouble,
  Bookmark,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  MapPin,
  Maximize2,
  MoreVertical,
  Ruler,
} from "lucide-react-native";
import {
  formatBelaAvazLabel,
  formatPriceCommas,
  formatPropertyPriceLabel,
  formatRelativeTimeFa,
  getDealTypeLabelFa,
  getEffectivePricePerMeter,
  toPersianDigits,
  type PropertyItem,
} from "@yekhoone/shared";
import { apiClient } from "../services/api";
import { useApp } from "../context/AppContext";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";

interface PropertyCardProps {
  item: PropertyItem;
  isFavorite: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  onReportPreview?: (item: PropertyItem) => void;
}

export function PropertyCard({
  item,
  isFavorite,
  onPress,
  onToggleFavorite,
  onReportPreview,
}: PropertyCardProps) {
  const { isModuleEnabled } = useApp();
  const favoritesEnabled = isModuleEnabled("favorites");
  const reportsEnabled = isModuleEnabled("reportsAndModeration");
  const cover = apiClient.resolveAssetUrl(
    item.coverImage || (Array.isArray(item.images) ? item.images[0] : undefined)
  );
  const priceLabel = formatPropertyPriceLabel(item);
  const dealLabel = getDealTypeLabelFa(item.type, item.postKind);
  const isPartnership = item.isPartnership || item.type === "partnership";
  const isBuyerDemand = item.postKind === "buyer_request";
  const ppm =
    !isBuyerDemand && item.type !== "rent" && !isPartnership
      ? getEffectivePricePerMeter(item.totalPrice, item.meters, item.pricePerMeter)
      : 0;

  const badgeColor =
    item.postKind === "buyer_request"
      ? COLORS.violet
      : item.isPartnership || item.type === "partnership"
      ? COLORS.emerald
      : item.isBarter || item.type === "barter"
      ? COLORS.sky
      : COLORS.amber;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        <Image
          source={{ uri: cover }}
          contentFit="cover"
          transition={250}
          style={styles.image}
        />

        <View style={styles.topBadges}>
          <View style={[styles.dealBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.dealBadgeText}>{dealLabel}</Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {reportsEnabled && onReportPreview ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onReportPreview(item);
                }}
                hitSlop={6}
                style={styles.favBtn}
                accessibilityLabel="گزارش پیش‌نمایش آگهی"
              >
                <MoreVertical size={16} color="#f8fafc" />
              </Pressable>
            ) : null}
            {favoritesEnabled ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onToggleFavorite();
                }}
                style={[styles.favBtn, isFavorite && styles.favBtnActive]}
              >
                <Bookmark
                  size={16}
                  color={isFavorite ? "#020617" : "#f8fafc"}
                  fill={isFavorite ? "#020617" : "transparent"}
                />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.bottomBadges}>
          {item.hasVirtualTour && (
            <View style={styles.tourBadge}>
              <Eye size={12} color="#c7d2fe" />
              <Text style={styles.tourBadgeText}>تور ۳۶۰°</Text>
            </View>
          )}
          {item.isVerified && (
            <View style={styles.verifiedBadge}>
              <CheckCircle2 size={12} color={COLORS.emeraldLight} />
              <Text style={styles.verifiedText}>کارشناسی‌شده</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.metaRow}>
          <View style={styles.locRow}>
            <MapPin size={12} color={COLORS.amber} />
            <Text style={styles.locText} numberOfLines={1}>
              {item.city} • {item.district}
            </Text>
          </View>
          <Text style={styles.timeText}>{formatRelativeTimeFa(item.createdAt)}</Text>
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>

        <View style={styles.specsRow}>
          <View style={styles.specChip}>
            <Maximize2 size={12} color={COLORS.textMuted} />
            <Text style={styles.specText}>{toPersianDigits(item.meters)} متر</Text>
          </View>
          {isPartnership ? (
            <>
              {item.frontageMeters ? (
                <View style={styles.specChip}>
                  <Ruler size={12} color={COLORS.emeraldLight} />
                  <Text style={styles.specText}>بر {toPersianDigits(item.frontageMeters)}م</Text>
                </View>
              ) : item.partnershipTerms?.zoningCode ? (
                <View style={styles.specChip}>
                  <Text style={styles.specText}>پهنه {item.partnershipTerms.zoningCode}</Text>
                </View>
              ) : null}
              {item.streetWidth ? (
                <View style={styles.specChip}>
                  <Compass size={12} color={COLORS.amberLight} />
                  <Text style={styles.specText}>گذر {toPersianDigits(item.streetWidth)}م</Text>
                </View>
              ) : item.partnershipTerms?.isWornTexture ? (
                <View style={styles.specChip}>
                  <Text style={[styles.specText, { color: COLORS.emeraldLight }]}>بافت فرسوده</Text>
                </View>
              ) : null}
            </>
          ) : (
            item.bedrooms > 0 && (
              <View style={styles.specChip}>
                <BedDouble size={12} color={COLORS.textMuted} />
                <Text style={styles.specText}>{toPersianDigits(item.bedrooms)} خواب</Text>
              </View>
            )
          )}
          <View style={styles.specChip}>
            <Text style={styles.specText}>{item.propertyType}</Text>
          </View>
        </View>

        {item.agency?.name ? (
          <View style={styles.agencyLine}>
            <Text style={styles.agencyName} numberOfLines={1}>
              {item.agency.name}
            </Text>
            {item.agency.isVerified ? (
              <View style={styles.blueTick}>
                <Check size={9} color="#ffffff" strokeWidth={3.5} />
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Text style={styles.price}>{priceLabel}</Text>
            {isPartnership && item.partnershipTerms?.belaAvazTomans !== undefined ? (
              <Text style={styles.subPrice}>
                بلاعوض: {formatBelaAvazLabel(item.partnershipTerms.belaAvazTomans, item.partnershipTerms.belaAvazBasis)}
              </Text>
            ) : ppm > 0 ? (
              <Text style={styles.subPrice}>
                متری {formatPriceCommas(ppm)} تومان
              </Text>
            ) : null}
          </View>
          <Text style={styles.moreLink}>مشاهده ←</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    marginHorizontal: 16,
    marginBottom: 14,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  imageWrap: {
    width: "100%",
    height: 185,
    backgroundColor: "#0f172a",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  topBadges: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dealBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
  },
  dealBadgeText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: "#020617",
  },
  favBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "rgba(2, 6, 23, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  favBtnActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amberLight,
  },
  bottomBadges: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    gap: 6,
  },
  tourBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(49, 46, 129, 0.85)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tourBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: "#e0e7ff",
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(6, 78, 59, 0.85)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  verifiedText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.emeraldLight,
  },
  body: {
    padding: 14,
    gap: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  locRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  locText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  timeText: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.textPrimary,
    lineHeight: 24,
  },
  specsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  specChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  specText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  price: {
    fontFamily: FONTS.black,
    fontSize: 15,
    color: COLORS.amberLight,
  },
  subPrice: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  agencyLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  agencyName: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  blueTick: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#38bdf8",
    alignItems: "center",
    justifyContent: "center",
  },
  moreLink: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amber,
  },
});
