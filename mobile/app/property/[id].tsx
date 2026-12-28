import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Pressable,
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
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  Award,
  BedDouble,
  Bookmark,
  Building2,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Eye,
  FileCheck2,
  Film,
  Flag,
  Flame,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  MessageSquare,
  Minus,
  Phone,
  Play,
  Share2,
  ShieldCheck,
  Snowflake,
  Sparkles,
  User,
  Video,
} from "lucide-react-native";
import {
  AMENITY_ITEMS,
  formatBelaAvazLabel,
  formatHourLabelFa,
  formatPriceCommas,
  formatPropertyPriceLabel,
  formatRelativeTimeFa,
  getDealTypeLabelFa,
  getEffectivePricePerMeter,
  normalizeDigits,
  numberToPersianWords,
  toPersianDigits,
  type AmenityKey,
  type TourRoomItem,
  type VirtualTourPayload,
} from "@yekhoone/shared";
import { apiClient, resolveMediaUrl } from "../../src/services/api";
import { useApp } from "../../src/context/AppContext";
import { Panorama360Modal } from "../../src/components/submit/Panorama360Modal";
import { PropertyGalleryLightboxModal } from "../../src/components/property/PropertyGalleryLightboxModal";
import { PropertyLocationCard } from "../../src/components/property/PropertyLocationCard";
import { PropertyVideoModal } from "../../src/components/property/PropertyVideoModal";
import { PartnershipDossierCard } from "../../src/components/property/PartnershipDossierCard";
import { ReportViolationModal } from "../../src/components/ReportViolationModal";
import { AvailabilityReportModal } from "../../src/components/AvailabilityReportModal";
import { COLORS, FONTS, RADIUS, SPACING } from "../../src/theme/tokens";

const { width: SCREEN_W } = Dimensions.get("window");

