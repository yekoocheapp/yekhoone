import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import {
  Check,
  ChevronLeft,
  Compass,
  MapPin,
  Plus,
  Search,
  X,
} from "lucide-react-native";
import {
  ALL_PROVINCE_NAMES,
  ALL_TEHRAN_NEIGHBORHOODS,
  TEHRAN_DISTRICTS_DATA,
  getAllCitiesForProvince,
  getCuratedNeighborhoods,
  toPersianDigits,
} from "@yekhoone/shared";
import { COLORS, FONTS, RADIUS, SPACING } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

type Stage = "province" | "city" | "district";

const TEHRAN_ZONES = ["همه", "شمال", "شمال غرب", "غرب", "مرکز", "شرق", "جنوب"] as const;

interface LocationPickerSheetProps {
  visible: boolean;
  initialStage?: Stage;
  province: string;
  city: string;
  district: string;
  onSelectProvinceCity: (province: string, city: string) => void;
  onSelectDistrict: (district: string) => void;
  onClose: () => void;
}

export function LocationPickerSheet({
  visible,
  initialStage = "district",
  province,
  city,
  district,
  onSelectProvinceCity,
  onSelectDistrict,
  onClose,
}: LocationPickerSheetProps) {
  const [stage, setStage] = useState<Stage>(initialStage);
  const [query, setQuery] = useState("");
  const [selectedZone, setSelectedZone] = useState<string>("همه");
  const [selectedTehranDistrictNum, setSelectedTehranDistrictNum] = useState<number | null>(null);

  const isTehran = province === "تهران" && city === "تهران";
  const citiesInProvince = useMemo(() => getAllCitiesForProvince(province), [province]);
  const cityNeighborhoods = useMemo(() => getCuratedNeighborhoods(city), [city]);

  const filteredProvinces = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_PROVINCE_NAMES;
    return ALL_PROVINCES_FILTER(ALL_PROVINCE_NAMES, q);
  }, [query]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return citiesInProvince;
    return citiesInProvince.filter((c) => c.toLowerCase().includes(q));
  }, [citiesInProvince, query]);

  const filteredDistrictGroups = useMemo(() => {
    if (selectedZone === "همه") return TEHRAN_DISTRICTS_DATA;
    return TEHRAN_DISTRICTS_DATA.filter((d) => d.region.includes(selectedZone));
  }, [selectedZone]);

  const tehranSearchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return ALL_TEHRAN_NEIGHBORHOODS.filter((n) => n.name.toLowerCase().includes(q)).slice(0, 60);
    }
    if (selectedTehranDistrictNum !== null) {
      const dist = TEHRAN_DISTRICTS_DATA.find((d) => d.number === selectedTehranDistrictNum);
      return (dist?.neighborhoods || []).map((name) => ({
        name,
        districtNumber: selectedTehranDistrictNum,
      }));
    }
    return filteredDistrictGroups.flatMap((d) =>
      d.neighborhoods.slice(0, 6).map((name) => ({ name, districtNumber: d.number }))
    );
  }, [filteredDistrictGroups, query, selectedTehranDistrictNum]);

  const filteredOtherNeighborhoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cityNeighborhoods;
    return cityNeighborhoods.filter((n) => n.toLowerCase().includes(q));
  }, [cityNeighborhoods, query]);

  const switchStage = (next: Stage) => {
    setQuery("");
    setStage(next);
  };

  const handleChooseDistrict = (nb: string) => {
    const trimmed = nb.trim();
    if (!trimmed) return;
    Haptics.selectionAsync().catch(() => undefined);
    setQuery("");
    onSelectDistrict(trimmed);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="fullscreen" avoidKeyboard backgroundColor={COLORS.bg}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRight}>
            <Compass size={18} color={COLORS.amber} />
            <Text style={styles.headerTitle}>انتخاب هوشمند موقعیت مکانی</Text>
          </View>
          <Pressable
            onPress={() => {
              setQuery("");
              onClose();
            }}
            style={styles.closeBtn}
          >
            <X size={18} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        {/* 3-Stage Breadcrumb Navigation */}
        <View style={styles.breadcrumbBar}>
          <Pressable
            onPress={() => switchStage("province")}
            style={[styles.crumbChip, stage === "province" && styles.crumbChipActive]}
          >
            <Text style={[styles.crumbText, stage === "province" && styles.crumbTextActive]}>
              استان: {province}
            </Text>
          </Pressable>
          <ChevronLeft size={14} color={COLORS.textMuted} />
          <Pressable
            onPress={() => switchStage("city")}
            style={[styles.crumbChip, stage === "city" && styles.crumbChipActive]}
          >
            <Text style={[styles.crumbText, stage === "city" && styles.crumbTextActive]}>
              شهر: {city}
            </Text>
          </Pressable>
          <ChevronLeft size={14} color={COLORS.textMuted} />
          <Pressable
            onPress={() => switchStage("district")}
            style={[styles.crumbChip, stage === "district" && styles.crumbChipActive]}
          >
            <Text style={[styles.crumbText, stage === "district" && styles.crumbTextActive]}>
              محله: {district || "انتخاب"}
            </Text>
          </Pressable>
        </View>

        {/* Instant Search Input */}
        <View style={styles.searchBar}>
          <Search size={16} color={COLORS.amber} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={
              stage === "province"
                ? "جستجو در ۳۱ استان ایران..."
                : stage === "city"
                  ? `جستجوی شهر یا شهرستان در ${province}...`
                  : isTehran
                    ? "جستجو در تمام ۳۷۰+ محله تهران..."
                    : `جستجو یا تایپ نام محله در ${city}...`
            }
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery("")}>
              <X size={15} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Content */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {stage === "province" ? (
            <View style={styles.chipGrid}>
              {filteredProvinces.map((prov) => {
                const active = prov === province;
                return (
                  <Pressable
                    key={prov}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      const nextCities = getAllCitiesForProvince(prov);
                      const nextCity = nextCities.includes(prov) ? prov : nextCities[0] || prov;
                      onSelectProvinceCity(prov, nextCity);
                      switchStage("city");
                    }}
                    style={[styles.gridItem, active && styles.gridItemActive]}
                  >
                    <Text style={[styles.gridItemText, active && styles.gridItemTextActive]}>
                      {prov}
                    </Text>
                    {active ? <Check size={14} color={COLORS.amberLight} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {stage === "city" ? (
            <View style={styles.chipGrid}>
              {filteredCities.map((c) => {
                const active = c === city;
                return (
                  <Pressable
                    key={c}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      onSelectProvinceCity(province, c);
                      setSelectedTehranDistrictNum(null);
                      switchStage("district");
                    }}
                    style={[styles.gridItem, active && styles.gridItemActive]}
                  >
                    <Text style={[styles.gridItemText, active && styles.gridItemTextActive]}>
                      {c}
                    </Text>
                    {active ? <Check size={14} color={COLORS.amberLight} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {stage === "district" && isTehran ? (
            <View style={styles.sectionStack}>
              {/* Zone Filter Rail */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalRail}
              >
                {TEHRAN_ZONES.map((zone) => {
                  const active = selectedZone === zone && selectedTehranDistrictNum === null;
                  return (
                    <Pressable
                      key={zone}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setSelectedZone(zone);
                        setSelectedTehranDistrictNum(null);
                      }}
                      style={[styles.zonePill, active && styles.zonePillActive]}
                    >
                      <Text style={[styles.zonePillText, active && styles.zonePillTextActive]}>
                        {zone === "همه" ? "همه مناطق" : zone}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* 22 Districts Horizontal Pills */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalRail}
              >
                {filteredDistrictGroups.map((dist) => {
                  const active = selectedTehranDistrictNum === dist.number;
                  return (
                    <Pressable
                      key={dist.number}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setSelectedTehranDistrictNum(active ? null : dist.number);
                      }}
                      style={[styles.distPill, active && styles.distPillActive]}
                    >
                      <Text style={[styles.distPillText, active && styles.distPillTextActive]}>
                        {dist.label} ({toPersianDigits(dist.neighborhoods.length)})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.sectionCaption}>
                {query.trim()
                  ? `نتایج جستجو (${toPersianDigits(tehranSearchResults.length)} محله)`
                  : selectedTehranDistrictNum !== null
                    ? `تمام محله‌های منطقه ${toPersianDigits(selectedTehranDistrictNum)}`
                    : "محله‌های منتخب تهران (برای دیدن همه محله‌های هر منطقه، منطقه را بالا انتخاب یا جستجو کنید)"}
              </Text>

              <View style={styles.chipGrid}>
                {tehranSearchResults.map((item) => {
                  const active = district === item.name;
                  return (
                    <Pressable
                      key={`${item.districtNumber}-${item.name}`}
                      onPress={() => handleChooseDistrict(item.name)}
                      style={[styles.nbChip, active && styles.nbChipActive]}
                    >
                      <MapPin
                        size={12}
                        color={active ? "#020617" : COLORS.amber}
                      />
                      <Text style={[styles.nbChipText, active && styles.nbChipTextActive]}>
                        {item.name}
                      </Text>
                      <Text style={[styles.nbDistTag, active && styles.nbDistTagActive]}>
                        م{toPersianDigits(item.districtNumber)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {query.trim().length >= 2 ? (
                <Pressable
                  onPress={() => handleChooseDistrict(query.trim())}
                  style={styles.customBtn}
                >
                  <Plus size={15} color={COLORS.amberLight} />
                  <Text style={styles.customBtnText}>
                    ثبت «{query.trim()}» به عنوان نام محله
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {stage === "district" && !isTehran ? (
            <View style={styles.sectionStack}>
              {filteredOtherNeighborhoods.length > 0 ? (
                <>
                  <Text style={styles.sectionCaption}>محله‌ها و مناطق {city}</Text>
                  <View style={styles.chipGrid}>
                    {filteredOtherNeighborhoods.map((nb) => {
                      const active = district === nb;
                      return (
                        <Pressable
                          key={nb}
                          onPress={() => handleChooseDistrict(nb)}
                          style={[styles.nbChip, active && styles.nbChipActive]}
                        >
                          <MapPin size={12} color={active ? "#020617" : COLORS.amber} />
                          <Text style={[styles.nbChipText, active && styles.nbChipTextActive]}>
                            {nb}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              <Pressable
                onPress={() => handleChooseDistrict(query.trim() || city)}
                style={styles.customBtn}
              >
                <Plus size={15} color={COLORS.amberLight} />
                <Text style={styles.customBtnText}>
                  {query.trim()
                    ? `استفاده از محله دلخواه «${query.trim()}»`
                    : `انتخاب کل محدوده ${city}`}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </SafeModalWrapper>
    </Modal>
  );
}

function ALL_PROVINCES_FILTER(list: string[], q: string): string[] {
  return list.filter((p) => p.toLowerCase().includes(q));
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: FONTS.black, fontSize: 15.5, color: COLORS.textPrimary },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  breadcrumbBar: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  crumbChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  crumbChipActive: {
    backgroundColor: COLORS.amberGlow,
    borderColor: COLORS.amber,
  },
  crumbText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textSecondary },
  crumbTextActive: { color: COLORS.amberLight, fontFamily: FONTS.black },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    paddingHorizontal: 12,
    height: 46,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: 40,
  },
  sectionStack: { gap: 12 },
  horizontalRail: { gap: 8, paddingVertical: 2 },
  zonePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  zonePillActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  zonePillText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textSecondary },
  zonePillTextActive: { color: "#020617", fontFamily: FONTS.black },
  distPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  distPillActive: {
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    borderColor: COLORS.emerald,
  },
  distPillText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textMuted },
  distPillTextActive: { color: COLORS.emeraldLight },
  sectionCaption: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  gridItem: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gridItemActive: {
    backgroundColor: COLORS.amberGlow,
    borderColor: COLORS.amber,
  },
  gridItemText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textSecondary },
  gridItemTextActive: { color: COLORS.amberLight, fontFamily: FONTS.black },
  nbChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  nbChipActive: {
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  nbChipText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary },
  nbChipTextActive: { color: "#020617", fontFamily: FONTS.black },
  nbDistTag: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  nbDistTagActive: { color: "#020617" },
  customBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.amber,
  },
  customBtnText: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.amberLight },
});
