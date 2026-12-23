import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  FileCheck2,
  FileText,
  Lock,
  MapPin,
  Plus,
  Ruler,
  Scale,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react-native";
import {
  CONSTRAINT_OPTIONS,
  INHERITANCE_STATUS_OPTIONS,
  LAND_SHAPE_OPTIONS,
  LAND_SLOPE_OPTIONS,
  LEGAL_ISSUE_OPTIONS,
  OCCUPANCY_STATUS_OPTIONS,
  ORIENTATION_OPTIONS,
  PARTNERSHIP_DEED_OPTIONS,
  PARTNERSHIP_DOC_KINDS,
  PERMIT_STATUS_OPTIONS,
  PLOT_POSITION_OPTIONS,
  UTILITY_OPTIONS,
  ZONING_OPTIONS,
  calculatePartnershipCompletenessScore,
  checkLandIrregularity,
  computeNetAreaAfterCorrection,
  getOptionLabel,
  hasExistingBuildingForType,
  normalizeDigits,
  toPersianDigits,
  type PartnershipDocumentItem,
} from "@yekhoone/shared";
import { uploadPartnershipDocument } from "../../services/api";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";
import {
  MONTHLY_RENT_STEPS,
  RENT_DEPOSIT_STEPS,
  SmartPriceAssistant,
} from "./SmartPriceAssistant";
import { OptionPickerModal, type PickerOptionItem } from "./OptionPickerModal";
import { LocationPickerSheet } from "./LocationPickerSheet";

export interface MobilePartnershipFormState {
  ownerSharePercent: string;
  builderSharePercent: string;
  belaAvazTomans: string;
  belaAvazBasis: "total" | "per_meter";
  housingDepositTomans: string;
  housingRentTomans: string;
  projectDurationMonths: string;
  permitDurationMonths: string;
  builderReputationNotes: string;

  frontageMeters: string;
  landLengthMeters: string;
  streetWidth: string;
  secondaryStreetWidth: string;
  correctionMeters: string;
  landShape: string;
  plotPosition: string;
  orientation: string;
  landSlope: string;
  hasSoilTest: boolean | null;

  permitStatus: string;
  zoningCode: string;
  densityPermit: string;
  permittedFloors: string;
  permittedBasements: string;
  occupancyPercent: string;
  isWornTexture: boolean | null;
  canAggregate: boolean | null;
  hasUtmMap: boolean | null;
  constraints: string[];

  existingFloors: string;
  existingUnits: string;
  age: string;
  occupancyStatus: string;
  utilities: string[];

  deedStatus: string;
  ownersCount: string;
  inheritanceStatus: string;
  legalIssues: string[];

  documents: PartnershipDocumentItem[];

  desiredDistricts: string[];
  minDesiredMeters: string;
  maxDesiredMeters: string;
}

export function createDefaultMobilePartnershipState(): MobilePartnershipFormState {
  return {
    ownerSharePercent: "60",
    builderSharePercent: "40",
    belaAvazTomans: "",
    belaAvazBasis: "total",
    housingDepositTomans: "",
    housingRentTomans: "",
    projectDurationMonths: "24",
    permitDurationMonths: "",
    builderReputationNotes: "",

    frontageMeters: "",
    landLengthMeters: "",
    streetWidth: "",
    secondaryStreetWidth: "",
    correctionMeters: "",
    landShape: "",
    plotPosition: "",
    orientation: "جنوبی",
    landSlope: "",
    hasSoilTest: null,

    permitStatus: "نامشخص / استعلام نشده",
    zoningCode: "",
    densityPermit: "",
    permittedFloors: "",
    permittedBasements: "",
    occupancyPercent: "",
    isWornTexture: null,
    canAggregate: null,
    hasUtmMap: null,
    constraints: [],

    existingFloors: "",
    existingUnits: "",
    age: "",
    occupancyStatus: "",
    utilities: [],

    deedStatus: "سند تک‌برگ شخصی",
    ownersCount: "",
    inheritanceStatus: "none",
    legalIssues: [],

    documents: [],

    desiredDistricts: [],
    minDesiredMeters: "",
    maxDesiredMeters: "",
  };
}

type JvPickerTarget =
  | null
  | "landShape"
  | "plotPosition"
  | "orientation"
  | "landSlope"
  | "permitStatus"
  | "zoningCode"
  | "occupancyStatus"
  | "deedStatus"
  | "inheritanceStatus";

interface TriStateToggleProps {
  label: string;
  value: boolean | null;
  onChange: (next: boolean | null) => void;
}