function parseNumericTomans(raw?: string | null): number {
  if (!raw || raw.trim() === "توافقی") return 0;
  const digits = normalizeDigits(raw).replace(/[^0-9]/g, "");
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function formatFloorLabel(floor?: number, totalFloors?: number): string {
  if (floor === undefined || floor === null) return "نامشخص";
  const floorPart =
    floor === 0 ? "همکف" : floor < 0 ? `زیرزمین ${toPersianDigits(Math.abs(floor))}` : toPersianDigits(floor);
  if (totalFloors && totalFloors > 0) {
    return `${floorPart} از ${toPersianDigits(totalFloors)}`;
  }
  return floorPart;
}

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, isFavorite, toggleFavorite, isModuleEnabled, canWriteModule } = useApp();
  const liveChatEnabled = isModuleEnabled("liveChat");
  const neshasstWritable = canWriteModule("neshasst");
  const favoritesEnabled = isModuleEnabled("favorites");
  const submissionWritable = canWriteModule("propertySubmission");
  const mortgageCalcEnabled = isModuleEnabled("mortgageCalculator");
  const reportsEnabled = isModuleEnabled("reportsAndModeration");

  const [gyroActive, setGyroActive] = useState(false);
  const [tourModalOpen, setTourModalOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [panX, setPanX] = useState(0);
  const [chatStarting, setChatStarting] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [rahnStep, setRahnStep] = useState(0); // +/- 100M steps (100M Rahn <-> 3M Rent)
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [availModalOpen, setAvailModalOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["property", id],
    queryFn: () => apiClient.getPropertyById(id || ""),
    enabled: Boolean(id),
  });

  const property = data?.property;

  const parsedVirtualTour = useMemo<VirtualTourPayload | null>(() => {
    const raw = property?.virtualTour ?? property?.virtualTourData;
    if (!raw) return null;
    try {
      const obj = (typeof raw === "string" ? JSON.parse(raw) : raw) as VirtualTourPayload;
      if (obj && (Array.isArray(obj.rooms) || obj.externalUrl)) return obj;
      return null;
    } catch {
      return null;
    }
  }, [property]);

  const tourRooms: TourRoomItem[] = useMemo(() => {
    if (parsedVirtualTour?.rooms?.length) return parsedVirtualTour.rooms;
    return [];
  }, [parsedVirtualTour]);

  const resolvedVideoUrl = useMemo(() => {
    const raw = property?.videoUrl || property?.videoTourUrl;
    return raw && raw.trim() ? raw.trim() : "";
  }, [property]);

  useEffect(() => {
    if (!gyroActive) return;
    Gyroscope.setUpdateInterval(32);
    const sub = Gyroscope.addListener(({ y }) => {
      setPanX((prev) => Math.max(-120, Math.min(120, prev + y * 9)));
    });
    return () => sub.remove();
  }, [gyroActive]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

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
    if (user.isRestrictedAsGuest) {
      Alert.alert(
        "دسترسی محدود به مهمان",
        "تا زمان تأیید عضویت شما توسط دپارتمان املاک، امکان شروع چت ندارید. می‌توانید از پروفایل به‌عنوان مشاور مستقل ادامه دهید.",
        [
          { text: "متوجه شدم", style: "cancel" },
          { text: "مدیریت حساب", onPress: () => router.push("/(tabs)/profile") },
        ]
      );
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

  const handleCallPhone = () => {
    if (!property) return;
    if (!user) {
      Alert.alert("ورود برای مشاهده شماره", "برای مشاهده شماره و تماس با آگهی‌دهنده وارد حساب کاربری شوید.", [
        { text: "انصراف", style: "cancel" },
        { text: "ورود / ثبت‌نام", onPress: () => router.push("/auth") },
      ]);
      return;
    }
    if (user.isRestrictedAsGuest) {
      Alert.alert(
        "دسترسی محدود به مهمان",
        "تا زمان تأیید عضویت شما توسط دپارتمان املاک، امکان مشاهده شماره تماس وجود ندارد. می‌توانید از پروفایل به‌عنوان مشاور مستقل ادامه دهید.",
        [
          { text: "متوجه شدم", style: "cancel" },
          { text: "مدیریت حساب", onPress: () => router.push("/(tabs)/profile") },
        ]
      );
      return;
    }
    const availablePhone =
      property.agentPhone?.trim() ||
      property.agencyPhone?.trim() ||
      property.agency?.phone?.trim() ||
      "";
    if (!availablePhone) {
      const hoursHint = property.callHoursAllDay
        ? "این آگهی در حال حاضر امکان تماس ندارد."
        : `تماس تلفنی فقط در بازه ${formatHourLabelFa(property.callStartHour ?? 9)} تا ${formatHourLabelFa(property.callEndHour ?? 21)} فعال است؛ از چت آنلاین استفاده کنید.`;
      Alert.alert("محدودیت ساعت تماس", hoursHint);
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    void Linking.openURL(`tel:${availablePhone}`).catch(() => {
      Alert.alert("شماره تماس", `\u2066${availablePhone}\u2069`);
    });
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <Pressable onPress={handleGoBack} style={styles.loadingBackBtn}>
          <ArrowRight size={18} color={COLORS.textPrimary} />
        </Pressable>
        <ActivityIndicator size="large" color={COLORS.amber} />
        <Text style={styles.loadingText}>در حال بارگذاری پرونده کامل ملک...</Text>
      </View>
    );
  }

  if (!property) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>آگهی مورد نظر یافت نشد</Text>
        <Pressable onPress={handleGoBack} style={styles.emptyBackBtn}>
          <Text style={styles.emptyBackText}>بازگشت</Text>
        </Pressable>
      </View>
    );
  }

  const images =
    Array.isArray(property.images) && property.images.length > 0
      ? property.images
      : ["/tehran-night-hero.jpg"];
  const fav = isFavorite(property.id);

  const isDemand = property.postKind === "buyer_request";
  const isPartnership = property.type === "partnership" || Boolean(property.isPartnership);
  const canViewDocs = Boolean(user && !user.isRestrictedAsGuest);
  const hasTourAction = Boolean(property.hasVirtualTour);
  const contactPref = (property.contactPreference || "both") as "both" | "phone_only" | "chat_only";

  // Valuation math
  const numericTotalPrice = parseNumericTomans(property.totalPrice);
  const perMeterAmount = getEffectivePricePerMeter(
    property.totalPrice,
    property.meters,
    property.pricePerMeter
  );

  const baseDeposit = parseNumericTomans(property.deposit);
  const baseRent = parseNumericTomans(property.rent);
  const convertedDeposit =
    baseDeposit > 0 ? Math.max(0, baseDeposit + rahnStep * 100_000_000) : 0;
  const convertedRent =
    baseRent > 0 ? Math.max(0, baseRent - rahnStep * 3_000_000) : 0;

  // Engineering specs list
  const engineeringSpecs = [
    { key: "orientation", label: "جهت ملک", val: property.orientation, Icon: Compass },
    { key: "cooling", label: "سرمایش", val: property.coolingSystem, Icon: Snowflake },
    { key: "heating", label: "گرمایش", val: property.heatingSystem, Icon: Flame },
    { key: "flooring", label: "کفپوش", val: property.flooring, Icon: Layers },
    { key: "deed", label: "وضعیت سند", val: property.deedStatus, Icon: FileCheck2 },
  ].filter((item) => Boolean(item.val && item.val.trim()));

  // Amenities state (sorted active first)
  const propFlags = property as unknown as Partial<Record<AmenityKey, boolean>>;
  const amenityStates = [...AMENITY_ITEMS]
    .map((item) => ({
      ...item,
      active: Boolean(propFlags[item.key]),
    }))
    .sort((a, b) => Number(b.active) - Number(a.active));
  const activeAmenityCount = amenityStates.filter((a) => a.active).length;

  const publisherName =
    property.agentName?.trim() ||
    property.agencyName?.trim() ||
    property.agency?.name?.trim() ||
    "آگهی‌دهنده یه خونه";

  const visiblePhone =
    property.agentPhone?.trim() ||
    property.agencyPhone?.trim() ||
    property.agency?.phone?.trim() ||
    "";

  const callWindowText = property.callHoursAllDay
    ? "۲۴ ساعته"
    : `از ${formatHourLabelFa(property.callStartHour ?? 9)} تا ${formatHourLabelFa(property.callEndHour ?? 21)}`;

  const chatWindowText = property.chatHoursAllDay
    ? "۲۴ ساعته"
    : `از ${formatHourLabelFa(property.chatStartHour ?? 9)} تا ${formatHourLabelFa(property.chatEndHour ?? 22)}`;

  const contactModeLabel =
    contactPref === "both"
      ? "تماس تلفنی و چت آنلاین"
      : contactPref === "phone_only"
        ? "فقط تماس تلفنی"
        : "فقط چت آنلاین";

  return (
    <View style={styles.root}>
      {/* Floating Top Bar */}
      <View style={styles.header}>
        <Pressable onPress={handleGoBack} style={styles.iconBtn}>
          <ArrowRight size={18} color={COLORS.textPrimary} />
        </Pressable>

        <View style={styles.codePill}>
          <Text style={styles.codePillText}>کد #{toPersianDigits(property.id)}</Text>
        </View>

        <View style={styles.headerLeftActions}>
          <Pressable onPress={handleShare} style={styles.iconBtn}>
            <Share2 size={17} color={COLORS.textPrimary} />
          </Pressable>
          {favoritesEnabled ? (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync().catch(() => undefined);
                toggleFavorite(property.id);
              }}
              style={[styles.iconBtn, fav && styles.favBtnActive]}
            >
              <Bookmark
                size={17}
                color={fav ? "#020617" : COLORS.textPrimary}
                fill={fav ? "#020617" : "transparent"}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. HERO MEDIA STAGE */}
        {gyroActive ? (
          <View style={styles.gyroBox}>
            <Image
              source={{ uri: resolveMediaUrl(images[0]) }}
              style={[
                styles.gyroImage,
                { transform: [{ translateX: panX }, { scale: 1.45 }] },
              ]}
              contentFit="cover"
            />
            <View style={styles.gyroHud}>
              <Compass size={14} color={COLORS.amberLight} />
              <Text style={styles.gyroHudText}>گوشی را بچرخانید (تور ۳۶۰° زنده)</Text>
              <Pressable onPress={() => setGyroActive(false)} style={styles.gyroClose}>
                <Text style={styles.gyroCloseText}>خروج</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.heroWrap}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
                setActiveSlide(Math.max(0, Math.min(images.length - 1, idx)));
              }}
              style={styles.gallery}
            >
              {images.map((img, i) => (
                <Pressable
                  key={`${img}-${i}`}
                  onPress={() => {
                    setLightboxIndex(i);
                    setLightboxOpen(true);
                  }}
                >
                  <Image
                    source={{ uri: resolveMediaUrl(img) }}
                    style={styles.galleryImg}
                    contentFit="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>

            {/* Bottom Media Dock over Hero */}
            <View pointerEvents="box-none" style={styles.heroBottomDock}>
              <View style={styles.slideCounter}>
                <Text style={styles.slideCounterText}>
                  {toPersianDigits(activeSlide + 1)} / {toPersianDigits(images.length)}
                </Text>
              </View>

              <View style={styles.heroMediaChips}>
                {resolvedVideoUrl ? (
                  <Pressable
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                      setVideoModalOpen(true);
                    }}
                    style={styles.videoHeroPill}
                  >
                    <Play size={12} color="#020617" fill="#020617" />
                    <Text style={styles.videoHeroPillText}>ویدیو تور</Text>
                  </Pressable>
                ) : null}

                {hasTourAction ? (
                  <Pressable
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                      if (tourRooms.length > 0 || parsedVirtualTour?.externalUrl) {
                        setTourModalOpen(true);
                      } else {
                        setGyroActive(true);
                      }
                    }}
                    style={styles.tourHeroPill}
                  >
                    <Eye size={13} color="#e0e7ff" />
                    <Text style={styles.tourHeroPillText}>تور ۳۶۰°</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        )}

        <View style={styles.body}>
          {/* 2. IDENTITY, TRUST & STATS STRIP */}
          <View style={styles.badges}>
            <View style={styles.dealPill}>
              <Text style={styles.dealPillText}>
                {getDealTypeLabelFa(property.type, property.postKind)}
              </Text>
            </View>
            {isDemand ? (
              <View style={styles.demandPill}>
                <Text style={styles.demandPillText}>آگهی درخواست</Text>
              </View>
            ) : null}
            {property.isVerified ? (
              <View style={styles.verifiedPill}>
                <ShieldCheck size={13} color={COLORS.emeraldLight} />
                <Text style={styles.verifiedText}>تاییدشده</Text>
              </View>
            ) : null}
            {property.meritTierLabel ? (
              <View style={styles.meritPill}>
                <Award size={13} color={COLORS.amberLight} />
                <Text style={styles.meritText}>{property.meritTierLabel}</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.title}>{property.title}</Text>

          <View style={styles.metaStrip}>
            <View style={styles.locRow}>
              <MapPin size={14} color={COLORS.amber} />
              <Text style={styles.locText}>
                {property.province} · {property.city} · {property.district}
              </Text>
            </View>

            <View style={styles.statsRow}>
              {property.viewsCount !== undefined ? (
                <View style={styles.statChip}>
                  <Eye size={12} color={COLORS.textMuted} />
                  <Text style={styles.statText}>{toPersianDigits(property.viewsCount)} بازدید</Text>
                </View>
              ) : null}
              {property.favoritesCount !== undefined && property.favoritesCount > 0 ? (
                <View style={styles.statChip}>
                  <Bookmark size={12} color={COLORS.textMuted} />
                  <Text style={styles.statText}>{toPersianDigits(property.favoritesCount)} ذخیره</Text>
                </View>
              ) : null}
              {property.createdAt ? (
                <View style={styles.statChip}>
                  <Clock size={12} color={COLORS.textMuted} />
                  <Text style={styles.statText}>{formatRelativeTimeFa(property.createdAt)}</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* 3. EXECUTIVE VALUATION & FINANCIAL CARD */}
          {property.type === "rent" ? (
            <View style={styles.financialCard}>
              <View style={styles.rentTwinRow}>
                <View style={styles.rentMetricBox}>
                  <Text style={styles.priceLabel}>ودیعه / رهن</Text>
                  <Text style={styles.rentVal}>
                    {baseDeposit > 0 ? `${formatPriceCommas(baseDeposit)} تومان` : property.deposit || "توافقی"}
                  </Text>
                  {baseDeposit > 0 ? (
                    <Text style={styles.wordsHint}>{numberToPersianWords(baseDeposit)}</Text>
                  ) : null}
                </View>

                <View style={styles.rentMetricBox}>
                  <Text style={styles.priceLabel}>اجاره ماهانه</Text>
                  <Text style={styles.rentVal}>
                    {baseRent > 0 ? `${formatPriceCommas(baseRent)} تومان` : property.rent || "رایگان / رهن کامل"}
                  </Text>
                  {baseRent > 0 ? (
                    <Text style={styles.wordsHint}>{numberToPersianWords(baseRent)}</Text>
                  ) : null}
                </View>
              </View>

              {/* Interactive Rahn-Ejareh Converter */}
              {mortgageCalcEnabled ? (
                <View style={styles.calcInner}>
                <View style={styles.calcHeader}>
                  <View style={styles.calcTitleWrap}>
                    <Calculator size={14} color={COLORS.skyLight} />
                    <Text style={styles.calcTitle}>تبدیل هوشمند رهن و اجاره</Text>
                  </View>
                  <Text style={styles.calcRate}>هر ۱۰۰ م = ۳ م اجاره</Text>
                </View>

                <View style={styles.calcRow}>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync().catch(() => undefined);
                      setRahnStep((s) => Math.max(-5, s - 1));
                    }}
                    style={styles.calcStepBtn}
                  >
                    <Text style={styles.calcStepText}>- ۱۰۰ م رهن</Text>
                  </Pressable>

                  <View style={styles.calcSummary}>
                    {rahnStep === 0 ? (
                      <Text style={styles.calcVal}>شرایط پایه آگهی</Text>
                    ) : baseDeposit > 0 && baseRent > 0 ? (
                      <Text style={styles.calcVal}>
                        رهن: {numberToPersianWords(convertedDeposit)} • اجاره:{" "}
                        {convertedRent === 0 ? "رهن کامل" : numberToPersianWords(convertedRent)}
                      </Text>
                    ) : (
                      <Text style={styles.calcVal}>
                        {rahnStep > 0
                          ? `+${toPersianDigits(rahnStep * 100)} م رهن (${toPersianDigits(rahnStep * 3)} م کاهش اجاره)`
                          : `${toPersianDigits(rahnStep * 100)} م رهن (+${toPersianDigits(Math.abs(rahnStep) * 3)} م اجاره)`}
                      </Text>
                    )}
                  </View>

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync().catch(() => undefined);
                      setRahnStep((s) => Math.min(10, s + 1));
                    }}
                    style={styles.calcStepBtn}
                  >
                    <Text style={styles.calcStepText}>+ ۱۰۰ م رهن</Text>
                  </Pressable>
                </View>
              </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.financialCard}>
              <View style={styles.priceTopRow}>
                <Text style={styles.priceLabel}>
                  {isDemand ? "بودجه پیشنهادی متقاضی" : "ارزش / قیمت کل اعلام‌شده"}
                </Text>
                {typeof property.priceDiffPercent === "number" && property.priceDiffPercent !== 0 ? (
                  <View
                    style={[
                      styles.diffBadge,
                      property.priceDiffPercent < 0 ? styles.diffBadgeGood : styles.diffBadgeWarn,
                    ]}
                  >
                    <Text
                      style={[
                        styles.diffBadgeText,
                        property.priceDiffPercent < 0
                          ? { color: COLORS.emeraldLight }
                          : { color: COLORS.amberLight },
                      ]}
                    >
                      {toPersianDigits(Math.abs(Math.round(property.priceDiffPercent)))}٪{" "}
                      {property.priceDiffPercent < 0 ? "زیر" : "بالای"} میانگین محله
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.priceVal}>{formatPropertyPriceLabel(property)}</Text>

              {numericTotalPrice > 0 ? (
                <Text style={styles.wordsHint}>
                  معادل عددی: {formatPriceCommas(numericTotalPrice)} تومان
                </Text>
              ) : null}

              {perMeterAmount > 0 ? (
                <View style={styles.perMeterBar}>
                  <Text style={styles.perMeterLabel}>قیمت هر مترمربع:</Text>
                  <Text style={styles.perMeterValue}>
                    {formatPriceCommas(perMeterAmount)} تومان ({numberToPersianWords(perMeterAmount)})
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {/* BARTER TERMS */}
          {property.barterTerms ? (
            <View style={styles.specialCard}>
              <View style={styles.specialHeader}>
                <ArrowRightLeft size={16} color={COLORS.amberLight} />
                <Text style={styles.specialTitle}>شرایط کامل تهاتر و معاوضه</Text>
              </View>
              <View style={styles.specialRows}>
                <Text style={styles.specialRowText}>
                  • دارایی هدف معاوضه: {property.barterTerms.targetAssetLabel}
                </Text>
                {property.barterTerms.cashDeltaTomans ? (
                  <Text style={styles.specialRowText}>
                    • مابه‌التفاوت نقدی: {numberToPersianWords(property.barterTerms.cashDeltaTomans)} (
                    {formatPriceCommas(property.barterTerms.cashDeltaTomans)} تومان)
                  </Text>
                ) : null}
                {property.barterTerms.isDirectSwap ? (
                  <Text style={[styles.specialRowText, { color: COLORS.emeraldLight }]}>
                    • امکان تهاتر سر به سر (بدون پرداخت نقدی) وجود دارد
                  </Text>
                ) : null}
                {property.barterTerms.notes ? (
                  <Text style={styles.specialRowText}>• توضیحات: {property.barterTerms.notes}</Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* PARTNERSHIP TERMS */}
          {property.partnershipTerms ? (
            <View style={[styles.specialCard, { borderColor: "rgba(16,185,129,0.45)" }]}>
              <View style={styles.specialHeader}>
                <Building2 size={16} color={COLORS.emeraldLight} />
                <Text style={[styles.specialTitle, { color: COLORS.emeraldLight }]}>
                  ساختار قرارداد مشارکت در ساخت
                </Text>
              </View>

              {/* Visual Equity Split Bar */}
              <View style={styles.splitLabelsRow}>
                <Text style={styles.splitOwnerLabel}>
                  سهم مالک: {toPersianDigits(property.partnershipTerms.ownerSharePercent)}٪
                </Text>
                <Text style={styles.splitBuilderLabel}>
                  سهم سازنده: {toPersianDigits(property.partnershipTerms.builderSharePercent)}٪
                </Text>
              </View>
              <View style={styles.splitTrack}>
                <View
                  style={[
                    styles.splitOwnerFill,
                    { flex: Math.max(1, property.partnershipTerms.ownerSharePercent) },
                  ]}
                />
                <View
                  style={[
                    styles.splitBuilderFill,
                    { flex: Math.max(1, property.partnershipTerms.builderSharePercent) },
                  ]}
                />
              </View>

              <View style={styles.specialRows}>
                <Text style={styles.specialRowText}>
                  • مبلغ بلاعوض: {formatBelaAvazLabel(property.partnershipTerms.belaAvazTomans, property.partnershipTerms.belaAvazBasis)}
                </Text>
                {property.partnershipTerms.housingDepositTomans ? (
                  <Text style={styles.specialRowText}>
                    • ودیعه اسکان موقت: {formatPriceCommas(property.partnershipTerms.housingDepositTomans)} تومان
                  </Text>
                ) : null}
                {property.partnershipTerms.housingRentTomans ? (
                  <Text style={styles.specialRowText}>
                    • اجاره ماهانه اسکان موقت: {formatPriceCommas(property.partnershipTerms.housingRentTomans)} تومان
                  </Text>
                ) : null}
                {property.partnershipTerms.projectDurationMonths ? (
                  <Text style={styles.specialRowText}>
                    • مدت زمان ساخت: {toPersianDigits(property.partnershipTerms.projectDurationMonths)} ماه
                  </Text>
                ) : null}
                {property.partnershipTerms.permitDurationMonths ? (
                  <Text style={styles.specialRowText}>
                    • مهلت اخذ جواز: {toPersianDigits(property.partnershipTerms.permitDurationMonths)} ماه
                  </Text>
                ) : null}
                {property.partnershipTerms.permitStatus ? (
                  <Text style={styles.specialRowText}>
                    • وضعیت مجوز / جواز: {property.partnershipTerms.permitStatus}
                  </Text>
                ) : null}
                {property.partnershipTerms.builderReputationNotes ? (
                  <Text style={styles.specialRowText}>
                    • رزومه / شرایط: {property.partnershipTerms.builderReputationNotes}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* 4. DEDICATED MEDIA SHOWCASE (VIDEO + 360 TOUR) */}
          {resolvedVideoUrl || hasTourAction ? (
            <View style={styles.mediaShowcaseRow}>
              {resolvedVideoUrl ? (
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                    setVideoModalOpen(true);
                  }}
                  style={styles.mediaActionCard}
                >
                  <View style={styles.mediaIconAmber}>
                    <Film size={19} color={COLORS.bg} />
                  </View>
                  <View style={styles.mediaCardTextWrap}>
                    <Text style={styles.mediaCardTitle}>تماشای ویدیو تور</Text>
                    <Text style={styles.mediaCardSub}>پخش تمام‌صفحه با صدا</Text>
                  </View>
                </Pressable>
              ) : null}

              {hasTourAction ? (
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                    if (tourRooms.length > 0 || parsedVirtualTour?.externalUrl) {
                      setTourModalOpen(true);
                    } else {
                      setGyroActive((g) => !g);
                    }
                  }}
                  style={[styles.mediaActionCard, styles.mediaActionCardBlue]}
                >
                  <View style={styles.mediaIconBlue}>
                    <Eye size={19} color="#ffffff" />
                  </View>
                  <View style={styles.mediaCardTextWrap}>
                    <Text style={styles.mediaCardTitle}>تور ۳۶۰° ژیروسکوپ</Text>
                    <Text style={styles.mediaCardSub}>
                      {tourRooms.length > 0
                        ? `${toPersianDigits(tourRooms.length)} فضای تعاملی`
                        : "بازدید سه‌بعدی فضا"}
                    </Text>
                  </View>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* 5-7. PARTNERSHIP DOSSIER vs APARTMENT SPECS & AMENITIES */}
          {isPartnership ? (
            <PartnershipDossierCard
              property={property}
              canViewDocuments={canViewDocs}
              isRestrictedGuest={Boolean(user?.isRestrictedAsGuest)}
              onPressAuth={() => router.push("/auth")}
              onPressProfile={() => router.push("/(tabs)/profile")}
            />
          ) : (
            <>
          {/* 5. ARCHITECTURAL SPECS BENTO GRID (6 CORE TILES) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>مشخصات اصلی و شناسنامه بنا</Text>
            <View style={styles.bentoGrid}>
              <View style={styles.specTile}>
                <Maximize2 size={16} color={COLORS.amber} />
                <Text style={styles.specTileVal}>{toPersianDigits(property.meters)} متر</Text>
                <Text style={styles.specTileLabel}>متراژ کل</Text>
              </View>

              <View style={styles.specTile}>
                <BedDouble size={16} color={COLORS.amber} />
                <Text style={styles.specTileVal}>
                  {property.bedrooms === 0 ? "بدون خواب" : `${toPersianDigits(property.bedrooms)} خواب`}
                </Text>
                <Text style={styles.specTileLabel}>تعداد اتاق</Text>
              </View>

              <View style={styles.specTile}>
                <Layers size={16} color={COLORS.amber} />
                <Text style={styles.specTileVal}>
                  {formatFloorLabel(property.floor, property.totalFloors)}
                </Text>
                <Text style={styles.specTileLabel}>طبقه واحد</Text>
              </View>

              <View style={styles.specTile}>
                <Calendar size={16} color={COLORS.skyLight} />
                <Text style={styles.specTileVal}>
                  {property.age === undefined || property.age === null
                    ? "نامشخص"
                    : property.age === 0
                      ? "نوساز"
                      : `${toPersianDigits(property.age)} سال`}
                </Text>
                <Text style={styles.specTileLabel}>سن بنا</Text>
              </View>

              <View style={styles.specTile}>
                <Building2 size={16} color={COLORS.skyLight} />
                <Text style={styles.specTileVal} numberOfLines={1}>
                  {property.propertyType}
                </Text>
                <Text style={styles.specTileLabel}>کاربری</Text>
              </View>

              <View style={styles.specTile}>
                <FileCheck2 size={16} color={COLORS.emeraldLight} />
                <Text style={styles.specTileVal} numberOfLines={1}>
                  {property.deedStatus || "ثبت نشده"}
                </Text>
                <Text style={styles.specTileLabel}>وضعیت سند</Text>
              </View>
            </View>
          </View>

          {/* 6. ENGINEERING & TECHNICAL SPECS MATRIX */}
          {engineeringSpecs.length > 0 ? (
            <View style={styles.dossierCard}>
              <Text style={styles.dossierHeading}>مشخصات مهندسی و تأسیسات</Text>
              <View style={styles.engGrid}>
                {engineeringSpecs.map((spec) => {
                  const IconComp = spec.Icon;
                  return (
                    <View key={spec.key} style={styles.engItem}>
                      <View style={styles.engLabelRow}>
                        <IconComp size={13} color={COLORS.amberLight} />
                        <Text style={styles.engLabel}>{spec.label}</Text>
                      </View>
                      <Text style={styles.engVal}>{spec.val}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* 7. ALL 9 AMENITIES MATRIX */}
          <View style={styles.dossierCard}>
            <View style={styles.dossierHeaderRow}>
              <Text style={styles.dossierHeading}>امکانات رفاهی و مشاعات</Text>
              <Text style={styles.amenityCountBadge}>
                {toPersianDigits(activeAmenityCount)} از {toPersianDigits(amenityStates.length)} مورد فعال
              </Text>
            </View>
            <View style={styles.amenitiesGrid}>
              {amenityStates.map((item) => (
                <View
                  key={item.key}
                  style={[styles.amenityChip, item.active && styles.amenityChipActive]}
                >
                  {item.active ? (
                    <CheckCircle2 size={14} color={COLORS.emeraldLight} />
                  ) : (
                    <Minus size={14} color={COLORS.textMuted} />
                  )}
                  <Text style={[styles.amenityText, item.active && styles.amenityTextActive]}>
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
            </>
          )}

          {/* 8. FULL DESCRIPTION & TAGS */}
          <View style={styles.dossierCard}>
            <Text style={styles.dossierHeading}>توضیحات تکمیلی آگهی‌دهنده</Text>
            <Text style={styles.descText}>
              {property.description?.trim() || "توضیحات تکمیلی برای این ملک ثبت نشده است."}
            </Text>

            {Array.isArray(property.tags) && property.tags.length > 0 ? (
              <View style={styles.tagsRow}>
                {property.tags.map((tag, idx) => (
                  <View key={`${tag}-${idx}`} style={styles.tagPill}>
                    <Sparkles size={11} color={COLORS.amberLight} />
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          {/* 9. LOCATION, ADDRESS & FULLSCREEN PRIVACY MAP */}
          <PropertyLocationCard
            title={property.title}
            province={property.province}
            city={property.city}
            district={property.district}
            address={property.address}
            lat={property.lat}
            lng={property.lng}
            locationVisibility={property.locationVisibility}
            locationRadiusMeters={property.locationRadiusMeters}
          />

          {/* 10. PUBLISHER & CONTACT SCHEDULE CARD */}
          <View style={styles.dossierCard}>
            <View style={styles.publisherTop}>
              <View style={styles.publisherAvatar}>
                <User size={19} color={COLORS.amberLight} />
              </View>
              <View style={styles.publisherMeta}>
                <View style={styles.publisherNameRow}>
                  <Text style={styles.publisherName}>{publisherName}</Text>
                  {property.agency?.isVerified ? (
                    <View style={styles.blueTickBadge}>
                      <Check size={10} color="#ffffff" strokeWidth={3.5} />
                    </View>
                  ) : property.isVerified ? (
                    <ShieldCheck size={14} color={COLORS.emeraldLight} />
                  ) : null}
                </View>
                <Text style={styles.publisherRole}>
                  {property.agentRole || "ثبت‌شده در سامانه یه خونه"}
                  {property.agency?.name && property.agency.name !== publisherName
                    ? ` · ${property.agency.name}`
                    : ""}
                </Text>
              </View>
            </View>

            <View style={styles.scheduleList}>
              <View style={styles.scheduleRow}>
                <Text style={styles.scheduleLabel}>نحوه ارتباط:</Text>
                <Text style={styles.scheduleVal}>{contactModeLabel}</Text>
              </View>

              {contactPref !== "chat_only" ? (
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>ساعات تماس تلفنی:</Text>
                  <Text style={styles.scheduleVal}>{callWindowText}</Text>
                </View>
              ) : null}

              {liveChatEnabled && contactPref !== "phone_only" ? (
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>ساعات چت آنلاین:</Text>
                  <Text style={styles.scheduleVal}>{chatWindowText}</Text>
                </View>
              ) : null}

              {contactPref !== "chat_only" ? (
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>شماره تماس:</Text>
                  {visiblePhone ? (
                    <Pressable onPress={handleCallPhone}>
                      <Text style={styles.phoneLtr}>{"\u2066"}{visiblePhone}{"\u2069"}</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.lockedPhoneRow}>
                      <Lock size={12} color={COLORS.textMuted} />
                      <Text style={styles.lockedPhoneText}>
                        {!user
                          ? "برای نمایش وارد شوید"
                          : "خارج از ساعات مجاز تماس"}
                      </Text>
                    </View>
                  )}
                </View>
              ) : null}
            </View>
          </View>
          {/* Management & Neshasst Actions */}
          {(data?.canEdit || (user && user.role !== "buyer")) ? (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              {submissionWritable && data?.canEdit ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/(tabs)/submit",
                      params: { editId: String(property.id) },
                    })
                  }
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    paddingVertical: 11,
                    borderRadius: 12,
                    backgroundColor: COLORS.amberGlow,
                    borderWidth: 1,
                    borderColor: COLORS.borderAmber,
                  }}
                >
                  <Edit3 size={15} color={COLORS.amberLight} />
                  <Text style={{ fontFamily: FONTS.black, fontSize: 12, color: COLORS.amberLight }}>
                    ویرایش آگهی
                  </Text>
                </Pressable>
              ) : null}
              {neshasstWritable && user && user.role !== "buyer" ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/neshasst" as never,
                      params: { create: "1", propertyId: String(property.id) },
                    } as never)
                  }
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    paddingVertical: 11,
                    borderRadius: 12,
                    backgroundColor: "rgba(16,185,129,0.14)",
                    borderWidth: 1,
                    borderColor: "rgba(16,185,129,0.4)",
                  }}
                >
                  <Video size={15} color={COLORS.emeraldLight} />
                  <Text style={{ fontFamily: FONTS.black, fontSize: 12, color: COLORS.emeraldLight }}>
                    تنظیم نشست
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Trust & Safety Reporting Row */}
          {reportsEnabled && !data?.canEdit ? (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <Pressable
                onPress={() => {
                  if (!user) {
                    router.push("/auth");
                    return;
                  }
                  setAvailModalOpen(true);
                }}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  paddingVertical: 11,
                  paddingHorizontal: 8,
                  borderRadius: 12,
                  backgroundColor: COLORS.surface,
                  borderWidth: 1,
                  borderColor: COLORS.borderAmber,
                }}
              >
                <AlertCircle size={14} color={COLORS.amberLight} />
                <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight }} numberOfLines={1}>
                  واگذار شده / ناموجود
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (!user) {
                    router.push("/auth");
                    return;
                  }
                  setReportModalOpen(true);
                }}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  paddingVertical: 11,
                  paddingHorizontal: 8,
                  borderRadius: 12,
                  backgroundColor: "rgba(244,63,94,0.1)",
                  borderWidth: 1,
                  borderColor: "rgba(244,63,94,0.35)",
                }}
              >
                <Flag size={14} color={COLORS.rose} />
                <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: COLORS.rose }} numberOfLines={1}>
                  گزارش تخلف آگهی
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* 11. SMART STICKY BOTTOM ACTION BAR */}
      <View style={styles.bottomBar}>
        {contactPref !== "chat_only" ? (
          <Pressable
            onPress={handleCallPhone}
            style={[
              styles.callCta,
              contactPref === "phone_only" ? { flex: 1 } : { paddingHorizontal: 18 },
            ]}
          >
            <Phone size={17} color="#020617" />
            <Text style={styles.callCtaText}>تماس با آگهی‌دهنده</Text>
          </Pressable>
        ) : null}

        {liveChatEnabled && contactPref !== "phone_only" ? (
          <Pressable
            onPress={handleStartChat}
            disabled={chatStarting}
            style={[styles.chatCta, { flex: 1 }]}
          >
            {chatStarting ? (
              <ActivityIndicator size="small" color="#020617" />
            ) : (
              <MessageSquare size={17} color="#020617" />
            )}
            <Text style={styles.chatCtaText}>
              {contactPref === "chat_only"
                ? "شروع گفتگوی امن در چت یه خونه"
                : "چت آنلاین"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* MODALS */}
      {resolvedVideoUrl ? (
        <PropertyVideoModal
          visible={videoModalOpen}
          title={property.title}
          videoUrl={resolvedVideoUrl}
          onClose={() => setVideoModalOpen(false)}
        />
      ) : null}

      <PropertyGalleryLightboxModal
        visible={lightboxOpen}
        images={images}
        initialIndex={lightboxIndex}
        title={property.title}
        onClose={() => setLightboxOpen(false)}
      />

      <Panorama360Modal
        visible={tourModalOpen}
        title={property.title}
        rooms={tourRooms}
        externalUrl={parsedVirtualTour?.externalUrl}
        onClose={() => setTourModalOpen(false)}
      />

      <ReportViolationModal
        visible={reportModalOpen}
        targetType="property"
        targetId={property.id}
        targetLabel={property.title}
        mode="full"
        onClose={() => setReportModalOpen(false)}
      />

      <AvailabilityReportModal
        visible={availModalOpen}
        propertyId={property.id}
        propertyTitle={property.title}
        onClose={() => setAvailModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 24,
  },
  loadingBackBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textSecondary },
  emptyTitle: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
  emptyBackBtn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.amber,
  },
  emptyBackText: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.bg },
  header: {
    position: "absolute",
    top: 12,
    left: 16,
    right: 16,
    zIndex: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeftActions: { flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  favBtnActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  codePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  codePillText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.amberLight },
  scrollContent: { paddingBottom: 108 },
  heroWrap: { position: "relative" },
  gallery: { height: 310 },
  galleryImg: { width: SCREEN_W, height: 310 },
  heroBottomDock: {
    position: "absolute",
    bottom: 14,
    right: 16,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroMediaChips: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  slideCounter: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  slideCounterText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textPrimary },
  videoHeroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amber,
  },
  videoHeroPillText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
  tourHeroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(37, 99, 235, 0.92)",
  },
  tourHeroPillText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#ffffff" },
  gyroBox: { height: 310, overflow: "hidden", backgroundColor: "#000" },
  gyroImage: { width: SCREEN_W, height: 310 },
  gyroHud: {
    position: "absolute",
    bottom: 14,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.glass,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  gyroHudText: { flex: 1, fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.amberLight },
  gyroClose: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.full,
  },
  gyroCloseText: { fontFamily: FONTS.black, fontSize: 11, color: "#020617" },
  body: { padding: SPACING.lg, gap: 14 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  dealPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amber,
  },
  dealPillText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
  demandPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(124, 58, 237, 0.25)",
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.55)",
  },
  demandPillText: { fontFamily: FONTS.bold, fontSize: 11.5, color: "#ddd6fe" },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.4)",
  },
  verifiedText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.emeraldLight },
  meritPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  meritText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.amberLight },
  title: {
    fontFamily: FONTS.black,
    fontSize: 18.5,
    lineHeight: 29,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  metaStrip: { gap: 8 },
  locRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textSecondary },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statText: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted },
  financialCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    padding: 15,
    gap: 10,
  },
  priceTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  priceLabel: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textMuted, textAlign: "right" },
  priceVal: { fontFamily: FONTS.black, fontSize: 19, color: COLORS.amberLight, textAlign: "right" },
  wordsHint: { fontFamily: FONTS.regular, fontSize: 11.5, color: COLORS.textSecondary, textAlign: "right" },
  diffBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  diffBadgeGood: { backgroundColor: "rgba(16, 185, 129, 0.14)", borderColor: "rgba(16, 185, 129, 0.35)" },
  diffBadgeWarn: { backgroundColor: COLORS.amberGlow, borderColor: COLORS.borderAmber },
  diffBadgeText: { fontFamily: FONTS.bold, fontSize: 10.5 },
  perMeterBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  perMeterLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textMuted },
  perMeterValue: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.emeraldLight },
  rentTwinRow: { flexDirection: "row", gap: 10 },
  rentMetricBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 4,
  },
  rentVal: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.amberLight, textAlign: "right" },
  calcInner: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    gap: 10,
  },
  calcHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  calcTitleWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  calcTitle: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary },
  calcRate: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted },
  calcRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  calcStepBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  calcStepText: { fontFamily: FONTS.black, fontSize: 11, color: COLORS.amberLight },
  calcSummary: { flex: 1, alignItems: "center" },
  calcVal: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.skyLight, textAlign: "center", lineHeight: 18 },
  specialCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    padding: SPACING.lg,
    gap: 10,
  },
  specialHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  specialTitle: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.amberLight },
  specialRows: { gap: 6 },
  specialRowText: { fontFamily: FONTS.regular, fontSize: 12.5, color: COLORS.textPrimary, lineHeight: 21, textAlign: "right" },
  splitLabelsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  splitOwnerLabel: { fontFamily: FONTS.black, fontSize: 12, color: COLORS.emeraldLight },
  splitBuilderLabel: { fontFamily: FONTS.black, fontSize: 12, color: COLORS.skyLight },
  splitTrack: {
    flexDirection: "row",
    height: 10,
    borderRadius: RADIUS.full,
    overflow: "hidden",
    gap: 3,
  },
  splitOwnerFill: { backgroundColor: COLORS.emerald },
  splitBuilderFill: { backgroundColor: COLORS.sky },
  mediaShowcaseRow: { flexDirection: "row", gap: 10 },
  mediaActionCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  mediaActionCardBlue: { borderColor: "rgba(56, 189, 248, 0.4)" },
  mediaIconAmber: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  mediaIconBlue: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#2563eb",
    alignItems: "center",
    justifyContent: "center",
  },
  mediaCardTextWrap: { flex: 1, gap: 2 },
  mediaCardTitle: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary, textAlign: "right" },
  mediaCardSub: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted, textAlign: "right" },
  sectionBlock: { gap: 10 },
  sectionTitle: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary, textAlign: "right" },
  bentoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  specTile: {
    width: "31.5%",
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 5,
  },
  specTileVal: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary, textAlign: "center" },
  specTileLabel: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted },
  dossierCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
    gap: 12,
  },
  dossierHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  dossierHeading: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary, textAlign: "right" },
  amenityCountBadge: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.emeraldLight },
  engGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  engItem: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 11,
    gap: 4,
  },
  engLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  engLabel: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted },
  engVal: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary, textAlign: "right" },
  amenitiesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  amenityChip: {
    width: "48%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    opacity: 0.65,
  },
  amenityChipActive: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.35)",
    opacity: 1,
  },
  amenityText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textMuted, flexShrink: 1 },
  amenityTextActive: { color: COLORS.emeraldLight },
  descText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 23,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, paddingTop: 4 },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  tagText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight },
  publisherTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  publisherAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  publisherMeta: { flex: 1, gap: 3 },
  publisherNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  publisherName: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  publisherRole: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted, textAlign: "right" },
  scheduleList: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 9,
  },
  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  scheduleLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted },
  scheduleVal: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary },
  phoneLtr: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.emeraldLight,
    writingDirection: "ltr",
  },
  lockedPhoneRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  lockedPhoneText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textMuted },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
  },
  callCta: {
    height: 50,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  callCtaText: { fontFamily: FONTS.black, fontSize: 13.5, color: "#020617" },
  chatCta: {
    height: 50,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.amber,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  chatCtaText: { fontFamily: FONTS.black, fontSize: 14, color: "#020617" },
  blueTickBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#38bdf8",
    alignItems: "center",
    justifyContent: "center",
  },
});
