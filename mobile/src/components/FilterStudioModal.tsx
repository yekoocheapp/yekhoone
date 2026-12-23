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
  CalendarClock,
  Check,
  Coins,
  Handshake,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from "lucide-react-native";
import {
  ALL_FILTER_DEED_OPTIONS,
  ALL_FILTER_PROPERTY_TYPES,
  AMENITY_ITEMS,
  BARTER_TARGET_OPTIONS,
  CONTACT_PREFERENCE_OPTIONS,
  COOLING_OPTIONS,
  FLOORING_OPTIONS,
  HEATING_OPTIONS,
  INHERITANCE_STATUS_OPTIONS,
  LAND_SHAPE_OPTIONS,
  LAND_SLOPE_OPTIONS,
  LOCATION_VISIBILITY_OPTIONS,
  MAP_PIN_LEGEND,
  OCCUPANCY_STATUS_OPTIONS,
  ORIENTATION_OPTIONS,
  PERMIT_STATUS_OPTIONS,
  PLOT_POSITION_OPTIONS,
  POSTED_WITHIN_OPTIONS,
  PUBLISHER_TYPE_OPTIONS,
  UNIVERSAL_SORT_OPTIONS,
  UTILITY_OPTIONS,
  ZONING_OPTIONS,
  countActiveFiltersByTab,
  countActiveUniversalFilters,
  formatPriceCommas,
  getEffectiveDealTypes,
  getEffectivePropertyTypes,
  normalizePersianFilterText,
  numberToPersianWords,
  toEnglishDigits,
  toPersianDigits,
  type AmenityKey,
  type ContactPreferenceFilter,
  type FilterTabId,
  type FilterableDealType,
  type LocationVisibilityFilter,
  type PostedWithinOption,
  type PublisherTypeOption,
  type SavedSearchItem,
  type UniversalPropertyFilter,
  type UniversalSortBy,
} from "@yekhoone/shared";
import { SafeModalWrapper } from "./ui/SafeModalWrapper";
import { COLORS, FONTS, RADIUS, SPACING } from "../theme/tokens";

interface FilterStudioModalProps {
  visible: boolean;
  onClose: () => void;
  value: UniversalPropertyFilter;
  onChange: (next: UniversalPropertyFilter) => void;
  onReset: () => void;
  matchCount: number;
  mode: "home" | "map";
  activeCity: string;
  savedSearches?: SavedSearchItem[];
  onApplySavedSearch?: (item: SavedSearchItem) => void;
  onDeleteSavedSearch?: (id: string) => void;
}

const TABS: ReadonlyArray<{
  id: FilterTabId;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { id: "core", label: "اصلی و زمان", icon: CalendarClock },
  { id: "financial", label: "مالی و قیمت", icon: Coins },
  { id: "physical", label: "ابعاد و سن", icon: Ruler },
  { id: "technical", label: "امکانات و فنی", icon: Wrench },
  { id: "special", label: "مشارکت و تهاتر", icon: Handshake },
];

const PRICE_PRESETS = [
  { label: "تا ۵ میلیارد", min: undefined, max: 5_000_000_000 },
  { label: "۵–۱۰ میلیارد", min: 5_000_000_000, max: 10_000_000_000 },
  { label: "۱۰–۲۰ میلیارد", min: 10_000_000_000, max: 20_000_000_000 },
  { label: "بالای ۲۰ میلیارد", min: 20_000_000_000, max: undefined },
];

const METER_PRESETS = [
  { label: "تا ۷۰ متر", min: undefined, max: 70 },
  { label: "۷۰–۱۲۰ متر", min: 70, max: 120 },
  { label: "۱۲۰–۲۰۰ متر", min: 120, max: 200 },
  { label: "بالای ۲۰۰ متر", min: 200, max: undefined },
];

const AGE_PRESETS = [
  { label: "کلیدنخورده (۰)", min: 0, max: 0 },
  { label: "تا ۲ سال", min: 0, max: 2 },
  { label: "تا ۵ سال", min: 0, max: 5 },
  { label: "تا ۱۰ سال", min: 0, max: 10 },
  { label: "تا ۲۰ سال", min: 0, max: 20 },
  { label: "بالای ۲۰ سال", min: 20, max: undefined },
];

function toggleItem<T extends string>(arr: T[] | undefined, item: T): T[] | undefined {
  const list = arr || [];
  const next = list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  return next.length > 0 ? next : undefined;
}

