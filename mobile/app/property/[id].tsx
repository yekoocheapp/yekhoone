import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Gyroscope } from "expo-sensors";
import * as Haptics from "expo-haptics";
import {
  ArrowRight,
  BedDouble,
  Bookmark,
  Building2,
  Compass,
  Eye,
  MapPin,
  Maximize2,
  MessageSquare,
  Share2,
  ShieldCheck,
} from "lucide-react-native";
import {
  formatPropertyPriceLabel,
  getDealTypeLabelFa,
  toPersianDigits,
} from "@yekhoone/shared";
import { apiClient } from "../../src/services/api";
import { useApp } from "../../src/context/AppContext";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

const { width: SCREEN_W } = Dimensions.get("window");

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, isFavorite, toggleFavorite } = useApp();
  const [gyroActive, setGyroActive] = useState(false);
  const [panX, setPanX] = useState(0);
  const [chatStarting, setChatStarting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["property", id],
    queryFn: () => apiClient.getPropertyById(id || ""),
    enabled: Boolean(id),
  });

  const property = data?.property;

  // Interactive Gyroscope 360° Panorama Panning
  useEffect(() => {
    if (!gyroActive) return;
    Gyroscope.setUpdateInterval(32);
    const sub = Gyroscope.addListener(({ y }) => {
      setPanX((prev) => Math.max(-120, Math.min(120, prev + y * 9)));
    });
    return () => sub.remove();
  }, [gyroActive]);

  const handleShare = async () => {
    if (!property) return;
    await Share.share({
      title: property.title,
      message: `${property.title} — ${formatPropertyPriceLabel(property)}\nhttps://yekhoone.ir/property/${property.id}`,
    });
  };

  const handleStartChat = async () => {
    if (!property) return;
    if (!user) {
      router.push("/auth");
      return;
    }
    try {
      setChatStarting(true);
      const res = await apiClient.startConversation(property.id);
      router.push(`/chat/${res.conversation.id}`);
    } catch (e: unknown) {
      Alert.alert("خطا", e instanceof Error ? e.message : "شروع گفتگو ممکن نشد.");
    } finally {
      setChatStarting(false);
    }
  };

  if (isLoading || !property) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.amber} />
      </SafeAreaView>
    );
  }

  const images =
    Array.isArray(property.images) && property.images.length > 0
      ? property.images
      : ["/tehran-night-hero.jpg"];
  const fav = isFavorite(property.id);

  return (
    <SafeAreaView style={styles.root}>
      {/* Top Overlay Navigation */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <ArrowRight size={18} color={COLORS.textPrimary} />
        </Pressable>

        <View style={styles.headerRight}>
          <Pressable onPress={handleShare} style={styles.iconBtn}>
            <Share2 size={17} color={COLORS.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => toggleFavorite(property.id)}
            style={[styles.iconBtn, fav && styles.favBtnActive]}
          >
            <Bookmark
              size={17}
              color={fav ? "#020617" : COLORS.textPrimary}
              fill={fav ? "#020617" : "transparent"}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Gallery / Gyro 360° Interactive Viewer */}
        {gyroActive ? (
          <View style={styles.gyroBox}>
            <Image
              source={{ uri: apiClient.resolveAssetUrl(images[0]) }}
              style={[
                styles.gyroImage,
                { transform: [{ translateX: panX }, { scale: 1.45 }] },
              ]}
              contentFit="cover"
            />
            <View style={styles.gyroHud}>
              <Compass size={14} color={COLORS.amberLight} />
              <Text style={styles.gyroHudText}>گوشی را به چپ و راست بچرخانید (تور ۳۶۰° زنده)</Text>
              <Pressable onPress={() => setGyroActive(false)} style={styles.gyroClose}>
                <Text style={styles.gyroCloseText}>خروج</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.gallery}
          >
            {images.map((img, i) => (
              <Image
                key={`${img}-${i}`}
                source={{ uri: apiClient.resolveAssetUrl(img) }}
                style={styles.galleryImg}
                contentFit="cover"
              />
            ))}
          </ScrollView>
        )}

        <View style={styles.body}>
          <View style={styles.badges}>
            <View style={styles.dealPill}>
              <Text style={styles.dealPillText}>
                {getDealTypeLabelFa(property.type, property.postKind)}
              </Text>
            </View>
            {property.hasVirtualTour && (
              <Pressable
                onPress={() => {
                  setGyroActive((g) => !g);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                }}
                style={styles.gyroTrigger}
              >
                <Eye size={13} color="#e0e7ff" />
                <Text style={styles.gyroTriggerText}>
                  {gyroActive ? "بستن تور ۳۶۰°" : "اجرای تور ۳۶۰° ژیروسکوپی"}
                </Text>
              </Pressable>
            )}
            {property.isVerified && (
              <View style={styles.verifiedPill}>
                <ShieldCheck size={13} color={COLORS.emeraldLight} />
                <Text style={styles.verifiedText}>تاییدشده</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{property.title}</Text>

          <View style={styles.locRow}>
            <MapPin size={14} color={COLORS.amber} />
            <Text style={styles.locText}>
              {property.province} • {property.city} • {property.district}
            </Text>
          </View>

          <View style={styles.priceBox}>
            <Text style={styles.priceLabel}>ارزش / شرایط اعلام‌شده</Text>
            <Text style={styles.priceVal}>{formatPropertyPriceLabel(property)}</Text>
          </View>

          {/* Key Specs */}
          <View style={styles.specsGrid}>
            <View style={styles.specTile}>
              <Maximize2 size={16} color={COLORS.amber} />
              <Text style={styles.specTileVal}>{toPersianDigits(property.meters)} متر</Text>
              <Text style={styles.specTileLabel}>متراژ کل</Text>
            </View>
            <View style={styles.specTile}>
              <BedDouble size={16} color={COLORS.amber} />
              <Text style={styles.specTileVal}>{toPersianDigits(property.bedrooms)}</Text>
              <Text style={styles.specTileLabel}>تعداد خواب</Text>
            </View>
            <View style={styles.specTile}>
              <Building2 size={16} color={COLORS.amber} />
              <Text style={styles.specTileVal}>{property.propertyType}</Text>
              <Text style={styles.specTileLabel}>نوع ملک</Text>
            </View>
          </View>

          {/* Barter or Partnership Box */}
          {property.barterTerms && (
            <View style={styles.specialCard}>
              <Text style={styles.specialTitle}>شرایط تهاتر و معاوضه</Text>
              <Text style={styles.specialBody}>
                مورد معاوضه: {property.barterTerms.targetAssetLabel}
                {property.barterTerms.notes ? `\n${property.barterTerms.notes}` : ""}
              </Text>
            </View>
          )}

          {property.partnershipTerms && (
            <View style={[styles.specialCard, { borderColor: "rgba(16,185,129,0.4)" }]}>
              <Text style={[styles.specialTitle, { color: COLORS.emeraldLight }]}>
                شرایط قرارداد مشارکت در ساخت
              </Text>
              <Text style={styles.specialBody}>
                سهم مالک: {toPersianDigits(property.partnershipTerms.ownerSharePercent)}٪ / سهم
                سازنده: {toPersianDigits(property.partnershipTerms.builderSharePercent)}٪
                {property.partnershipTerms.belaAvazTomans
                  ? ` • بلاعوض: ${property.partnershipTerms.belaAvazTomans}`
                  : ""}
              </Text>
            </View>
          )}

          {/* Description */}
          <View style={styles.descBox}>
            <Text style={styles.descHeading}>توضیحات کامل ملک</Text>
            <Text style={styles.descText}>
              {property.description || "توضیحات تکمیلی برای این ملک ثبت نشده است."}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom CTA */}
      <View style={styles.bottomBar}>
        <Pressable
          onPress={handleStartChat}
          disabled={chatStarting}
          style={styles.chatCta}
        >
          {chatStarting ? (
            <ActivityIndicator size="small" color="#020617" />
          ) : (
            <MessageSquare size={18} color="#020617" />
          )}
          <Text style={styles.chatCtaText}>شروع گفتگوی امن در چت یه خونه</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerRight: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  favBtnActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amberLight,
  },
  scrollContent: { paddingBottom: 96 },
  gallery: { width: SCREEN_W, height: 260 },
  galleryImg: { width: SCREEN_W, height: 260 },
  gyroBox: {
    width: SCREEN_W,
    height: 280,
    overflow: "hidden",
    backgroundColor: "#000",
    justifyContent: "flex-end",
  },
  gyroImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gyroHud: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(2,6,23,0.8)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    margin: 10,
    borderRadius: 12,
    gap: 8,
  },
  gyroHudText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  gyroClose: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.amber,
  },
  gyroCloseText: { fontFamily: FONTS.black, fontSize: 11, color: "#020617" },
  body: { padding: 16, gap: 14 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dealPill: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  dealPillText: { fontFamily: FONTS.black, fontSize: 11, color: "#020617" },
  gyroTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(79,70,229,0.85)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  gyroTriggerText: { fontFamily: FONTS.bold, fontSize: 11, color: "#e0e7ff" },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(6,78,59,0.7)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  verifiedText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.emeraldLight },
  title: {
    fontFamily: FONTS.black,
    fontSize: 19,
    color: COLORS.textPrimary,
    lineHeight: 30,
  },
  locRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  priceBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 4,
  },
  priceLabel: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted },
  priceVal: { fontFamily: FONTS.black, fontSize: 18, color: COLORS.amberLight },
  specsGrid: { flexDirection: "row", gap: 10 },
  specTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  specTileVal: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary },
  specTileLabel: { fontFamily: FONTS.regular, fontSize: 10, color: COLORS.textMuted },
  specialCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: "rgba(14,165,233,0.4)",
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 6,
  },
  specialTitle: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.skyLight },
  specialBody: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  descBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 6,
  },
  descHeading: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  descText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 24,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 14,
    backgroundColor: "rgba(2,6,23,0.96)",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  chatCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    height: 48,
    borderRadius: RADIUS.md,
  },
  chatCtaText: { fontFamily: FONTS.black, fontSize: 14, color: "#020617" },
});
