"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import {
  areDistrictsEquivalent,
  evaluateLocationConsistency,
  getNeighborhoodCenterCoords
} from "@/lib/locationConsistency";
import IranLocationSelect from "@/components/IranLocationSelect";
import PropertyMediaUpload from "@/components/PropertyMediaUpload";
import PersianPriceInput from "@/components/PersianPriceInput";
import { TEHRAN_DISTRICT_CENTERS } from "@/components/LocationMapPicker";
import { getCityCenter } from "@/data/iranLocations";
import PropertyAddressMapSection from "@/components/PropertyAddressMapSection";
import PartnershipSubmissionSections, {
  DEFAULT_PARTNERSHIP_STATE,
  type PartnershipFormState
} from "@/components/PartnershipSubmissionSections";
import {
  PARTNERSHIP_PROPERTY_TYPES,
  parseSafePartnershipDocs,
  parseSafeStringArray
} from "@/lib/partnershipSpecs";
import { ContactPreference, HOUR_OPTIONS } from "@/lib/contactSchedule";
import {
  evaluateTitleSeoQuality,
  suggestPropertySeoTitles,
} from "@/lib/seo/titleSuggester";
import {
  PlusCircle,
  Building2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Check,
  MapPin,
  Lock,
  Compass,
  Phone,
  MessageSquare,
  Clock,
  ShieldCheck,
  Sparkles
} from "lucide-react";

const PROPERTY_TYPE_OPTIONS = [
  "آپارتمان",
  "ویلایی / باغ‌ویلا",
  "زمین مسکونی",
  "کلنگی تجمیعی",
  "مستغلات",
  "دفتر کار اداری",
  "مغازه و تجاری"
];

interface PropertySubmissionFormProps {
  onSuccess?: (createdProperty?: unknown) => void;
  onCancel?: () => void;
  isModal?: boolean;
  forcePostKind?: "property_listing" | "buyer_request";
  initialProperty?: Record<string, unknown> | null;
}

interface InitialPropertyInput {
  id?: number | string;
  postKind?: string;
  images?: string | string[];
  type?: string;
  isBarter?: boolean;
  isPartnership?: boolean;
  province?: string;
  city?: string;
  district?: string;
  propertyType?: string;
  title?: string;
  address?: string;
  locationVisibility?: string;
  locationRadiusMeters?: number | string;
  lat?: number | string;
  lng?: number | string;
  meters?: number | string;
  bedrooms?: number | string;
  floor?: number | string;
  totalFloors?: number | string;
  age?: number | string;
  totalPrice?: string;
  deposit?: string;
  rent?: string;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  hasBalcony?: boolean;
  hasRoofGarden?: boolean;
  hasPoolSaunaJacuzzi?: boolean;
  hasFiberInternet?: boolean;
  hasCentralAntenna?: boolean;
  hasWaterPumpTank?: boolean;
  orientation?: string;
  coolingSystem?: string;
  heatingSystem?: string;
  flooring?: string;
  deedStatus?: string;
  description?: string;
  videoUrl?: string;
  videoTourUrl?: string;
  hasVirtualTour?: boolean;
  virtualTourData?: unknown;
  barterTerms?: {
    targetAsset?: string;
    targetAssetLabel?: string;
    cashDeltaTomans?: string;
    isDirectSwap?: boolean;
    notes?: string;
  };
  frontageMeters?: number | string | null;
  streetWidth?: number | string | null;
  densityPermit?: string | null;
  partnershipTerms?: Record<string, unknown> | null;
  contactPreference?: string;
  callHoursAllDay?: boolean;
  callStartHour?: number | string;
  callEndHour?: number | string;
  chatHoursAllDay?: boolean;
  chatStartHour?: number | string;
  chatEndHour?: number | string;
}