function parseOptionalNumber(raw: string): number | undefined {
  const cleaned = toEnglishDigits(raw).replace(/[,_\s]/g, "").trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function TomanField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value?: number;
  placeholder: string;
  onChange: (next: number | undefined) => void;
}) {
  const display = typeof value === "number" ? formatPriceCommas(value) : "";
  const words = typeof value === "number" && value > 0 ? numberToPersianWords(value) : "";
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={display}
          onChangeText={(t) => onChange(parseOptionalNumber(t))}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          keyboardType="number-pad"
          style={styles.numInput}
        />
        <Text style={styles.inputUnit}>تومان</Text>
      </View>
      {words ? (
        <Text style={styles.wordsHint} numberOfLines={1}>
          {words} تومان
        </Text>
      ) : null}
    </View>
  );
}

function NumField({
  label,
  value,
  placeholder,
  unit,
  onChange,
}: {
  label: string;
  value?: number;
  placeholder: string;
  unit?: string;
  onChange: (next: number | undefined) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={typeof value === "number" ? String(value) : ""}
          onChangeText={(t) => onChange(parseOptionalNumber(t))}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          keyboardType="decimal-pad"
          style={styles.numInput}
        />
        {unit ? <Text style={styles.inputUnit}>{unit}</Text> : null}
      </View>
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
  accentColor = COLORS.amber,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  accentColor?: string;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={[
        styles.chip,
        active && {
          backgroundColor: `${accentColor}28`,
          borderColor: accentColor,
        },
      ]}
    >
      {active ? <Check size={12} color={accentColor} /> : null}
      <Text style={[styles.chipText, active && { color: "#ffffff", fontFamily: FONTS.bold }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function FilterStudioModal({
  visible,
  onClose,
  value,
  onChange,
  onReset,
  matchCount,
  mode,
  activeCity,
  savedSearches,
  onApplySavedSearch,
  onDeleteSavedSearch,
}: FilterStudioModalProps) {
  const [activeTab, setActiveTab] = useState<FilterTabId>("core");
  const [filterSearch, setFilterSearch] = useState("");

  const tabCounts = useMemo(() => countActiveFiltersByTab(value), [value]);
  const totalActive = useMemo(() => countActiveUniversalFilters(value), [value]);
  const effectiveDeals = getEffectiveDealTypes(value);
  const effectivePropertyTypes = getEffectivePropertyTypes(value);

  const normalizedQuery = normalizePersianFilterText(filterSearch);
  const isSearching = normalizedQuery.length > 0;

  const showSection = (tab: FilterTabId, keywords: string): boolean => {
    if (isSearching) return normalizePersianFilterText(keywords).includes(normalizedQuery);
    return activeTab === tab;
  };

  const update = (patch: Partial<UniversalPropertyFilter>) => {
    onChange({ ...value, ...patch });
  };

  const toggleDeal = (deal: FilterableDealType) => {
    const curr = getEffectiveDealTypes(value);
    const next = curr.includes(deal) ? curr.filter((d) => d !== deal) : [...curr, deal];
    onChange({
      ...value,
      dealType: "all",
      dealTypes: next.length > 0 ? next : undefined,
    });
  };

  const togglePropType = (pt: string) => {
    const curr = getEffectivePropertyTypes(value);
    const next = curr.includes(pt) ? curr.filter((x) => x !== pt) : [...curr, pt];
    onChange({
      ...value,
      propertyType: "همه",
      propertyTypes: next.length > 0 ? next : undefined,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeModalWrapper variant="fullscreen" avoidKeyboard backgroundColor={COLORS.bg}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleGroup}>
              <View style={styles.headerIconBox}>
                <SlidersHorizontal size={16} color={COLORS.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.headerTitleLine}>
                  <Text style={styles.headerTitle} numberOfLines={1}>
                    استودیو فیلتر جامع {activeCity}
                  </Text>
                  {totalActive > 0 ? (
                    <View style={styles.activeBadge}>
                      <Text style={styles.activeBadgeText}>{toPersianDigits(totalActive)}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {mode === "map"
                    ? "فیلتر لحظه‌ای نقاط مکان‌دقیق روی نقشه"
                    : "مالی، زمانی، ابعاد، سن بنا، امکانات، تهاتر و مشارکت"}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="بستن فیلترها">
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          {/* Search inside filters */}
          <View style={styles.searchBar}>
            <Search size={15} color={COLORS.textMuted} />
            <TextInput
              value={filterSearch}
              onChangeText={setFilterSearch}
              placeholder="جستجوی فیلتر... (سن بنا، پارکینگ، بافت فرسوده، سند...)"
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
            />
            {filterSearch ? (
              <Pressable onPress={() => setFilterSearch("")} hitSlop={8}>
                <X size={14} color={COLORS.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {/* Tabs */}
          {!isSearching ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRail}
              keyboardShouldPersistTaps="handled"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                const count = tabCounts[tab.id];
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setActiveTab(tab.id);
                    }}
                    style={[styles.tabBtn, active && styles.tabBtnActive]}
                  >
                    <Icon size={13} color={active ? COLORS.amberLight : COLORS.textMuted} />
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
                      {tab.label}
                    </Text>
                    {count > 0 ? (
                      <View style={styles.tabBadge}>
                        <Text style={styles.tabBadgeText}>{toPersianDigits(count)}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>

        {/* Scrollable Filter Sections */}
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* TAB 1: CORE & TIME */}
          {showSection("core", "نوع معامله فروش رهن اجاره مشارکت تهاتر معاوضه درخواست رنگ") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>نوع معامله (مطابق رنگ نقاط نقشه)</Text>
              <View style={styles.wrapRow}>
                {MAP_PIN_LEGEND.map((item) => {
                  const active = effectiveDeals.includes(item.key);
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        toggleDeal(item.key);
                      }}
                      style={[
                        styles.dealColorChip,
                        active && {
                          backgroundColor: `${item.color}28`,
                          borderColor: item.color,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.colorDot,
                          { backgroundColor: item.color },
                        ]}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          active && { color: "#ffffff", fontFamily: FONTS.bold },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {showSection("core", "نوع ملک کاربری آپارتمان ویلایی زمین کلنگی باغ مستغلات اداری تجاری مغازه") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>نوع ملک (چندانتخابی)</Text>
              <View style={styles.wrapRow}>
                {ALL_FILTER_PROPERTY_TYPES.map((pt) => (
                  <Chip
                    key={pt}
                    label={pt}
                    active={effectivePropertyTypes.includes(pt)}
                    onPress={() => togglePropType(pt)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("core", "زمان ثبت آگهی تاریخ امروز 24 ساعت هفته ماه جدید") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>زمان ثبت آگهی</Text>
              <View style={styles.wrapRow}>
                {POSTED_WITHIN_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    active={(value.postedWithin || "all") === opt.value}
                    onPress={() =>
                      update({
                        postedWithin:
                          opt.value === "all" ? undefined : (opt.value as PostedWithinOption),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("core", "اعتماد رسانه عکس ویدیو تور 360 کارشناسی تایید") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>اعتماد و محتوای بصری</Text>
              <View style={styles.wrapRow}>
                <Chip
                  label="فقط کارشناسی / تأییدشده"
                  active={Boolean(value.onlyVerified)}
                  accentColor={COLORS.emerald}
                  onPress={() => update({ onlyVerified: value.onlyVerified ? undefined : true })}
                />
                <Chip
                  label="فقط تور ۳۶۰°"
                  active={Boolean(value.onlyVirtualTour)}
                  accentColor={COLORS.sky}
                  onPress={() => update({ onlyVirtualTour: value.onlyVirtualTour ? undefined : true })}
                />
                <Chip
                  label="فقط ویدیودار"
                  active={Boolean(value.onlyWithVideo)}
                  accentColor="#a855f7"
                  onPress={() => update({ onlyWithVideo: value.onlyWithVideo ? undefined : true })}
                />
                <Chip
                  label="فقط عکس‌دار"
                  active={Boolean(value.onlyWithPhotos)}
                  onPress={() => update({ onlyWithPhotos: value.onlyWithPhotos ? undefined : true })}
                />
              </View>
            </View>
          ) : null}

          {showSection("core", "آگهی دهنده مالک مشاور دپارتمان آژانس املاک سازنده انبوه ساز") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>نوع آگهی‌دهنده</Text>
              <View style={styles.wrapRow}>
                {PUBLISHER_TYPE_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    active={(value.publisherType || "all") === opt.value}
                    onPress={() =>
                      update({
                        publisherType:
                          opt.value === "all" ? undefined : (opt.value as PublisherTypeOption),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("core", "نحوه تماس تلفن چت آنلاین") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>روش تماس مجاز</Text>
              <View style={styles.wrapRow}>
                {CONTACT_PREFERENCE_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    active={(value.contactPreference || "all") === opt.value}
                    onPress={() =>
                      update({
                        contactPreference:
                          opt.value === "all" ? undefined : (opt.value as ContactPreferenceFilter),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {mode === "home" && showSection("core", "موقعیت مکان دقیق تقریبی نقشه") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>وضعیت نمایش موقعیت</Text>
              <View style={styles.wrapRow}>
                {LOCATION_VISIBILITY_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    active={(value.locationVisibility || "all") === opt.value}
                    onPress={() =>
                      update({
                        locationVisibility:
                          opt.value === "all"
                            ? undefined
                            : (opt.value as LocationVisibilityFilter),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("core", "مرتب سازی ارزان گران متری بازدید نوساز جدید") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>مرتب‌سازی نتایج</Text>
              <View style={styles.wrapRow}>
                {UNIVERSAL_SORT_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    active={(value.sortBy || "algorithmic") === opt.value}
                    onPress={() => update({ sortBy: opt.value as UniversalSortBy })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* TAB 2: FINANCIAL */}
          {showSection("financial", "قیمت کل بودجه خرید فروش میلیارد تومان") ? (
            <View style={styles.cardSection}>
              <Text style={[styles.sectionTitle, { color: "#4ade80" }]}>
                بازه قیمت کل (فروش / خرید / رهن)
              </Text>
              <View style={styles.twoCol}>
                <TomanField
                  label="حداقل قیمت"
                  value={value.minPrice}
                  placeholder="۵,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minPrice: v })}
                />
                <TomanField
                  label="حداکثر قیمت"
                  value={value.maxPrice}
                  placeholder="۲۰,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxPrice: v })}
                />
              </View>
              <View style={styles.wrapRow}>
                {PRICE_PRESETS.map((p) => {
                  const active = value.minPrice === p.min && value.maxPrice === p.max;
                  return (
                    <Chip
                      key={p.label}
                      label={p.label}
                      active={active}
                      accentColor="#22c55e"
                      onPress={() =>
                        update(
                          active
                            ? { minPrice: undefined, maxPrice: undefined }
                            : { minPrice: p.min, maxPrice: p.max }
                        )
                      }
                    />
                  );
                })}
              </View>
            </View>
          ) : null}

          {showSection("financial", "قیمت هر متر متری متر مربع") ? (
            <View style={styles.cardSection}>
              <Text style={[styles.sectionTitle, { color: COLORS.amberLight }]}>
                قیمت هر متر مربع
              </Text>
              <View style={styles.twoCol}>
                <TomanField
                  label="حداقل متری"
                  value={value.minPricePerMeter}
                  placeholder="۸۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minPricePerMeter: v })}
                />
                <TomanField
                  label="حداکثر متری"
                  value={value.maxPricePerMeter}
                  placeholder="۲۵۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxPricePerMeter: v })}
                />
              </View>
            </View>
          ) : null}

          {showSection("financial", "رهن ودیعه اجاره ماهانه کامل") ? (
            <View style={styles.cardSection}>
              <Text style={[styles.sectionTitle, { color: "#facc15" }]}>
                ودیعه (رهن) و اجاره ماهانه
              </Text>
              <Chip
                label="فقط رهن کامل (بدون اجاره ماهانه)"
                active={Boolean(value.onlyFullMortgage)}
                accentColor="#facc15"
                onPress={() =>
                  update({ onlyFullMortgage: value.onlyFullMortgage ? undefined : true })
                }
              />
              <View style={styles.twoCol}>
                <TomanField
                  label="حداقل ودیعه"
                  value={value.minDeposit}
                  placeholder="۵۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minDeposit: v })}
                />
                <TomanField
                  label="حداکثر ودیعه"
                  value={value.maxDeposit}
                  placeholder="۳,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxDeposit: v })}
                />
              </View>
              <View style={styles.twoCol}>
                <TomanField
                  label="حداقل اجاره"
                  value={value.minRent}
                  placeholder="۱۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minRent: v })}
                />
                <TomanField
                  label="حداکثر اجاره"
                  value={value.maxRent}
                  placeholder="۵۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxRent: v })}
                />
              </View>
            </View>
          ) : null}

          {/* TAB 3: PHYSICAL */}
          {showSection("physical", "متراژ مساحت زیربنا زمین") ? (
            <View style={styles.cardSection}>
              <Text style={styles.sectionTitle}>متراژ (متر مربع)</Text>
              <View style={styles.twoCol}>
                <NumField
                  label="از متراژ"
                  value={value.minMeters}
                  placeholder="۶۰"
                  unit="متر"
                  onChange={(v) => update({ minMeters: v })}
                />
                <NumField
                  label="تا متراژ"
                  value={value.maxMeters}
                  placeholder="۲۰۰"
                  unit="متر"
                  onChange={(v) => update({ maxMeters: v })}
                />
              </View>
              <View style={styles.wrapRow}>
                {METER_PRESETS.map((p) => {
                  const active = value.minMeters === p.min && value.maxMeters === p.max;
                  return (
                    <Chip
                      key={p.label}
                      label={p.label}
                      active={active}
                      onPress={() =>
                        update(
                          active
                            ? { minMeters: undefined, maxMeters: undefined }
                            : { minMeters: p.min, maxMeters: p.max }
                        )
                      }
                    />
                  );
                })}
              </View>
            </View>
          ) : null}

          {showSection("physical", "تعداد خواب اتاق خواب مستر استودیو") ? (
            <View style={styles.cardSection}>
              <Text style={styles.sectionTitle}>تعداد اتاق خواب</Text>
              <View style={styles.wrapRow}>
                {[
                  { label: "استودیو", min: 0, max: 0 },
                  { label: "۱ خواب+", min: 1, max: undefined },
                  { label: "۲ خواب+", min: 2, max: undefined },
                  { label: "۳ خواب+", min: 3, max: undefined },
                  { label: "۴ خواب+", min: 4, max: undefined },
                ].map((opt) => {
                  const active = value.minBedrooms === opt.min && value.maxBedrooms === opt.max;
                  return (
                    <Chip
                      key={opt.label}
                      label={opt.label}
                      active={active}
                      onPress={() =>
                        update(
                          active
                            ? { minBedrooms: undefined, maxBedrooms: undefined }
                            : { minBedrooms: opt.min, maxBedrooms: opt.max }
                        )
                      }
                    />
                  );
                })}
              </View>
              <View style={styles.twoCol}>
                <NumField
                  label="حداقل خواب"
                  value={value.minBedrooms}
                  placeholder="۰"
                  onChange={(v) => update({ minBedrooms: v })}
                />
                <NumField
                  label="حداکثر خواب"
                  value={value.maxBedrooms}
                  placeholder="۵"
                  onChange={(v) => update({ maxBedrooms: v })}
                />
              </View>
            </View>
          ) : null}

          {showSection("physical", "سن بنا سال ساخت نوساز کلیدنخورده قدیمی") ? (
            <View style={styles.cardSection}>
              <Text style={styles.sectionTitle}>سن بنا (سال)</Text>
              <View style={styles.wrapRow}>
                {AGE_PRESETS.map((p) => {
                  const active = value.minAge === p.min && value.maxAge === p.max;
                  return (
                    <Chip
                      key={p.label}
                      label={p.label}
                      active={active}
                      onPress={() =>
                        update(
                          active
                            ? { minAge: undefined, maxAge: undefined }
                            : { minAge: p.min, maxAge: p.max }
                        )
                      }
                    />
                  );
                })}
              </View>
              <View style={styles.twoCol}>
                <NumField
                  label="حداقل سن"
                  value={value.minAge}
                  placeholder="۰"
                  unit="سال"
                  onChange={(v) => update({ minAge: v })}
                />
                <NumField
                  label="حداکثر سن"
                  value={value.maxAge}
                  placeholder="۱۰"
                  unit="سال"
                  onChange={(v) => update({ maxAge: v })}
                />
              </View>
            </View>
          ) : null}

          {showSection("physical", "طبقه کل طبقات تک واحدی واحد در طبقه بر ملک عرض گذر") ? (
            <View style={styles.cardSection}>
              <Text style={styles.sectionTitle}>طبقه، تعداد واحد، بر و گذر</Text>
              <View style={styles.twoCol}>
                <NumField
                  label="از طبقه"
                  value={value.minFloor}
                  placeholder="۰"
                  onChange={(v) => update({ minFloor: v })}
                />
                <NumField
                  label="تا طبقه"
                  value={value.maxFloor}
                  placeholder="۱۰"
                  onChange={(v) => update({ maxFloor: v })}
                />
              </View>
              <View style={styles.twoCol}>
                <NumField
                  label="حداقل کل طبقات"
                  value={value.minTotalFloors}
                  placeholder="۳"
                  onChange={(v) => update({ minTotalFloors: v })}
                />
                <NumField
                  label="حداکثر کل طبقات"
                  value={value.maxTotalFloors}
                  placeholder="۱۲"
                  onChange={(v) => update({ maxTotalFloors: v })}
                />
              </View>
              <Text style={styles.fieldLabel}>حداکثر واحد در هر طبقه</Text>
              <View style={styles.wrapRow}>
                {[
                  { label: "تک‌واحدی (۱)", val: 1 },
                  { label: "تا ۲ واحد", val: 2 },
                  { label: "تا ۳ واحد", val: 3 },
                  { label: "تا ۴ واحد", val: 4 },
                ].map((opt) => (
                  <Chip
                    key={opt.val}
                    label={opt.label}
                    active={value.maxUnitsPerFloor === opt.val}
                    onPress={() =>
                      update({
                        maxUnitsPerFloor: value.maxUnitsPerFloor === opt.val ? undefined : opt.val,
                      })
                    }
                  />
                ))}
              </View>
              <View style={styles.twoCol}>
                <NumField
                  label="حداقل بر ملک"
                  value={value.minFrontageMeters}
                  placeholder="۸"
                  unit="متر"
                  onChange={(v) => update({ minFrontageMeters: v })}
                />
                <NumField
                  label="حداقل عرض گذر"
                  value={value.minStreetWidth}
                  placeholder="۱۰"
                  unit="متر"
                  onChange={(v) => update({ minStreetWidth: v })}
                />
              </View>
            </View>
          ) : null}

          {/* TAB 4: TECHNICAL & AMENITIES */}
          {showSection("technical", "امکانات پارکینگ آسانسور انباری بالکن تراس روف گاردن استخر سونا جکوزی فیبر نوری آنتن مرکزی پمپ آب") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>امکانات ساختمان و واحد</Text>
              <View style={styles.wrapRow}>
                {AMENITY_ITEMS.map((item) => (
                  <Chip
                    key={item.key}
                    label={item.label}
                    accentColor={COLORS.emerald}
                    active={Boolean(value.amenities?.includes(item.key))}
                    onPress={() =>
                      update({
                        amenities: toggleItem<AmenityKey>(value.amenities, item.key),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("technical", "وضعیت سند تک برگ منگوله قولنامه اوقافی ورثه ای مشاعی بنیاد") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>وضعیت سند</Text>
              <View style={styles.wrapRow}>
                {ALL_FILTER_DEED_OPTIONS.map((deed) => (
                  <Chip
                    key={deed}
                    label={deed}
                    active={Boolean(value.deedStatuses?.includes(deed))}
                    onPress={() => update({ deedStatuses: toggleItem(value.deedStatuses, deed) })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("technical", "جهت جغرافیایی شمالی جنوبی شرقی غربی دو نبش") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>جهت جغرافیایی</Text>
              <View style={styles.wrapRow}>
                {ORIENTATION_OPTIONS.map((ori) => (
                  <Chip
                    key={ori}
                    label={ori}
                    active={Boolean(value.orientations?.includes(ori))}
                    onPress={() => update({ orientations: toggleItem(value.orientations, ori) })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("technical", "سرمایش کولر گازی آبی اسپلیت داکت چیلر") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>سیستم سرمایش</Text>
              <View style={styles.wrapRow}>
                {COOLING_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    active={Boolean(value.coolingSystems?.includes(opt))}
                    onPress={() =>
                      update({ coolingSystems: toggleItem(value.coolingSystems, opt) })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("technical", "گرمایش پکیج رادیاتور شوفاژ گرمایش از کف موتورخانه") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>سیستم گرمایش</Text>
              <View style={styles.wrapRow}>
                {HEATING_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    active={Boolean(value.heatingSystems?.includes(opt))}
                    onPress={() =>
                      update({ heatingSystems: toggleItem(value.heatingSystems, opt) })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("technical", "کفپوش سنگ سرامیک پارکت لمینت موزاییک") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>نوع کف‌پوش</Text>
              <View style={styles.wrapRow}>
                {FLOORING_OPTIONS.map((opt) => (
                  <Chip
                    key={opt}
                    label={opt}
                    active={Boolean(value.floorings?.includes(opt))}
                    onPress={() => update({ floorings: toggleItem(value.floorings, opt) })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* TAB 5: BARTER & PARTNERSHIP */}
          {showSection("special", "تهاتر معاوضه خودرو زمین آپارتمان ویلایی سر به سر مستقیم") ? (
            <View style={[styles.cardSection, { borderColor: "rgba(236, 72, 153, 0.45)" }]}>
              <Text style={[styles.sectionTitle, { color: "#f9a8d4" }]}>
                فیلترهای تخصصی معاوضه و تهاتر
              </Text>
              <Chip
                label="فقط تهاتر مستقیم (بدون سرانه)"
                accentColor="#ec4899"
                active={Boolean(value.onlyDirectSwap)}
                onPress={() => update({ onlyDirectSwap: value.onlyDirectSwap ? undefined : true })}
              />
              <View style={styles.wrapRow}>
                {BARTER_TARGET_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#ec4899"
                    active={Boolean(value.barterTargetAssets?.includes(opt.value))}
                    onPress={() =>
                      update({
                        barterTargetAssets: toggleItem(value.barterTargetAssets, opt.value),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {showSection("special", "مشارکت در ساخت کلنگی قدرالسهم سهم مالک بلاعوض بافت فرسوده دستور نقشه پهنه تراکم تجمیع utm خاک") ? (
            <View style={[styles.cardSection, { borderColor: "rgba(168, 85, 247, 0.45)" }]}>
              <Text style={[styles.sectionTitle, { color: "#d8b4fe" }]}>
                فیلترهای تخصصی مشارکت در ساخت
              </Text>
              <View style={styles.twoCol}>
                <NumField
                  label="حداقل سهم مالک"
                  value={value.minOwnerSharePercent}
                  placeholder="۵۰"
                  unit="٪"
                  onChange={(v) => update({ minOwnerSharePercent: v })}
                />
                <NumField
                  label="حداکثر سهم مالک"
                  value={value.maxOwnerSharePercent}
                  placeholder="۶۵"
                  unit="٪"
                  onChange={(v) => update({ maxOwnerSharePercent: v })}
                />
              </View>
              <View style={styles.twoCol}>
                <TomanField
                  label="حداقل بلاعوض"
                  value={value.minBelaAvaz}
                  placeholder="۱,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minBelaAvaz: v })}
                />
                <TomanField
                  label="حداکثر بلاعوض"
                  value={value.maxBelaAvaz}
                  placeholder="۱۰,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxBelaAvaz: v })}
                />
              </View>
              <View style={styles.twoCol}>
                <NumField
                  label="حداقل خالص زمین"
                  value={value.minNetAreaMeters}
                  placeholder="۲۰۰"
                  unit="متر"
                  onChange={(v) => update({ minNetAreaMeters: v })}
                />
                <NumField
                  label="حداقل طبقات مجاز"
                  value={value.minPermittedFloors}
                  placeholder="۵"
                  onChange={(v) => update({ minPermittedFloors: v })}
                />
              </View>
              <NumField
                label="حداکثر مدت ساخت"
                value={value.maxProjectDurationMonths}
                placeholder="۲۴"
                unit="ماه"
                onChange={(v) => update({ maxProjectDurationMonths: v })}
              />

              <View style={styles.wrapRow}>
                <Chip
                  label="بافت فرسوده"
                  accentColor="#a855f7"
                  active={Boolean(value.onlyWornTexture)}
                  onPress={() => update({ onlyWornTexture: value.onlyWornTexture ? undefined : true })}
                />
                <Chip
                  label="قابلیت تجمیع"
                  accentColor="#a855f7"
                  active={Boolean(value.onlyCanAggregate)}
                  onPress={() => update({ onlyCanAggregate: value.onlyCanAggregate ? undefined : true })}
                />
                <Chip
                  label="دارای نقشه UTM"
                  accentColor="#a855f7"
                  active={Boolean(value.onlyHasUtmMap)}
                  onPress={() => update({ onlyHasUtmMap: value.onlyHasUtmMap ? undefined : true })}
                />
                <Chip
                  label="دارای آزمایش خاک"
                  accentColor="#a855f7"
                  active={Boolean(value.onlyHasSoilTest)}
                  onPress={() => update({ onlyHasSoilTest: value.onlyHasSoilTest ? undefined : true })}
                />
                <Chip
                  label="دارای مدارک فنی"
                  accentColor="#a855f7"
                  active={Boolean(value.onlyHasPartnershipDocs)}
                  onPress={() =>
                    update({
                      onlyHasPartnershipDocs: value.onlyHasPartnershipDocs ? undefined : true,
                    })
                  }
                />
                <Chip
                  label="سند آزاد بدون معارض"
                  accentColor="#a855f7"
                  active={Boolean(value.onlyFreeDeed)}
                  onPress={() => update({ onlyFreeDeed: value.onlyFreeDeed ? undefined : true })}
                />
              </View>

              <Text style={styles.fieldLabel}>وضعیت دستور نقشه / پروانه</Text>
              <View style={styles.wrapRow}>
                {PERMIT_STATUS_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.permitStatuses?.includes(opt.value))}
                    onPress={() =>
                      update({ permitStatuses: toggleItem(value.permitStatuses, opt.value) })
                    }
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>کد پهنه</Text>
              <View style={styles.wrapRow}>
                {ZONING_OPTIONS.filter((o) => o.value).map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.value}
                    accentColor="#a855f7"
                    active={Boolean(value.zoningCodes?.includes(opt.value))}
                    onPress={() => update({ zoningCodes: toggleItem(value.zoningCodes, opt.value) })}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>موقعیت قطعه</Text>
              <View style={styles.wrapRow}>
                {PLOT_POSITION_OPTIONS.filter((o) => o.value).map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.plotPositions?.includes(opt.value))}
                    onPress={() =>
                      update({ plotPositions: toggleItem(value.plotPositions, opt.value) })
                    }
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>شکل زمین</Text>
              <View style={styles.wrapRow}>
                {LAND_SHAPE_OPTIONS.filter((o) => o.value).map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.landShapes?.includes(opt.value))}
                    onPress={() => update({ landShapes: toggleItem(value.landShapes, opt.value) })}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>شیب زمین</Text>
              <View style={styles.wrapRow}>
                {LAND_SLOPE_OPTIONS.filter((o) => o.value).map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.landSlopes?.includes(opt.value))}
                    onPress={() => update({ landSlopes: toggleItem(value.landSlopes, opt.value) })}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>وضعیت سکونت</Text>
              <View style={styles.wrapRow}>
                {OCCUPANCY_STATUS_OPTIONS.filter((o) => o.value).map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.occupancyStatuses?.includes(opt.value))}
                    onPress={() =>
                      update({
                        occupancyStatuses: toggleItem(value.occupancyStatuses, opt.value),
                      })
                    }
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>وضعیت وراثت</Text>
              <View style={styles.wrapRow}>
                {INHERITANCE_STATUS_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.inheritanceStatuses?.includes(opt.value))}
                    onPress={() =>
                      update({
                        inheritanceStatuses: toggleItem(value.inheritanceStatuses, opt.value),
                      })
                    }
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>انشعابات موردنیاز</Text>
              <View style={styles.wrapRow}>
                {UTILITY_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    accentColor="#a855f7"
                    active={Boolean(value.requiredUtilities?.includes(opt.value))}
                    onPress={() =>
                      update({
                        requiredUtilities: toggleItem(value.requiredUtilities, opt.value),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* Optional Saved Searches section (Home) */}
          {!isSearching && activeTab === "core" && savedSearches && savedSearches.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>فیلترهای ذخیره‌شده من</Text>
              <View style={{ gap: 6 }}>
                {savedSearches.map((s) => (
                  <View key={s.id} style={styles.savedRow}>
                    <Pressable
                      onPress={() => {
                        onApplySavedSearch?.(s);
                        onClose();
                      }}
                      style={{ flex: 1 }}
                    >
                      <Text style={styles.savedTitle} numberOfLines={1}>
                        {s.title}
                      </Text>
                    </Pressable>
                    {onDeleteSavedSearch ? (
                      <Pressable
                        onPress={() => onDeleteSavedSearch(s.id)}
                        style={styles.savedDelBtn}
                      >
                        <Trash2 size={14} color={COLORS.rose} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Sticky Footer */}
        <View style={styles.footer}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              onReset();
            }}
            style={styles.resetBtn}
          >
            <RotateCcw size={14} color={COLORS.textSecondary} />
            <Text style={styles.resetText}>پاک‌سازی همه</Text>
          </Pressable>
          <Pressable onPress={onClose} style={styles.applyBtn}>
            <Text style={styles.applyText}>نمایش {toPersianDigits(matchCount)} فایل منطبق</Text>
          </Pressable>
        </View>
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerTitleGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(245, 158, 11, 0.14)",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontFamily: FONTS.black,
    fontSize: 14,
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  headerSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  activeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amber,
  },
  activeBadgeText: {
    fontFamily: FONTS.black,
    fontSize: 10,
    color: "#020617",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  tabsRail: {
    gap: 6,
    paddingVertical: 2,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: {
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    borderColor: COLORS.borderAmber,
  },
  tabText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.amberLight,
  },
  tabBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  tabBadgeText: {
    fontFamily: FONTS.black,
    fontSize: 9,
    color: "#020617",
  },
  body: { flex: 1 },
  bodyContent: {
    padding: SPACING.md,
    paddingBottom: 32,
    gap: 14,
  },
  section: { gap: 8 },
  cardSection: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
  field: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    height: 40,
    gap: 6,
  },
  numInput: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  inputUnit: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  wordsHint: {
    fontFamily: FONTS.regular,
    fontSize: 9,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  dealColorChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#ffffff",
  },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  savedTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  savedDelBtn: {
    padding: 4,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceElevated,
  },
  resetText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  applyBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: "#020617",
  },
});
