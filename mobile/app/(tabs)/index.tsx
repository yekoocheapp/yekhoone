import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import {
  Bell,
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
  Users,
  X,
} from "lucide-react-native";
import {
  EMPTY_UNIVERSAL_FILTER,
  MAP_PIN_LEGEND,
  buildActiveFilterChips,
  compactUniversalFilter,
  countActiveUniversalFilters,
  formatPropertyPriceLabel,
  getEffectiveDealTypes,
  matchesUniversalPropertyFilter,
  sortUniversalProperties,
  toPersianDigits,
  type DealType,
  type PropertyItem,
  type SavedSearchItem,
  type UniversalPropertyFilter,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { PropertyCard } from "../../src/components/PropertyCard";
import { CityPickerModal } from "../../src/components/CityPickerModal";
import { LocationPickerSheet } from "../../src/components/submit/LocationPickerSheet";
import { FilterStudioModal } from "../../src/components/FilterStudioModal";
import { ReportViolationModal } from "../../src/components/ReportViolationModal";
import { SkeletonFeed } from "../../src/components/ui/SkeletonCard";
import { COLORS, FONTS, RADIUS, SPACING } from "../../src/theme/tokens";

// Temporarily hidden; code & styles kept intact for future re-activation
const SHOW_FEATURED_SPOTLIGHT = false;

const DEAL_TABS: Array<{
  id: DealType;
  label: string;
  color: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { id: "all", label: "همه فایل‌ها", color: COLORS.amber, icon: Sparkles },
  {
    id: "sale",
    label: "خرید و فروش",
    color: MAP_PIN_LEGEND.find((m) => m.key === "sale")?.color || "#22c55e",
    icon: Home,
  },
  {
    id: "rent",
    label: "رهن و اجاره",
    color: MAP_PIN_LEGEND.find((m) => m.key === "rent")?.color || "#facc15",
    icon: KeyRound,
  },
  {
    id: "barter",
    label: "تهاتر و معاوضه",
    color: MAP_PIN_LEGEND.find((m) => m.key === "barter")?.color || "#ec4899",
    icon: Repeat,
  },
  {
    id: "partnership",
    label: "مشارکت در ساخت",
    color: MAP_PIN_LEGEND.find((m) => m.key === "partnership")?.color || "#a855f7",
    icon: Handshake,
  },
  { id: "demand", label: "درخواست متقاضی", color: COLORS.sky, icon: Users },
];

export default function HomeScreen() {
  const router = useRouter();

  const {
    user,
    activeProvince,
    activeCity,
    unreadNotificationCount,
    setLocation,
    detectLocationByGps,
    isFavorite,
    toggleFavorite,
    isModuleEnabled,
  } = useApp();
  const mapEnabled = isModuleEnabled("mapAtlas");
  const barterEnabled = isModuleEnabled("barter");
  const partnershipEnabled = isModuleEnabled("partnership");
  const savedSearchesEnabled = isModuleEnabled("savedSearches");
  const visibleDealTabs = useMemo(
    () =>
      DEAL_TABS.filter((tab) => {
        if (tab.id === "barter" && !barterEnabled) return false;
        if (tab.id === "partnership" && !partnershipEnabled) return false;
        return true;
      }),
    [barterEnabled, partnershipEnabled]
  );

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [districtModalOpen, setDistrictModalOpen] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<UniversalPropertyFilter>(EMPTY_UNIVERSAL_FILTER);
  const [filterStudioOpen, setFilterStudioOpen] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [reportTarget, setReportTarget] = useState<PropertyItem | null>(null);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["properties", activeProvince, activeCity],
    queryFn: () => apiClient.getProperties({ province: activeProvince, city: activeCity }),
  });

  const { data: savedSearchesData, refetch: refetchSavedSearches } = useQuery({
    queryKey: ["saved-searches", user?.id],
    queryFn: () => apiClient.getSavedSearches(),
    enabled: Boolean(user && savedSearchesEnabled),
  });
  const savedSearches = savedSearchesData?.savedSearches || [];

  const effectiveDeals = useMemo(() => getEffectiveDealTypes(filters), [filters]);
  const activeDealTab: DealType =
    effectiveDeals.length === 1 ? effectiveDeals[0] : "all";

  const activeFilterCount = useMemo(
    () =>
      countActiveUniversalFilters(filters, {
        ignoreDealType: false,
        ignoreLocation: true,
        ignoreSearch: true,
      }) + (selectedDistrict ? 1 : 0),
    [filters, selectedDistrict]
  );

  const activeFilterChips = useMemo(() => buildActiveFilterChips(filters), [filters]);

  const effectiveFilters = useMemo<UniversalPropertyFilter>(
    () => ({
      ...filters,
      search: searchQuery.trim() || filters.search || undefined,
    }),
    [filters, searchQuery]
  );

  const filtered = useMemo<PropertyItem[]>(() => {
    const raw = data?.properties || [];
    const matched = raw.filter((item) => {
      if (selectedDistrict && !`${item.district} ${item.address || ""}`.includes(selectedDistrict)) {
        return false;
      }
      return matchesUniversalPropertyFilter(item, effectiveFilters);
    });
    return sortUniversalProperties(matched, filters.sortBy || "algorithmic");
  }, [data?.properties, selectedDistrict, effectiveFilters, filters.sortBy]);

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
          title: `${selectedDistrict || activeCity} — ${DEAL_TABS.find((t) => t.id === activeDealTab)?.label || "همه"}`,
          filters: {
            ...compactUniversalFilter(filters),
            province: activeProvince,
            city: activeCity,
            district: selectedDistrict || undefined,
            dealType: activeDealTab,
            search: searchQuery.trim() || filters.search || undefined,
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

  const handleApplySavedSearch = (s: SavedSearchItem) => {
    const f = (s.filters || {}) as Record<string, unknown>;
    if (typeof f.province === "string" && typeof f.city === "string") {
      void setLocation(f.province, f.city);
    }
    setSelectedDistrict(
      (typeof f.district === "string" && f.district !== "همه" ? f.district : "") ||
        (Array.isArray(f.districts) && typeof f.districts[0] === "string" ? f.districts[0] : "")
    );
    setSearchQuery(typeof f.search === "string" ? f.search : "");
    const nextFilters = { ...f } as UniversalPropertyFilter & Record<string, unknown>;
    delete nextFilters.province;
    delete nextFilters.city;
    delete nextFilters.district;
    delete nextFilters.districts;
    delete nextFilters.municipalDistrict;
    delete nextFilters.search;
    setFilters(nextFilters as UniversalPropertyFilter);
  };

  const handleDeleteSavedSearch = async (id: string) => {
    try {
      await apiClient.deleteSavedSearch(id);
      void refetchSavedSearches();
    } catch {
      Alert.alert("خطا", "حذف فیلتر ذخیره‌شده ناموفق بود.");
    }
  };

  const resetFilters = () => {
    setSelectedDistrict("");
    setFilters(EMPTY_UNIVERSAL_FILTER);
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
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.brandTitle} numberOfLines={1}>یه‌خونه</Text>
            <Text style={styles.brandSub} numberOfLines={1}>املاک هوشمند</Text>
          </View>
        </View>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => router.push("/notifications" as never)}
            style={[styles.iconPill, { position: "relative" }]}
            accessibilityLabel="اعلان‌ها و پیام‌های رسمی"
          >
            <Bell size={15} color={COLORS.skyLight} />
            {unreadNotificationCount > 0 ? (
              <View
                style={{
                  position: "absolute",
                  top: -4,
                  left: -4,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 8,
                  paddingHorizontal: 3,
                  backgroundColor: COLORS.rose,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontFamily: FONTS.black, fontSize: 9, color: "#fff" }}>
                  {unreadNotificationCount > 99 ? "99+" : toPersianDigits(unreadNotificationCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>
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
            <Text style={styles.cityText} numberOfLines={1}>{activeCity}</Text>
            <ChevronDown size={14} color={COLORS.amberLight} />
          </Pressable>
          {mapEnabled ? (
            <Pressable
              onPress={() => router.push("/(tabs)/map")}
              style={styles.mapBtn}
            >
              <MapIcon size={15} color="#020617" />
              <Text style={styles.mapBtnText}>نقشه</Text>
            </Pressable>
          ) : null}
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
            setFilterStudioOpen(true);
          }}
          style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
          accessibilityLabel="استودیو فیلترهای پیشرفته"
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

        {savedSearchesEnabled ? (
          <Pressable onPress={handleSaveAlert} style={styles.alertBtn}>
            <BellPlus size={16} color={COLORS.skyLight} />
          </Pressable>
        ) : null}
      </View>

      {/* Deal Type Quick-Action Rail */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dealRail}
      >
        {visibleDealTabs.map((tab) => {
          const active =
            tab.id === "all"
              ? effectiveDeals.length === 0
              : effectiveDeals.includes(tab.id);
          const IconComp = tab.icon;
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                if (tab.id === "all") {
                  setFilters((prev) => ({ ...prev, dealType: "all", dealTypes: undefined }));
                } else {
                  const targetDeal = tab.id;
                  setFilters((prev) => ({
                    ...prev,
                    dealType: "all",
                    dealTypes:
                      effectiveDeals.length === 1 && effectiveDeals[0] === targetDeal
                        ? undefined
                        : [targetDeal],
                  }));
                }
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

      {/* Active Filter Chips Strip */}
      {activeFilterChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.activeChipsRail}
        >
          {activeFilterChips.map((chip) => (
            <Pressable
              key={chip.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setFilters((prev) => chip.clear(prev));
              }}
              style={styles.activeChip}
            >
              <Text style={styles.activeChipText}>{chip.label}</Text>
              <X size={12} color={COLORS.textMuted} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              resetFilters();
            }}
            style={styles.clearAllChip}
          >
            <Text style={styles.clearAllChipText}>حذف همه</Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {/* Curated Horizontal Spotlight Carousel */}
      {SHOW_FEATURED_SPOTLIGHT &&
      featuredSpotlight.length > 0 &&
      searchQuery.trim() === "" &&
      activeFilterCount === 0 ? (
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
    <View style={styles.root}>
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
              onReportPreview={(prop) => setReportTarget(prop)}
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

      {/* Full Universal Filter Studio Modal */}
      <FilterStudioModal
        visible={filterStudioOpen}
        onClose={() => setFilterStudioOpen(false)}
        value={filters}
        onChange={setFilters}
        onReset={resetFilters}
        matchCount={filtered.length}
        mode="home"
        activeCity={activeCity}
        savedSearches={user ? savedSearches : undefined}
        onApplySavedSearch={handleApplySavedSearch}
        onDeleteSavedSearch={(id) => {
          void handleDeleteSavedSearch(id);
        }}
      />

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

      {reportTarget ? (
        <ReportViolationModal
          visible={Boolean(reportTarget)}
          targetType="property"
          targetId={reportTarget.id}
          targetLabel={reportTarget.title}
          mode="preview"
          onClose={() => setReportTarget(null)}
        />
      ) : null}
    </View>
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
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  brandGroup: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontFamily: FONTS.black,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  brandSub: {
    fontFamily: FONTS.regular,
    fontSize: 9.5,
    color: COLORS.textMuted,
  },
  topActions: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  iconPill: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cityPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    height: 32,
    maxWidth: 92,
    paddingHorizontal: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    flexShrink: 1,
  },
  cityText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
    flexShrink: 1,
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 32,
    paddingHorizontal: 9,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amber,
    flexShrink: 0,
  },
  mapBtnText: {
    fontFamily: FONTS.black,
    fontSize: 11.5,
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
  activeChipsRail: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xs,
    gap: 6,
    alignItems: "center",
  },
  activeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  activeChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textPrimary,
  },
  clearAllChip: {
    backgroundColor: "rgba(30, 12, 20, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.6)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  clearAllChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.rose,
  },
});
