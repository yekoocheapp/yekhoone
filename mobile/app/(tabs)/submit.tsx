import React, { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Film,
  Lock,
  MapPin,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react-native";
import {
  AMENITY_ITEMS,
  BUILDING_AGE_OPTIONS,
  CONTACT_HOUR_OPTIONS,
  COOLING_OPTIONS,
  DEED_STATUS_OPTIONS,
  FLOORING_OPTIONS,
  HEATING_OPTIONS,
  ORIENTATION_OPTIONS,
  PARTNERSHIP_PROPERTY_TYPES,
  PROPERTY_TYPE_OPTIONS,
  TEHRAN_DISTRICT_CENTERS,
  formatHourLabelFa,
  formatPriceCommas,
  getCityCenterFull,
  normalizeDigits,
  numberToPersianWords,
  toPersianDigits,
  type AmenityKey,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { MobileModuleGate } from "../../src/components/MobileModuleGate";
import { useKeyboardInset } from "../../src/hooks/useKeyboardInset";
import { apiClient, resolveMediaUrl } from "../../src/services/api";
import { COLORS, FONTS, RADIUS, SPACING } from "../../src/theme/tokens";
import { LocationPickerSheet } from "../../src/components/submit/LocationPickerSheet";
import { MiniMapPinPicker } from "../../src/components/submit/MiniMapPinPicker";
import {
  MONTHLY_RENT_STEPS,
  RENT_DEPOSIT_STEPS,
  SmartPriceAssistant,
} from "../../src/components/submit/SmartPriceAssistant";
import { OptionPickerModal, type PickerOptionItem } from "../../src/components/submit/OptionPickerModal";
import { MediaStudioSection } from "../../src/components/submit/MediaStudioSection";
import {
  PartnershipMobileSections,
  createDefaultMobilePartnershipState,
  type MobilePartnershipFormState,
} from "../../src/components/submit/PartnershipMobileSections";

const DRAFT_KEY = "YEKHOONE_SUBMIT_DRAFT_V2";

const STEP_LABELS = [
  "نوع و عنوان",
  "محله و نقشه",
  "مشخصات و قیمت",
  "رسانه و شرح",
  "ارتباط و انتشار",
] as const;

type PickerTarget =
  | null
  | "age"
  | "orientation"
  | "cooling"
  | "heating"
  | "flooring"
  | "deed"
  | "callStart"
  | "callEnd"
  | "chatStart"
  | "chatEnd";

export default function SubmitPropertyScreen() {
  const router = useRouter();
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const queryClient = useQueryClient();
  const { user, activeProvince, activeCity, canWriteModule } = useApp();
  const submitWritable = canWriteModule("propertySubmission");

  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const isEditMode = Boolean(editingPropertyId);

  const isGuest = !user;
  const isBuyer = Boolean(user && user.role === "buyer");
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { keyboardInset, isKeyboardVisible } = useKeyboardInset({ includesSafeAreaBottom: true });
  const [focusedField, setFocusedField] = useState<{ key: string; label: string } | null>(null);
  const sectionYRef = useRef<Record<string, number>>({});
  const scrollTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!isKeyboardVisible) {
      setFocusedField(null);
    }
  }, [isKeyboardVisible]);

  useEffect(() => {
    return () => {
      scrollTimersRef.current.forEach(clearTimeout);
      scrollTimersRef.current = [];
    };
  }, []);

  const registerSectionY = (key: string) => (e: LayoutChangeEvent) => {
    sectionYRef.current[key] = e.nativeEvent.layout.y;
  };

  const focusAndScroll = (key: string, label: string, scrollToBottom = false) => {
    setFocusedField({ key, label });
    scrollTimersRef.current.forEach(clearTimeout);

    const runScroll = () => {
      if (scrollToBottom) {
        scrollRef.current?.scrollToEnd({ animated: true });
      } else {
        const y = sectionYRef.current[key];
        if (typeof y === "number") {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
        }
      }
    };

    scrollTimersRef.current = [setTimeout(runScroll, 80), setTimeout(runScroll, 250)];
  };

  const [step, setStep] = useState(0);
  const [postKind, setPostKind] = useState<"property_listing" | "buyer_request">(
    isBuyer ? "buyer_request" : "property_listing"
  );
  const isDemandMode = isBuyer || postKind === "buyer_request";

  // Step 1: Identity & Deal Type
  const [dealType, setDealType] = useState<"sale" | "rent" | "barter" | "partnership">("sale");
  const [propertyType, setPropertyType] = useState<string>(PROPERTY_TYPE_OPTIONS[0]);
  const [title, setTitle] = useState("");

  // Step 2: Location & Privacy Map
  const [province, setProvince] = useState(activeProvince || "تهران");
  const [city, setCity] = useState(activeCity || "تهران");
  const [district, setDistrict] = useState(
    (activeCity || "تهران") === "تهران" ? "سعادت‌آباد" : ""
  );
  const [locationVisibility, setLocationVisibility] = useState<"exact" | "approximate" | "hidden">(
    user?.role === "seller"
      ? "exact"
      : user?.role === "agent" || user?.role === "agency"
        ? "hidden"
        : "approximate"
  );
  const [locationRadiusMeters, setLocationRadiusMeters] = useState(300);
  const [coords, setCoords] = useState(() => getCityCenterFull(activeProvince, activeCity));
  const [address, setAddress] = useState("");
  const [suggestedAddress, setSuggestedAddress] = useState<string | null>(null);
  const userEditedAddressRef = useRef(false);
  const [locModalOpen, setLocModalOpen] = useState(false);

  // Step 3: Specs, Prices, Barter/Partnership, Amenities, Engineering
  const [meters, setMeters] = useState("");
  const [bedrooms, setBedrooms] = useState(2);
  const [floor, setFloor] = useState(1);
  const [totalFloors, setTotalFloors] = useState(5);
  const [age, setAge] = useState("0");

  const [totalPrice, setTotalPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [rent, setRent] = useState("");

  const [barterTargetLabel, setBarterTargetLabel] = useState("");
  const [barterCashDelta, setBarterCashDelta] = useState("");
  const [barterDirectSwap, setBarterDirectSwap] = useState(false);

  const [jvState, setJvState] = useState<MobilePartnershipFormState>(() =>
    createDefaultMobilePartnershipState()
  );
  const isPartnershipMode = dealType === "partnership";
  const isRestrictedGuest = Boolean(user?.isRestrictedAsGuest);
  const availablePropertyTypes: ReadonlyArray<string> = isPartnershipMode
    ? PARTNERSHIP_PROPERTY_TYPES
    : PROPERTY_TYPE_OPTIONS;
  const patchJv = (patch: Partial<MobilePartnershipFormState>) => {
    setJvState((prev) => ({ ...prev, ...patch }));
  };

  const [amenities, setAmenities] = useState<Record<AmenityKey, boolean>>({
    hasParking: true,
    hasElevator: true,
    hasStorage: true,
    hasBalcony: false,
    hasRoofGarden: false,
    hasPoolSaunaJacuzzi: false,
    hasFiberInternet: false,
    hasCentralAntenna: false,
    hasWaterPumpTank: false,
  });

  const [orientation, setOrientation] = useState<string>(ORIENTATION_OPTIONS[0]);
  const [coolingSystem, setCoolingSystem] = useState<string>(COOLING_OPTIONS[0]);
  const [heatingSystem, setHeatingSystem] = useState<string>(HEATING_OPTIONS[0]);
  const [flooring, setFlooring] = useState<string>(FLOORING_OPTIONS[0]);
  const [deedStatus, setDeedStatus] = useState<string>(DEED_STATUS_OPTIONS[0]);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);

  // Step 4: Media & Description
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [hasVirtualTour, setHasVirtualTour] = useState(false);
  const [virtualTourData, setVirtualTourData] = useState<string | null>(null);
  const [description, setDescription] = useState("");

  // Step 5: Contact Preferences
  const [contactPreference, setContactPreference] = useState<"both" | "phone_only" | "chat_only">("both");
  const [callHoursAllDay, setCallHoursAllDay] = useState(false);
  const [callStartHour, setCallStartHour] = useState(9);
  const [callEndHour, setCallEndHour] = useState(21);
  const [chatHoursAllDay, setChatHoursAllDay] = useState(true);
  const [chatStartHour, setChatStartHour] = useState(9);
  const [chatEndHour, setChatEndHour] = useState(22);

  const [submitting, setSubmitting] = useState(false);

  // Keep buyer role locked to buyer_request
  useEffect(() => {
    if (isBuyer) setPostKind("buyer_request");
  }, [isBuyer]);

  // Restore saved draft once (ONLY when NOT editing an existing listing)
  useEffect(() => {
    if (editId) return;
    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (!raw) return;
        const d = JSON.parse(raw) as Record<string, unknown>;
        if (typeof d.dealType === "string" && ["sale", "rent", "barter", "partnership"].includes(d.dealType)) {
          setDealType(d.dealType as "sale" | "rent" | "barter" | "partnership");
        }
        if (typeof d.propertyType === "string") setPropertyType(d.propertyType);
        if (typeof d.title === "string") setTitle(d.title);
        if (typeof d.province === "string") setProvince(d.province);
        if (typeof d.city === "string") setCity(d.city);
        if (typeof d.district === "string") setDistrict(d.district);
        if (typeof d.address === "string" && d.address.trim()) {
          setAddress(d.address);
          userEditedAddressRef.current = true;
        }
        if (typeof d.meters === "string") setMeters(d.meters);
        if (typeof d.totalPrice === "string") setTotalPrice(d.totalPrice);
        if (typeof d.deposit === "string") setDeposit(d.deposit);
        if (typeof d.rent === "string") setRent(d.rent);
        if (typeof d.description === "string") setDescription(d.description);
        if (Array.isArray(d.images)) setImages(d.images.filter((x): x is string => typeof x === "string"));
        if (d.jvState && typeof d.jvState === "object") {
          setJvState((prev) => ({ ...prev, ...(d.jvState as Partial<MobilePartnershipFormState>) }));
        }
      })
      .catch(() => undefined);
  }, [editId]);

  // Hydrate full listing when entering Edit Mode via ?editId=...
  useEffect(() => {
    if (!editId) {
      setEditingPropertyId(null);
      return;
    }
    let cancelled = false;
    setLoadingEdit(true);
    apiClient
      .getPropertyById(String(editId))
      .then((res) => {
        if (cancelled) return;
        if (!res?.canEdit) {
          Alert.alert("عدم دسترسی", "شما مجوز ویرایش این آگهی را ندارید.");
          router.setParams({ editId: undefined });
          setEditingPropertyId(null);
          return;
        }
        const p = res.property;
        setEditingPropertyId(String(p.id));
        setStep(0);
        setPostKind(p.postKind === "buyer_request" ? "buyer_request" : "property_listing");
        if (p.type === "sale" || p.type === "rent" || p.type === "barter" || p.type === "partnership") {
          setDealType(p.type);
        }
        if (p.propertyType) setPropertyType(p.propertyType);
        setTitle(p.title || "");
        if (p.province) setProvince(p.province);
        if (p.city) setCity(p.city);
        setDistrict(p.district || "");
        if (p.address) {
          setAddress(p.address);
          userEditedAddressRef.current = true;
        }
        if (p.lat && p.lng) setCoords({ lat: p.lat, lng: p.lng });
        if (
          p.locationVisibility === "exact" ||
          p.locationVisibility === "approximate" ||
          p.locationVisibility === "hidden"
        ) {
          setLocationVisibility(p.locationVisibility);
        }
        if (p.locationRadiusMeters) setLocationRadiusMeters(Number(p.locationRadiusMeters));
        setMeters(p.meters ? String(p.meters) : "");
        setBedrooms(Number(p.bedrooms) || 0);
        setFloor(Number(p.floor) || 0);
        setTotalFloors(Number(p.totalFloors) || 1);
        setAge(String(p.age ?? 0));
        setTotalPrice(p.totalPrice ? String(p.totalPrice) : "");
        setDeposit(p.deposit ? String(p.deposit) : "");
        setRent(p.rent ? String(p.rent) : "");
        setAmenities({
          hasParking: Boolean(p.hasParking),
          hasElevator: Boolean(p.hasElevator),
          hasStorage: Boolean(p.hasStorage),
          hasBalcony: Boolean(p.hasBalcony),
          hasRoofGarden: Boolean(p.hasRoofGarden),
          hasPoolSaunaJacuzzi: Boolean(p.hasPoolSaunaJacuzzi),
          hasFiberInternet: Boolean(p.hasFiberInternet),
          hasCentralAntenna: Boolean(p.hasCentralAntenna),
          hasWaterPumpTank: Boolean(p.hasWaterPumpTank),
        });
        if (p.orientation) setOrientation(p.orientation);
        if (p.coolingSystem) setCoolingSystem(p.coolingSystem);
        if (p.heatingSystem) setHeatingSystem(p.heatingSystem);
        if (p.flooring) setFlooring(p.flooring);
        if (p.deedStatus) setDeedStatus(p.deedStatus);
        setImages(Array.isArray(p.images) ? p.images : []);
        setVideoUrl(p.videoUrl || p.videoTourUrl || "");
        setHasVirtualTour(Boolean(p.hasVirtualTour));
        setVirtualTourData(p.virtualTourData || null);
        setDescription(p.description || "");
        if (
          p.contactPreference === "both" ||
          p.contactPreference === "phone_only" ||
          p.contactPreference === "chat_only"
        ) {
          setContactPreference(p.contactPreference);
        }
        setCallHoursAllDay(Boolean(p.callHoursAllDay));
        if (typeof p.callStartHour === "number") setCallStartHour(p.callStartHour);
        if (typeof p.callEndHour === "number") setCallEndHour(p.callEndHour);
        setChatHoursAllDay(p.chatHoursAllDay !== false);
        if (typeof p.chatStartHour === "number") setChatStartHour(p.chatStartHour);
        if (typeof p.chatEndHour === "number") setChatEndHour(p.chatEndHour);

        if (p.barterTerms) {
          setBarterTargetLabel(p.barterTerms.targetAssetLabel || "");
          setBarterCashDelta(p.barterTerms.cashDeltaTomans ? String(p.barterTerms.cashDeltaTomans) : "");
          setBarterDirectSwap(Boolean(p.barterTerms.isDirectSwap));
        }

        if (p.partnershipTerms) {
          const pt = p.partnershipTerms;
          setJvState((prev) => ({
            ...prev,
            ownerSharePercent: pt.ownerSharePercent !== undefined ? String(pt.ownerSharePercent) : prev.ownerSharePercent,
            builderSharePercent: pt.builderSharePercent !== undefined ? String(pt.builderSharePercent) : prev.builderSharePercent,
            belaAvazTomans: pt.belaAvazTomans ? String(pt.belaAvazTomans) : "",
            belaAvazBasis: (pt.belaAvazBasis as typeof prev.belaAvazBasis) || prev.belaAvazBasis,
            housingDepositTomans: pt.housingDepositTomans ? String(pt.housingDepositTomans) : "",
            housingRentTomans: pt.housingRentTomans ? String(pt.housingRentTomans) : "",
            projectDurationMonths: pt.projectDurationMonths !== undefined ? String(pt.projectDurationMonths) : prev.projectDurationMonths,
            permitDurationMonths: pt.permitDurationMonths ? String(pt.permitDurationMonths) : "",
            builderReputationNotes: pt.builderReputationNotes || "",
            frontageMeters: p.frontageMeters ? String(p.frontageMeters) : "",
            streetWidth: p.streetWidth ? String(p.streetWidth) : "",
            densityPermit: p.densityPermit || "",
            zoningCode: pt.zoningCode || "",
            isWornTexture: Boolean(pt.isWornTexture),
            canAggregate: Boolean(pt.canAggregate),
            hasUtmMap: Boolean(pt.hasUtmMap),
            hasSoilTest: Boolean(pt.hasSoilTest),
          }));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          Alert.alert("خطا در بارگذاری", err instanceof Error ? err.message : "دریافت اطلاعات آگهی انجام نشد.");
          router.setParams({ editId: undefined });
          setEditingPropertyId(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingEdit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editId, router]);

  // Auto-save draft silently (skip in Edit Mode so user draft isn't overwritten)
  useEffect(() => {
    if (isEditMode || editId) return;
    AsyncStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        dealType,
        propertyType,
        title,
        province,
        city,
        district,
        address,
        meters,
        totalPrice,
        deposit,
        rent,
        description,
        images,
        jvState,
      })
    ).catch(() => undefined);
  }, [isEditMode, editId, dealType, propertyType, title, province, city, district, address, meters, totalPrice, deposit, rent, description, images, jvState]);

  const parsedMeters = useMemo(() => Number(meters) || 0, [meters]);

  const handleApplySmartTitle = () => {
    Haptics.selectionAsync().catch(() => undefined);
    const shortType = propertyType.split(" / ")[0];
    const dealPrefix = isDemandMode
      ? dealType === "rent"
        ? "نیازمند رهن و اجاره"
        : "نیازمند خرید"
      : dealType === "rent"
        ? "اجاره"
        : dealType === "barter"
          ? "معاوضه"
          : dealType === "partnership"
            ? "مشارکت در ساخت"
            : "فروش";
    const mPart = parsedMeters > 0 ? `${toPersianDigits(parsedMeters)} متری ` : "";
    const agePart = age === "0" && !isDemandMode ? "نوساز " : "";
    const distPart = district ? `در ${district}` : `در ${city}`;
    setTitle(`${dealPrefix} ${shortType} ${mPart}${agePart}${distPart}`.trim());
  };

  const handleNextStep = () => {
    if (step === 0) {
      if (title.trim().length < 4) {
        Alert.alert("عنوان آگهی", "لطفاً عنوان آگهی را حداقل ۴ کاراکتر وارد کنید (یا پیشنهاد هوشمند را بزنید).");
        return;
      }
    } else if (step === 1) {
      if (!district.trim()) {
        Alert.alert("انتخاب محله", "لطفاً محله یا محدوده ملک را انتخاب کنید.");
        return;
      }
      if (!address.trim() && (isDemandMode || locationVisibility === "hidden")) {
        Alert.alert(
          "آدرس نوشتاری",
          isDemandMode
            ? "لطفاً محدوده یا آدرس مورد نیاز خود را بنویسید."
            : "در حالت موقعیت مخفی، وارد کردن آدرس نوشتاری الزامی است."
        );
        return;
      }
    } else if (step === 2) {
      const effectiveMeters =
        isPartnershipMode && isDemandMode
          ? Number(jvState.minDesiredMeters) || Number(jvState.maxDesiredMeters) || parsedMeters || 100
          : parsedMeters;
      if (!Number.isFinite(effectiveMeters) || effectiveMeters <= 0 || effectiveMeters > 500000) {
        Alert.alert("متراژ معتبر", "لطفاً متراژ صحیح (بین ۱ تا ۵۰۰,۰۰۰ متر) را وارد کنید.");
        return;
      }
      if (!isPartnershipMode) {
        if (bedrooms < 0 || bedrooms > 100) {
          Alert.alert("تعداد خواب", "تعداد خواب باید بین ۰ تا ۱۰۰ باشد.");
          return;
        }
        if (totalFloors < 1 || totalFloors > 200) {
          Alert.alert("کل طبقات", "تعداد کل طبقات باید حداقل ۱ باشد.");
          return;
        }
      } else {
        const oShare = Number(jvState.ownerSharePercent);
        const bShare = Number(jvState.builderSharePercent);
        if (!Number.isFinite(oShare) || oShare < 1 || oShare > 99 || !Number.isFinite(bShare) || bShare < 1 || bShare > 99) {
          Alert.alert("درصد سهم طرفین", "درصد سهم مالک و سازنده باید هر دو بین ۱ تا ۹۹ باشند.");
          return;
        }
        if (oShare + bShare !== 100) {
          Alert.alert("درصد سهم طرفین", "مجموع درصد سهم مالک و سازنده باید دقیقاً ۱۰۰٪ باشد.");
          return;
        }
      }
      if ((dealType === "sale" || dealType === "barter") && !totalPrice.trim()) {
        Alert.alert("مبلغ ملک", "لطفاً قیمت کل (یا گزینه توافقی) را مشخص کنید.");
        return;
      }
      if (dealType === "rent" && (!deposit.trim() || !rent.trim())) {
        Alert.alert("شرایط اجاره", "لطفاً مبلغ رهن و اجاره (یا توافقی) را مشخص کنید.");
        return;
      }
    }

    Haptics.selectionAsync().catch(() => undefined);
    setStep((s) => Math.min(4, s + 1));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleSubmit = async () => {
    if (isRestrictedGuest) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      Alert.alert(
        "محدودیت حساب مهمان",
        "تا زمانی که دپارتمان املاک انتخاب‌شده درخواست عضویت شما را تأیید نکند، امکان ثبت آگهی ندارید. می‌توانید از تب پروفایل به‌عنوان مشاور شخصی مستقل ادامه دهید.",
        [
          { text: "متوجه شدم", style: "cancel" },
          { text: "رفتن به پروفایل", onPress: () => router.push("/(tabs)/profile") },
        ]
      );
      return;
    }

    setSubmitting(true);
    try {
      const effectiveSubmitMeters =
        isPartnershipMode && isDemandMode
          ? Number(jvState.minDesiredMeters) || Number(jvState.maxDesiredMeters) || parsedMeters || 100
          : parsedMeters;
      const resolvedAddress =
        address.trim() ||
        (locationVisibility === "exact"
          ? `${city}، ${district}`
          : `محدوده تقریبی ${city}، ${district} (شعاع ${toPersianDigits(locationRadiusMeters)} متر)`);

      const payload: Record<string, unknown> = {
        title: title.trim(),
        type: dealType,
        propertyType,
        province,
        city,
        district: district.trim() || city,
        address: resolvedAddress,
        meters: effectiveSubmitMeters,
        bedrooms: isPartnershipMode ? 0 : bedrooms,
        floor: isPartnershipMode ? 0 : floor,
        totalFloors: isPartnershipMode ? 1 : totalFloors,
        age: isPartnershipMode ? Math.max(0, Number(jvState.age) || 0) : Number(age) || 0,
        totalPrice: dealType === "sale" || dealType === "barter" ? totalPrice : null,
        deposit: dealType === "rent" ? deposit : null,
        rent: dealType === "rent" ? rent : null,
        ...amenities,
        orientation: isPartnershipMode ? jvState.orientation || orientation : orientation,
        coolingSystem,
        heatingSystem,
        flooring,
        deedStatus: isPartnershipMode ? jvState.deedStatus || deedStatus : deedStatus,
        description: description.trim(),
        images: isDemandMode ? [] : images,
        videoUrl: !isDemandMode && videoUrl.trim() ? videoUrl.trim() : null,
        videoTourUrl: !isDemandMode && videoUrl.trim() ? videoUrl.trim() : null,
        hasVirtualTour: !isDemandMode && hasVirtualTour,
        virtualTourData: !isDemandMode ? virtualTourData : null,
        lat: coords.lat,
        lng: coords.lng,
        locationVisibility: isDemandMode ? "hidden" : locationVisibility,
        locationRadiusMeters,
        contactPreference,
        callHoursAllDay,
        callStartHour,
        callEndHour,
        chatHoursAllDay,
        chatStartHour,
        chatEndHour,
        postKind: isDemandMode ? "buyer_request" : "property_listing",
      };

      if (dealType === "barter") {
        payload.isBarter = true;
        payload.barterTerms = {
          targetAsset: "apartment",
          targetAssetLabel: barterTargetLabel.trim() || "آپارتمان کوچکتر یا معاوضه",
          cashDeltaTomans: barterCashDelta.trim() || null,
          isDirectSwap: barterDirectSwap,
          notes: null,
        };
      }

      if (dealType === "partnership") {
        payload.isPartnership = true;
        payload.totalPrice = totalPrice || null;
        payload.frontageMeters = jvState.frontageMeters ? Number(jvState.frontageMeters) : null;
        payload.streetWidth = jvState.streetWidth ? Number(jvState.streetWidth) : null;
        payload.densityPermit = jvState.densityPermit.trim() || null;
        payload.partnershipTerms = {
          ownerSharePercent: Number(jvState.ownerSharePercent) || 60,
          builderSharePercent: Number(jvState.builderSharePercent) || 40,
          belaAvazTomans: jvState.belaAvazTomans.trim() || null,
          belaAvazBasis: jvState.belaAvazBasis,
          housingDepositTomans: jvState.housingDepositTomans.trim() || null,
          housingRentTomans: jvState.housingRentTomans.trim() || null,
          projectDurationMonths: Number(jvState.projectDurationMonths) || 24,
          permitDurationMonths: jvState.permitDurationMonths ? Number(jvState.permitDurationMonths) : null,
          builderReputationNotes: jvState.builderReputationNotes.trim() || null,
          landLengthMeters: jvState.landLengthMeters ? Number(jvState.landLengthMeters) : null,
          secondaryStreetWidth: jvState.secondaryStreetWidth ? Number(jvState.secondaryStreetWidth) : null,
          correctionMeters: jvState.correctionMeters !== "" ? Number(jvState.correctionMeters) : null,
          landShape: jvState.landShape || null,
          plotPosition: jvState.plotPosition || null,
          landSlope: jvState.landSlope || null,
          hasSoilTest: jvState.hasSoilTest,
          permitStatus: jvState.permitStatus || null,
          zoningCode: jvState.zoningCode || null,
          permittedFloors: jvState.permittedFloors ? Number(jvState.permittedFloors) : null,
          permittedBasements: jvState.permittedBasements !== "" ? Number(jvState.permittedBasements) : null,
          occupancyPercent: jvState.occupancyPercent ? Number(jvState.occupancyPercent) : null,
          isWornTexture: jvState.isWornTexture,
          canAggregate: jvState.canAggregate,
          hasUtmMap: jvState.hasUtmMap,
          constraints: jvState.constraints,
          existingFloors: jvState.existingFloors !== "" ? Number(jvState.existingFloors) : null,
          existingUnits: jvState.existingUnits !== "" ? Number(jvState.existingUnits) : null,
          occupancyStatus: jvState.occupancyStatus || null,
          utilities: jvState.utilities,
          ownersCount: jvState.ownersCount ? Number(jvState.ownersCount) : null,
          inheritanceStatus: jvState.inheritanceStatus || null,
          legalIssues: jvState.legalIssues,
          documents: jvState.documents,
          desiredDistricts: jvState.desiredDistricts,
          minDesiredMeters: jvState.minDesiredMeters ? Number(jvState.minDesiredMeters) : null,
          maxDesiredMeters: jvState.maxDesiredMeters ? Number(jvState.maxDesiredMeters) : null,
        };
      }

      const res = isEditMode && editingPropertyId
        ? await apiClient.updateProperty(editingPropertyId, payload)
        : await apiClient.createProperty(payload);

      if (!isEditMode) {
        await AsyncStorage.removeItem(DRAFT_KEY).catch(() => undefined);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["properties"] }),
        queryClient.invalidateQueries({ queryKey: ["my-properties"] }),
        queryClient.invalidateQueries({ queryKey: ["property", String(res.property.id)] }),
        queryClient.invalidateQueries({ queryKey: ["map-bounds"] }),
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

      const modStatus = res.moderationStatus || res.property?.moderationStatus;
      if (modStatus === "pending" || modStatus === "flagged" || modStatus === "under_review") {
        Alert.alert(
          "ثبت شد — در صف بازبینی هوشمند",
          "آگهی شما دریافت شد و تا اتمام بازبینی ممیزی هوشمند و ناظران یه خونه موقتاً نمایش عمومی نخواهد داشت."
        );
      } else if (isEditMode) {
        Alert.alert("تغییرات ذخیره شد", "ویرایش آگهی شما با موفقیت ثبت و به‌روزرسانی شد.");
      } else {
        Alert.alert(
          "ثبت با موفقیت انجام شد",
          isDemandMode
            ? "آگهی درخواست ملک شما در یه خونه منتشر شد."
            : "فایل ملکی شما در سامانه یه خونه ثبت شد."
        );
      }

      setStep(0);
      setEditingPropertyId(null);
      router.setParams({ editId: undefined });
      router.push(`/property/${res.property.id}`);
    } catch (e: unknown) {
      Alert.alert("خطا در ثبت", e instanceof Error ? e.message : "ثبت ملک با خطا مواجه شد.");
    } finally {
      setSubmitting(false);
    }
  };

  // Option picker config for active modal
  const activePickerConfig = useMemo<{
    title: string;
    options: ReadonlyArray<PickerOptionItem | string>;
    selectedValue: string;
    searchable?: boolean;
    onSelect: (val: string) => void;
  } | null>(() => {
    switch (pickerTarget) {
      case "age":
        return {
          title: "انتخاب سن بنا",
          options: BUILDING_AGE_OPTIONS,
          selectedValue: age,
          searchable: true,
          onSelect: setAge,
        };
      case "orientation":
        return {
          title: "جهت جغرافیایی ملک",
          options: ORIENTATION_OPTIONS,
          selectedValue: orientation,
          onSelect: setOrientation,
        };
      case "cooling":
        return {
          title: "سیستم سرمایشی",
          options: COOLING_OPTIONS,
          selectedValue: coolingSystem,
          onSelect: setCoolingSystem,
        };
      case "heating":
        return {
          title: "سیستم گرمایشی",
          options: HEATING_OPTIONS,
          selectedValue: heatingSystem,
          onSelect: setHeatingSystem,
        };
      case "flooring":
        return {
          title: "جنس کفپوش",
          options: FLOORING_OPTIONS,
          selectedValue: flooring,
          onSelect: setFlooring,
        };
      case "deed":
        return {
          title: "وضعیت سند رسمی",
          options: DEED_STATUS_OPTIONS,
          selectedValue: deedStatus,
          onSelect: setDeedStatus,
        };
      case "callStart":
        return {
          title: "شروع ساعت پاسخگویی تماس",
          options: CONTACT_HOUR_OPTIONS.map((h) => ({ value: String(h.value), label: h.label })),
          selectedValue: String(callStartHour),
          onSelect: (v) => setCallStartHour(Number(v)),
        };
      case "callEnd":
        return {
          title: "پایان ساعت پاسخگویی تماس",
          options: CONTACT_HOUR_OPTIONS.map((h) => ({ value: String(h.value), label: h.label })),
          selectedValue: String(callEndHour),
          onSelect: (v) => setCallEndHour(Number(v)),
        };
      case "chatStart":
        return {
          title: "شروع ساعت دریافت چت",
          options: CONTACT_HOUR_OPTIONS.map((h) => ({ value: String(h.value), label: h.label })),
          selectedValue: String(chatStartHour),
          onSelect: (v) => setChatStartHour(Number(v)),
        };
      case "chatEnd":
        return {
          title: "پایان ساعت دریافت چت",
          options: CONTACT_HOUR_OPTIONS.map((h) => ({ value: String(h.value), label: h.label })),
          selectedValue: String(chatEndHour),
          onSelect: (v) => setChatEndHour(Number(v)),
        };
      default:
        return null;
    }
  }, [age, callEndHour, callStartHour, chatEndHour, chatStartHour, coolingSystem, deedStatus, flooring, heatingSystem, orientation, pickerTarget]);

  const ageLabel = useMemo(
    () => BUILDING_AGE_OPTIONS.find((o) => o.value === age)?.label || "نوساز",
    [age]
  );

  if (!submitWritable) {
    return (
      <MobileModuleGate moduleId="propertySubmission" requireWrite backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  if (isGuest) {
    return (
      <View style={styles.root}>
        <View style={styles.guestWrap}>
          <View style={styles.guestIcon}>
            <PlusCircle size={32} color={COLORS.amber} />
          </View>
          <Text style={styles.guestTitle}>ورود برای ثبت آگهی و درخواست ملک</Text>
          <Text style={styles.guestSub}>
            برای ثبت فایل ملکی یا آگهی تقاضا روی نقشه هوشمند، ابتدا در کمتر از ۲۰ ثانیه با شماره موبایل وارد شوید.
          </Text>
          <Pressable onPress={() => router.push("/auth")} style={styles.primaryCta}>
            <Text style={styles.primaryCtaText}>ورود یا عضویت با شماره +98</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: keyboardInset }]}>
      {/* Sticky Studio Header + Compact Stepper */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerTitleGroup}>
            <PlusCircle size={18} color={COLORS.amber} />
            <Text style={styles.headerTitle}>
              {isEditMode
                ? `ویرایش آگهی #${toPersianDigits(editingPropertyId || "")}`
                : isDemandMode
                  ? "ثبت درخواست ملک"
                  : "استودیو ثبت ملک یه خونه"}
            </Text>
          </View>
          <Text style={styles.stepFraction}>
            گام {toPersianDigits(step + 1)} از {toPersianDigits(STEP_LABELS.length)}
          </Text>
        </View>

        {isEditMode ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 10,
              backgroundColor: COLORS.amberGlow,
              borderWidth: 1,
              borderColor: COLORS.borderAmber,
            }}
          >
            <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight }}>
              در حال ویرایش آگهی #{toPersianDigits(editingPropertyId || "")}
            </Text>
            <Pressable
              onPress={() => {
                setEditingPropertyId(null);
                router.setParams({ editId: undefined });
                if (router.canGoBack()) router.back();
              }}
              hitSlop={8}
            >
              <Text style={{ fontFamily: FONTS.black, fontSize: 11, color: COLORS.rose }}>
                انصراف از ویرایش
              </Text>
            </Pressable>
          </View>
        ) : null}

        {loadingEdit ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 }}>
            <ActivityIndicator size="small" color={COLORS.amber} />
            <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textMuted }}>
              در حال بارگذاری اطلاعات آگهی...
            </Text>
          </View>
        ) : null}

        {!isKeyboardVisible ? (
          <View style={styles.stepperRow}>
            {STEP_LABELS.map((lbl, idx) => {
              const done = idx < step;
              const current = idx === step;
              return (
                <Pressable
                  key={lbl}
                  onPress={() => {
                    if (idx <= step) setStep(idx);
                  }}
                  style={styles.stepperNode}
                >
                  <View
                    style={[
                      styles.stepperBar,
                      (done || current) && styles.stepperBarActive,
                      done && styles.stepperBarDone,
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.stepperText, current && styles.stepperTextActive]}
                  >
                    {lbl}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          isKeyboardVisible && { paddingBottom: 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {isRestrictedGuest ? (
          <View style={styles.guestRestrictionCard}>
            <View style={styles.guestRestrictionHead}>
              <AlertTriangle size={18} color={COLORS.amberLight} />
              <Text style={styles.guestRestrictionTitle}>حساب شما موقتاً در حالت مهمان است</Text>
            </View>
            <Text style={styles.guestRestrictionText}>
              {user?.agencyApprovalState === "rejected"
                ? "درخواست عضویت شما توسط دپارتمان املاک تأیید نشد. برای ثبت آگهی از تب پروفایل به‌عنوان مشاور شخصی مستقل ادامه دهید."
                : "تا زمانی که دپارتمان املاک انتخاب‌شده درخواست عضویت شما را تأیید نکند، امکان ثبت آگهی ندارید. می‌توانید از پروفایل به‌عنوان مشاور شخصی مستقل ادامه دهید."}
            </Text>
            <Pressable
              onPress={() => router.push("/(tabs)/profile")}
              style={styles.guestRestrictionBtn}
            >
              <Text style={styles.guestRestrictionBtnText}>مدیریت عضویت در پروفایل</Text>
            </Pressable>
          </View>
        ) : null}

        {/* ==================== STEP 1: IDENTITY & DEAL TYPE ==================== */}
        {step === 0 ? (
          <View style={styles.cardStack}>
            {!isBuyer ? (
              <View style={styles.modeToggle}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setPostKind("property_listing");
                  }}
                  style={[styles.modeBtn, !isDemandMode && styles.modeBtnActive]}
                >
                  <Building2 size={15} color={!isDemandMode ? "#020617" : COLORS.textSecondary} />
                  <Text style={[styles.modeBtnText, !isDemandMode && styles.modeBtnTextActive]}>
                    ثبت فایل ملکی
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setPostKind("buyer_request");
                  }}
                  style={[styles.modeBtn, isDemandMode && styles.modeBtnDemand]}
                >
                  <PlusCircle size={15} color={isDemandMode ? "#ffffff" : COLORS.textSecondary} />
                  <Text style={[styles.modeBtnText, isDemandMode && { color: "#ffffff", fontFamily: FONTS.black }]}>
                    ثبت آگهی درخواست
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.demandNotice}>
                <CheckCircle2 size={16} color={COLORS.skyLight} />
                <Text style={styles.demandNoticeText}>
                  شما به عنوان متقاضی در حال ثبت «آگهی درخواست ملک» برای دریافت پیشنهاد مستقیم از مالکان و مشاوران هستید.
                </Text>
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>۱. نوع معامله</Text>
              <View style={styles.dealGrid}>
                {[
                  { id: "sale" as const, label: isDemandMode ? "درخواست خرید" : "خرید و فروش", sub: "نقدی یا اقساطی" },
                  { id: "rent" as const, label: isDemandMode ? "درخواست اجاره" : "رهن و اجاره", sub: "رهن کامل یا ترکیبی" },
                  { id: "barter" as const, label: isDemandMode ? "درخواست تهاتر" : "تهاتر و معاوضه", sub: "ملک یا خودرو" },
                  { id: "partnership" as const, label: isDemandMode ? "درخواست مشارکت" : "مشارکت در ساخت", sub: "تراکم و بلاعوض" },
                ].map((d) => {
                  const active = dealType === d.id;
                  return (
                    <Pressable
                      key={d.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setDealType(d.id);
                        if (d.id === "partnership") {
                          if (!PARTNERSHIP_PROPERTY_TYPES.includes(propertyType as (typeof PARTNERSHIP_PROPERTY_TYPES)[number])) {
                            setPropertyType(PARTNERSHIP_PROPERTY_TYPES[0]);
                          }
                        } else if (!PROPERTY_TYPE_OPTIONS.includes(propertyType as (typeof PROPERTY_TYPE_OPTIONS)[number])) {
                          setPropertyType(PROPERTY_TYPE_OPTIONS[0]);
                        }
                      }}
                      style={[styles.dealCard, active && styles.dealCardActive]}
                    >
                      <Text style={[styles.dealTitle, active && styles.dealTitleActive]}>{d.label}</Text>
                      <Text style={styles.dealSub}>{d.sub}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>۲. نوع کاربری ملک</Text>
              <View style={styles.chipsWrap}>
                {availablePropertyTypes.map((pt) => {
                  const active = propertyType === pt;
                  return (
                    <Pressable
                      key={pt}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setPropertyType(pt);
                      }}
                      style={[styles.chipBtn, active && styles.chipBtnActive]}
                    >
                      <Text style={[styles.chipBtnText, active && styles.chipBtnTextActive]}>
                        {pt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View
              onLayout={registerSectionY("title")}
              style={[
                styles.sectionCard,
                focusedField?.key === "title" && styles.sectionCardFocused,
              ]}
            >
              <View style={styles.labelRow}>
                <Text style={styles.sectionHeading}>۳. عنوان آگهی *</Text>
                <Pressable onPress={handleApplySmartTitle} style={styles.smartPill}>
                  <Sparkles size={12} color={COLORS.amberLight} />
                  <Text style={styles.smartPillText}>پیشنهاد خودکار</Text>
                </Pressable>
              </View>
              <TextInput
                value={title}
                onChangeText={setTitle}
                onFocus={() => focusAndScroll("title", "عنوان آگهی", true)}
                placeholder={
                  isDemandMode
                    ? "مثلاً: نیازمند آپارتمان ۱۱۰ متری نوساز در سعادت‌آباد"
                    : "مثلاً: آپارتمان ۱۱۰ متری کلیدنخورده، علامه شمالی سعادت‌آباد"
                }
                placeholderTextColor={COLORS.textMuted}
                maxLength={120}
                style={styles.textInput}
              />
            </View>
          </View>
        ) : null}

        {/* ==================== STEP 2: NEIGHBORHOOD & SNAPP MAP ==================== */}
        {step === 1 ? (
          <View style={styles.cardStack}>
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>استان، شهر و محله دقیق *</Text>
              <Pressable onPress={() => setLocModalOpen(true)} style={styles.locTrigger}>
                <View style={styles.locLeft}>
                  <MapPin size={18} color={COLORS.amber} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.locPrimary}>
                      {province} · {city}
                    </Text>
                    <Text style={styles.locSecondary}>
                      محله: {district || "لمس کنید و از بین تمام محله‌ها انتخاب کنید"}
                    </Text>
                  </View>
                </View>
                <Text style={styles.changeLink}>تغییر</Text>
              </Pressable>
            </View>

            {!isDemandMode ? (
              <View style={styles.sectionCard}>
                <MiniMapPinPicker
                  city={city}
                  district={district}
                  locationVisibility={locationVisibility}
                  onLocationVisibilityChange={setLocationVisibility}
                  coords={coords}
                  onCoordsChange={setCoords}
                  radiusMeters={locationRadiusMeters}
                  onRadiusChange={setLocationRadiusMeters}
                  onSuggestedAddress={(addr, autoApply) => {
                    setSuggestedAddress(addr);
                    if (autoApply && !userEditedAddressRef.current) {
                      setAddress(addr);
                    }
                  }}
                />
              </View>
            ) : null}

            <View
              onLayout={registerSectionY("address")}
              style={[
                styles.sectionCard,
                focusedField?.key === "address" && styles.sectionCardFocused,
              ]}
            >
              <Text style={styles.sectionHeading}>
                آدرس نوشتاری {isDemandMode || locationVisibility === "hidden" ? "*" : "(اختیاری — تکمیل خودکار از نقشه)"}
              </Text>
              <TextInput
                value={address}
                onChangeText={(txt) => {
                  userEditedAddressRef.current = Boolean(txt.trim());
                  setAddress(txt);
                }}
                onFocus={() => focusAndScroll("address", "آدرس نوشتاری ملک", true)}
                placeholder={
                  locationVisibility === "hidden" || isDemandMode
                    ? "مثلاً: سعادت‌آباد، خیابان علامه شمالی، محدوده پارک..."
                    : "می‌توانید خالی بگذارید تا خودکار از نقشه ساخته شود..."
                }
                placeholderTextColor={COLORS.textMuted}
                multiline
                style={[styles.textInput, { minHeight: 74, textAlignVertical: "top", paddingTop: 12 }]}
              />

              {suggestedAddress && suggestedAddress !== address.trim() && !isDemandMode && locationVisibility !== "hidden" ? (
                <Pressable
                  onPress={() => {
                    userEditedAddressRef.current = false;
                    setAddress(suggestedAddress);
                  }}
                  style={styles.suggestAddrRow}
                >
                  <RefreshCw size={13} color={COLORS.amberLight} />
                  <Text style={styles.suggestAddrText} numberOfLines={1}>
                    پیشنهاد نقشه: {suggestedAddress}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* ==================== STEP 3: SPECS, SMART PRICE, AMENITIES & ENGINEERING ==================== */}
        {step === 2 ? (
          <View style={styles.cardStack}>
            {isPartnershipMode ? (
              <>
                {!isDemandMode ? (
                  <View
                    onLayout={registerSectionY("meters")}
                    style={[
                      styles.sectionCard,
                      focusedField?.key === "meters" && styles.sectionCardFocused,
                    ]}
                  >
                    <Text style={styles.sectionHeading}>مساحت زمین / ملک طبق سند</Text>
                    <View style={styles.metersBox}>
                      <Text style={styles.fieldLabel}>مساحت سند (مترمربع) *</Text>
                      <View style={styles.metersInputWrap}>
                        <TextInput
                          value={meters}
                          onChangeText={(raw) =>
                            setMeters(normalizeDigits(raw).replace(/[^0-9.]/g, "").slice(0, 8))
                          }
                          onFocus={() => focusAndScroll("meters", "مساحت سند")}
                          placeholder="مثلاً: 300"
                          placeholderTextColor={COLORS.textMuted}
                          keyboardType="decimal-pad"
                          style={styles.metersInput}
                        />
                        <Text style={styles.unitTag}>متر</Text>
                      </View>
                    </View>
                  </View>
                ) : null}

                <View onLayout={registerSectionY("jv")}>
                  <PartnershipMobileSections
                    isDemandMode={isDemandMode}
                    propertyType={propertyType}
                    province={province}
                    city={city}
                    meters={meters}
                    totalPrice={totalPrice}
                    onTotalPriceChange={setTotalPrice}
                    value={jvState}
                    onChange={patchJv}
                    onInputFocus={(k, lbl) => focusAndScroll(k, lbl, k === "jv-bottom")}
                  />
                </View>
              </>
            ) : (
              <>
            <View
              onLayout={registerSectionY("meters")}
              style={[
                styles.sectionCard,
                focusedField?.key === "meters" && styles.sectionCardFocused,
              ]}
            >
              <Text style={styles.sectionHeading}>مشخصات عددی بنا</Text>

              <View style={styles.metersBox}>
                <Text style={styles.fieldLabel}>متراژ (مترمربع) *</Text>
                <View style={styles.metersInputWrap}>
                  <TextInput
                    value={meters}
                    onChangeText={(raw) =>
                      setMeters(normalizeDigits(raw).replace(/[^0-9]/g, "").slice(0, 6))
                    }
                    onFocus={() => focusAndScroll("meters", "متراژ بنا")}
                    placeholder="مثلاً: 110"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="number-pad"
                    style={styles.metersInput}
                  />
                  <Text style={styles.unitTag}>متر</Text>
                </View>
              </View>

              <View style={styles.stepperGrid}>
                <StepperCounter
                  label="تعداد خواب"
                  value={bedrooms}
                  min={0}
                  max={20}
                  onChange={setBedrooms}
                />
                <StepperCounter
                  label="طبقه واحد"
                  value={floor}
                  min={-2}
                  max={100}
                  onChange={setFloor}
                />
                <StepperCounter
                  label="کل طبقات"
                  value={totalFloors}
                  min={1}
                  max={200}
                  onChange={setTotalFloors}
                />
              </View>

              <Pressable onPress={() => setPickerTarget("age")} style={styles.selectRow}>
                <Text style={styles.selectLabel}>سن بنا</Text>
                <View style={styles.selectRight}>
                  <Text style={styles.selectValue}>{ageLabel}</Text>
                  <ChevronDown size={15} color={COLORS.amberLight} />
                </View>
              </Pressable>
            </View>

            {/* SMART PRICE ASSISTANT */}
            <View
              onLayout={registerSectionY("price")}
              style={[
                styles.sectionCard,
                focusedField?.key === "price" && styles.sectionCardFocused,
              ]}
            >
              <Text style={styles.sectionHeading}>
                {isDemandMode ? "بودجه و شرایط مالی" : "قیمت‌گذاری با دستیار هوشمند"}
              </Text>

              {dealType === "sale" || dealType === "barter" ? (
                <SmartPriceAssistant
                  label={isDemandMode ? "حداکثر بودجه پیشنهادی" : "قیمت کل یا ارزش ارزیابی"}
                  value={totalPrice}
                  onChange={setTotalPrice}
                  meters={parsedMeters}
                  onInputFocus={() => focusAndScroll("price", "قیمت کل ملک")}
                />
              ) : null}

              {dealType === "rent" ? (
                <View style={{ gap: 10 }}>
                  <SmartPriceAssistant
                    label={isDemandMode ? "حداکثر ودیعه / رهن" : "مبلغ ودیعه / رهن"}
                    subLabel="قرض‌الحسنه"
                    value={deposit}
                    onChange={setDeposit}
                    placeholder="800,000,000"
                    quickSteps={RENT_DEPOSIT_STEPS}
                    onInputFocus={() => focusAndScroll("price", "مبلغ ودیعه / رهن")}
                  />
                  <SmartPriceAssistant
                    label={isDemandMode ? "حداکثر اجاره ماهانه" : "اجاره ماهانه"}
                    value={rent}
                    onChange={setRent}
                    placeholder="25,000,000"
                    quickSteps={MONTHLY_RENT_STEPS}
                    onInputFocus={() => focusAndScroll("price", "اجاره ماهانه")}
                  />
                </View>
              ) : null}

              {dealType === "barter" ? (
                <View style={styles.subDealBox}>
                  <View style={styles.subDealHeader}>
                    <ArrowRightLeft size={15} color={COLORS.amberLight} />
                    <Text style={styles.subDealTitle}>جزئیات شرایط تهاتر</Text>
                  </View>
                  <TextInput
                    value={barterTargetLabel}
                    onChangeText={setBarterTargetLabel}
                    onFocus={() => focusAndScroll("price", "دارایی هدف تهاتر")}
                    placeholder="دارایی هدف تهاتر (مثلاً: واحد کوچکتر در منطقه ۲)"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.textInput}
                  />
                  <SmartPriceAssistant
                    label="حداکثر مابه‌التفاوت نقدی"
                    value={barterCashDelta}
                    onChange={setBarterCashDelta}
                    placeholder="2,000,000,000"
                    allowAgreement={false}
                    onInputFocus={() => focusAndScroll("price", "مابه‌التفاوت نقدی تهاتر")}
                  />
                  <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>امکان تهاتر سر به سر (بدون نقد) وجود دارد</Text>
                    <Switch
                      value={barterDirectSwap}
                      onValueChange={setBarterDirectSwap}
                      trackColor={{ false: COLORS.borderStrong, true: COLORS.amber }}
                      thumbColor="#ffffff"
                    />
                  </View>
                </View>
              ) : null}
            </View>

            {/* ALL 9 AMENITIES */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>امکانات رفاهی و مشاعات (۹ مورد)</Text>
              <View style={styles.amenitiesGrid}>
                {AMENITY_ITEMS.map((item) => {
                  const active = amenities[item.key];
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setAmenities((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                      }}
                      style={[styles.amenityCard, active && styles.amenityCardActive]}
                    >
                      <Check
                        size={14}
                        color={active ? COLORS.emeraldLight : COLORS.textMuted}
                      />
                      <Text style={[styles.amenityText, active && styles.amenityTextActive]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 5 ENGINEERING & DEED SPECS */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>مشخصات مهندسی و وضعیت سند</Text>
              {[
                { key: "orientation" as const, label: "جهت جغرافیایی", val: orientation },
                { key: "cooling" as const, label: "سیستم سرمایشی", val: coolingSystem },
                { key: "heating" as const, label: "سیستم گرمایشی", val: heatingSystem },
                { key: "flooring" as const, label: "جنس کفپوش", val: flooring },
                { key: "deed" as const, label: "وضعیت سند", val: deedStatus },
              ].map((spec) => (
                <Pressable
                  key={spec.key}
                  onPress={() => setPickerTarget(spec.key)}
                  style={styles.selectRow}
                >
                  <Text style={styles.selectLabel}>{spec.label}</Text>
                  <View style={styles.selectRight}>
                    <Text style={styles.selectValue}>{spec.val}</Text>
                    <ChevronDown size={15} color={COLORS.amberLight} />
                  </View>
                </Pressable>
              ))}
            </View>
              </>
            )}
          </View>
        ) : null}

        {/* ==================== STEP 4: MEDIA STUDIO & DESCRIPTION ==================== */}
        {step === 3 ? (
          <View style={styles.cardStack}>
            {!isDemandMode ? (
              <View
                onLayout={registerSectionY("media")}
                style={[
                  styles.sectionCard,
                  focusedField?.key === "media" && styles.sectionCardFocused,
                ]}
              >
                <Text style={styles.sectionHeading}>استودیو رسانه (عکس، ویدیو و تور ۳۶۰)</Text>
                <MediaStudioSection
                  propertyTitle={title}
                  images={images}
                  onChangeImages={setImages}
                  videoUrl={videoUrl}
                  onChangeVideoUrl={setVideoUrl}
                  hasVirtualTour={hasVirtualTour}
                  onChangeHasVirtualTour={setHasVirtualTour}
                  virtualTourData={virtualTourData}
                  onChangeVirtualTourData={setVirtualTourData}
                  onInputFocus={(lbl) => focusAndScroll("media", lbl)}
                />
              </View>
            ) : null}

            <View
              onLayout={registerSectionY("description")}
              style={[
                styles.sectionCard,
                focusedField?.key === "description" && styles.sectionCardFocused,
              ]}
            >
              <Text style={styles.sectionHeading}>
                {isDemandMode ? "توضیحات ملک مورد نظر شما" : "توضیحات جامع ملک"}
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                onFocus={() => focusAndScroll("description", "توضیحات جامع ملک", true)}
                placeholder="نکات مهم مانند نورگیر بودن، متریال ساخت، دسترسی‌ها، زمان تحویل و شرایط ویژه..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                maxLength={2500}
                style={styles.descInput}
              />
            </View>
          </View>
        ) : null}

        {/* ==================== STEP 5: CONTACT SCHEDULE & PREVIEW ==================== */}
        {step === 4 ? (
          <View style={styles.cardStack}>
            <View style={styles.sectionCard}>
              <View style={styles.labelRow}>
                <Text style={styles.sectionHeading}>نحوه ارتباط و ساعات پاسخگویی</Text>
                <View style={styles.verifiedPill}>
                  <Lock size={11} color={COLORS.emeraldLight} />
                  <Text style={styles.verifiedPillText}>فقط اعضای احرازشده</Text>
                </View>
              </View>

              <View style={{ gap: 8 }}>
                {[
                  { id: "both" as const, title: "تماس تلفنی و چت آنلاین", desc: "هر دو کانال در ساعات مجاز باز است", icon: MessageSquare },
                  { id: "phone_only" as const, title: "فقط تماس تلفنی", desc: "شماره تماس فقط در ساعات انتخابی نمایش داده می‌شود", icon: Phone },
                  { id: "chat_only" as const, title: "فقط چت آنلاین", desc: "شماره موبایل شما کاملاً مخفی می‌ماند", icon: ShieldCheck },
                ].map((opt) => {
                  const active = contactPreference === opt.id;
                  const Icon = opt.icon;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setContactPreference(opt.id);
                      }}
                      style={[styles.contactCard, active && styles.contactCardActive]}
                    >
                      <Icon size={17} color={active ? COLORS.amberLight : COLORS.textMuted} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.contactTitle, active && { color: COLORS.amberLight }]}>
                          {opt.title}
                        </Text>
                        <Text style={styles.contactDesc}>{opt.desc}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {contactPreference !== "chat_only" ? (
                <View style={styles.hourCard}>
                  <View style={styles.switchRow}>
                    <View style={styles.hourTitleWrap}>
                      <Phone size={14} color={COLORS.emeraldLight} />
                      <Text style={styles.switchLabel}>پاسخگویی تماس ۲۴ ساعته</Text>
                    </View>
                    <Switch
                      value={callHoursAllDay}
                      onValueChange={setCallHoursAllDay}
                      trackColor={{ false: COLORS.borderStrong, true: COLORS.emerald }}
                      thumbColor="#ffffff"
                    />
                  </View>
                  {!callHoursAllDay ? (
                    <View style={styles.hourRangeRow}>
                      <Pressable onPress={() => setPickerTarget("callStart")} style={styles.hourBtn}>
                        <Clock size={13} color={COLORS.amberLight} />
                        <Text style={styles.hourBtnText}>از {formatHourLabelFa(callStartHour)}</Text>
                      </Pressable>
                      <Pressable onPress={() => setPickerTarget("callEnd")} style={styles.hourBtn}>
                        <Clock size={13} color={COLORS.amberLight} />
                        <Text style={styles.hourBtnText}>تا {formatHourLabelFa(callEndHour)}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {contactPreference !== "phone_only" ? (
                <View style={styles.hourCard}>
                  <View style={styles.switchRow}>
                    <View style={styles.hourTitleWrap}>
                      <MessageSquare size={14} color={COLORS.skyLight} />
                      <Text style={styles.switchLabel}>دریافت پیام چت ۲۴ ساعته</Text>
                    </View>
                    <Switch
                      value={chatHoursAllDay}
                      onValueChange={setChatHoursAllDay}
                      trackColor={{ false: COLORS.borderStrong, true: COLORS.sky }}
                      thumbColor="#ffffff"
                    />
                  </View>
                  {!chatHoursAllDay ? (
                    <View style={styles.hourRangeRow}>
                      <Pressable onPress={() => setPickerTarget("chatStart")} style={styles.hourBtn}>
                        <Clock size={13} color={COLORS.skyLight} />
                        <Text style={styles.hourBtnText}>از {formatHourLabelFa(chatStartHour)}</Text>
                      </Pressable>
                      <Pressable onPress={() => setPickerTarget("chatEnd")} style={styles.hourBtn}>
                        <Clock size={13} color={COLORS.skyLight} />
                        <Text style={styles.hourBtnText}>تا {formatHourLabelFa(chatEndHour)}</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* LIVE PREVIEW CARD */}
            <View style={styles.previewCard}>
              <Text style={styles.previewHeading}>پیش‌نمایش نهایی آگهی قبل از انتشار</Text>
              <View style={styles.previewInner}>
                {images[0] && !isDemandMode ? (
                  <Image
                    source={{ uri: resolveMediaUrl(images[0]) }}
                    style={styles.previewCover}
                    contentFit="cover"
                  />
                ) : null}
                <View style={styles.previewMetaWrap}>
                  <Text style={styles.previewTitle}>{title}</Text>
                  <Text style={styles.previewSub}>
                    {province} · {city} · {district} · {toPersianDigits(parsedMeters)} متر ·{" "}
                    {toPersianDigits(bedrooms)} خواب
                  </Text>
                  <Text style={styles.previewPrice}>
                    {dealType === "rent"
                      ? `رهن: ${deposit || "توافقی"} / اجاره: ${rent || "توافقی"}`
                      : dealType === "partnership"
                        ? `مشارکت (${toPersianDigits(jvState.ownerSharePercent || 60)}٪ مالک / ${toPersianDigits(jvState.builderSharePercent || 40)}٪ سازنده)`
                        : totalPrice === "توافقی"
                          ? "قیمت توافقی"
                          : totalPrice
                            ? `${numberToPersianWords(totalPrice)} (${formatPriceCommas(totalPrice)} تومان)`
                            : "قیمت ثبت نشده"}
                  </Text>
                  {!isDemandMode ? (
                    <View style={styles.previewBadges}>
                      <Text style={styles.badgeTag}>{toPersianDigits(images.length)} تصویر</Text>
                      {videoUrl ? (
                        <View style={styles.badgeRow}>
                          <Film size={11} color={COLORS.amberLight} />
                          <Text style={styles.badgeTag}>ویدیو تور</Text>
                        </View>
                      ) : null}
                      {hasVirtualTour ? (
                        <View style={styles.badgeRow}>
                          <Eye size={11} color={COLORS.skyLight} />
                          <Text style={styles.badgeTag}>تور ۳۶۰ درجه</Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Navigation OR Floating Glass Keyboard Deck */}
      {isKeyboardVisible ? (
        <View style={styles.keyboardDeck}>
          <View style={styles.deckLabelWrap}>
            <View style={styles.deckIndicatorDot} />
            <Text style={styles.deckFieldLabel} numberOfLines={1}>
              {focusedField?.label || "در حال نوشتن..."}
            </Text>
          </View>

          {focusedField?.key === "address" &&
          suggestedAddress &&
          suggestedAddress !== address.trim() &&
          !isDemandMode &&
          locationVisibility !== "hidden" ? (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                userEditedAddressRef.current = false;
                setAddress(suggestedAddress);
              }}
              style={styles.deckSuggestPill}
            >
              <Sparkles size={12} color={COLORS.amberLight} />
              <Text style={styles.deckSuggestText}>تکمیل از نقشه</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              Keyboard.dismiss();
            }}
            style={styles.deckDoneBtn}
          >
            <Check size={14} color={COLORS.bg} />
            <Text style={styles.deckDoneText}>تأیید</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.footerBar}>
          {step > 0 ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setStep((s) => Math.max(0, s - 1));
              }}
              style={styles.backBtn}
            >
              <ArrowRight size={16} color={COLORS.textPrimary} />
              <Text style={styles.backBtnText}>قبلی</Text>
            </Pressable>
          ) : null}

          {step < STEP_LABELS.length - 1 ? (
            <Pressable onPress={handleNextStep} style={styles.nextBtn}>
              <Text style={styles.nextBtnText}>ادامه به {STEP_LABELS[step + 1]}</Text>
              <ArrowLeft size={16} color="#020617" />
            </Pressable>
          ) : (
            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.nextBtn, styles.publishBtn, submitting && { opacity: 0.5 }]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#020617" />
              ) : (
                <>
                  {isRestrictedGuest ? (
                    <AlertTriangle size={17} color="#020617" />
                  ) : (
                    <CheckCircle2 size={17} color="#020617" />
                  )}
                  <Text style={styles.nextBtnText}>
                    {isEditMode
                      ? "ذخیره تغییرات آگهی"
                      : isDemandMode
                        ? "ثبت نهایی آگهی درخواست"
                        : "ثبت نهایی و انتشار در یه خونه"}
                  </Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      )}

      {/* Modals */}
      <LocationPickerSheet
        visible={locModalOpen}
        province={province}
        city={city}
        district={district}
        onSelectProvinceCity={(nextProv, nextCity) => {
          setProvince(nextProv);
          setCity(nextCity);
          setDistrict(nextCity === "تهران" ? "سعادت‌آباد" : "");
          setCoords(getCityCenterFull(nextProv, nextCity));
        }}
        onSelectDistrict={(selectedNb) => {
          setDistrict(selectedNb);
          if (city === "تهران" && TEHRAN_DISTRICT_CENTERS[selectedNb]) {
            setCoords(TEHRAN_DISTRICT_CENTERS[selectedNb]);
          }
        }}
        onClose={() => setLocModalOpen(false)}
      />

      {activePickerConfig ? (
        <OptionPickerModal
          visible={Boolean(pickerTarget)}
          title={activePickerConfig.title}
          options={activePickerConfig.options}
          selectedValue={activePickerConfig.selectedValue}
          searchable={activePickerConfig.searchable}
          onSelect={activePickerConfig.onSelect}
          onClose={() => setPickerTarget(null)}
        />
      ) : null}
    </View>
  );
}

function StepperCounter({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <View style={styles.stepperCard}>
      <Text style={styles.stepperCardLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          onPress={() => {
            if (value > min) {
              Haptics.selectionAsync().catch(() => undefined);
              onChange(value - 1);
            }
          }}
          style={styles.stepMinusBtn}
        >
          <Minus size={14} color={COLORS.textPrimary} />
        </Pressable>
        <Text style={styles.stepperVal}>{toPersianDigits(value)}</Text>
        <Pressable
          onPress={() => {
            if (value < max) {
              Haptics.selectionAsync().catch(() => undefined);
              onChange(value + 1);
            }
          }}
          style={styles.stepPlusBtn}
        >
          <Plus size={14} color="#020617" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  guestWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING.xl,
    gap: 14,
  },
  guestIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  guestTitle: { fontFamily: FONTS.black, fontSize: 17, color: COLORS.textPrimary, textAlign: "center" },
  guestSub: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20, color: COLORS.textMuted, textAlign: "center" },
  primaryCta: {
    marginTop: 4,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.amber,
  },
  primaryCtaText: { fontFamily: FONTS.black, fontSize: 13.5, color: "#020617" },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 10,
  },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitleGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary },
  stepFraction: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.amberLight },
  stepperRow: { flexDirection: "row", gap: 5 },
  stepperNode: { flex: 1, gap: 4 },
  stepperBar: { height: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceElevated },
  stepperBarActive: { backgroundColor: COLORS.amber },
  stepperBarDone: { backgroundColor: COLORS.emerald },
  stepperText: { fontFamily: FONTS.regular, fontSize: 9.5, color: COLORS.textMuted, textAlign: "center" },
  stepperTextActive: { fontFamily: FONTS.black, color: COLORS.amberLight },
  scrollContent: { padding: SPACING.lg, paddingBottom: 110 },
  cardStack: { gap: SPACING.md },
  modeToggle: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  modeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  modeBtnActive: { backgroundColor: COLORS.amber },
  modeBtnDemand: { backgroundColor: "#7c3aed" },
  modeBtnText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textSecondary },
  modeBtnTextActive: { fontFamily: FONTS.black, color: "#020617" },
  demandNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.lg,
    backgroundColor: "rgba(14, 165, 233, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.35)",
  },
  demandNoticeText: { flex: 1, fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.skyLight, textAlign: "right" },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.lg,
    gap: 12,
  },
  sectionCardFocused: {
    borderColor: COLORS.borderAmber,
    backgroundColor: "#0e172c",
  },
  sectionHeading: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary, textAlign: "right" },
  dealGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dealCard: {
    width: "48.5%",
    padding: 12,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
  },
  dealCardActive: { backgroundColor: COLORS.amberGlow, borderColor: COLORS.amber },
  dealTitle: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary, textAlign: "right" },
  dealTitleActive: { color: COLORS.amberLight },
  dealSub: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted, textAlign: "right" },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipBtnActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  chipBtnText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textSecondary },
  chipBtnTextActive: { color: "#020617", fontFamily: FONTS.black },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  smartPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  smartPillText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight },
  textInput: {
    minHeight: 48,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  locTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.borderAmber,
    gap: 10,
  },
  locLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  locPrimary: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary, textAlign: "right" },
  locSecondary: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.amberLight, textAlign: "right", marginTop: 2 },
  changeLink: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: "#020617",
    backgroundColor: COLORS.amber,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  suggestAddrRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amberGlow,
  },
  suggestAddrText: { flex: 1, fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight, textAlign: "right" },
  metersBox: { gap: 6 },
  fieldLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary, textAlign: "right" },
  metersInputWrap: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    gap: 8,
  },
  metersInput: { flex: 1, fontFamily: FONTS.black, fontSize: 15, color: COLORS.amberLight, textAlign: "left" },
  unitTag: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textMuted },
  stepperGrid: { flexDirection: "row", gap: 8 },
  stepperCard: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 8,
    gap: 6,
    alignItems: "center",
  },
  stepperCardLabel: { fontFamily: FONTS.bold, fontSize: 10.5, color: COLORS.textMuted, textAlign: "center" },
  stepperControls: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepMinusBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  stepPlusBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperVal: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary, minWidth: 24, textAlign: "center" },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textMuted },
  selectRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  selectValue: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary },
  subDealBox: {
    padding: 12,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    gap: 10,
  },
  subDealHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  subDealTitle: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.amberLight },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  switchLabel: { flex: 1, fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary, textAlign: "right" },
  amenitiesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  amenityCard: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  amenityCardActive: {
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderColor: "rgba(16, 185, 129, 0.5)",
  },
  amenityText: { flex: 1, fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textMuted, textAlign: "right" },
  amenityTextActive: { color: COLORS.emeraldLight },
  descInput: {
    minHeight: 120,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textPrimary,
    textAlign: "right",
    textAlignVertical: "top",
  },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(16, 185, 129, 0.14)",
  },
  verifiedPillText: { fontFamily: FONTS.bold, fontSize: 10.5, color: COLORS.emeraldLight },
  contactCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contactCardActive: { backgroundColor: COLORS.amberGlow, borderColor: COLORS.amber },
  contactTitle: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary, textAlign: "right" },
  contactDesc: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted, textAlign: "right" },
  hourCard: {
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  hourTitleWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  hourRangeRow: { flexDirection: "row", gap: 8 },
  hourBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  hourBtnText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textPrimary },
  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    padding: SPACING.lg,
    gap: 10,
  },
  previewHeading: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.amberLight, textAlign: "right" },
  previewInner: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  previewCover: { width: 82, height: 82, borderRadius: RADIUS.md },
  previewMetaWrap: { flex: 1, gap: 4 },
  previewTitle: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary, textAlign: "right" },
  previewSub: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted, textAlign: "right" },
  previewPrice: { fontFamily: FONTS.black, fontSize: 12, color: COLORS.amberLight, textAlign: "right" },
  previewBadges: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  badgeTag: { fontFamily: FONTS.bold, fontSize: 10.5, color: COLORS.skyLight },
  footerBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  backBtnText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textPrimary },
  nextBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.amber,
  },
  publishBtn: { backgroundColor: COLORS.emerald },
  nextBtnText: { fontFamily: FONTS.black, fontSize: 13.5, color: "#020617" },
  keyboardDeck: {
    height: 50,
    backgroundColor: COLORS.surfaceElevated,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderAmber,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  deckLabelWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deckIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.amber,
  },
  deckFieldLabel: {
    flexShrink: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  deckSuggestPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  deckSuggestText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  deckDoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
  },
  deckDoneText: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: COLORS.bg,
  },
  guestRestrictionCard: {
    backgroundColor: "rgba(127, 29, 29, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.45)",
    borderRadius: RADIUS.lg,
    padding: 14,
    gap: 8,
    marginBottom: 4,
  },
  guestRestrictionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  guestRestrictionTitle: { fontFamily: FONTS.black, fontSize: 13.5, color: "#fecdd3" },
  guestRestrictionText: { fontFamily: FONTS.regular, fontSize: 12, color: "#ffe4e6", lineHeight: 19 },
  guestRestrictionBtn: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.amber,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  guestRestrictionBtnText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
});
