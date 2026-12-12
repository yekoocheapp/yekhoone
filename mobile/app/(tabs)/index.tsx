import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { Search, SlidersHorizontal } from "lucide-react-native";
import {
  toPersianDigits,
  type DealType,
  type PropertyCategory,
  type PropertyItem,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { SkiaGoldHeader } from "../../src/components/SkiaGoldHeader";
import { PropertyCard } from "../../src/components/PropertyCard";
import { CityPickerModal } from "../../src/components/CityPickerModal";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

const DEAL_TABS: Array<{ id: DealType; label: string; color: string }> = [
  { id: "all", label: "همه فایل‌ها", color: COLORS.amber },
  { id: "sale", label: "خرید و فروش", color: COLORS.amber },
  { id: "rent", label: "رهن و اجاره", color: COLORS.amber },
  { id: "barter", label: "تهاتر و معاوضه", color: COLORS.sky },
  { id: "partnership", label: "مشارکت در ساخت", color: COLORS.emerald },
  { id: "demand", label: "درخواست متقاضیان", color: COLORS.violet },
];

const CATEGORIES: PropertyCategory[] = ["همه", "آپارتمان", "ویلایی", "زمین", "باغ", "کلنگی"];

export default function HomeScreen() {
  const router = useRouter();
  const {
    activeProvince,
    activeCity,
    setLocation,
    detectLocationByGps,
    isFavorite,
    toggleFavorite,
  } = useApp();

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [dealType, setDealType] = useState<DealType>("all");
  const [category, setCategory] = useState<PropertyCategory>("همه");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyTour, setOnlyTour] = useState(false);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["properties", activeProvince, activeCity],
    queryFn: () => apiClient.getProperties({ province: activeProvince, city: activeCity }),
  });

  const filtered = useMemo<PropertyItem[]>(() => {
    const raw = data?.properties || [];
    const q = searchQuery.trim().toLowerCase();
    return raw.filter((item) => {
      if (dealType === "demand" && item.postKind !== "buyer_request") return false;
      if (dealType === "barter" && !item.isBarter && item.type !== "barter") return false;
      if (dealType === "partnership" && !item.isPartnership && item.type !== "partnership") {
        return false;
      }
      if ((dealType === "sale" || dealType === "rent") && item.type !== dealType) return false;
      if (category !== "همه" && item.propertyType !== category) return false;
      if (onlyTour && !item.hasVirtualTour) return false;
      if (q) {
        const hay = `${item.title} ${item.district} ${item.address || ""} ${item.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.properties, dealType, category, onlyTour, searchQuery]);

  const listHeader = (
    <View>
      <SkiaGoldHeader
        province={activeProvince}
        city={activeCity}
        onOpenCityPicker={() => setCityModalOpen(true)}
        onOpenMap={() => router.push("/(tabs)/map")}
      />

      {/* Floating Glass Search & Filter Capsule */}
      <View style={styles.filterDock}>
        <View style={styles.searchBar}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={`جستجو در محله‌ها و فایل‌های ${activeCity}...`}
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          <Pressable
            onPress={() => setOnlyTour((v) => !v)}
            style={[styles.tourToggle, onlyTour && styles.tourToggleActive]}
          >
            <SlidersHorizontal size={13} color={onlyTour ? "#020617" : COLORS.amberLight} />
            <Text style={[styles.tourToggleText, onlyTour && styles.tourToggleTextActive]}>
              ۳۶۰°
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {DEAL_TABS.map((tab) => {
            const active = dealType === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setDealType(tab.id)}
                style={[
                  styles.dealChip,
                  active && { backgroundColor: tab.color, borderColor: tab.color },
                ]}
              >
                <Text style={[styles.dealChipText, active && styles.dealChipTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {cat === "همه" ? "همه دسته‌ها" : cat === "باغ" ? "باغ و باغچه" : cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>فایل‌های مسکن در {activeCity}</Text>
        <Text style={styles.sectionCount}>{toPersianDigits(filtered.length)} فایل</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.root}>
      <FlashList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={COLORS.amber}
          />
        }
        renderItem={({ item }) => (
          <PropertyCard
            item={item}
            isFavorite={isFavorite(item.id)}
            onPress={() => router.push(`/property/${item.id}`)}
            onToggleFavorite={() => toggleFavorite(item.id)}
          />
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color={COLORS.amber} />
              <Text style={styles.emptySub}>در حال دریافت فایل‌های {activeCity}...</Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>آگهی‌ای با این فیلترها در {activeCity} یافت نشد</Text>
              <Text style={styles.emptySub}>
                فیلترها را تغییر دهید یا اولین آگهی خود را ثبت کنید.
              </Text>
              <Pressable
                onPress={() => router.push("/(tabs)/submit")}
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnText}>ثبت آگهی جدید</Text>
              </Pressable>
            </View>
          )
        }
        contentContainerStyle={styles.listContent}
      />

      <CityPickerModal
        visible={cityModalOpen}
        activeProvince={activeProvince}
        activeCity={activeCity}
        onSelect={(prov, city) => setLocation(prov, city)}
        onDetectGps={detectLocationByGps}
        onClose={() => setCityModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  listContent: {
    paddingBottom: 24,
  },
  filterDock: {
    marginTop: -12,
    marginHorizontal: 14,
    padding: 12,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  tourToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  tourToggleActive: {
    backgroundColor: COLORS.amber,
  },
  tourToggleText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  tourToggleTextActive: {
    color: "#020617",
  },
  chipsScroll: {
    gap: 7,
    paddingVertical: 1,
  },
  dealChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dealChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  dealChipTextActive: {
    color: "#020617",
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(2, 6, 23, 0.7)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: {
    backgroundColor: COLORS.amberGlow,
    borderColor: COLORS.amber,
  },
  catChipText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  catChipTextActive: {
    fontFamily: FONTS.bold,
    color: COLORS.amberLight,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.black,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amber,
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    marginHorizontal: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.black,
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlign: "center",
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  emptyBtn: {
    marginTop: 6,
    backgroundColor: COLORS.amber,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  emptyBtnText: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: "#020617",
  },
});