function TriStateToggle({ label, value, onChange }: TriStateToggleProps) {
  return (
    <View style={styles.triWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.triRow}>
        {[
          { val: null as boolean | null, txt: "نامشخص" },
          { val: true, txt: "بله" },
          { val: false, txt: "خیر" },
        ].map((opt) => {
          const active = value === opt.val;
          return (
            <Pressable
              key={opt.txt}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                onChange(opt.val);
              }}
              style={[
                styles.triBtn,
                active &&
                  (opt.val === true
                    ? styles.triBtnYes
                    : opt.val === false
                      ? styles.triBtnNo
                      : styles.triBtnNeutral),
              ]}
            >
              <Text
                style={[
                  styles.triBtnText,
                  active && styles.triBtnTextActive,
                ]}
              >
                {opt.txt}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface PartnershipMobileSectionsProps {
  isDemandMode: boolean;
  propertyType: string;
  province: string;
  city: string;
  meters: string;
  totalPrice: string;
  onTotalPriceChange: (val: string) => void;
  value: MobilePartnershipFormState;
  onChange: (patch: Partial<MobilePartnershipFormState>) => void;
  onInputFocus?: (key: string, label: string) => void;
}

export function PartnershipMobileSections({
  isDemandMode,
  propertyType,
  province,
  city,
  meters,
  totalPrice,
  onTotalPriceChange,
  value,
  onChange,
  onInputFocus,
}: PartnershipMobileSectionsProps) {
  const [pickerTarget, setPickerTarget] = useState<JvPickerTarget>(null);
  const [districtPickerOpen, setDistrictPickerOpen] = useState(false);
  const [docKind, setDocKind] = useState<PartnershipDocumentItem["kind"]>("dastoor_naghsh");
  const [docLabel, setDocLabel] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const showExistingBuilding = hasExistingBuildingForType(propertyType);

  const netArea = useMemo(
    () => computeNetAreaAfterCorrection(meters, value.correctionMeters),
    [meters, value.correctionMeters]
  );

  const irregularity = useMemo(
    () => checkLandIrregularity(meters, value.frontageMeters, value.landLengthMeters),
    [meters, value.frontageMeters, value.landLengthMeters]
  );

  const completeness = useMemo(
    () =>
      calculatePartnershipCompletenessScore({
        meters,
        frontageMeters: value.frontageMeters,
        landLengthMeters: value.landLengthMeters,
        streetWidth: value.streetWidth,
        correctionMeters: value.correctionMeters,
        landShape: value.landShape,
        plotPosition: value.plotPosition,
        zoningCode: value.zoningCode,
        permitStatus: value.permitStatus,
        permittedFloors: value.permittedFloors,
        occupancyPercent: value.occupancyPercent,
        isWornTexture: value.isWornTexture,
        deedStatus: value.deedStatus,
        ownersCount: value.ownersCount,
        ownerSharePercent: value.ownerSharePercent,
        belaAvazTomans: value.belaAvazTomans,
        projectDurationMonths: value.projectDurationMonths,
        hasDocuments: value.documents.length > 0,
      }),
    [meters, value]
  );

  const parsedMeters = useMemo(() => {
    const n = Number(normalizeDigits(meters));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [meters]);

  const handleOwnerShareChange = (raw: string) => {
    const digits = normalizeDigits(raw).replace(/[^0-9]/g, "");
    if (!digits) {
      onChange({ ownerSharePercent: "", builderSharePercent: "" });
      return;
    }
    const num = Math.min(99, Math.max(1, Number(digits)));
    onChange({
      ownerSharePercent: String(num),
      builderSharePercent: String(100 - num),
    });
  };

  const handleBuilderShareChange = (raw: string) => {
    const digits = normalizeDigits(raw).replace(/[^0-9]/g, "");
    if (!digits) {
      onChange({ builderSharePercent: "", ownerSharePercent: "" });
      return;
    }
    const num = Math.min(99, Math.max(1, Number(digits)));
    onChange({
      builderSharePercent: String(num),
      ownerSharePercent: String(100 - num),
    });
  };

  const toggleMulti = (
    field: "constraints" | "utilities" | "legalIssues",
    optValue: string
  ) => {
    Haptics.selectionAsync().catch(() => undefined);
    const current = value[field];
    if (optValue === "none" || optValue === "free") {
      onChange({ [field]: current.includes(optValue) ? [] : [optValue] });
      return;
    }
    const cleaned = current.filter((v) => v !== "none" && v !== "free");
    const next = cleaned.includes(optValue)
      ? cleaned.filter((v) => v !== optValue)
      : [...cleaned, optValue];
    onChange({ [field]: next });
  };

  const handlePickDocumentImage = async (fromCamera: boolean) => {
    setDocError(null);
    if (value.documents.length >= 10) {
      setDocError("حداکثر ۱۰ مدرک فنی می‌توانید برای هر آگهی پیوست کنید.");
      return;
    }

    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (perm.status !== "granted") {
        Alert.alert("مجوز دسترسی", "برای انتخاب تصویر مدرک فنی، دسترسی به گالری یا دوربین لازم است.");
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setUploadingDoc(true);
      const uploaded = await uploadPartnershipDocument(
        {
          uri: asset.uri,
          name: asset.fileName || `jvdoc-${Date.now()}.jpg`,
          type: asset.mimeType || "image/jpeg",
        },
        docKind,
        docLabel.trim() || undefined
      );

      onChange({ documents: [...value.documents, uploaded] });
      setDocLabel("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (err: unknown) {
      setDocError(err instanceof Error ? err.message : "خطا در آپلود مدرک فنی.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const openDocumentUploadPrompt = () => {
    Alert.alert(
      "بارگذاری تصویر مدرک فنی",
      "تصویر دستور نقشه، نقشه UTM یا پروانه ساخت را انتخاب کنید:",
      [
        { text: "انصراف", style: "cancel" },
        { text: "دوربین", onPress: () => void handlePickDocumentImage(true) },
        { text: "انتخاب از گالری", onPress: () => void handlePickDocumentImage(false) },
      ]
    );
  };

  const pickerConfig = useMemo<{
    title: string;
    items: PickerOptionItem[];
    selected: string;
    onSelect: (val: string) => void;
  } | null>(() => {
    switch (pickerTarget) {
      case "landShape":
        return {
          title: "شکل هندسی زمین",
          items: LAND_SHAPE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.landShape,
          onSelect: (v) => onChange({ landShape: v }),
        };
      case "plotPosition":
        return {
          title: "موقعیت قطعه",
          items: PLOT_POSITION_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.plotPosition,
          onSelect: (v) => onChange({ plotPosition: v }),
        };
      case "orientation":
        return {
          title: "جهت نورگیری",
          items: [
            ...ORIENTATION_OPTIONS.map((o) => ({ value: o, label: o })),
            { value: "شرقی", label: "شرقی" },
            { value: "غربی", label: "غربی" },
          ],
          selected: value.orientation,
          onSelect: (v) => onChange({ orientation: v }),
        };
      case "landSlope":
        return {
          title: "شیب زمین",
          items: LAND_SLOPE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.landSlope,
          onSelect: (v) => onChange({ landSlope: v }),
        };
      case "permitStatus":
        return {
          title: "وضعیت دستور نقشه / پروانه",
          items: PERMIT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.permitStatus,
          onSelect: (v) => onChange({ permitStatus: v }),
        };
      case "zoningCode":
        return {
          title: "کد پهنه طرح تفصیلی",
          items: ZONING_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.zoningCode,
          onSelect: (v) => onChange({ zoningCode: v }),
        };
      case "occupancyStatus":
        return {
          title: "وضعیت سکونت و تخلیه",
          items: OCCUPANCY_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.occupancyStatus,
          onSelect: (v) => onChange({ occupancyStatus: v }),
        };
      case "deedStatus":
        return {
          title: "وضعیت سند مالکیت",
          items: PARTNERSHIP_DEED_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.deedStatus,
          onSelect: (v) => onChange({ deedStatus: v }),
        };
      case "inheritanceStatus":
        return {
          title: "وضعیت انحصار وراثت",
          items: INHERITANCE_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          selected: value.inheritanceStatus,
          onSelect: (v) => onChange({ inheritanceStatus: v }),
        };
      default:
        return null;
    }
  }, [pickerTarget, value, onChange]);

  if (isDemandMode) {
    return (
      <View style={styles.stack}>
        <View style={[styles.card, { borderColor: "rgba(139,92,246,0.4)" }]}>
          <View style={styles.cardHeader}>
            <Building2 size={17} color={COLORS.violetLight} />
            <Text style={[styles.cardTitle, { color: COLORS.violetLight }]}>
              مشخصات پروژه مشارکت مدنظر شما
            </Text>
          </View>
          <Text style={styles.cardHint}>
            مشاوران، سازندگان، دپارتمان‌ها و مالکان می‌توانند مشخصات زمین یا کلنگی مدنظر خود را برای مشارکت ثبت کنند.
          </Text>

          <View style={styles.grid2}>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>حداقل متراژ (متر)</Text>
              <TextInput
                value={value.minDesiredMeters}
                onChangeText={(t) => onChange({ minDesiredMeters: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
                onFocus={() => onInputFocus?.("jv", "حداقل متراژ مشارکت")}
                placeholder="مثال: 250"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>حداکثر متراژ (متر)</Text>
              <TextInput
                value={value.maxDesiredMeters}
                onChangeText={(t) => onChange({ maxDesiredMeters: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
                onFocus={() => onInputFocus?.("jv", "حداکثر متراژ مشارکت")}
                placeholder="مثال: 1000"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>حداقل بر (متر)</Text>
              <TextInput
                value={value.frontageMeters}
                onChangeText={(t) => onChange({ frontageMeters: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
                placeholder="مثال: 10"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>حداقل گذر (متر)</Text>
              <TextInput
                value={value.streetWidth}
                onChangeText={(t) => onChange({ streetWidth: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
                placeholder="مثال: 10"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
          </View>

          <Pressable onPress={() => setPickerTarget("zoningCode")} style={styles.selectRow}>
            <Text style={styles.selectLabel}>پهنه مدنظر (اختیاری)</Text>
            <View style={styles.selectRight}>
              <Text style={styles.selectValue} numberOfLines={1}>
                {getOptionLabel(ZONING_OPTIONS, value.zoningCode) || "نامشخص / استعلام نشده"}
              </Text>
              <ChevronDown size={15} color={COLORS.violetLight} />
            </View>
          </Pressable>

          <TriStateToggle
            label="ترجیحاً در بافت فرسوده باشد؟"
            value={value.isWornTexture}
            onChange={(v) => onChange({ isWornTexture: v })}
          />

          <View style={styles.districtsBlock}>
            <View style={styles.labelBetween}>
              <Text style={styles.fieldLabel}>مناطق و محله‌های مدنظر</Text>
              <Pressable
                onPress={() => setDistrictPickerOpen(true)}
                style={styles.addDistrictBtn}
              >
                <Plus size={13} color="#020617" />
                <Text style={styles.addDistrictBtnText}>افزودن محله</Text>
              </Pressable>
            </View>
            {value.desiredDistricts.length > 0 ? (
              <View style={styles.chipsWrap}>
                {value.desiredDistricts.map((dist) => (
                  <Pressable
                    key={dist}
                    onPress={() =>
                      onChange({
                        desiredDistricts: value.desiredDistricts.filter((d) => d !== dist),
                      })
                    }
                    style={styles.selectedDistrictChip}
                  >
                    <Text style={styles.selectedDistrictText}>{dist}</Text>
                    <X size={12} color={COLORS.violetLight} />
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={styles.helperText}>هنوز محله‌ای اضافه نشده است (از دکمه بالا استفاده کنید).</Text>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Scale size={17} color={COLORS.emeraldLight} />
            <Text style={styles.cardTitle}>شرایط پیشنهادی مشارکت و رزومه</Text>
          </View>

          <View style={styles.grid3}>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>سهم مالک (%)*</Text>
              <TextInput
                value={value.ownerSharePercent}
                onChangeText={handleOwnerShareChange}
                keyboardType="number-pad"
                maxLength={2}
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>سهم سازنده (%)</Text>
              <TextInput
                value={value.builderSharePercent}
                onChangeText={handleBuilderShareChange}
                keyboardType="number-pad"
                maxLength={2}
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>مدت ساخت (ماه)</Text>
              <TextInput
                value={value.projectDurationMonths}
                onChangeText={(t) => onChange({ projectDurationMonths: normalizeDigits(t).replace(/[^0-9]/g, "") })}
                keyboardType="number-pad"
                maxLength={3}
                placeholder="24"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>
          </View>

          <SmartPriceAssistant
            label="سقف بلاعوض پیشنهادی (تومان)"
            value={value.belaAvazTomans}
            onChange={(next) => onChange({ belaAvazTomans: next })}
            placeholder="2,000,000,000"
            onInputFocus={() => onInputFocus?.("jv", "سقف بلاعوض پیشنهادی")}
          />

          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>رزومه یا شرایط خاص متقاضی</Text>
            <TextInput
              value={value.builderReputationNotes}
              onChangeText={(t) => onChange({ builderReputationNotes: t })}
              onFocus={() => onInputFocus?.("jv-bottom", "رزومه یا شرایط متقاضی")}
              placeholder="مثال: سابقه تحویل ۶ پروژه در منطقه ۲ و ۵، توان مالی نقدی کامل..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              style={[styles.input, styles.textArea]}
            />
          </View>
        </View>

        {pickerConfig ? (
          <OptionPickerModal
            visible={Boolean(pickerTarget)}
            title={pickerConfig.title}
            options={pickerConfig.items}
            selectedValue={pickerConfig.selected}
            onSelect={(val) => {
              pickerConfig.onSelect(val);
              setPickerTarget(null);
            }}
            onClose={() => setPickerTarget(null)}
          />
        ) : null}

        <LocationPickerSheet
          visible={districtPickerOpen}
          initialStage="district"
          province={province}
          city={city}
          district=""
          onSelectProvinceCity={() => undefined}
          onSelectDistrict={(dist) => {
            if (!value.desiredDistricts.includes(dist)) {
              onChange({ desiredDistricts: [...value.desiredDistricts, dist] });
            }
          }}
          onClose={() => setDistrictPickerOpen(false)}
        />
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {/* Live Completeness Progress Meter */}
      <View style={styles.completenessCard}>
        <View style={styles.labelBetween}>
          <View style={styles.cardHeader}>
            <Building2 size={16} color={COLORS.emeraldLight} />
            <Text style={styles.completenessTitle}>شناسنامه فنی پروژه مشارکت</Text>
          </View>
          <Text style={styles.completenessScore}>
            {toPersianDigits(completeness.score)}٪ ({toPersianDigits(completeness.filled)} از{" "}
            {toPersianDigits(completeness.total)})
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${completeness.score}%` }]} />
        </View>
        {completeness.missingHints.length > 0 ? (
          <Text style={styles.helperText}>
            پیشنهاد تکمیل (همگی اختیاری): {completeness.missingHints.join(" • ")}
          </Text>
        ) : null}
      </View>

      {/* Section A: Geometry */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ruler size={16} color={COLORS.amber} />
          <Text style={styles.cardTitle}>الف. هندسه زمین، ابعاد و گذر</Text>
        </View>
        <View style={styles.grid2}>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>طول بر زمین (متر)</Text>
            <TextInput
              value={value.frontageMeters}
              onChangeText={(t) => onChange({ frontageMeters: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
              placeholder="مثال: 12"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>عمق / طول زمین (متر)</Text>
            <TextInput
              value={value.landLengthMeters}
              onChangeText={(t) => onChange({ landLengthMeters: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
              placeholder="مثال: 25"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>عرض گذر اصلی (متر)</Text>
            <TextInput
              value={value.streetWidth}
              onChangeText={(t) => onChange({ streetWidth: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
              placeholder="مثال: 10"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>گذر فرعی (دونبش)</Text>
            <TextInput
              value={value.secondaryStreetWidth}
              onChangeText={(t) => onChange({ secondaryStreetWidth: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
              placeholder="مثال: 8"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
        </View>
        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>متراژ بر اصلاحی / عقب‌نشینی (متر)</Text>
          <TextInput
            value={value.correctionMeters}
            onChangeText={(t) => onChange({ correctionMeters: normalizeDigits(t).replace(/[^0-9.]/g, "") })}
            placeholder="مثال: 0 یا 15"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="decimal-pad"
            style={styles.input}
          />
        </View>

        {netArea !== null ? (
          <View style={styles.netAreaPill}>
            <Text style={styles.netAreaText}>
              مساحت خالص پس از اصلاحی: {toPersianDigits(netArea)} متر
            </Text>
          </View>
        ) : null}

        {irregularity?.isLikelyIrregular ? (
          <View style={styles.warnBox}>
            <AlertTriangle size={14} color={COLORS.amberLight} />
            <Text style={styles.warnText}>
              حاصل بر × عمق ({toPersianDigits(irregularity.rectArea)}م) با سند{" "}
              {toPersianDigits(irregularity.diffPercent)}٪ اختلاف دارد — احتمال قناسی زمین (بررسی UTM توصیه می‌شود).
            </Text>
          </View>
        ) : null}

        <Pressable onPress={() => setPickerTarget("landShape")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>شکل هندسی زمین</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue}>{getOptionLabel(LAND_SHAPE_OPTIONS, value.landShape) || "نامشخص"}</Text>
            <ChevronDown size={15} color={COLORS.amberLight} />
          </View>
        </Pressable>
        <Pressable onPress={() => setPickerTarget("plotPosition")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>موقعیت قطعه</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue}>{getOptionLabel(PLOT_POSITION_OPTIONS, value.plotPosition) || "نامشخص"}</Text>
            <ChevronDown size={15} color={COLORS.amberLight} />
          </View>
        </Pressable>
        <Pressable onPress={() => setPickerTarget("orientation")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>جهت نورگیری</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue}>{value.orientation || "جنوبی"}</Text>
            <ChevronDown size={15} color={COLORS.amberLight} />
          </View>
        </Pressable>
        <Pressable onPress={() => setPickerTarget("landSlope")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>شیب زمین</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue}>{getOptionLabel(LAND_SLOPE_OPTIONS, value.landSlope) || "نامشخص"}</Text>
            <ChevronDown size={15} color={COLORS.amberLight} />
          </View>
        </Pressable>
      </View>

      {/* Section B: Urban Planning & Detailed Plan */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <MapPin size={16} color={COLORS.skyLight} />
          <Text style={styles.cardTitle}>ب. طرح تفصیلی و ضوابط شهرداری</Text>
        </View>
        <Pressable onPress={() => setPickerTarget("permitStatus")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>وضعیت دستور نقشه / پروانه</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue} numberOfLines={1}>{value.permitStatus}</Text>
            <ChevronDown size={15} color={COLORS.skyLight} />
          </View>
        </Pressable>
        <Pressable onPress={() => setPickerTarget("zoningCode")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>کد پهنه طرح تفصیلی</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue} numberOfLines={1}>
              {getOptionLabel(ZONING_OPTIONS, value.zoningCode) || "نامشخص / استعلام نشده"}
            </Text>
            <ChevronDown size={15} color={COLORS.skyLight} />
          </View>
        </Pressable>
        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>توضیح تراکم / جواز ساخت</Text>
          <TextInput
            value={value.densityPermit}
            onChangeText={(t) => onChange({ densityPermit: t })}
            placeholder="مثال: ۵ طبقه + ۲ زیرزمین (۳۰۰٪)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>
        <View style={styles.grid3}>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>طبقات مجاز</Text>
            <TextInput
              value={value.permittedFloors}
              onChangeText={(t) => onChange({ permittedFloors: normalizeDigits(t).replace(/[^0-9]/g, "") })}
              keyboardType="number-pad"
              placeholder="5"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>زیرزمین مجاز</Text>
            <TextInput
              value={value.permittedBasements}
              onChangeText={(t) => onChange({ permittedBasements: normalizeDigits(t).replace(/[^0-9]/g, "") })}
              keyboardType="number-pad"
              placeholder="2"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>سطح اشغال (%)</Text>
            <TextInput
              value={value.occupancyPercent}
              onChangeText={(t) => onChange({ occupancyPercent: normalizeDigits(t).replace(/[^0-9]/g, "") })}
              keyboardType="number-pad"
              placeholder="60"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <TriStateToggle
          label="واقع در بافت فرسوده؟"
          value={value.isWornTexture}
          onChange={(v) => onChange({ isWornTexture: v })}
        />
        <TriStateToggle
          label="قابلیت تجمیع با پلاک مجاور؟"
          value={value.canAggregate}
          onChange={(v) => onChange({ canAggregate: v })}
        />
        <TriStateToggle
          label="نقشه UTM / بروکف موجود است؟"
          value={value.hasUtmMap}
          onChange={(v) => onChange({ hasUtmMap: v })}
        />
        <TriStateToggle
          label="آزمایش خاک / ژئوتکنیک انجام شده؟"
          value={value.hasSoilTest}
          onChange={(v) => onChange({ hasSoilTest: v })}
        />

        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>ملاحظات و حریم‌های خاص</Text>
          <View style={styles.chipsWrap}>
            {CONSTRAINT_OPTIONS.map((opt) => {
              const active = value.constraints.includes(opt.value);
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => toggleMulti("constraints", opt.value)}
                  style={[
                    styles.multiChip,
                    active && (opt.value === "none" ? styles.multiChipGreen : styles.multiChipAmber),
                  ]}
                >
                  <Check size={12} color={active ? (opt.value === "none" ? COLORS.emeraldLight : COLORS.amberLight) : COLORS.textMuted} />
                  <Text style={[styles.multiChipText, active && { color: COLORS.textPrimary }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Section C: Existing Building (Conditional) */}
      {showExistingBuilding ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Wrench size={16} color={COLORS.amberLight} />
            <Text style={styles.cardTitle}>ج. وضعیت بنای موجود (کلنگی)</Text>
          </View>
          <View style={styles.grid3}>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>طبقات فعلی</Text>
              <TextInput
                value={value.existingFloors}
                onChangeText={(t) => onChange({ existingFloors: normalizeDigits(t).replace(/[^0-9]/g, "") })}
                keyboardType="number-pad"
                placeholder="2"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>واحدهای فعلی</Text>
              <TextInput
                value={value.existingUnits}
                onChangeText={(t) => onChange({ existingUnits: normalizeDigits(t).replace(/[^0-9]/g, "") })}
                keyboardType="number-pad"
                placeholder="4"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>
            <View style={styles.fieldBox}>
              <Text style={styles.fieldLabel}>سن بنا (سال)</Text>
              <TextInput
                value={value.age}
                onChangeText={(t) => onChange({ age: normalizeDigits(t).replace(/[^0-9]/g, "") })}
                keyboardType="number-pad"
                placeholder="35"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>
          </View>
          <Pressable onPress={() => setPickerTarget("occupancyStatus")} style={styles.selectRow}>
            <Text style={styles.selectLabel}>وضعیت سکونت / تخلیه</Text>
            <View style={styles.selectRight}>
              <Text style={styles.selectValue}>{getOptionLabel(OCCUPANCY_STATUS_OPTIONS, value.occupancyStatus) || "نامشخص"}</Text>
              <ChevronDown size={15} color={COLORS.amberLight} />
            </View>
          </Pressable>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>انشعابات فعال</Text>
            <View style={styles.chipsWrap}>
              {UTILITY_OPTIONS.map((opt) => {
                const active = value.utilities.includes(opt.value);
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => toggleMulti("utilities", opt.value)}
                    style={[styles.multiChip, active && styles.multiChipGreen]}
                  >
                    <Check size={12} color={active ? COLORS.emeraldLight : COLORS.textMuted} />
                    <Text style={[styles.multiChipText, active && { color: COLORS.emeraldLight }]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : null}

      {/* Section D: Legal & Ownership */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Scale size={16} color={COLORS.violetLight} />
          <Text style={styles.cardTitle}>
            {showExistingBuilding ? "د." : "ج."} وضعیت حقوقی و مالکیت
          </Text>
        </View>
        <Pressable onPress={() => setPickerTarget("deedStatus")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>نوع سند مالکیت</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue}>{value.deedStatus}</Text>
            <ChevronDown size={15} color={COLORS.violetLight} />
          </View>
        </Pressable>
        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>تعداد مالکین</Text>
          <TextInput
            value={value.ownersCount}
            onChangeText={(t) => onChange({ ownersCount: normalizeDigits(t).replace(/[^0-9]/g, "") })}
            keyboardType="number-pad"
            placeholder="مثال: 1 یا 3"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>
        <Pressable onPress={() => setPickerTarget("inheritanceStatus")} style={styles.selectRow}>
          <Text style={styles.selectLabel}>وضعیت انحصار وراثت</Text>
          <View style={styles.selectRight}>
            <Text style={styles.selectValue} numberOfLines={1}>
              {getOptionLabel(INHERITANCE_STATUS_OPTIONS, value.inheritanceStatus)}
            </Text>
            <ChevronDown size={15} color={COLORS.violetLight} />
          </View>
        </Pressable>
        <View style={styles.fieldBox}>
          <Text style={styles.fieldLabel}>وضعیت رهن، بدهی و معارضین</Text>
          <View style={styles.chipsWrap}>
            {LEGAL_ISSUE_OPTIONS.map((opt) => {
              const active = value.legalIssues.includes(opt.value);
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => toggleMulti("legalIssues", opt.value)}
                  style={[
                    styles.multiChip,
                    active && (opt.value === "free" ? styles.multiChipGreen : styles.multiChipRose),
                  ]}
                >
                  <Check size={12} color={active ? (opt.value === "free" ? COLORS.emeraldLight : COLORS.rose) : COLORS.textMuted} />
                  <Text style={[styles.multiChipText, active && { color: COLORS.textPrimary }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Section E: Financial & Contract (Unified SmartPriceAssistant, excluded removed fields) */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <ShieldCheck size={16} color={COLORS.emeraldLight} />
          <Text style={styles.cardTitle}>
            {showExistingBuilding ? "هـ." : "د."} شرایط مالی و قرارداد
          </Text>
        </View>
        <View style={styles.grid2}>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>درصد سهم مالک *</Text>
            <TextInput
              value={value.ownerSharePercent}
              onChangeText={handleOwnerShareChange}
              keyboardType="number-pad"
              maxLength={2}
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>درصد سهم سازنده</Text>
            <TextInput
              value={value.builderSharePercent}
              onChangeText={handleBuilderShareChange}
              keyboardType="number-pad"
              maxLength={2}
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>مدت ساخت (ماه)</Text>
            <TextInput
              value={value.projectDurationMonths}
              onChangeText={(t) => onChange({ projectDurationMonths: normalizeDigits(t).replace(/[^0-9]/g, "") })}
              keyboardType="number-pad"
              placeholder="24"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>مهلت اخذ جواز (ماه)</Text>
            <TextInput
              value={value.permitDurationMonths}
              onChangeText={(t) => onChange({ permitDurationMonths: normalizeDigits(t).replace(/[^0-9]/g, "") })}
              keyboardType="number-pad"
              placeholder="6"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.basisRow}>
          <Text style={styles.fieldLabel}>مبنای بلاعوض:</Text>
          <View style={styles.basisToggle}>
            <Pressable
              onPress={() => onChange({ belaAvazBasis: "total" })}
              style={[styles.basisBtn, value.belaAvazBasis === "total" && styles.basisBtnActive]}
            >
              <Text style={[styles.basisBtnText, value.belaAvazBasis === "total" && styles.basisBtnTextActive]}>
                کل مبلغ
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onChange({ belaAvazBasis: "per_meter" })}
              style={[styles.basisBtn, value.belaAvazBasis === "per_meter" && styles.basisBtnActive]}
            >
              <Text style={[styles.basisBtnText, value.belaAvazBasis === "per_meter" && styles.basisBtnTextActive]}>
                هر متر
              </Text>
            </Pressable>
          </View>
        </View>

        <SmartPriceAssistant
          label={value.belaAvazBasis === "per_meter" ? "مبلغ بلاعوض به ازای هر متر (تومان)" : "مبلغ بلاعوض کل (تومان)"}
          subLabel="تفکیک میلیون و میلیارد"
          value={value.belaAvazTomans}
          onChange={(next) => onChange({ belaAvazTomans: next })}
          placeholder={value.belaAvazBasis === "per_meter" ? "10,000,000" : "2,000,000,000"}
          onInputFocus={() => onInputFocus?.("jv", "مبلغ بلاعوض")}
        />

        <SmartPriceAssistant
          label="قرض‌الحسنه / ودیعه اسکان موقت (تومان)"
          value={value.housingDepositTomans}
          onChange={(next) => onChange({ housingDepositTomans: next })}
          placeholder="1,500,000,000"
          quickSteps={RENT_DEPOSIT_STEPS}
          onInputFocus={() => onInputFocus?.("jv", "ودیعه اسکان موقت")}
        />

        <SmartPriceAssistant
          label="اجاره ماهانه اسکان موقت (تومان)"
          value={value.housingRentTomans}
          onChange={(next) => onChange({ housingRentTomans: next })}
          placeholder="30,000,000"
          quickSteps={MONTHLY_RENT_STEPS}
          onInputFocus={() => onInputFocus?.("jv", "اجاره اسکان موقت")}
        />

        <SmartPriceAssistant
          label="ارزش کارشناسی زمین / کلنگی (اختیاری)"
          subLabel="محاسبه قیمت هر متر زمین"
          value={totalPrice}
          onChange={onTotalPriceChange}
          meters={parsedMeters}
          placeholder="50,000,000,000"
          onInputFocus={() => onInputFocus?.("jv", "ارزش کارشناسی زمین")}
        />

          <View style={styles.fieldBox}>
            <Text style={styles.fieldLabel}>حداقل رزومه سازنده / شرایط اختصاصی قرارداد</Text>
            <TextInput
              value={value.builderReputationNotes}
              onChangeText={(t) => onChange({ builderReputationNotes: t })}
              onFocus={() => onInputFocus?.("jv-bottom", "رزومه سازنده / شرایط قرارداد")}
              placeholder="مثال: سازنده دارای رزومه تحویل حداقل ۳ پروژه مشابه در منطقه..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              style={[styles.input, styles.textArea]}
            />
          </View>
      </View>

      {/* Section F: Private Technical Documents Upload */}
      <View style={[styles.card, { borderColor: "rgba(56,189,248,0.35)" }]}>
        <View style={styles.labelBetween}>
          <View style={styles.cardHeader}>
            <FileCheck2 size={16} color={COLORS.skyLight} />
            <Text style={styles.cardTitle}>
              {showExistingBuilding ? "و." : "هـ."} مدارک فنی (اختیاری)
            </Text>
          </View>
          <View style={styles.privateBadge}>
            <Lock size={11} color={COLORS.amberLight} />
            <Text style={styles.privateBadgeText}>مسیر خصوصی</Text>
          </View>
        </View>
        <Text style={styles.cardHint}>
          دستور نقشه، نقشه UTM یا پروانه ساخت را پیوست کنید. این مدارک فقط برای اعضای احرازشده غیرمهمان قابل مشاهده است.
        </Text>

        <View style={styles.chipsWrap}>
          {PARTNERSHIP_DOC_KINDS.map((k) => {
            const active = docKind === k.value;
            return (
              <Pressable
                key={k.value}
                onPress={() => setDocKind(k.value)}
                style={[styles.multiChip, active && styles.multiChipSky]}
              >
                <Text style={[styles.multiChipText, active && { color: COLORS.skyLight }]}>
                  {k.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          value={docLabel}
          onChangeText={setDocLabel}
          onFocus={() => onInputFocus?.("jv-bottom", "عنوان مدرک فنی")}
          placeholder="عنوان اختیاری مدرک (مثلاً دستور نقشه مهر ۱۴۰۵)"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Pressable
          onPress={openDocumentUploadPrompt}
          disabled={uploadingDoc}
          style={styles.uploadDocBtn}
        >
          {uploadingDoc ? (
            <ActivityIndicator size="small" color={COLORS.skyLight} />
          ) : (
            <Upload size={16} color={COLORS.skyLight} />
          )}
          <Text style={styles.uploadDocText}>
            {uploadingDoc ? "در حال آپلود مدرک..." : "آپلود تصویر مدرک (دوربین / گالری)"}
          </Text>
        </Pressable>

        {docError ? <Text style={styles.errorText}>{docError}</Text> : null}

        {value.documents.map((doc) => (
          <View key={doc.filename} style={styles.docRow}>
            <View style={styles.docInfo}>
              <FileText size={16} color={COLORS.skyLight} />
              <View style={{ flex: 1 }}>
                <Text style={styles.docLabel} numberOfLines={1}>{doc.label}</Text>
                <Text style={styles.docMeta}>
                  {doc.mime === "application/pdf" ? "PDF" : "تصویر"} •{" "}
                  {toPersianDigits(Math.max(1, Math.round(doc.size / 1024)))} کیلوبایت
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() =>
                onChange({
                  documents: value.documents.filter((d) => d.filename !== doc.filename),
                })
              }
              style={styles.docTrashBtn}
            >
              <Trash2 size={15} color={COLORS.rose} />
            </Pressable>
          </View>
        ))}
      </View>

      {pickerConfig ? (
        <OptionPickerModal
          visible={Boolean(pickerTarget)}
          title={pickerConfig.title}
          options={pickerConfig.items}
          selectedValue={pickerConfig.selected}
          onSelect={(val) => {
            pickerConfig.onSelect(val);
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 11,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  cardTitle: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary },
  cardHint: { fontFamily: FONTS.regular, fontSize: 11.5, color: COLORS.textMuted, lineHeight: 18 },
  completenessCard: {
    backgroundColor: "rgba(6, 78, 59, 0.25)",
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    padding: 14,
    gap: 8,
  },
  completenessTitle: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.emeraldLight },
  completenessScore: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.amberLight },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: COLORS.bg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  progressFill: { height: "100%", backgroundColor: COLORS.emerald },
  labelBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  grid2: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  grid3: { flexDirection: "row", gap: 8 },
  fieldBox: { flex: 1, minWidth: "45%", gap: 5 },
  fieldLabel: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    textAlign: "right",
  },
  textArea: { minHeight: 70, textAlignVertical: "top" },
  netAreaPill: {
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  netAreaText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.emeraldLight },
  warnBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    borderRadius: RADIUS.md,
    padding: 10,
  },
  warnText: { flex: 1, fontFamily: FONTS.regular, fontSize: 11, color: COLORS.amberLight, lineHeight: 17 },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  selectLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  selectRight: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  selectValue: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary, maxWidth: 185 },
  triWrap: { gap: 6 },
  triRow: { flexDirection: "row", gap: 6 },
  triBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
  },
  triBtnYes: { backgroundColor: "rgba(16, 185, 129, 0.2)", borderColor: COLORS.emerald },
  triBtnNo: { backgroundColor: "rgba(244, 63, 94, 0.18)", borderColor: COLORS.rose },
  triBtnNeutral: { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.amber },
  triBtnText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textMuted },
  triBtnTextActive: { color: COLORS.textPrimary },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  multiChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  multiChipGreen: { backgroundColor: "rgba(16, 185, 129, 0.18)", borderColor: COLORS.emerald },
  multiChipAmber: { backgroundColor: "rgba(245, 158, 11, 0.18)", borderColor: COLORS.amber },
  multiChipRose: { backgroundColor: "rgba(244, 63, 94, 0.18)", borderColor: COLORS.rose },
  multiChipSky: { backgroundColor: "rgba(56, 189, 248, 0.18)", borderColor: COLORS.sky },
  multiChipText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  basisRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  basisToggle: {
    flexDirection: "row",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    padding: 2,
    gap: 2,
  },
  basisBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.sm },
  basisBtnActive: { backgroundColor: COLORS.amber },
  basisBtnText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textMuted },
  basisBtnTextActive: { color: "#020617" },
  privateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  privateBadgeText: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.amberLight },
  uploadDocBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(14, 165, 233, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.45)",
  },
  uploadDocText: { fontFamily: FONTS.black, fontSize: 12, color: COLORS.skyLight },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 10,
  },
  docInfo: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  docLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary },
  docMeta: { fontFamily: FONTS.regular, fontSize: 10, color: COLORS.textMuted },
  docTrashBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
  },
  districtsBlock: { gap: 8 },
  addDistrictBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.violetLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
  },
  addDistrictBtnText: { fontFamily: FONTS.black, fontSize: 11, color: "#020617" },
  selectedDistrictChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.45)",
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectedDistrictText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.violetLight },
  helperText: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted },
  errorText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.rose },
});
