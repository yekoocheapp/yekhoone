import React, { useMemo, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import {
  BellPlus,
  Building2,
  ChevronDown,
  Compass,
  Handshake,
  Home,
  KeyRound,
  LocateFixed,
  Map as MapIcon,
  Repeat,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react-native";
import {
  formatPropertyPriceLabel,
  toPersianDigits,
  type DealType,
  type PropertyCategory,
  type PropertyItem,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { PropertyCard } from "../../src/components/PropertyCard";
import { CityPickerModal } from "../../src/components/CityPickerModal";
import { LocationPickerSheet } from "../../src/components/submit/LocationPickerSheet";
import { AppBottomSheet } from "../../src/components/ui/AppBottomSheet";
import { SkeletonFeed } from "../../src/components/ui/SkeletonCard";
import { COLORS, FONTS, RADIUS, SPACING } from "../../src/theme/tokens";

const DEAL_TABS: Array<{
  id: DealType;
  label: string;
  color: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { id: "all", label: "همه فایل‌ها", color: COLORS.amber, icon: Sparkles },
  { id: "sale", label: "خرید و فروش", color: COLORS.amber, icon: Home },
  { id: "rent", label: "رهن و اجاره", color: COLORS.sky, icon: KeyRound },
  { id: "barter", label: "تهاتر و معاوضه", color: COLORS.skyLight, icon: Repeat },
  { id: "partnership", label: "مشارکت در ساخت", color: COLORS.emerald, icon: Handshake },
  { id: "demand", label: "درخواست متقاضی", color: COLORS.violet, icon: Users },
];

const CATEGORIES: PropertyCategory[] = ["همه", "آپارتمان", "ویلایی", "زمین", "باغ", "کلنگی"];
const METER_PRESETS = [
  { id: "all", label: "همه متراژها", min: 0, max: 999999 },
  { id: "small", label: "تا ۸۵ متر", min: 0, max: 85 },
  { id: "mid", label: "۸۵ تا ۱۵۰ متر", min: 85, max: 150 },
  { id: "large", label: "۱۵۰ متر به بالا", min: 150, max: 999999 },
];
const BED_OPTIONS = [0, 1, 2, 3, 4];

export default function HomeScreen() {
  const router = useRouter();
  const filterSheetRef = useRef<BottomSheetModal>(null);

  const {
    user,
    activeProvince,
    activeCity,
    setLocation,
    detectLocationByGps,
    isFavorite,
    toggleFavorite,
  } = useApp();

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [districtModalOpen, setDistrictModalOpen] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [dealType, setDealType] = useState<DealType>("all");
  const [category, setCategory] = useState<PropertyCategory>("همه");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyTour, setOnlyTour] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [meterPreset, setMeterPreset] = useState("all");
  const [minBeds, setMinBeds] = useState(0);
  const [gpsBusy, setGpsBusy] = useState(false);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["properties", activeProvince, activeCity],
    queryFn: () => apiClient.getProperties({ province: activeProvince, city: activeCity }),
  });

  const { data: savedSearchesData, refetch: refetchSavedSearches } = useQuery({
    queryKey: ["saved-searches", user?.id],
    queryFn: () => apiClient.getSavedSearches(),
    enabled: Boolean(user),
  });
  const savedSearches = savedSearchesData?.savedSearches || [];

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedDistrict) count++;
    if (category !== "همه") count++;
    if (onlyTour) count++;
    if (onlyVerified) count++;
    if (meterPreset !== "all") count++;
    if (minBeds > 0) count++;
    return count;
  }, [selectedDistrict, category, onlyTour, onlyVerified, meterPreset, minBeds]);

  const filtered = useMemo<PropertyItem[]>(() => {
    const raw = data?.properties || [];
    const q = searchQuery.trim().toLowerCase();
    const preset = METER_PRESETS.find((p) => p.id === meterPreset) || METER_PRESETS[0];

    return raw.filter((item) => {
      if (dealType === "demand" && item.postKind !== "buyer_request") return false;
      if (dealType === "barter" && !item.isBarter && item.type !== "barter") return false;
      if (dealType === "partnership" && !item.isPartnership && item.type !== "partnership") {
        return false;
      }
      if ((dealType === "sale" || dealType === "rent") && item.type !== dealType) return false;
      if (category !== "همه" && item.propertyType !== category) return false;
      if (selectedDistrict && !`${item.district} ${item.address || ""}`.includes(selectedDistrict)) {
        return false;
      }
      if (onlyTour && !item.hasVirtualTour) return false;
      if (onlyVerified && !item.isVerified) return false;
      if (item.meters < preset.min || item.meters > preset.max) return false;
      if (minBeds > 0 && item.bedrooms < minBeds) return false;
      if (q) {
        const hay = `${item.title} ${item.district} ${item.address || ""} ${item.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.properties, dealType, category, selectedDistrict, onlyTour, onlyVerified, meterPreset, minBeds, searchQuery]);

  const featuredSpotlight = useMemo(() => {
    const raw = data?.properties || [];
    return raw.filter((item) => item.hasVirtualTour || item.isVerified).slice(0, 6);
  }, [data?.properties]);

  const handleGpsLocate = async () => {
    try {
      setGpsBusy(true);
      await detectLocationByGps();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch {
      Alert.alert("موقعیت‌یاب", "دسترسی به GPS یا تشخیص خودکار شهر انجام نشد.");
    } finally {
      setGpsBusy(false);
    }
  };

  const handleSaveAlert = async () => {
    if (!user) {
      Alert.alert("ورود برای هشدار لحظه‌ای", "برای ذخیره جست‌وجو و دریافت اعلان آگهی جدید، ابتدا وارد شوید.", [
        { text: "انصراف", style: "cancel" },
        { text: "ورود / ثبت‌نام", onPress: () => router.push("/auth") },
      ]);
      return;
    }
    try {
      await apiClient.request("/api/saved-searches", {
        method: "POST",
        body: JSON.stringify({
          title: `${selectedDistrict || activeCity} — ${DEAL_TABS.find((t) => t.id === dealType)?.label || "همه"}`,
          filters: {
            province: activeProvince,
            city: activeCity,
            district: selectedDistrict || undefined,
            dealType,
            propertyType: category === "همه" ? undefined : category,
            search: searchQuery.trim() || undefined,
            onlyVirtualTour: onlyTour || undefined,
            minBedrooms: minBeds > 0 ? minBeds : undefined,
          },
        }),
      });
      void refetchSavedSearches();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert("جست‌وجو ذخیره شد", "به محض ثبت فایل جدید مطابق این فیلتر، از طریق اپ و ربات به شما اطلاع می‌دهیم.");
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "ذخیره جست‌وجو ناموفق بود.");
    }
  };

  const resetFilters = () => {
    setDealType("all");
    setSelectedDistrict("");
    setCategory("همه");
    setOnlyTour(false);
    setOnlyVerified(false);
    setMeterPreset("all");
    setMinBeds(0);
    setSearchQuery("");
  };

  const listHeader = (
    <View style={styles.headerContainer}>
      {/* Standalone Compact Mobile Header */}
      <View style={styles.topBar}>
        <View style={styles.brandGroup}>
          <View style={styles.logoBadge}>
            <Building2 size={18} color="#020617" />
          </View>
          <View>
            <Text style={styles.brandTitle}>یه‌خونه</Text>
            <Text style={styles.brandSub}>املاک هوشمند ایران</Text>
          </View>
        </View>

        <View style={styles.topActions}>
          <Pressable
            onPress={handleGpsLocate}
            style={styles.iconPill}
            accessibilityLabel="تشخیص خودکار شهر"
          >
            <LocateFixed size={15} color={gpsBusy ? COLORS.emerald : COLORS.amberLight} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              setCityModalOpen(true);
            }}
            style={styles.cityPill}
          >
            <Text style={styles.cityText}>{activeCity}</Text>
            <ChevronDown size={14} color={COLORS.amberLight} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/(tabs)/map")}
            style={styles.mapBtn}
          >
            <MapIcon size={15} color="#020617" />
            <Text style={styles.mapBtnText}>نقشه</Text>
          </Pressable>
        </View>
      </View>

      {/* Thumb-Friendly Search + Bottom Sheet Filter Trigger */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={`جست‌وجو در محله‌های ${activeCity}...`}
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            filterSheetRef.current?.present();
          }}
          style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
        >
          <SlidersHorizontal
            size={16}
            color={activeFilterCount > 0 ? "#020617" : COLORS.amberLight}
          />
          {activeFilterCount > 0 ? (
            <View style={styles.badgeCount}>
              <Text style={styles.badgeCountText}>{toPersianDigits(activeFilterCount)}</Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable onPress={handleSaveAlert} style={styles.alertBtn}>
          <BellPlus size={16} color={COLORS.skyLight} />
        </Pressable>
      </View>

      {/* Deal Type Quick-Action Rail */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dealRail}
      >
        {DEAL_TABS.map((tab) => {
          const active = dealType === tab.id;
          const IconComp = tab.icon;
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setDealType(tab.id);
              }}
              style={[
                styles.dealChip,
                active && { backgroundColor: tab.color, borderColor: tab.color },
              ]}
            >
              <IconComp size={14} color={active ? "#020617" : tab.color} />
              <Text style={[styles.dealChipText, active && styles.dealChipTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Curated Horizontal Spotlight Carousel */}
      {featuredSpotlight.length > 0 && searchQuery.trim() === "" && activeFilterCount === 0 ? (
        <View style={styles.spotlightSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Compass size={15} color={COLORS.amber} />
              <Text style={styles.sectionTitle}>فایل‌های کارشناسی و تور ۳۶۰°</Text>
            </View>
            <Text style={styles.sectionHint}>{toPersianDigits(featuredSpotlight.length)} مورد ویژه</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.spotlightScroll}
          >
            {featuredSpotlight.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/property/${item.id}`)}
                style={styles.spotCard}
              >
                <Image
                  source={{ uri: item.images?.[0] || "https://yekhoone.ir/tehran-night-hero.jpg" }}
                  style={styles.spotImage}
                  contentFit="cover"
                />
                <View style={styles.spotBody}>
                  <Text style={styles.spotTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.spotMeta} numberOfLines={1}>
                    {item.district} · {toPersianDigits(item.meters)} متر
                  </Text>
                  <Text style={styles.spotPrice} numberOfLines={1}>
                    {formatPropertyPriceLabel(item)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Feed Title Bar */}
      <View style={styles.feedTitleRow}>
        <Text style={styles.feedTitle}>آگهی‌های فعال در {activeCity}</Text>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            setDistrictModalOpen(true);
          }}
          style={[styles.districtPill, Boolean(selectedDistrict) && styles.districtPillActive]}
        >
          <Text style={[styles.districtPillText, Boolean(selectedDistrict) && { color: "#020617" }]}>
            {selectedDistrict ? `محله: ${selectedDistrict}` : "فیلتر محله"}
          </Text>
          {selectedDistrict ? (
            <Pressable
              hitSlop={8}
              onPress={(e) => {
                e.stopPropagation();
                setSelectedDistrict("");
              }}
            >
              <X size={12} color="#020617" />
            </Pressable>
          ) : (
            <ChevronDown size={12} color={COLORS.amberLight} />
          )}
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.root}>
      {isLoading && !data ? (
        <ScrollView contentContainerStyle={styles.listContent}>
          {listHeader}
          <SkeletonFeed count={3} />
        </ScrollView>
      ) : (
        <FlashList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={COLORS.amber}
              colors={[COLORS.amber]}
            />
          }
          renderItem={({ item }) => (
            <PropertyCard
              item={item}
              isFavorite={isFavorite(item.id)}
              onToggleFavorite={() => toggleFavorite(item.id)}
              onPress={() => router.push(`/property/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>فایلی با این فیلترها پیدا نشد</Text>
              <Text style={styles.emptySub}>
                فیلترهای جست‌وجو را تغییر دهید یا شهر دیگری انتخاب کنید.
              </Text>
              <Pressable onPress={resetFilters} style={styles.resetBtn}>
                <Text style={styles.resetBtnText}>پاک کردن فیلترها</Text>
              </Pressable>
            </View>
          }
        />
      )}

      {/* Native Gesture Bottom Sheet for Advanced Filters */}
      <AppBottomSheet
        ref={filterSheetRef}
        title="فیلترهای پیشرفته ملک"
        subtitle={`تنظیم دقیق جست‌وجو برای ${activeCity}`}
        snapPoints={["62%", "85%"]}
      >
        <View style={styles.sheetGroup}>
          <Text style={styles.sheetLabel}>نوع ملک</Text>
          <View style={styles.wrapRow}>
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.sheetChip, active && styles.sheetChipActive]}
                >
                  <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.sheetGroup}>
          <Text style={styles.sheetLabel}>بازه متراژ</Text>
          <View style={styles.wrapRow}>
            {METER_PRESETS.map((p) => {
              const active = meterPreset === p.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setMeterPreset(p.id)}
                  style={[styles.sheetChip, active && styles.sheetChipActive]}
                >
                  <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                    {p.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.sheetGroup}>
          <Text style={styles.sheetLabel}>حداقل تعداد خواب</Text>
          <View style={styles.wrapRow}>
            {BED_OPTIONS.map((b) => {
              const active = minBeds === b;
              return (
                <Pressable
                  key={b}
                  onPress={() => setMinBeds(b)}
                  style={[styles.sheetChip, active && styles.sheetChipActive]}
                >
                  <Text style={[styles.sheetChipText, active && styles.sheetChipTextActive]}>
                    {b === 0 ? "فرقی ندارد" : `${toPersianDigits(b)}+ خواب`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.sheetGroup}>
          <Text style={styles.sheetLabel}>امکانات ویژه</Text>
          <View style={styles.wrapRow}>
            <Pressable
              onPress={() => setOnlyTour((v) => !v)}
              style={[styles.sheetChip, onlyTour && styles.sheetChipActive]}
            >
              <Text style={[styles.sheetChipText, onlyTour && styles.sheetChipTextActive]}>
                فقط دارای تور ۳۶۰°
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setOnlyVerified((v) => !v)}
              style={[styles.sheetChip, onlyVerified && styles.sheetChipActive]}
            >
              <Text style={[styles.sheetChipText, onlyVerified && styles.sheetChipTextActive]}>
                فقط کارشناسی‌شده
              </Text>
            </Pressable>
          </View>
        </View>

        {user && savedSearches.length > 0 ? (
          <View style={styles.sheetGroup}>
            <Text style={styles.sheetLabel}>فیلترهای ذخیره‌شده من</Text>
            <View style={styles.savedList}>
              {savedSearches.map((s) => (
                <View key={s.id} style={styles.savedRow}>
                  <Pressable
                    onPress={() => {
                      const f = s.filters || {};
                      if (f.province && f.city) {
                        void setLocation(f.province, f.city);
                      }
                      setSelectedDistrict(f.district || f.districts?.[0] || "");
                      setDealType((f.dealType as DealType) || "all");
                      setCategory((f.propertyType as PropertyCategory) || "همه");
                      setSearchQuery(f.search || "");
                      setOnlyTour(Boolean(f.onlyVirtualTour));
                      setMinBeds(Number(f.minBedrooms) || 0);
                      filterSheetRef.current?.dismiss();
                    }}
                    style={{ flex: 1 }}
                  >
                    <Text style={styles.savedTitle} numberOfLines={1}>
                      {s.title}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      try {
                        await apiClient.deleteSavedSearch(s.id);
                        void refetchSavedSearches();
                      } catch {
                        Alert.alert("خطا", "حذف فیلتر ذخیره‌شده ناموفق بود.");
                      }
                    }}
                    style={styles.savedDelBtn}
                  >
                    <Trash2 size={14} color={COLORS.rose} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.sheetFooter}>
          <Pressable
            onPress={() => {
              resetFilters();
              filterSheetRef.current?.dismiss();
            }}
            style={styles.sheetResetBtn}
          >
            <Text style={styles.sheetResetText}>حذف همه</Text>
          </Pressable>
          <Pressable
            onPress={() => filterSheetRef.current?.dismiss()}
            style={styles.sheetApplyBtn}
          >
            <Text style={styles.sheetApplyText}>
              نمایش {toPersianDigits(filtered.length)} فایل
            </Text>
          </Pressable>
        </View>
      </AppBottomSheet>

      <CityPickerModal
        visible={cityModalOpen}
        activeProvince={activeProvince}
        activeCity={activeCity}
        onSelect={(prov, city) => {
          setLocation(prov, city);
          setSelectedDistrict("");
          setCityModalOpen(false);
        }}
        onDetectGps={detectLocationByGps}
        onClose={() => setCityModalOpen(false)}
      />

      <LocationPickerSheet
        visible={districtModalOpen}
        initialStage="district"
        province={activeProvince}
        city={activeCity}
        district={selectedDistrict}
        onSelectProvinceCity={(prov, city) => {
          void setLocation(prov, city);
          setSelectedDistrict("");
        }}
        onSelectDistrict={(dist) => {
          setSelectedDistrict(dist);
        }}
        onClose={() => setDistrictModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { paddingBottom: 110 },
  headerContainer: { paddingTop: SPACING.sm },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  brandGroup: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontFamily: FONTS.black,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  brandSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  topActions: { flexDirection: "row", alignItems: "center", gap: SPACING.xs + 2 },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cityPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 34,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  cityText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amberLight,
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 34,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amber,
  },
  mapBtnText: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: "#020617",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.xs,
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBtnActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  badgeCount: {
    position: "absolute",
    top: -4,
    left: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeCountText: {
    fontFamily: FONTS.black,
    fontSize: 10,
    color: "#020617",
  },
  alertBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dealRail: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  dealChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dealChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  dealChipTextActive: {
    color: "#020617",
    fontFamily: FONTS.black,
  },
  spotlightSection: { marginBottom: SPACING.md },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionTitle: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  sectionHint: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amber },
  spotlightScroll: { paddingHorizontal: SPACING.lg, gap: SPACING.md },
  spotCard: {
    width: 210,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  spotImage: { width: "100%", height: 112 },
  spotBody: { padding: SPACING.md, gap: 4 },
  spotTitle: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textPrimary, textAlign: "right" },
  spotMeta: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted, textAlign: "right" },
  spotPrice: { fontFamily: FONTS.black, fontSize: 12, color: COLORS.amberLight, textAlign: "right", marginTop: 2 },
  feedTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  feedTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary },
  feedCount: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.amber },
  emptyBox: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    padding: SPACING.xxl,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: SPACING.sm,
  },
  emptyTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary },
  emptySub: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted, textAlign: "center" },
  resetBtn: {
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amber,
  },
  resetBtnText: { fontFamily: FONTS.black, fontSize: 12, color: "#020617" },
  sheetGroup: { marginBottom: SPACING.xl, gap: SPACING.sm },
  sheetLabel: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textSecondary, textAlign: "right" },
  wrapRow: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  sheetChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sheetChipActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  sheetChipText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  sheetChipTextActive: { color: "#020617", fontFamily: FONTS.black },
  sheetFooter: {
    flexDirection: "row",
    gap: SPACING.md,
    marginTop: SPACING.md,
  },
  sheetResetBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetResetText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textSecondary },
  sheetApplyBtn: {
    flex: 2,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetApplyText: { fontFamily: FONTS.black, fontSize: 13, color: "#020617" },
  districtPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  districtPillActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amberLight,
  },
  districtPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  savedList: { gap: 6 },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  savedTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  savedDelBtn: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
  },
});