export default function PropertySubmissionForm({
  onSuccess,
  onCancel,
  isModal = false,
  forcePostKind,
  initialProperty = null
}: PropertySubmissionFormProps) {
  const { currentRole, baseUser, activeProvince, activeCity } = useUser();
  const dialog = useDialog();

  const isEditing = Boolean(initialProperty && initialProperty.id);
  const initProp = (initialProperty || {}) as InitialPropertyInput;

  const parseInitialImages = (): string[] => {
    const raw = initProp.images;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === "string" && x.trim().length > 0 && x !== "/property-default-cover.svg");
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0 && x !== "/property-default-cover.svg");
      } catch {}
    }
    return [];
  };

  const initialDealType = (): "sale" | "rent" | "barter" | "partnership" => {
    if (initProp.type === "rent") return "rent";
    if (initProp.type === "barter" || initProp.isBarter) return "barter";
    if (initProp.type === "partnership" || initProp.isPartnership) return "partnership";
    return "sale";
  };

  const initialProvinceVal =
    typeof initProp.province === "string" && initProp.province ? initProp.province : activeProvince || "تهران";
  const initialCityVal =
    typeof initProp.city === "string" && initProp.city ? initProp.city : activeCity || "تهران";
  const initialDistrict =
    typeof initProp.district === "string" && initProp.district.trim()
      ? initProp.district.trim()
      : "";

  const isGuest = !baseUser || currentRole === "guest";
  const isBuyer = !isGuest && currentRole === "buyer";
  const [selectedPostKind, setSelectedPostKind] = useState<"property_listing" | "buyer_request">(
    forcePostKind ||
      (initProp.postKind === "buyer_request"
        ? "buyer_request"
        : isBuyer
        ? "buyer_request"
        : "property_listing")
  );
  const isDemandMode = isBuyer || forcePostKind === "buyer_request" || selectedPostKind === "buyer_request";

  // Form State
  const [dealType, setDealType] = useState<"sale" | "rent" | "barter" | "partnership">(initialDealType);
  const [propertyType, setPropertyType] = useState<string>(initProp.propertyType || "آپارتمان");
  const [title, setTitle] = useState<string>(initProp.title || "");
  const [province, setProvince] = useState<string>(initialProvinceVal);
  const [city, setCity] = useState<string>(initialCityVal);
  const [district, setDistrict] = useState<string>(initialDistrict);
  const [address, setAddress] = useState<string>(initProp.address || "");
  const [locationVisibility, setLocationVisibility] = useState<"hidden" | "approximate" | "exact">(
    initProp.locationVisibility === "exact" || initProp.locationVisibility === "approximate" || initProp.locationVisibility === "hidden"
      ? initProp.locationVisibility
      : currentRole === "seller"
      ? "exact"
      : currentRole === "agent" || currentRole === "agency"
      ? "hidden"
      : "approximate"
  );
  const [locationRadiusMeters, setLocationRadiusMeters] = useState<number>(
    Number(initProp.locationRadiusMeters) || 300
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(() => {
    const lat = Number(initProp.lat);
    const lng = Number(initProp.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
    if (initialCityVal === "تهران" && TEHRAN_DISTRICT_CENTERS[initialDistrict]) {
      return TEHRAN_DISTRICT_CENTERS[initialDistrict];
    }
    return getCityCenter(initialProvinceVal, initialCityVal);
  });
  const [meters, setMeters] = useState<string>(initProp.meters ? String(initProp.meters) : "");
  const [bedrooms, setBedrooms] = useState<string>(initProp.bedrooms !== undefined ? String(initProp.bedrooms) : "2");
  const [floor, setFloor] = useState<string>(initProp.floor !== undefined ? String(initProp.floor) : "1");
  const [totalFloors, setTotalFloors] = useState<string>(initProp.totalFloors !== undefined ? String(initProp.totalFloors) : "5");
  const [age, setAge] = useState<string>(initProp.age !== undefined ? String(initProp.age) : "0");

  // Pricing
  const [totalPrice, setTotalPrice] = useState<string>(initProp.totalPrice || "");
  const [deposit, setDeposit] = useState<string>(initProp.deposit || "");
  const [rent, setRent] = useState<string>(initProp.rent || "");

  // Features
  const [hasParking, setHasParking] = useState<boolean>(initProp.hasParking !== undefined ? Boolean(initProp.hasParking) : true);
  const [hasElevator, setHasElevator] = useState<boolean>(initProp.hasElevator !== undefined ? Boolean(initProp.hasElevator) : true);
  const [hasStorage, setHasStorage] = useState<boolean>(initProp.hasStorage !== undefined ? Boolean(initProp.hasStorage) : true);
  const [hasBalcony, setHasBalcony] = useState<boolean>(Boolean(initProp.hasBalcony));
  const [hasRoofGarden, setHasRoofGarden] = useState<boolean>(Boolean(initProp.hasRoofGarden));
  const [hasPoolSaunaJacuzzi, setHasPoolSaunaJacuzzi] = useState<boolean>(Boolean(initProp.hasPoolSaunaJacuzzi));
  const [hasFiberInternet, setHasFiberInternet] = useState<boolean>(Boolean(initProp.hasFiberInternet));
  const [hasCentralAntenna, setHasCentralAntenna] = useState<boolean>(Boolean(initProp.hasCentralAntenna));
  const [hasWaterPumpTank, setHasWaterPumpTank] = useState<boolean>(Boolean(initProp.hasWaterPumpTank));
  const [orientation, setOrientation] = useState<string>(initProp.orientation || "شمالی / جنوبی");
  const [coolingSystem, setCoolingSystem] = useState<string>(initProp.coolingSystem || "داکت اسپلیت اینورتر");
  const [heatingSystem, setHeatingSystem] = useState<string>(initProp.heatingSystem || "پکیج و رادیاتور");
  const [flooring, setFlooring] = useState<string>(initProp.flooring || "سنگ ممتاز");
  const [deedStatus, setDeedStatus] = useState<string>(initProp.deedStatus || "سند تک‌برگ شخصی");
  const [description, setDescription] = useState<string>(initProp.description || "");
  const [images, setImages] = useState<string[]>(parseInitialImages);
  const [videoUrl, setVideoUrl] = useState<string>(initProp.videoUrl || initProp.videoTourUrl || "");
  const [hasVirtualTour, setHasVirtualTour] = useState<boolean>(Boolean(initProp.hasVirtualTour));
  const [virtualTourData, setVirtualTourData] = useState<string | null>(
    initProp.virtualTourData
      ? typeof initProp.virtualTourData === "string"
        ? initProp.virtualTourData
        : JSON.stringify(initProp.virtualTourData)
      : null
  );

  // Barter Terms
  const [barterTargetAsset] = useState(initProp.barterTerms?.targetAsset || "apartment");
  const [barterTargetLabel, setBarterTargetLabel] = useState(initProp.barterTerms?.targetAssetLabel || "");
  const [barterCashDelta, setBarterCashDelta] = useState(initProp.barterTerms?.cashDeltaTomans || "");
  const [barterDirectSwap, setBarterDirectSwap] = useState(Boolean(initProp.barterTerms?.isDirectSwap));
  const [barterNotes] = useState(initProp.barterTerms?.notes || "");

  // Partnership Terms (Full technical JV state)
  const [jvState, setJvState] = useState<PartnershipFormState>(() => {
    const pt = (initProp.partnershipTerms || {}) as Record<string, unknown>;
    return {
      ...DEFAULT_PARTNERSHIP_STATE,
      ownerSharePercent: pt.ownerSharePercent ? String(pt.ownerSharePercent) : "60",
      builderSharePercent: pt.builderSharePercent ? String(pt.builderSharePercent) : "40",
      belaAvazTomans: pt.belaAvazTomans ? String(pt.belaAvazTomans) : "",
      belaAvazBasis: pt.belaAvazBasis === "per_meter" ? "per_meter" : "total",
      housingDepositTomans: pt.housingDepositTomans ? String(pt.housingDepositTomans) : "",
      housingRentTomans: pt.housingRentTomans ? String(pt.housingRentTomans) : "",
      projectDurationMonths: pt.projectDurationMonths ? String(pt.projectDurationMonths) : "24",
      permitDurationMonths: pt.permitDurationMonths ? String(pt.permitDurationMonths) : "",
      targetBuildingTier: typeof pt.targetBuildingTier === "string" ? pt.targetBuildingTier : "",
      guaranteeTerms: typeof pt.guaranteeTerms === "string" ? pt.guaranteeTerms : "",
      builderReputationNotes: typeof pt.builderReputationNotes === "string" ? pt.builderReputationNotes : "",
      frontageMeters: initProp.frontageMeters ? String(initProp.frontageMeters) : "",
      landLengthMeters: pt.landLengthMeters ? String(pt.landLengthMeters) : "",
      streetWidth: initProp.streetWidth ? String(initProp.streetWidth) : "",
      secondaryStreetWidth: pt.secondaryStreetWidth ? String(pt.secondaryStreetWidth) : "",
      correctionMeters: pt.correctionMeters !== undefined && pt.correctionMeters !== null ? String(pt.correctionMeters) : "",
      landShape: typeof pt.landShape === "string" ? pt.landShape : "",
      plotPosition: typeof pt.plotPosition === "string" ? pt.plotPosition : "",
      landSlope: typeof pt.landSlope === "string" ? pt.landSlope : "",
      orientation: initProp.orientation || "جنوبی",
      hasSoilTest: typeof pt.hasSoilTest === "boolean" ? pt.hasSoilTest : null,
      permitStatus: typeof pt.permitStatus === "string" && pt.permitStatus ? pt.permitStatus : "نامشخص / استعلام نشده",
      zoningCode: typeof pt.zoningCode === "string" ? pt.zoningCode : "",
      permittedFloors: pt.permittedFloors ? String(pt.permittedFloors) : "",
      permittedBasements: pt.permittedBasements !== undefined && pt.permittedBasements !== null ? String(pt.permittedBasements) : "",
      occupancyPercent: pt.occupancyPercent ? String(pt.occupancyPercent) : "",
      densityPermit: typeof initProp.densityPermit === "string" ? initProp.densityPermit : "",
      isWornTexture: typeof pt.isWornTexture === "boolean" ? pt.isWornTexture : null,
      canAggregate: typeof pt.canAggregate === "boolean" ? pt.canAggregate : null,
      hasUtmMap: typeof pt.hasUtmMap === "boolean" ? pt.hasUtmMap : null,
      constraints: parseSafeStringArray(pt.constraintsJson ?? pt.constraints),
      existingFloors: pt.existingFloors !== undefined && pt.existingFloors !== null ? String(pt.existingFloors) : "",
      existingUnits: pt.existingUnits !== undefined && pt.existingUnits !== null ? String(pt.existingUnits) : "",
      age: initProp.age !== undefined ? String(initProp.age) : "30",
      occupancyStatus: typeof pt.occupancyStatus === "string" ? pt.occupancyStatus : "",
      utilities: parseSafeStringArray(pt.utilitiesJson ?? pt.utilities),
      deedStatus: initProp.deedStatus || "سند تک‌برگ شش‌دانگ",
      ownersCount: pt.ownersCount ? String(pt.ownersCount) : "",
      inheritanceStatus: typeof pt.inheritanceStatus === "string" && pt.inheritanceStatus ? pt.inheritanceStatus : "none",
      legalIssues: parseSafeStringArray(pt.legalIssuesJson ?? pt.legalIssues),
      targetAmenities: parseSafeStringArray(pt.targetAmenitiesJson ?? pt.targetAmenities),
      documents: parseSafePartnershipDocs(pt.documentsJson ?? pt.documents),
      desiredDistricts: parseSafeStringArray(pt.desiredDistrictsJson ?? pt.desiredDistricts),
      minDesiredMeters: pt.minDesiredMeters ? String(pt.minDesiredMeters) : "",
      maxDesiredMeters: pt.maxDesiredMeters ? String(pt.maxDesiredMeters) : ""
    };
  });
  const patchJvState = (patch: Partial<PartnershipFormState>) => {
    setJvState((prev) => ({ ...prev, ...patch }));
  };
  const isPartnershipMode = dealType === "partnership";
  const effectivePropertyTypeOptions: string[] = isPartnershipMode
    ? [...PARTNERSHIP_PROPERTY_TYPES]
    : [...PROPERTY_TYPE_OPTIONS];

  // Contact & Availability Schedule Preferences
  const [contactPreference, setContactPreference] = useState<ContactPreference>(
    initProp.contactPreference === "phone_only" || initProp.contactPreference === "call_only"
      ? "phone_only"
      : initProp.contactPreference === "chat_only"
      ? "chat_only"
      : "both"
  );
  const [callHoursAllDay, setCallHoursAllDay] = useState<boolean>(Boolean(initProp.callHoursAllDay));
  const [callStartHour, setCallStartHour] = useState<number>(
    initProp.callStartHour !== undefined ? Number(initProp.callStartHour) : 9
  );
  const [callEndHour, setCallEndHour] = useState<number>(
    initProp.callEndHour !== undefined ? Number(initProp.callEndHour) : 21
  );
  const [chatHoursAllDay, setChatHoursAllDay] = useState<boolean>(
    initProp.chatHoursAllDay !== undefined ? Boolean(initProp.chatHoursAllDay) : true
  );
  const [chatStartHour, setChatStartHour] = useState<number>(
    initProp.chatStartHour !== undefined ? Number(initProp.chatStartHour) : 9
  );
  const [chatEndHour, setChatEndHour] = useState<number>(
    initProp.chatEndHour !== undefined ? Number(initProp.chatEndHour) : 22
  );

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorScrollTick, setErrorScrollTick] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  // Two-way Map <-> District Sync & Live Location Consistency Monitoring
  const [mapDetectedDistrict, setMapDetectedDistrict] = useState<string | null>(null);
  const [autoSyncNotice, setAutoSyncNotice] = useState<string | null>(null);
  const [mapPendingHint, setMapPendingHint] = useState<string | null>(null);
  const geocodeSearchReqRef = useRef(0);

  const moveMapToDistrict = async (
    targetProvince: string,
    targetCity: string,
    targetDistrict: string
  ) => {
    setMapDetectedDistrict(null);
    if (!targetDistrict.trim()) {
      setMapPendingHint(null);
      return;
    }
    setMapPendingHint(
      `نقشه به محدوده «${targetDistrict}» منتقل شد — روی نقطه مورد نظر کلیک کنید یا پین را جابه‌جا نمایید.`
    );
    const instant = getNeighborhoodCenterCoords(targetProvince, targetCity, targetDistrict);
    if (instant) {
      setCoords(instant);
      return;
    }
    const reqId = ++geocodeSearchReqRef.current;
    try {
      const params = new URLSearchParams({
        q: targetDistrict,
        city: targetCity || "",
        province: targetProvince || ""
      });
      const res = await fetch(`/api/geocode/search?${params.toString()}`);
      const data = await res.json();
      if (reqId !== geocodeSearchReqRef.current) return;
      const first = Array.isArray(data?.results) ? data.results[0] : null;
      if (first && Number.isFinite(Number(first.lat)) && Number.isFinite(Number(first.lng))) {
        setCoords({ lat: Number(first.lat), lng: Number(first.lng) });
      }
    } catch {
      // Keep current map view silently if offline search fails
    }
  };

  const applySyncedDistrict = (nextDistrict: string, reason: "text" | "map") => {
    setDistrict(nextDistrict);
    if (reason === "text") {
      void moveMapToDistrict(province, city, nextDistrict);
      setAutoSyncNotice(`محله و موقعیت نقشه با «${nextDistrict}» همگام‌سازی شد.`);
    } else {
      setMapPendingHint(null);
      setAutoSyncNotice(
        `محله به‌صورت خودکار مطابق موقعیت انتخابی روی نقشه روی «${nextDistrict}» تنظیم شد.`
      );
    }
  };

  const locationConsistency = useMemo(
    () =>
      evaluateLocationConsistency({
        title,
        description,
        city,
        district,
        mapDetectedDistrict,
        hasMapLocation: locationVisibility !== "hidden"
      }),
    [title, description, city, district, mapDetectedDistrict, locationVisibility]
  );

  const titleMismatchIssue = locationConsistency.blockingIssues.find(
    (i) => i.code === "title_district_mismatch"
  );

  const scrollToErrorBanner = () => {
    if (errorBannerRef.current) {
      errorBannerRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  useEffect(() => {
    if (errorMsg && errorScrollTick > 0) {
      const raf = requestAnimationFrame(() => {
        errorBannerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [errorMsg, errorScrollTick]);

  const showError = (message: string) => {
    setErrorMsg(message);
    setErrorScrollTick((prev) => prev + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (baseUser?.isRestrictedAsGuest) {
      showError(
        baseUser.agencyApprovalState === "rejected"
          ? "درخواست عضویت شما توسط دپارتمان املاک انتخاب‌شده تأیید نشد. تا زمانی که وضعیت حساب خود را از پروفایل به «مشاور شخصی مستقل» تغییر ندهید، حساب شما در حالت کاربر مهمان قرار دارد و امکان ثبت آگهی ندارید."
          : "تا زمانی که دپارتمان املاک انتخاب‌شده درخواست عضویت شما را تأیید نکند، حساب شما در حالت کاربر مهمان قرار دارد و فقط امکان مشاهده آگهی‌ها را دارید. برای استفاده از امکانات سایت باید منتظر تأیید املاک بمانید یا از پروفایل خود به‌عنوان مشاور شخصی مستقل ادامه دهید."
      );
      return;
    }

    const m =
      isPartnershipMode && isDemandMode
        ? Number(jvState.minDesiredMeters) || Number(jvState.maxDesiredMeters) || Number(meters) || 100
        : Number(meters);
    if (isNaN(m) || m <= 0) {
      showError("متراژ وارد شده باید عددی معتبر و بزرگتر از صفر باشد.");
      return;
    }

    if (isPartnershipMode) {
      const oShare = Number(jvState.ownerSharePercent);
      const bShare = Number(jvState.builderSharePercent);
      if (!Number.isFinite(oShare) || oShare < 1 || oShare > 99 || !Number.isFinite(bShare) || bShare < 1 || bShare > 99) {
        showError("درصد سهم مالک و سازنده باید هر دو عددی بین ۱ تا ۹۹ باشند.");
        return;
      }
      if (oShare + bShare !== 100) {
        showError("مجموع درصد سهم مالک و سازنده باید دقیقاً ۱۰۰٪ باشد.");
        return;
      }
    }

    if (!district.trim()) {
      showError(
        "لطفاً محله ملک را از فهرست محله‌ها انتخاب کنید یا موقعیت ملک را روی نقشه علامت بزنید."
      );
      return;
    }

    if (!address.trim() && locationVisibility === "hidden") {
      showError(
        isDemandMode
          ? "لطفاً آدرس یا محدوده درخواستی را وارد کنید یا موقعیت آن را روی نقشه مشخص نمایید."
          : "لطفاً آدرس نوشتاری ملک را وارد کنید یا موقعیت (دقیق / محدوده تقریبی) را روی نقشه مشخص نمایید."
      );
      return;
    }

    if (locationConsistency.hasBlockingMismatch) {
      showError(locationConsistency.blockingIssues[0].message);
      return;
    }

    if (locationConsistency.softIssues.length > 0) {
      const proceed = await dialog.confirm({
        title: "بررسی مغایرت محله در توضیحات",
        message: `${locationConsistency.softIssues[0].message}\n\nاگر این نام صرفاً به‌عنوان دسترسی نزدیک ذکر شده می‌توانید ادامه دهید؛ در غیر این صورت بازگشت بزنید و محله را اصلاح کنید.`,
        confirmLabel: "ادامه و ثبت آگهی",
        cancelLabel: "بازگشت و اصلاح محله",
        tone: "warning"
      });
      if (!proceed) return;
    }

    setSubmitting(true);

    const resolvedAddress =
      address.trim() ||
      (locationVisibility === "exact"
        ? `${city || "تهران"}، ${district}`
        : `محدوده تقریبی ${city || "تهران"}، ${district} (شعاع ${locationRadiusMeters.toLocaleString("fa-IR")} متر)`);

    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        type: dealType,
        propertyType,
        province,
        city,
        district: district.trim() || city,
        address: resolvedAddress,
        meters: m,
        bedrooms: Number(bedrooms) || 0,
        floor: Number(floor) || 0,
        totalFloors: Number(totalFloors) || 1,
        age: Math.max(0, Number(age) || 0),
        totalPrice: dealType === "sale" || dealType === "barter" ? totalPrice : null,
        deposit: dealType === "rent" ? deposit : null,
        rent: dealType === "rent" ? rent : null,
        hasParking,
        hasElevator,
        hasStorage,
        hasBalcony,
        hasRoofGarden,
        hasPoolSaunaJacuzzi,
        hasFiberInternet,
        hasCentralAntenna,
        hasWaterPumpTank,
        orientation,
        coolingSystem,
        heatingSystem,
        flooring,
        deedStatus,
        description: description.trim(),
        images,
        videoUrl: videoUrl.trim() || null,
        videoTourUrl: videoUrl.trim() || null,
        hasVirtualTour,
        virtualTourData,
        lat: coords.lat,
        lng: coords.lng,
        locationVisibility,
        locationRadiusMeters,
        contactPreference,
        callHoursAllDay,
        callStartHour,
        callEndHour,
        chatHoursAllDay,
        chatStartHour,
        chatEndHour,
        postKind: isDemandMode ? "buyer_request" : "property_listing"
      };

      if (dealType === "barter") {
        payload.isBarter = true;
        payload.barterTerms = {
          targetAsset: barterTargetAsset,
          targetAssetLabel: barterTargetLabel.trim() || "آپارتمان کوچکتر یا معاوضه",
          cashDeltaTomans: barterCashDelta.trim() || null,
          isDirectSwap: barterDirectSwap,
          notes: barterNotes.trim() || null
        };
      }

      if (dealType === "partnership") {
        payload.isPartnership = true;
        payload.totalPrice = totalPrice || null;
        payload.orientation = jvState.orientation || orientation;
        payload.deedStatus = jvState.deedStatus || deedStatus;
        payload.age = Math.max(0, Number(jvState.age) || 0);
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
          targetBuildingTier: jvState.targetBuildingTier || null,
          guaranteeTerms: jvState.guaranteeTerms.trim() || null,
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
          targetAmenities: jvState.targetAmenities,
          documents: jvState.documents,
          desiredDistricts: jvState.desiredDistricts,
          minDesiredMeters: jvState.minDesiredMeters ? Number(jvState.minDesiredMeters) : null,
          maxDesiredMeters: jvState.maxDesiredMeters ? Number(jvState.maxDesiredMeters) : null
        };
      }

      const endpoint = isEditing ? `/api/properties/${initProp.id}` : "/api/properties";
      const method = isEditing ? "PUT" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        const baseError = data.error || (isEditing ? "خطا در ویرایش فایل در سامانه." : "خطا در ثبت فایل در سامانه.");
        throw new Error(data.detail ? `${baseError} (${data.detail})` : baseError);
      }

      setSuccessMsg(
        isEditing
          ? data.message || "تغییرات فایل ملکی با موفقیت ذخیره شد."
          : isDemandMode
          ? "آگهی درخواست ملک شما با موفقیت در سامانه «یه خونه» ثبت و منتشر شد."
          : "فایل ملکی شما با موفقیت در سامانه «یه خونه» ثبت شد و پس از بررسی منتشر خواهد شد."
      );

      if (onSuccess) {
        onSuccess(data.property);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در برقراری ارتباط با پایگاه داده.";
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={isModal ? "space-y-5" : "space-y-6"}>
      {/* Dual-mode Post Kind Toggle for Agents / Sellers / Agencies (when not forced or editing) */}
      {!isBuyer && !forcePostKind && !isEditing && (
        <div className="p-2 rounded-2xl bg-slate-900 border border-slate-800 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSelectedPostKind("property_listing")}
            className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              !isDemandMode
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>ثبت فایل ملکی</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedPostKind("buyer_request")}
            className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              isDemandMode
                ? "bg-gradient-to-l from-violet-500 to-purple-600 text-white shadow-md shadow-violet-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>ثبت آگهی درخواست ملک</span>
          </button>
        </div>
      )}

      {isDemandMode && (
        <div className="p-4 rounded-2xl bg-violet-950/40 border border-violet-500/30 text-violet-200 text-xs flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-violet-400" />
          <span>
            {isDemandMode ? (
              <>
                شما به عنوان <strong className="text-white">متقاضی</strong> در حال ثبت آگهی درخواست ملک هستید. این آگهی در صفحه اصلی و پیشخوان پروفایل شما با نشان «درخواست متقاضی» منتشر می‌شود.
              </>
            ) : (
              <>
                شما در حال ثبت <strong className="text-white">آگهی درخواست ملک</strong> (برای مشتری یا نیاز شخصی خود) هستید. این پست به‌صورت مجزا از فایل‌های فروش شما ذخیره می‌شود.
              </>
            )}
          </span>
        </div>
      )}

      {errorMsg && (
        <div
          ref={errorBannerRef}
          role="alert"
          className="scroll-mt-28 p-4 rounded-2xl bg-red-950/75 border border-red-500/50 text-red-200 text-xs sm:text-sm leading-relaxed flex items-start gap-3 shadow-lg shadow-red-950/40 ring-2 ring-red-500/20"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
          <div className="space-y-1 flex-1">
            <div className="font-black text-red-300 text-xs sm:text-sm">
              {isEditing ? "امکان ذخیره تغییرات وجود ندارد" : "امکان ثبت آگهی وجود ندارد"}
            </div>
            <div>{errorMsg}</div>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Step 1: Deal Type Selector */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۱. نوع معامله درخواستی را انتخاب فرمایید:" : "۱. نوع معامله را انتخاب فرمایید:"}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              id: "sale",
              label: isDemandMode ? "درخواست خرید" : "خرید و فروش",
              desc: isDemandMode ? "تقاضای خرید نقدی یا اقساطی" : "فروش نقدی یا اقساطی"
            },
            {
              id: "rent",
              label: isDemandMode ? "درخواست رهن و اجاره" : "رهن و اجاره",
              desc: isDemandMode ? "تقاضای رهن کامل یا ترکیبی" : "رهن کامل یا ترکیبی"
            },
            {
              id: "barter",
              label: isDemandMode ? "درخواست تهاتر" : "تهاتر و معاوضه",
              desc: isDemandMode ? "تقاضای معاوضه با ملک یا خودرو" : "معاوضه با ملک یا خودرو"
            },
            {
              id: "partnership",
              label: isDemandMode ? "درخواست مشارکت" : "مشارکت در ساخت",
              desc: isDemandMode ? "پیشنهاد سرمایه‌گذاری و ساخت" : "تعهد ساخت و بلاعوض"
            }
          ].map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => {
                const nextDeal = item.id as "sale" | "rent" | "barter" | "partnership";
                setDealType(nextDeal);
                if (nextDeal === "partnership" && !PARTNERSHIP_PROPERTY_TYPES.includes(propertyType as (typeof PARTNERSHIP_PROPERTY_TYPES)[number])) {
                  setPropertyType(PARTNERSHIP_PROPERTY_TYPES[0]);
                } else if (nextDeal !== "partnership" && PARTNERSHIP_PROPERTY_TYPES.includes(propertyType as (typeof PARTNERSHIP_PROPERTY_TYPES)[number])) {
                  setPropertyType(PROPERTY_TYPE_OPTIONS[0]);
                }
              }}
              className={`p-3.5 rounded-2xl border text-right transition-all select-none ${
                dealType === item.id
                  ? "bg-amber-500/20 border-amber-500 text-white shadow-lg shadow-amber-500/10 ring-2 ring-amber-500/50"
                  : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/60"
              }`}
            >
              <span className={`block font-bold text-xs ${dealType === item.id ? "text-amber-400" : "text-white"}`}>
                {item.label}
              </span>
              <span className="block text-[11px] text-slate-400 mt-1">{item.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Main Info */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۲. مشخصات ملک مورد نیاز شما:" : "۲. مشخصات عمومی ملک:"}
        </label>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-bold text-slate-300">
              {isDemandMode ? "عنوان آگهی درخواست شما" : "عنوان جذاب آگهی"} <span className="text-red-400">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                const suggestions = suggestPropertySeoTitles({
                  dealType,
                  propertyType,
                  meters,
                  bedrooms,
                  age,
                  district,
                  city,
                  hasParking,
                  hasElevator,
                  hasStorage,
                  isDemandMode,
                });
                if (suggestions[0]) setTitle(suggestions[0]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>ساخت خودکار عنوان سئو‌شده</span>
            </button>
          </div>
          <input
            type="text"
            required
            placeholder={
              isPartnershipMode
                ? isDemandMode
                  ? "مثال: متقاضی زمین کلنگی ۳۰۰ تا ۶۰۰ متری در منطقه ۲ و ۵ برای مشارکت"
                  : "مثال: کلنگی ۳۲۰ متری دونبش با بر ۱۲ متر، پهنه R122 سعادت‌آباد"
                : isBuyer
                ? "مثال: نیازمند آپارتمان ۱۰۰ تا ۱۲۰ متری نوساز در سعادت‌آباد"
                : "مثال: آپارتمان ۱۱۰ متری نوساز کلید نخورده، علامه شمالی سعادت‌آباد"
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onInvalid={(e) => {
              e.preventDefault();
              e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
            }}
            onInput={(e) => e.currentTarget.setCustomValidity("")}
            className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 font-semibold placeholder-slate-500"
          />
          {titleMismatchIssue && (
            <div className="mt-2 p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/45 flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-200">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>
                  در عنوان نام «{titleMismatchIssue.detectedNeighborhood}» آمده، اما محله انتخابی «{titleMismatchIssue.currentDistrict || "نامشخص"}» است.
                </span>
              </div>
              <button
                type="button"
                onClick={() => applySyncedDistrict(titleMismatchIssue.detectedNeighborhood, "text")}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-white font-black transition-colors cursor-pointer shrink-0"
              >
                تنظیم محله و نقشه روی «{titleMismatchIssue.detectedNeighborhood}»
              </button>
            </div>
          )}
          {(() => {
            const quality = evaluateTitleSeoQuality(title, district, meters);
            return (
              <div className="mt-2">
                <p
                  className={`text-[11px] font-medium ${
                    quality.level === "great"
                      ? "text-emerald-400"
                      : quality.level === "good"
                      ? "text-amber-300"
                      : "text-slate-400"
                  }`}
                >
                  {quality.hint}
                </p>
              </div>
            );
          })()}
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              نوع کاربری ملک <span className="text-red-400">*</span>
            </label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-sm font-bold text-white focus:outline-none focus:border-amber-500"
            >
              {effectivePropertyTypeOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          <IranLocationSelect
            province={province}
            city={city}
            district={district}
            onProvinceCityChange={(nextProv, nextCity) => {
              setProvince(nextProv);
              setCity(nextCity);
              setDistrict("");
              setMapDetectedDistrict(null);
              setAutoSyncNotice(null);
              setMapPendingHint(null);
              setCoords(getCityCenter(nextProv, nextCity));
            }}
            onDistrictChange={(selectedNeighborhood) => {
              setDistrict(selectedNeighborhood);
              setAutoSyncNotice(null);
              void moveMapToDistrict(province, city, selectedNeighborhood);
            }}
          />

          {autoSyncNotice && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{autoSyncNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoSyncNotice(null)}
                className="text-[11px] text-emerald-300/80 hover:text-white cursor-pointer shrink-0"
              >
                بستن
              </button>
            </div>
          )}
        </div>

        <PropertyAddressMapSection
          address={address}
          onAddressChange={setAddress}
          city={city}
          district={district}
          locationVisibility={locationVisibility}
          onLocationVisibilityChange={setLocationVisibility}
          coords={coords}
          onCoordsChange={setCoords}
          radiusMeters={locationRadiusMeters}
          onRadiusChange={setLocationRadiusMeters}
          accent="amber"
          showMapPicker={true}
          isDemandMode={isDemandMode}
          mapPendingHint={mapPendingHint}
          onMapUserInteract={() => setMapPendingHint(null)}
          onDetectedLocation={(info) => {
            if (!info.fromUserMapAction) return;
            setMapDetectedDistrict(info.detectedDistrict);
            if (info.detectedDistrict) {
              if (!district || !areDistrictsEquivalent(info.detectedDistrict, district)) {
                applySyncedDistrict(info.detectedDistrict, "map");
              }
            }
          }}
        />

        {locationConsistency.hasAnyMismatch && (
          <div className="space-y-2.5">
            {locationConsistency.allIssues.map((issue) => {
              const isBlocking = issue.severity === "blocking";
              return (
                <div
                  key={`${issue.code}:${issue.detectedNeighborhood}`}
                  role="alert"
                  className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isBlocking
                      ? "bg-rose-950/65 border-rose-500/50 text-rose-100"
                      : "bg-amber-950/60 border-amber-500/45 text-amber-100"
                  }`}
                >
                  <div className="flex items-start gap-2 leading-relaxed">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isBlocking ? "text-rose-400" : "text-amber-400"
                      }`}
                    />
                    <span>{issue.message}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {issue.code === "map_district_mismatch" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => applySyncedDistrict(issue.detectedNeighborhood, "map")}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-white font-black transition-colors cursor-pointer"
                        >
                          تنظیم محله روی «{issue.detectedNeighborhood}»
                        </button>
                        {district && (
                          <button
                            type="button"
                            onClick={() => void moveMapToDistrict(province, city, district)}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold transition-colors cursor-pointer"
                          >
                            انتقال نقشه به «{district}»
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => applySyncedDistrict(issue.detectedNeighborhood, "text")}
                        className={`px-3 py-1.5 rounded-xl border text-white font-black transition-colors cursor-pointer ${
                          isBlocking
                            ? "bg-rose-500/25 hover:bg-rose-500/40 border-rose-400/50"
                            : "bg-amber-500/25 hover:bg-amber-500/40 border-amber-400/50"
                        }`}
                      >
                        تنظیم محله و نقشه روی «{issue.detectedNeighborhood}»
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Specs: Show apartment specs normally, or ONLY deed area for JV partnership supply */}
        {isPartnershipMode ? (
          !isDemandMode && (
            <div className="max-w-xs">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                مساحت کل زمین طبق سند (متر مربع) <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.1"
                placeholder="مثال: ۳۲۰"
                value={meters}
                onChange={(e) => setMeters(e.target.value)}
                onInvalid={(e) => {
                  e.preventDefault();
                  e.currentTarget.setCustomValidity("وارد کردن مساحت طبق سند الزامی است");
                }}
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          )
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="col-span-1 sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              متراژ (متر) <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              required
              min="1"
              placeholder="مثال: ۱۰۵"
              value={meters}
              onChange={(e) => setMeters(e.target.value)}
              onInvalid={(e) => {
                e.preventDefault();
                if (e.currentTarget.validity.valueMissing) {
                  e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
                } else if (e.currentTarget.validity.rangeUnderflow) {
                  e.currentTarget.setCustomValidity("متراژ باید حداقل ۱ متر باشد");
                }
              }}
              onInput={(e) => e.currentTarget.setCustomValidity("")}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div className="col-span-1 sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">تعداد خواب</label>
            <input
              type="number"
              placeholder="مثال: ۲"
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div className="col-span-1 sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">طبقه واحد</label>
            <input
              type="number"
              placeholder="مثال: ۳"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div className="col-span-1 sm:col-span-3 lg:col-span-1">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">کل طبقات</label>
            <input
              type="number"
              placeholder="مثال: ۶"
              value={totalFloors}
              onChange={(e) => setTotalFloors(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div className="col-span-2 sm:col-span-3 lg:col-span-2">
            <label className="block text-xs font-bold text-slate-300 mb-1.5">سن بنا</label>
            <select
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-amber-500"
            >
              <option value="0">نوساز (کلیدنخورده)</option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((year) => (
                <option key={year} value={String(year)}>
                  {year.toLocaleString("fa-IR")} ساله
                </option>
              ))}
              <option value="35">بالای ۳۰ سال</option>
            </select>
          </div>
        </div>
        )}
      </div>

      {/* Dedicated Comprehensive JV Partnership Sections */}
      {isPartnershipMode ? (
        <>
          <PartnershipSubmissionSections
            value={jvState}
            onChange={patchJvState}
            propertyType={propertyType}
            totalMeters={meters}
            totalPrice={totalPrice}
            onTotalPriceChange={setTotalPrice}
            isDemandMode={isDemandMode}
            province={province}
            city={city}
          />

          <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
            <label className="block text-sm font-black text-white">
              تصاویر زمین / کلنگی و توضیحات تکمیلی
            </label>
            {!isDemandMode && (
              <PropertyMediaUpload
                images={images}
                onChangeImages={setImages}
                videoUrl={videoUrl}
                onChangeVideoUrl={setVideoUrl}
                hasVirtualTour={hasVirtualTour}
                onChangeHasVirtualTour={setHasVirtualTour}
                virtualTourData={virtualTourData}
                onChangeVirtualTourData={setVirtualTourData}
              />
            )}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {isDemandMode ? "توضیحات تکمیلی درخواست مشارکت" : "توضیحات جامع درباره ملک و شرایط مشارکت"}
              </label>
              <textarea
                rows={4}
                placeholder={
                  isDemandMode
                    ? "شرایط خاص، نوع پروژه دلخواه، سوابق ساخت و نحوه همکاری مدنظر..."
                    : "توضیحات تکمیلی درباره گذر، همسایگی‌ها، وضعیت پرونده شهرداری و شرایط ویژه قرارداد..."
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 placeholder-slate-500"
              />
            </div>
          </div>
        </>
      ) : (
      <>
      {/* Step 3: Financials / Terms according to Deal Type */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۳. حداکثر بودجه و شرایط مالی مدنظر:" : "۳. شرایط مالی و معامله:"}
        </label>

        {(dealType === "sale" || dealType === "barter") && (
          <PersianPriceInput
            label={isDemandMode ? "حداکثر بودجه پیشنهادی (تومان)" : "قیمت کل فروش یا ارزش ارزیابی"}
            required
            placeholder="مثال: ۱۵,۰۰۰,۰۰۰,۰۰۰"
            wordsPlaceholder="مثال: پانزده میلیارد تومان یا توافقی"
            value={totalPrice}
            onChange={(val) => setTotalPrice(val)}
          />
        )}

        {dealType === "rent" && (
          <div className="space-y-3">
            <PersianPriceInput
              label={isDemandMode ? "حداکثر ودیعه / رهن پیشنهادی" : "مبلغ ودیعه / رهن"}
              subLabel="قرض‌الحسنه"
              required
              placeholder="مثال: ۸۰۰,۰۰۰,۰۰۰"
              wordsPlaceholder="مثال: هشتصد میلیون تومان یا توافقی"
              value={deposit}
              onChange={(val) => setDeposit(val)}
            />
            <PersianPriceInput
              label={isDemandMode ? "حداکثر اجاره ماهانه پیشنهادی" : "اجاره ماهانه"}
              required
              placeholder="مثال: ۲۵,۰۰۰,۰۰۰"
              wordsPlaceholder="مثال: بیست و پنج میلیون تومان یا توافقی"
              value={rent}
              onChange={(val) => setRent(val)}
            />
          </div>
        )}

        {dealType === "barter" && (
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <ArrowRightLeft className="w-4 h-4" />
              <span>جزئیات شرایط تهاتر مدنظر شما:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">دارایی هدف تهاتر</label>
                <input
                  type="text"
                  placeholder="مثال: واحد کوچکتر در منطقه ۲ یا ۵ + نقد"
                  value={barterTargetLabel}
                  onChange={(e) => setBarterTargetLabel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">حداکثر مابه‌التفاوت نقدی (تومان)</label>
                <input
                  type="text"
                  placeholder="مثال: ۲,۰۰۰,۰۰۰,۰۰۰"
                  value={barterCashDelta}
                  onChange={(e) => setBarterCashDelta(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={barterDirectSwap}
                onChange={(e) => setBarterDirectSwap(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0"
              />
              <span className="text-xs text-slate-300">امکان تهاتر سر به سر (بدون رد و بدل شدن نقد) وجود دارد</span>
            </label>
          </div>
        )}
      </div>

      {/* Step 4: Amenities & Images */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۴. امکانات و توضیحات ملک مورد نیاز:" : "۴. امکانات و تصاویر نما:"}
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "پارکینگ سندی", state: hasParking, set: setHasParking },
            { label: "آسانسور", state: hasElevator, set: setHasElevator },
            { label: "انباری سندی", state: hasStorage, set: setHasStorage },
            { label: "بالکن / تراس", state: hasBalcony, set: setHasBalcony },
            { label: "روف گاردن", state: hasRoofGarden, set: setHasRoofGarden },
            { label: "استخر، سونا و جکوزی", state: hasPoolSaunaJacuzzi, set: setHasPoolSaunaJacuzzi },
            { label: "اینترنت فیبر نوری", state: hasFiberInternet, set: setHasFiberInternet },
            { label: "آنتن مرکزی", state: hasCentralAntenna, set: setHasCentralAntenna },
            { label: "پمپ و مخزن آب", state: hasWaterPumpTank, set: setHasWaterPumpTank }
          ].map((item, idx) => (
            <button
              type="button"
              key={idx}
              onClick={() => item.set(!item.state)}
              className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all select-none ${
                item.state
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                  : "bg-slate-950 border-slate-800 text-slate-400"
              }`}
            >
              <Check className={`w-3.5 h-3.5 ${item.state ? "opacity-100" : "opacity-30"}`} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Structural & Engineering Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">جهت جغرافیایی</label>
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="شمالی / جنوبی">شمالی / جنوبی</option>
              <option value="شمالی">شمالی</option>
              <option value="جنوبی">جنوبی</option>
              <option value="دو نبش">دو نبش</option>
              <option value="شرقی / غربی">شرقی / غربی</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">سیستم سرمایشی</label>
            <select
              value={coolingSystem}
              onChange={(e) => setCoolingSystem(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="داکت اسپلیت اینورتر">داکت اسپلیت اینورتر</option>
              <option value="کولر گازی">کولر گازی</option>
              <option value="کولر آبی و کولر گازی">کولر آبی و کولر گازی</option>
              <option value="اسپلیت">اسپلیت</option>
              <option value="کولر آبی">کولر آبی</option>
              <option value="چیلر مرکزی">چیلر مرکزی</option>
              <option value="ندارد">ندارد</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">سیستم گرمایشی</label>
            <select
              value={heatingSystem}
              onChange={(e) => setHeatingSystem(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="پکیج و رادیاتور">پکیج و رادیاتور</option>
              <option value="گرمایش از کف">گرمایش از کف</option>
              <option value="موتورخانه مرکزی">موتورخانه مرکزی</option>
              <option value="شوفاژ">شوفاژ</option>
              <option value="بخاری">بخاری</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">نوع کفپوش</label>
            <select
              value={flooring}
              onChange={(e) => setFlooring(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="سنگ ممتاز">سنگ ممتاز</option>
              <option value="سرامیک">سرامیک</option>
              <option value="پارکت چوب">پارکت چوب</option>
              <option value="لمینت">لمینت</option>
              <option value="موزاییک">موزاییک</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-400 mb-1">وضعیت سند</label>
            <select
              value={deedStatus}
              onChange={(e) => setDeedStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="سند تک‌برگ شخصی">سند تک‌برگ شخصی</option>
              <option value="سند منگوله‌دار">سند منگوله‌دار</option>
              <option value="قولنامه‌ای / مبایعه‌نامه">قولنامه‌ای / مبایعه‌نامه</option>
              <option value="در دست اقدام">در دست اقدام</option>
              <option value="اوقافی">اوقافی</option>
            </select>
          </div>
        </div>

        {!isDemandMode && (
          <PropertyMediaUpload
            images={images}
            onChangeImages={setImages}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            hasVirtualTour={hasVirtualTour}
            onChangeHasVirtualTour={setHasVirtualTour}
            virtualTourData={virtualTourData}
            onChangeVirtualTourData={setVirtualTourData}
          />
        )}

        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">
            {isDemandMode ? "توضیحات تکمیلی و شرایط مورد نیاز شما" : "توضیحات جامع درباره ملک"}
          </label>
          <textarea
            rows={4}
            placeholder={
              isBuyer
                ? "نکات مهم مانند طبقه دلخواه، نورگیر بودن، سن بنا، دسترسی‌ها، زمان تحویل و شرایط ویژه معامله..."
                : "نکات مهم مانند نوع سند، نورگیر بودن، متریال ساخت، دسترسی‌ها و شرایط ویژه معامله..."
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 placeholder-slate-500"
          />
        </div>
      </div>
      </>
      )}

      {/* Final Step: Contact Preferences & Call/Chat Availability Schedule */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
              <span>تنظیمات نحوه ارتباط و ساعات پاسخگویی</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              انتخاب کنید کاربران عضو سایت از چه روشی و در چه ساعاتی بتوانند با شما تماس بگیرند یا چت کنند.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-300 self-start sm:self-center shrink-0">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>فقط برای اعضای احرازشده سایت</span>
          </span>
        </div>

        {/* 3 Contact Mode Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: "both" as ContactPreference,
              title: "تماس تلفنی و چت آنلاین",
              desc: "هر دو راه ارتباطی (با رعایت ساعات انتخابی شما) فعال است",
              icon: MessageSquare
            },
            {
              id: "phone_only" as ContactPreference,
              title: "فقط تماس تلفنی",
              desc: "چت بسته می‌شود و شماره تماس فقط در ساعات مجاز نمایش داده می‌شود",
              icon: Phone
            },
            {
              id: "chat_only" as ContactPreference,
              title: "فقط چت آنلاین",
              desc: "شماره تلفن شما کاملاً مخفی می‌ماند و ارتباط فقط در چت انجام می‌شود",
              icon: MessageSquare
            }
          ].map((opt) => {
            const Icon = opt.icon;
            const active = contactPreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setContactPreference(opt.id)}
                className={`p-4 rounded-2xl border text-right transition-all cursor-pointer space-y-1.5 ${
                  active
                    ? "bg-amber-500/15 border-amber-500/60 shadow-lg shadow-amber-500/10 ring-1 ring-amber-400/40"
                    : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {active && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black">
                      انتخاب‌شده
                    </span>
                  )}
                </div>
                <div className={`text-xs sm:text-sm font-black ${active ? "text-amber-300" : "text-white"}`}>
                  {opt.title}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Hours Configuration Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Phone Call Hours (when phone is enabled) */}
          {(contactPreference === "both" || contactPreference === "phone_only") && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-white">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>ساعات پاسخگویی تماس تلفنی</span>
                </div>
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setCallHoursAllDay(true)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      callHoursAllDay
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ۲۴ ساعته
                  </button>
                  <button
                    type="button"
                    onClick={() => setCallHoursAllDay(false)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      !callHoursAllDay
                        ? "bg-amber-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ساعات مشخص
                  </button>
                </div>
              </div>

              {!callHoursAllDay ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">از ساعت</label>
                    <select
                      value={callStartHour}
                      onChange={(e) => setCallStartHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">تا ساعت</label>
                    <select
                      value={callEndHour}
                      onChange={(e) => setCallEndHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-emerald-300/90 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>شماره تماس شما در تمام ساعات شبانه‌روز برای اعضای سایت قابل نمایش است.</span>
                </p>
              )}

              {!callHoursAllDay && (
                <p className="text-[11px] text-amber-300/90 leading-relaxed">
                  شماره تلفن شما <strong>فقط در همین ساعات</strong> نمایش داده می‌شود و در سایر ساعات مخفی خواهد بود.
                </p>
              )}
            </div>
          )}

          {/* Chat Hours (when chat is enabled) */}
          {(contactPreference === "both" || contactPreference === "chat_only") && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-white">
                  <MessageSquare className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>ساعات دریافت پیام و پاسخگویی چت</span>
                </div>
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setChatHoursAllDay(true)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      chatHoursAllDay
                        ? "bg-sky-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ۲۴ ساعته
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatHoursAllDay(false)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      !chatHoursAllDay
                        ? "bg-amber-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ساعات مشخص
                  </button>
                </div>
              </div>

              {!chatHoursAllDay ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">از ساعت</label>
                    <select
                      value={chatStartHour}
                      onChange={(e) => setChatStartHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">تا ساعت</label>
                    <select
                      value={chatEndHour}
                      onChange={(e) => setChatEndHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-sky-300/90 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>کاربران عضو سایت در تمام ساعات می‌توانند در چت به شما پیام بدهند.</span>
                </p>
              )}

              {!chatHoursAllDay && (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  ارسال پیام چت برای متقاضیان فقط در این بازه ساعتی باز خواهد بود و ساعات پاسخگویی به آن‌ها نمایش داده می‌شود.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Submit Action */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {errorMsg && (
          <button
            type="button"
            onClick={scrollToErrorBanner}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold transition-all cursor-pointer"
            title="مشاهده دلیل خطا در بالای فرم"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>خطا در ثبت — مشاهده دلیل</span>
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="py-3.5 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs sm:text-sm border border-slate-700 transition-all"
          >
            انصراف
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`flex items-center gap-2 py-3.5 px-8 rounded-2xl font-black text-sm shadow-xl transition-all hover:scale-[1.02] disabled:opacity-50 ${
            isBuyer
              ? "bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white shadow-violet-500/25 border border-violet-400/30"
              : "bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 shadow-amber-500/20"
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>
            {submitting
              ? isEditing
                ? "در حال ذخیره تغییرات..."
                : "در حال ثبت..."
              : isEditing
              ? "ذخیره تغییرات فایل ملکی"
              : isBuyer
              ? "ثبت درخواست"
              : "ثبت نهایی و انتشار ملک در یه خونه"}
          </span>
        </button>
      </div>
    </form>
  );
}
