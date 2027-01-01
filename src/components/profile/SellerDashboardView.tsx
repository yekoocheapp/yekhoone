"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import PropertyMediaUpload from "@/components/PropertyMediaUpload";
import PersianPriceInput from "@/components/PersianPriceInput";
import PropertyAddressMapSection from "@/components/PropertyAddressMapSection";
import { TEHRAN_DISTRICT_CENTERS } from "@/components/LocationMapPicker";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import MessengerAlertsPanel from "@/components/MessengerAlertsPanel";
import UserReportsAndAppealsPanel from "@/components/profile/UserReportsAndAppealsPanel";
import ProfileNeshasstPanel from "@/components/profile/ProfileNeshasstPanel";
import DashboardSidebarShell, { type DashboardNavGroup } from "@/components/profile/DashboardSidebarShell";
import AccountManagementSections from "@/components/profile/AccountManagementSections";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useModules } from "@/context/ModulesContext";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import { UndoDeleteToast, type PendingUndoItem } from "@/components/UndoDeleteToast";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import PropertySoldToggleButton from "@/components/profile/PropertySoldToggleButton";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import {
  Building2,
  Bookmark,
  BarChart3,
  MessageSquare,
  Radio,
  Home,
  ShieldCheck,
  CheckCircle2,
  Save,
  Plus,
  Sparkles,
  Calendar,
  RefreshCw,
  Inbox,
  Check,
  X,
  Hammer,
  Search,
  Filter,
  Trash2,
  Edit3,
  ExternalLink,
  ArrowUpCircle,
  AlertTriangle,
  Clock,
  MapPin,
  Settings,
  Share2,
  Video,
  LifeBuoy
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";

interface BarterTermsItem {
  id?: number;
  targetAsset: string;
  targetAssetLabel: string;
  cashDeltaTomans?: string | null;
  isDirectSwap: boolean;
  notes?: string | null;
}

interface PartnershipTermsItem {
  id?: number;
  ownerSharePercent: number;
  builderSharePercent: number;
  belaAvazTomans?: string | null;
  projectDurationMonths?: number | null;
  permitStatus?: string | null;
  builderReputationNotes?: string | null;
}

interface SellerProperty {
  id: number;
  title: string;
  address: string;
  district: string;
  createdAt?: string;
  type?: string;
  propertyType?: string;
  moderationStatus?: string;
  meters: number;
  bedrooms: number;
  floor?: number;
  totalFloors?: number;
  deposit?: string | null;
  rent?: string | null;
  totalPrice?: string | null;
  pricePerMeter?: string | null;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  hasBalcony?: boolean;
  description?: string;
  images?: string | string[];
  videoUrl?: string | null;
  videoTourUrl?: string | null;
  hasVirtualTour?: boolean;
  virtualTourData?: string | Record<string, unknown> | null;
  tags?: string | string[];
  isBarter?: boolean;
  isPartnership?: boolean;
  lastAlgorithmicBump?: string | null;
  nextAlgorithmicBump?: string | null;
  barterTerms?: BarterTermsItem | null;
  partnershipTerms?: PartnershipTermsItem | null;
}

interface InboundProposal {
  id: string;
  type: string;
  propertyTitle: string;
  senderName: string;
  senderPhone: string;
  offeredAssetTitle: string;
  offeredAssetValuation: string;
  cashDelta: string;
  date: string;
}

interface NeshasstSessionItem {
  id: string;
  title?: string;
  status: string;
  scheduledDate: string;
  scheduledTime: string;
  propertyAddress?: string;
  hostAgentName?: string;
  hostAgencyName?: string;
  buyerName?: string;
  buyerPhone?: string;
  sellerName?: string;
  sellerPhone?: string;
  contractDraft?: string;
}

interface BuilderProject {
  id: string;
  title: string;
  district: string;
  unitsCount: number;
  year: string;
  style: string;
  image?: string;
}



const PROPERTY_TYPE_OPTIONS = [
  "آپارتمان",
  "ویلایی / باغ‌ویلا",
  "زمین مسکونی",
  "کلنگی تجمیعی",
  "مستغلات",
  "دفتر کار اداری",
  "مغازه و تجاری"
];

export type SellerTab = "properties" | "chat" | "alerts" | "analytics" | "favorites" | "proposals" | "neshasst" | "resume" | "settings" | "support";

interface SellerDashboardViewProps {
  initialTab?: SellerTab;
  standaloneMode?: boolean;
  onOpenSettings?: () => void;
}

export default function SellerDashboardView({
  initialTab = "properties",
  standaloneMode = false,
  onOpenSettings
}: SellerDashboardViewProps = {}) {
  const { buyerProfile, baseUser, activeCity } = useUser();
  const { confirm } = useDialog();
  const { isModuleEnabled } = useModules();
  const neshasstEnabled = isModuleEnabled("neshasst");
  const liveChatEnabled = isModuleEnabled("liveChat");
  const favoritesEnabled = isModuleEnabled("favorites");
  const botsEnabled = isModuleEnabled("messengerBots");
  const [activeTab, setActiveTab] = useState<SellerTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState<SellerTab>(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }
  const effectiveTab: SellerTab =
    (activeTab === "neshasst" && !neshasstEnabled) ||
    (activeTab === "chat" && !liveChatEnabled) ||
    (activeTab === "favorites" && !favoritesEnabled) ||
    (activeTab === "alerts" && !botsEnabled)
      ? "properties"
      : activeTab;
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Seller Profile State
  const [sellerType, setSellerType] = useState<"owner" | "builder">("owner");
  const [companyName, setCompanyName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [nationalIdVerified, setNationalIdVerified] = useState(false);
  const [deedVerified, setDeedVerified] = useState(false);
  const [isBarterAccepted, setIsBarterAccepted] = useState(false);
  const [barterTargetDescription, setBarterTargetDescription] = useState("");

  // Data
  const [ownedProperties, setOwnedProperties] = useState<SellerProperty[]>([]);
  const [inboundProposals, setInboundProposals] = useState<InboundProposal[]>([]);
  const [neshasstSessions, setNeshasstSessions] = useState<NeshasstSessionItem[]>([]);
  const [builderProjects, setBuilderProjects] = useState<BuilderProject[]>([]);

  // Project Modal for Builder
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newProjectDistrict, setNewProjectDistrict] = useState("سعادت‌آباد");
  const [newProjectUnits, setNewProjectUnits] = useState("۱۰");
  const [newProjectYear, setNewProjectYear] = useState("۱۴۰۲");
  const [newProjectStyle, setNewProjectStyle] = useState("مدرن مینیمال");

  // Inbound Action Toast
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Property Filtering and Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDealType, setFilterDealType] = useState<string>("all");

  // Property Actions State
  const [deletingPropertyId, setDeletingPropertyId] = useState<number | null>(null);
  const [pendingUndoDelete, setPendingUndoDelete] = useState<PendingUndoItem | null>(null);
  const [shareProperty, setShareProperty] = useState<ShareableProperty | null>(null);

  // Create & Edit Listing Modal State
  const [isCreateOrEditOpen, setIsCreateOrEditOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<SellerProperty | null>(null);

  // Listing Form State (Modal)
  const [formDealType, setFormDealType] = useState<"sale" | "rent" | "barter" | "partnership">("sale");
  const [formPropertyType, setFormPropertyType] = useState<string>("آپارتمان");
  const [formTitle, setFormTitle] = useState("");
  const [formDistrict, setFormDistrict] = useState("سعادت‌آباد");
  const [formAddress, setFormAddress] = useState("");
  const [formLocationVisibility, setFormLocationVisibility] = useState<"hidden" | "approximate" | "exact">("hidden");
  const [formCoords, setFormCoords] = useState<{ lat: number; lng: number }>(
    TEHRAN_DISTRICT_CENTERS["سعادت‌آباد"] || { lat: 35.7825, lng: 51.375 }
  );
  const [formLocationRadiusMeters, setFormLocationRadiusMeters] = useState<number>(250);
  const [formMeters, setFormMeters] = useState("");
  const [formBedrooms, setFormBedrooms] = useState("2");
  const [formFloor, setFormFloor] = useState("1");
  const [formTotalFloors, setFormTotalFloors] = useState("5");
  const [formTotalPrice, setFormTotalPrice] = useState("");
  const [formDeposit, setFormDeposit] = useState("");
  const [formRent, setFormRent] = useState("");
  const [formPriceError, setFormPriceError] = useState<string | null>(null);
  const [formHasParking, setFormHasParking] = useState(true);
  const [formHasElevator, setFormHasElevator] = useState(true);
  const [formHasStorage, setFormHasStorage] = useState(true);
  const [formHasBalcony, setFormHasBalcony] = useState(false);
  const [formDescription, setFormDescription] = useState("");
  const [formImages, setFormImages] = useState<string[]>([]);
  const [formVideoUrl, setFormVideoUrl] = useState<string>("");
  const [formHasVirtualTour, setFormHasVirtualTour] = useState<boolean>(false);
  const [formVirtualTourData, setFormVirtualTourData] = useState<string | null>(null);

  // Barter Terms Form State
  const [formBarterTargetAsset, setFormBarterTargetAsset] = useState("apartment");
  const [formBarterTargetLabel, setFormBarterTargetLabel] = useState("");
  const [formBarterCashDelta, setFormBarterCashDelta] = useState("");
  const [formBarterDirectSwap, setFormBarterDirectSwap] = useState(false);
  const [formBarterNotes, setFormBarterNotes] = useState("");

  // Partnership Terms Form State
  const [formOwnerShare, setFormOwnerShare] = useState("60");
  const [formBuilderShare, setFormBuilderShare] = useState("40");
  const [formBelaAvaz, setFormBelaAvaz] = useState("");
  const [formProjectDuration, setFormProjectDuration] = useState("24");
  const [formPermitStatus, setFormPermitStatus] = useState("دستور نقشه اخذ شده");
  const [formBuilderNotes, setFormBuilderNotes] = useState("");

  const [formSubmitting, setFormSubmitting] = useState(false);

  // Prevent background scroll when modal is open
  useEffect(() => {
    if (isCreateOrEditOpen) {
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [isCreateOrEditOpen]);

  const handleOpenCreateModal = () => {
    setEditingProperty(null);
    setFormDealType("sale");
    setFormPropertyType("آپارتمان");
    setFormTitle("");
    setFormDistrict("سعادت‌آباد");
    setFormAddress("");
    setFormLocationVisibility("hidden");
    setFormCoords(TEHRAN_DISTRICT_CENTERS["سعادت‌آباد"] || { lat: 35.7825, lng: 51.375 });
    setFormLocationRadiusMeters(250);
    setFormMeters("");
    setFormBedrooms("2");
    setFormFloor("1");
    setFormTotalFloors("5");
    setFormTotalPrice("");
    setFormDeposit("");
    setFormRent("");
    setFormPriceError(null);
    setFormHasParking(true);
    setFormHasElevator(true);
    setFormHasStorage(true);
    setFormHasBalcony(false);
    setFormDescription("");
    setFormImages([]);
    setFormVideoUrl("");
    setFormHasVirtualTour(false);
    setFormVirtualTourData(null);
    setFormBarterTargetAsset("apartment");
    setFormBarterTargetLabel("");
    setFormBarterCashDelta("");
    setFormBarterDirectSwap(false);
    setFormBarterNotes("");
    setFormOwnerShare("60");
    setFormBuilderShare("40");
    setFormBelaAvaz("");
    setFormProjectDuration("24");
    setFormPermitStatus("دستور نقشه اخذ شده");
    setFormBuilderNotes("");
    setErrorMessage(null);
    setIsCreateOrEditOpen(true);
  };

  const handleOpenEditModal = (prop: SellerProperty) => {
    setEditingProperty(prop);
    const dType = prop.type === "rent" ? "rent" : prop.isBarter || prop.type === "barter" ? "barter" : prop.isPartnership || prop.type === "partnership" ? "partnership" : "sale";
    setFormDealType(dType);
    setFormPropertyType(prop.propertyType || "آپارتمان");
    setFormTitle(prop.title || "");
    setFormDistrict(prop.district || "سعادت‌آباد");
    setFormAddress(prop.address || "");
    const propAny = prop as unknown as Record<string, unknown>;
    const existingVis =
      propAny.locationVisibility === "exact" || propAny.locationVisibility === "approximate"
        ? (propAny.locationVisibility as "exact" | "approximate")
        : "hidden";
    setFormLocationVisibility(existingVis);
    const existingLat = Number(propAny.lat);
    const existingLng = Number(propAny.lng);
    if (Number.isFinite(existingLat) && Number.isFinite(existingLng) && existingLat !== 0 && existingLng !== 0) {
      setFormCoords({ lat: existingLat, lng: existingLng });
    } else {
      setFormCoords(TEHRAN_DISTRICT_CENTERS[prop.district || "سعادت‌آباد"] || { lat: 35.7825, lng: 51.375 });
    }
    setFormLocationRadiusMeters(Number(propAny.locationRadiusMeters) || 250);
    setFormMeters(prop.meters ? String(prop.meters) : "");
    setFormBedrooms(prop.bedrooms !== undefined ? String(prop.bedrooms) : "2");
    setFormFloor(prop.floor !== undefined ? String(prop.floor) : "1");
    setFormTotalFloors(prop.totalFloors !== undefined ? String(prop.totalFloors) : "5");
    setFormTotalPrice(prop.totalPrice || "");
    setFormDeposit(prop.deposit || "");
    setFormRent(prop.rent || "");
    setFormHasParking(Boolean(prop.hasParking));
    setFormHasElevator(Boolean(prop.hasElevator));
    setFormHasStorage(Boolean(prop.hasStorage));
    setFormHasBalcony(Boolean(prop.hasBalcony));
    setFormDescription(prop.description || "");

    let initialImgs: string[] = [];
    if (prop.images) {
      try {
        const parsed = typeof prop.images === "string" ? JSON.parse(prop.images) : prop.images;
        if (Array.isArray(parsed)) {
          initialImgs = parsed;
        } else if (typeof parsed === "string") {
          initialImgs = [parsed];
        }
      } catch {}
    }
    setFormImages(initialImgs);
    setFormVideoUrl(prop.videoUrl || prop.videoTourUrl || "");
    setFormHasVirtualTour(Boolean(prop.hasVirtualTour));
    setFormVirtualTourData(
      prop.virtualTourData
        ? (typeof prop.virtualTourData === "string" ? prop.virtualTourData : JSON.stringify(prop.virtualTourData))
        : null
    );

    if (prop.barterTerms) {
      setFormBarterTargetAsset(prop.barterTerms.targetAsset || "apartment");
      setFormBarterTargetLabel(prop.barterTerms.targetAssetLabel || "");
      setFormBarterCashDelta(prop.barterTerms.cashDeltaTomans || "");
      setFormBarterDirectSwap(Boolean(prop.barterTerms.isDirectSwap));
      setFormBarterNotes(prop.barterTerms.notes || "");
    } else {
      setFormBarterTargetAsset("apartment");
      setFormBarterTargetLabel("");
      setFormBarterCashDelta("");
      setFormBarterDirectSwap(false);
      setFormBarterNotes("");
    }

    if (prop.partnershipTerms) {
      setFormOwnerShare(String(prop.partnershipTerms.ownerSharePercent || 60));
      setFormBuilderShare(String(prop.partnershipTerms.builderSharePercent || 40));
      setFormBelaAvaz(prop.partnershipTerms.belaAvazTomans || "");
      setFormProjectDuration(String(prop.partnershipTerms.projectDurationMonths || 24));
      setFormPermitStatus(prop.partnershipTerms.permitStatus || "دستور نقشه اخذ شده");
      setFormBuilderNotes(prop.partnershipTerms.builderReputationNotes || "");
    } else {
      setFormOwnerShare("60");
      setFormBuilderShare("40");
      setFormBelaAvaz("");
      setFormProjectDuration("24");
      setFormPermitStatus("دستور نقشه اخذ شده");
      setFormBuilderNotes("");
    }

    setErrorMessage(null);
    setIsCreateOrEditOpen(true);
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSubmitting(true);
    setErrorMessage(null);

    const trimmedTitle = formTitle.trim();
    const trimmedDistrict = formDistrict.trim();
    const parsedMeters = Number(formMeters);

    if (!trimmedTitle || trimmedTitle.length < 3) {
      setErrorMessage("عنوان فایل ملکی باید حداقل شامل ۳ کاراکتر باشد.");
      setFormSubmitting(false);
      return;
    }
    if (!trimmedDistrict) {
      setErrorMessage("انتخاب منطقه برای ثبت ملک الزامی است.");
      setFormSubmitting(false);
      return;
    }
    if (!formAddress.trim() && formLocationVisibility === "hidden") {
      setErrorMessage("لطفاً آدرس نوشتاری ملک را وارد کنید یا موقعیت (دقیق / محدوده تقریبی) را روی نقشه مشخص نمایید.");
      setFormSubmitting(false);
      return;
    }
    if (isNaN(parsedMeters) || parsedMeters <= 0) {
      setErrorMessage("متراژ وارد شده باید یک عدد مثبت معتبر باشد.");
      setFormSubmitting(false);
      return;
    }

    setFormPriceError(null);
    if (formDealType === "rent") {
      if (!formDeposit.trim() && !formRent.trim()) {
        setFormPriceError("وارد کردن حداقل یکی از موارد ودیعه یا اجاره الزامی است");
        setErrorMessage("لطفاً شرایط مالی و مبلغ ودیعه یا اجاره را مشخص فرمایید (یا ثبت به عنوان توافقی).");
        setFormSubmitting(false);
        return;
      }
    } else {
      if (!formTotalPrice.trim()) {
        setFormPriceError("وارد کردن مبلغ قیمت کل الزامی است");
        setErrorMessage("لطفاً مبلغ قیمت کل اعلامی را مشخص فرمایید (یا ثبت به عنوان توافقی).");
        setFormSubmitting(false);
        return;
      }
    }

    const isBarter = formDealType === "barter";
    const isPartnership = formDealType === "partnership";

    const resolvedAddress =
      formAddress.trim() ||
      (formLocationVisibility === "exact"
        ? `تهران، ${trimmedDistrict}`
        : `محدوده تقریبی ${trimmedDistrict} (شعاع ${formLocationRadiusMeters.toLocaleString("fa-IR")} متر)`);

    const payload: Record<string, unknown> = {
      title: trimmedTitle,
      district: trimmedDistrict,
      address: resolvedAddress,
      lat: formCoords.lat,
      lng: formCoords.lng,
      locationVisibility: formLocationVisibility,
      locationRadiusMeters: formLocationRadiusMeters,
      type: formDealType,
      propertyType: formPropertyType,
      meters: parsedMeters,
      bedrooms: Number(formBedrooms) || 0,
      floor: Number(formFloor) || 0,
      totalFloors: Number(formTotalFloors) || 1,
      hasParking: formHasParking,
      hasElevator: formHasElevator,
      hasStorage: formHasStorage,
      hasBalcony: formHasBalcony,
      description: formDescription.trim() || `ملک ${formPropertyType} واقع در محله ${trimmedDistrict}`,
      images: formImages,
      videoUrl: formVideoUrl.trim() || null,
      videoTourUrl: formVideoUrl.trim() || null,
      hasVirtualTour: formHasVirtualTour,
      virtualTourData: formVirtualTourData
    };

    if (formDealType === "rent") {
      payload.deposit = formDeposit.trim() || "توافقی";
      payload.rent = formRent.trim() || "توافقی";
      payload.totalPrice = null;
    } else {
      payload.totalPrice = formTotalPrice.trim() || "توافقی";
      payload.deposit = null;
      payload.rent = null;
    }

    if (isBarter) {
      payload.barterTerms = {
        targetAsset: formBarterTargetAsset,
        targetAssetLabel: formBarterTargetLabel.trim() || "تهاتر با ملک در تهران",
        cashDeltaTomans: formBarterCashDelta.trim() || null,
        isDirectSwap: formBarterDirectSwap,
        notes: formBarterNotes.trim() || null
      };
    }

    if (isPartnership) {
      payload.partnershipTerms = {
        ownerSharePercent: Number(formOwnerShare) || 60,
        builderSharePercent: Number(formBuilderShare) || 40,
        belaAvazTomans: formBelaAvaz.trim() || null,
        projectDurationMonths: Number(formProjectDuration) || 24,
        permitStatus: formPermitStatus.trim() || "دستور نقشه اخذ شده",
        builderReputationNotes: formBuilderNotes.trim() || null
      };
    }

    try {
      if (editingProperty) {
        const res = await fetch(`/api/properties/${editingProperty.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در ویرایش فایل ملکی");

        setOwnedProperties(prev =>
          prev.map(p => (p.id === editingProperty.id ? { ...p, ...data.property } : p))
        );
        setActionToast(`مشخصات فایل ملکی «${trimmedTitle}» با موفقیت به‌روزرسانی شد.`);
      } else {
        const res = await fetch("/api/properties", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در ثبت فایل ملکی");

        if (data.property) {
          setOwnedProperties(prev => [data.property, ...prev]);
        }
        setActionToast(`فایل ملکی جدید «${trimmedTitle}» با موفقیت در سامانه یه خونه ثبت شد.`);
      }

      setIsCreateOrEditOpen(false);
      setEditingProperty(null);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطایی در برقراری ارتباط با سرور رخ داد.");
    } finally {
      setFormSubmitting(false);
      setTimeout(() => setActionToast(null), 5000);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadSellerData() {
      try {
        setLoading(true);
        const res = await fetch("/api/profile/seller");
        if (!res.ok) throw new Error("Failed to load seller profile");
        const data = await res.json();
        if (isMounted && data.success) {
          if (data.sellerProfile) {
            const sp = data.sellerProfile;
            if (sp.sellerType === "builder" || sp.sellerType === "owner") {
              setSellerType(sp.sellerType);
            }
            if (sp.companyName) setCompanyName(sp.companyName);
            if (sp.nationalId) setNationalId(sp.nationalId);
            if (sp.nationalIdVerified !== undefined) setNationalIdVerified(sp.nationalIdVerified);
            if (sp.deedVerified !== undefined) setDeedVerified(sp.deedVerified);
            if (sp.isBarterAccepted !== undefined) setIsBarterAccepted(sp.isBarterAccepted);
            if (sp.barterTargetDescription) setBarterTargetDescription(sp.barterTargetDescription);
            if (sp.builderResumeJson) {
              try {
                const parsed = JSON.parse(sp.builderResumeJson);
                if (Array.isArray(parsed)) setBuilderProjects(parsed);
              } catch {}
            }
          }
          if (data.ownedProperties) setOwnedProperties(data.ownedProperties);
          if (data.inboundProposals) setInboundProposals(data.inboundProposals);
          if (data.neshasstSessions) setNeshasstSessions(data.neshasstSessions);
        }
      } catch (err: unknown) {
        console.error("Seller load error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadSellerData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Save Settings & Sub-persona
  const handleSaveProfile = async (newType?: "owner" | "builder") => {
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);
    const targetType = newType || sellerType;
    try {
      const res = await fetch("/api/profile/seller", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerType: targetType,
          companyName,
          nationalId,
          isBarterAccepted,
          barterTargetDescription,
          builderResumeJson: builderProjects
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره‌سازی");
      if (newType) setSellerType(newType);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در برقراری ارتباط");
    } finally {
      setSaving(false);
    }
  };

  // Add Builder Project
  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectTitle.trim()) return;

    const newProject = {
      id: `proj-${Date.now()}`,
      title: newProjectTitle.trim(),
      district: newProjectDistrict.trim(),
      unitsCount: Number(newProjectUnits) || 1,
      year: newProjectYear.trim(),
      style: newProjectStyle.trim(),
      image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80"
    };

    const updated = [newProject, ...builderProjects];
    setBuilderProjects(updated);
    setIsAddingProject(false);
    setNewProjectTitle("");

    fetch("/api/profile/seller", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderResumeJson: updated })
    }).catch(() => {});
  };

  // Delete Builder Project
  const handleDeleteProject = async (projId: string) => {
    const target = builderProjects.find(p => p.id === projId);
    const ok = await confirm({
      title: "حذف نمونه‌کار ساختمانی",
      message: target
        ? `آیا از حذف پروژه «${target.title}» از رزومه ساخت خود اطمینان دارید؟`
        : "آیا از حذف این پروژه از رزومه ساخت خود اطمینان دارید؟",
      confirmLabel: "بله، حذف شود",
      cancelLabel: "انصراف",
      tone: "danger",
    });
    if (!ok) return;
    const updated = builderProjects.filter(p => p.id !== projId);
    setBuilderProjects(updated);
    fetch("/api/profile/seller", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ builderResumeJson: updated })
    }).catch(() => {});
    setActionToast("پروژه ساختمانی با موفقیت از ویترین رزومه حذف شد.");
    setTimeout(() => setActionToast(null), 4000);
  };

  // Accept/Decline Inbound Proposal
  const handleProposalAction = (id: string, action: "accept" | "decline") => {
    if (action === "accept") {
      setActionToast("پیشنهاد مورد نظر تأیید شد و جهت هماهنگی جلسه نشست به سرپرست دپارتمان ارجاع گردید.");
    } else {
      setActionToast("پیشنهاد مورد نظر رد شد.");
    }
    setInboundProposals(prev => prev.filter(p => p.id !== id));
    setTimeout(() => setActionToast(null), 5000);
  };

  // Delete Property Action with branded confirm + 5-second Undo countdown
  const handleRequestDeleteProperty = async (prop: SellerProperty) => {
    const ok = await confirm({
      title: "حذف قطعی فایل ملکی",
      message: `آیا از حذف فایل ملکی «${prop.title}» اطمینان دارید؟\nدر صورت وجود جلسات قرارداد رسمی فعال متصل به این ملک، سامانه به دلایل حقوقی مانع از حذف خواهد شد.`,
      confirmLabel: "تأیید و حذف فایل",
      cancelLabel: "انصراف",
      tone: "danger",
    });
    if (!ok) return;
    handleDeleteProperty(prop.id);
  };

  const handleDeleteProperty = (propId: number) => {
    const target = ownedProperties.find((p) => p.id === propId);
    if (!target) return;
    setErrorMessage(null);
    setOwnedProperties((prev) => prev.filter((p) => p.id !== propId));

    setPendingUndoDelete({
      id: `seller-prop-${propId}-${Date.now()}`,
      label: `حذف فایل «${target.title}»`,
      sublabel: "تا ۵ ثانیه فرصت بازگشت دارید...",
      durationMs: 5000,
      onUndo: () => {
        setOwnedProperties((prev) =>
          prev.some((p) => p.id === target.id) ? prev : [target, ...prev]
        );
        setActionToast("حذف فایل ملکی لغو شد و به فهرست بازگشت.");
        setTimeout(() => setActionToast(null), 3500);
      },
      onCommit: async () => {
        setDeletingPropertyId(propId);
        try {
          const res = await fetch(`/api/properties/${propId}`, { method: "DELETE" });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "خطا در حذف فایل ملکی");
          setActionToast("فایل ملکی با موفقیت از پایگاه‌داده سامانه حذف گردید.");
        } catch (err: unknown) {
          setOwnedProperties((prev) =>
            prev.some((p) => p.id === target.id) ? prev : [target, ...prev]
          );
          setErrorMessage(err instanceof Error ? err.message : "خطا در حذف ملک");
        } finally {
          setDeletingPropertyId(null);
          setTimeout(() => setActionToast(null), 5000);
        }
      }
    });
  };

  // Authentic Metrics Calculation (Zero fabricated multipliers)
  const saleAndRentCount = ownedProperties.filter(
    p => p.type === "sale" || p.type === "rent" || (!p.isBarter && !p.isPartnership)
  ).length;

  const barterAndPartnershipCount = ownedProperties.filter(
    p => p.isBarter || p.isPartnership || p.type === "barter" || p.type === "partnership"
  ).length;

  // Filtered Properties for Display
  const filteredProperties = ownedProperties.filter(prop => {
    if (filterDealType === "sale" && prop.type !== "sale") return false;
    if (filterDealType === "rent" && prop.type !== "rent") return false;
    if (filterDealType === "barter" && !prop.isBarter && prop.type !== "barter") return false;
    if (filterDealType === "partnership" && !prop.isPartnership && prop.type !== "partnership") return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const titleMatch = (prop.title || "").toLowerCase().includes(q);
      const districtMatch = (prop.district || "").toLowerCase().includes(q);
      const addressMatch = (prop.address || "").toLowerCase().includes(q);
      return titleMatch || districtMatch || addressMatch;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {actionToast && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center gap-3 text-xs sm:text-sm animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 flex items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center gap-3 text-xs sm:text-sm animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>مشخصات مالک شخصی با موفقیت ذخیره شد.</span>
        </div>
      )}

      {/* Left-Side Sidebar Navigation + Main Canvas */}
      <DashboardSidebarShell
        groups={(
          [
            {
              id: "workspace",
              title: "میز کار مالک",
              items: [
                { id: "properties", label: "پیشخوان و خلاصه", icon: Sparkles },
                ...(favoritesEnabled
                  ? [
                      {
                        id: "favorites",
                        label: "نشان‌شده‌ها",
                        icon: Bookmark,
                        badge: buyerProfile.favoritePropertyIds.length,
                        iconClassName: "text-amber-400",
                      },
                    ]
                  : []),
                { id: "analytics", label: "آمار بازدید", icon: BarChart3 },
              ],
            },
            {
              id: "comms",
              title: "ارتباطات و نشست",
              items: [
                ...(liveChatEnabled ? [{ id: "chat", label: "گفتگوها و چت", icon: MessageSquare }] : []),
                ...(neshasstEnabled
                  ? [
                      {
                        id: "neshasst",
                        label: "اتاق نشست",
                        icon: Video,
                        iconClassName: "text-amber-400",
                      },
                    ]
                  : []),
                ...(botsEnabled
                  ? [
                      {
                        id: "alerts",
                        label: "ربات‌های پیام‌رسان",
                        icon: Radio,
                        iconClassName: "text-[#38bdf8]",
                      },
                    ]
                  : []),
              ],
            },
            {
              id: "account",
              title: "حساب کاربری و پشتیبانی",
              items: [
                { id: "settings", label: "تنظیمات و هویت", icon: Settings },
                {
                  id: "support",
                  label: "پشتیبانی و رسیدگی به شکایات",
                  icon: LifeBuoy,
                  iconClassName: "text-[#38bdf8]",
                },
              ],
            },
          ] as DashboardNavGroup[]
        )}
        activeId={effectiveTab}
        onSelect={(id) => setActiveTab(id as SellerTab)}
        accent="amber"
        hideSidebar={standaloneMode}
      >

      {/* TAB: Chat Inbox */}
      {effectiveTab === "chat" && liveChatEnabled && <ChatInboxPanel />}

      {/* TAB: Messenger Bots & Alerts */}
      {activeTab === "alerts" && <MessengerAlertsPanel />}

      {/* TAB: Views Analytics */}
      {activeTab === "analytics" && <ViewsAnalyticsPanel />}

      {/* TAB: Bookmarked Properties */}
      {activeTab === "favorites" && <BookmarkedPropertiesPanel />}

      {/* TAB: Support & Appeals */}
      {activeTab === "support" && <UserReportsAndAppealsPanel />}

      {/* TAB 1: Overview & Owned Properties */}
      {activeTab === "properties" && (
        <div className="space-y-6 animate-fadeIn">
          {/* KPI Counters Grid (matching Buyer & Agent 4-card layout) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {/* KPI 1: Inbound Proposals */}
            <button
              type="button"
              onClick={() => setActiveTab("proposals")}
              className="w-full text-right p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">صندوق پیشنهادات</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Inbox className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatPersianNumber(inboundProposals.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">پیشنهادات خرید، رهن و تهاتر</span>
            </button>

            {/* KPI 2: Neshasst Sessions */}
            {neshasstEnabled && (
              <button
                type="button"
                onClick={() => setActiveTab("neshasst")}
                className="w-full text-right p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-400">جلسات نشست و قرارداد</span>
                  <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Calendar className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {formatPersianNumber(neshasstSessions.length)}
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">نشست‌های هماهنگ‌شده با دفاتر</span>
              </button>
            )}

            {/* KPI 3: Builder Resume OR Properties Breakdown */}
            {sellerType === "builder" ? (
              <button
                type="button"
                onClick={() => setActiveTab("resume")}
                className="w-full text-right p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-blue-500/40 cursor-pointer transition-all group block"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-400">رزومه و پروژه‌های سازنده</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Hammer className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {formatPersianNumber(builderProjects.length)}
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">پروژه‌های اجراشده و در حال ساخت</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("proposals")}
                className="w-full text-right p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-blue-500/40 cursor-pointer transition-all group block"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-400">تهاتر و مشارکت</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Building2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white">
                  {formatPersianNumber(barterAndPartnershipCount)}
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  از مجموع {formatPersianNumber(ownedProperties.length)} فایل ثبت‌شده
                </span>
              </button>
            )}

            {/* KPI 4: Verification & Settings */}
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className="w-full text-right p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">تنظیمات و هویت</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              {baseUser?.isVerified ? (
                <div className="text-lg sm:text-xl font-black text-sky-300 py-1 inline-flex items-center gap-1.5">
                  <VerifiedBadge size="xs" />
                  <span>تأییدشده رسمی</span>
                </div>
              ) : (
                <div className="text-lg sm:text-xl font-black text-amber-400 py-1">
                  در انتظار بررسی
                </div>
              )}
              <span className="text-[11px] text-slate-500 mt-1 block">مدارک مالکیت و تنظیمات حساب</span>
            </button>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <span>املاک و فایل‌های فعال شما</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                مدیریت جامع فایل‌های ثبت‌شده و کنترل قیمت‌گذاری در بازار مسکن {activeCity || "ایران"}.
              </p>
            </div>

            <Link
              href="/submit-property?kind=property_listing"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت ملک یا پروژه جدید</span>
            </Link>
          </div>

          {/* Search and Deal Type Filter Controls */}
          {ownedProperties.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="جستجو در املاک با عنوان، محله یا آدرس..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pr-10 pl-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterDealType("all")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    filterDealType === "all"
                      ? "bg-slate-800 text-white border border-slate-700"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  همه ({formatPersianNumber(ownedProperties.length)})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterDealType("sale")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    filterDealType === "sale"
                      ? "bg-emerald-500 text-slate-950 font-black shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  فروش
                </button>
                <button
                  type="button"
                  onClick={() => setFilterDealType("rent")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    filterDealType === "rent"
                      ? "bg-blue-500 text-slate-950 font-black shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  رهن و اجاره
                </button>
                <button
                  type="button"
                  onClick={() => setFilterDealType("barter")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    filterDealType === "barter"
                      ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  تهاتر
                </button>
                <button
                  type="button"
                  onClick={() => setFilterDealType("partnership")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    filterDealType === "partnership"
                      ? "bg-purple-500 text-slate-950 font-black shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  مشارکت در ساخت
                </button>
              </div>
            </div>
          )}

          {ownedProperties.length === 0 ? (
            <div className="text-center p-12 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Building2 className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">هنوز ملکی ثبت نکرده‌اید</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                با ثبت فایل ملکی خود، آگهی شما در سامانه یه خونه منتشر شده و در دسترس هزاران خریدار و متقاضی تهاتر قرار می‌گیرد.
              </p>
              <div className="pt-2">
                <Link
                  href="/submit-property?kind=property_listing"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت اولین ملک یا پروژه</span>
                </Link>
              </div>
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="text-center p-10 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Filter className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">فایلی با فیلترهای انتخابی یافت نشد</h3>
              <p className="text-xs text-slate-400">عبارت جستجو یا نوع معامله را تغییر دهید.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilterDealType("all");
                }}
                className="px-4 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 transition-all"
              >
                پاک کردن فیلترها
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProperties.map(prop => {
                let displayImg = "/property-default-cover.svg";
                if (prop.images) {
                  try {
                    const parsed = typeof prop.images === "string" ? JSON.parse(prop.images) : prop.images;
                    if (Array.isArray(parsed)) {
                      const valid = parsed.find(
                        (img: unknown) => typeof img === "string" && img.trim().length > 0
                      );
                      if (valid) displayImg = valid.trim();
                    } else if (typeof parsed === "string" && parsed.trim().length > 0) {
                      displayImg = parsed.trim();
                    }
                  } catch {
                    if (typeof prop.images === "string" && prop.images.trim().length > 0) {
                      displayImg = prop.images.trim();
                    }
                  }
                }

                return (
                  <div
                    key={prop.id}
                    className="rounded-3xl bg-slate-900/60 border border-slate-800 overflow-hidden flex flex-col justify-between hover:border-emerald-500/40 transition-all group shadow-md"
                  >
                    <div className="relative h-48 w-full bg-slate-950 overflow-hidden">
                      <Image
                        src={displayImg}
                        alt={prop.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 pointer-events-none">
                        <span
                          title={prop.district}
                          className="px-2.5 py-1 rounded-xl bg-slate-950/85 backdrop-blur-md text-[11px] font-bold text-amber-400 border border-slate-800 max-w-full truncate"
                        >
                          {prop.district}
                        </span>
                      </div>

                      <div className="absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center gap-1.5 pointer-events-none">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black">
                          {prop.type === "rent"
                            ? "رهن و اجاره"
                            : prop.type === "barter"
                            ? "تهاتر"
                            : prop.type === "partnership"
                            ? "مشارکت"
                            : "فروش نقدی"}
                        </span>
                        {prop.isBarter && prop.type !== "barter" && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-black">
                            پذیرش تهاتر
                          </span>
                        )}
                        {prop.isPartnership && prop.type !== "partnership" && (
                          <span className="px-2 py-0.5 rounded-lg bg-purple-500 text-white text-[10px] font-black">
                            مشارکت در ساخت
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-emerald-400 transition-colors">
                          {prop.title}
                        </h4>
                        <p className="text-xs text-slate-400 line-clamp-1 mt-1">
                          {prop.address}
                        </p>
                      </div>

                      {/* Property Key Details */}
                      <div className="flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-slate-950 border border-slate-800/80">
                        <span className="text-slate-300 font-medium">
                          {formatPersianNumber(prop.meters)} متر
                          {prop.bedrooms > 0 && ` • ${formatPersianNumber(prop.bedrooms)} خواب`}
                          {prop.floor !== undefined && prop.floor > 0 && ` • ط ${formatPersianNumber(prop.floor)}`}
                        </span>
                        <span className="font-extrabold text-amber-400">
                          {prop.type === "rent" ? (
                            <span className="text-[11px]">
                              {prop.deposit ? `ودیعه ${prop.deposit}` : "ودیعه توافقی"}
                            </span>
                          ) : (
                            prop.totalPrice || "قیمت توافقی"
                          )}
                        </span>
                      </div>

                      {/* Listing Metadata */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{formatRelativePostedTime(prop.createdAt)}</span>
                        </span>
                        <span>شناسه: #{prop.id}</span>
                      </div>

                      {/* Action Buttons Grid */}
                      <div className="pt-2 border-t border-slate-800/80 space-y-2">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/property/${prop.id}`}
                            className="flex-1 text-center py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>مشاهده در سایت</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              setShareProperty({
                                id: prop.id,
                                title: prop.title,
                                district: prop.district,
                                priceLabel:
                                  prop.type === "rent"
                                    ? `رهن: ${prop.deposit || "توافقی"} / اجاره: ${prop.rent || "توافقی"}`
                                    : prop.totalPrice || "توافقی"
                              })
                            }
                            className="px-3 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                            title="اشتراک‌گذاری آگهی"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>اشتراک</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/property/${prop.id}/edit`}
                            className="flex-1 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 hover:border-amber-500/40 text-xs font-medium flex items-center justify-center gap-1.5 transition-all"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                            <span>ویرایش کامل آگهی</span>
                          </Link>

                          <PropertySoldToggleButton
                            propertyId={prop.id}
                            currentStatus={prop.moderationStatus}
                            onStatusChanged={(nextStatus, msg) => {
                              setOwnedProperties((prev) =>
                                prev.map((item) =>
                                  item.id === prop.id
                                    ? { ...item, moderationStatus: nextStatus }
                                    : item
                                )
                              );
                              setActionToast(msg);
                            }}
                          />

                          <button
                            type="button"
                            disabled={deletingPropertyId === prop.id}
                            onClick={() => void handleRequestDeleteProperty(prop)}
                            className="py-1.5 px-3 rounded-xl bg-slate-950 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 text-xs font-medium flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                            title="حذف فایل ملکی"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* TAB 2: Inbound Proposals */}
      {activeTab === "proposals" && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-xs text-amber-300">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              صندوق پیشنهادات تهاتر و مشارکت: پیشنهاداتی که متقاضیان و شرکت‌های سازنده مستقیماً برای فایل‌های ملکی شما ثبت کرده‌اند.
            </span>
          </div>

          {inboundProposals.length === 0 ? (
            <div className="text-center p-12 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Inbox className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">پیشنهاد جدیدی در صندوق دریافت نشد</h3>
              <p className="text-xs text-slate-400">به محض ثبت پیشنهاد تهاتر یا مشارکت توسط کاربران، در این قسمت به شما اطلاع داده می‌شود.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {inboundProposals.map(prop => (
                <div
                  key={prop.id}
                  className="p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:border-amber-500/40 transition-all"
                >
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                        {prop.type === "barter" ? "پیشنهاد معاوضه تهاتر" : "پیشنهاد مشارکت در ساخت"}
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-white">
                        مربوط به: {prop.propertyTitle}
                      </h4>
                      <span className="text-[11px] text-slate-500">({prop.date})</span>
                    </div>

                    {/* Proposal Details Box */}
                    <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-400">دارایی پیشنهادی متقاضی:</span>
                        <span className="font-black text-amber-400">{prop.offeredAssetTitle}</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-400">ارزش تخمینی / شرایط:</span>
                        <span className="text-white font-bold">{prop.offeredAssetValuation}</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-400">شرایط نقدینگی و مابه‌التفاوت:</span>
                        <span className="text-emerald-400 font-bold">{prop.cashDelta}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span>پیشنهاد دهنده: <strong className="text-white">{prop.senderName}</strong></span>
                      <span>شماره همراه: <strong className="text-white font-mono" dir="ltr">{prop.senderPhone}</strong></span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleProposalAction(prop.id, "accept")}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 text-slate-950 font-bold text-xs shadow-md shadow-emerald-500/20 transition-all hover:scale-105"
                    >
                      <Check className="w-4 h-4" />
                      <span>قبول و هماهنگی نشست</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleProposalAction(prop.id, "decline")}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 text-xs font-semibold transition-all"
                    >
                      <X className="w-4 h-4" />
                      <span>رد پیشنهاد</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Neshasst Sessions */}
      {effectiveTab === "neshasst" && neshasstEnabled && <ProfileNeshasstPanel />}

      {/* TAB 4: Builder Resume & Projects (Visible for Builder persona) */}
      {activeTab === "resume" && sellerType === "builder" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Hammer className="w-5 h-5 text-emerald-400" />
                <span>ویترین پروژه‌ها و رزومه ساختمانی سازنده</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                نمایش پروژه‌های شاخص اجرا شده جهت افزایش اعتماد مالکان در قراردادهای مشارکت در ساخت.
              </p>
            </div>

            {!isAddingProject && (
              <button
                type="button"
                onClick={() => setIsAddingProject(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 text-slate-950 font-bold text-xs shadow-md shadow-emerald-500/20 transition-all shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن نمونه‌کار جدید</span>
              </button>
            )}
          </div>

          {/* Add Project Form */}
          {isAddingProject && (
            <form
              onSubmit={handleAddProject}
              className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-emerald-500/40 space-y-4 shadow-xl animate-in zoom-in-95"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>مشخصات پروژه اجرا شده</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">نام یا عنوان پروژه</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: برج‌باغ فرمانیه یا ساختمان گلستان"
                    value={newProjectTitle}
                    onChange={e => setNewProjectTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">منطقه / محله اجرا</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: سعادت‌آباد، علامه شمالی"
                    value={newProjectDistrict}
                    onChange={e => setNewProjectDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">تعداد واحدها</label>
                  <input
                    type="number"
                    value={newProjectUnits}
                    onChange={e => setNewProjectUnits(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">سال اتمام پروژه</label>
                  <input
                    type="text"
                    placeholder="مثال: ۱۴۰۲"
                    value={newProjectYear}
                    onChange={e => setNewProjectYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">سبک معماری و متریال</label>
                  <input
                    type="text"
                    placeholder="مثال: مدرن با نمای کرتین‌وال و لابی مجلل"
                    value={newProjectStyle}
                    onChange={e => setNewProjectStyle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddingProject(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                >
                  افزودن به ویترین رزومه
                </button>
              </div>
            </form>
          )}

          {/* Projects Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {builderProjects.map(proj => (
              <div
                key={proj.id}
                className="rounded-3xl bg-slate-900/60 border border-slate-800 overflow-hidden group hover:border-emerald-500/40 transition-all flex flex-col justify-between"
              >
                <div className="relative h-44 w-full bg-slate-950 overflow-hidden">
                  <Image
                    src={(proj.image && proj.image.trim().length > 0 && proj.image.trim()) || "/properties/p1.jpg"}
                    alt={proj.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 pointer-events-none">
                    <span
                      title={proj.district}
                      className="px-2.5 py-1 rounded-xl bg-slate-950/85 backdrop-blur-md text-[11px] font-bold text-emerald-400 border border-slate-800 min-w-0 truncate"
                    >
                      {proj.district}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(proj.id)}
                      className="pointer-events-auto shrink-0 p-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/50 transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                      title="حذف نمونه‌کار"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <h4 className="text-sm font-bold text-white">{proj.title}</h4>
                  <p className="text-xs text-slate-400">{proj.style}</p>
                  <div className="flex justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-800">
                    <span>تعداد واحدها: {proj.unitsCount} واحد</span>
                    <span>سال اتمام: {proj.year}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: Settings, Deed Verification & Inline Account Management */}
      {activeTab === "settings" && (
        <div className="max-w-3xl space-y-6">
          {/* Official Blue Tick Status (Super-Admin-Only) */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs sm:text-sm font-black text-white block">
                وضعیت تأیید رسمی و تیک آبی مالک
              </span>
              <span className="text-[11px] text-slate-400 block leading-relaxed">
                {baseUser?.isVerified
                  ? "حساب شما پس از ارزیابی توسط مدیریت ارشد سامانه یه خونه تأیید رسمی شده است."
                  : "تیک آبی و تأیید رسمی منحصراً پس از بررسی و تأیید مدیریت ارشد سامانه اعطا می‌گردد."}
              </span>
            </div>
            {baseUser?.isVerified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-[#1D9BF0]/15 text-sky-300 border border-[#1D9BF0]/35 shrink-0">
                <VerifiedBadge size="xs" />
                <span>تأییدشده رسمی</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25 shrink-0">
                <Clock className="w-3.5 h-3.5" />
                <span>در انتظار بررسی مدیریت</span>
              </span>
            )}
          </div>

          {/* Verification Status Cards (Official Registry Data) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 1. National ID Verification Status */}
            <div className={`p-5 rounded-3xl border transition-all ${
              nationalIdVerified
                ? "bg-emerald-500/10 border-emerald-500/40"
                : "bg-slate-900/60 border-slate-800"
            }`}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className={`w-4 h-4 ${nationalIdVerified ? "text-emerald-400" : "text-slate-400"}`} />
                  <span>احراز هویت کد ملی</span>
                </span>
                {nationalIdVerified ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>تأیید شده</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>در انتظار استعلام ثبت احوال</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {nationalIdVerified
                  ? "کد ملی و مشخصات هویتی شما از طریق سامانه برخط ثبت احوال استعلام و به طور کامل تأیید شده است."
                  : "کد ملی ۱۰ رقمی خود را در فرم زیر وارد و ذخیره نمایید تا فرآیند استعلام سروری شاهکار و ثبت احوال تکمیل گردد."}
              </p>
            </div>

            {/* 2. Deed Verification Status */}
            <div className={`p-5 rounded-3xl border transition-all ${
              deedVerified
                ? "bg-emerald-500/10 border-emerald-500/40"
                : "bg-slate-900/60 border-slate-800"
            }`}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Building2 className={`w-4 h-4 ${deedVerified ? "text-emerald-400" : "text-slate-400"}`} />
                  <span>تأییدیه اسناد تک‌برگ کاداستری</span>
                </span>
                {deedVerified ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>اسناد تأیید شده</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>نیازمند تطبیق شماره سند</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {deedVerified
                  ? "اسناد مالکیت رسمی ملک شما در سازمان ثبت اسناد و املاک کشور استعلام و نشان اعتماد «مالک رسمی» فعال است."
                  : "تطبیق شماره دفتر الکترونیک سند تک‌برگ با کدملی توسط کارشناسان حقوقی دپارتمان یه خونه بررسی می‌گردد."}
              </p>
            </div>
          </div>

          {/* Governmental Registry Security Alert Notice */}
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-slate-400 text-xs flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-[11px]">
              <strong className="text-white block mb-0.5">امنیت اطلاعات و شفافیت ثبتی:</strong>
              به منظور حفظ حقوق متعاملین و پیشگیری از فایل‌های فیک یا ادعای مالکیت واهی، نشان‌های تأیید هویت و اسناد ثبتی منحصراً از طریق سامانه‌های دولتی و مراجع ذی‌صلاح صادر شده و غیرقابل دخل و تصرف دستی می‌باشند.
            </p>
          </div>

          {/* Form Settings Card */}
          <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-5 sm:p-7 space-y-6">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-emerald-400" />
                <span>تنظیمات پروفایل و ترجیحات کاری مالک</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                اطلاعات هویتی و شروط عمومی تهاتر که برای تمامی فایل‌های ملکی شما اعمال می‌گردد.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">کد ملی ۱۰ رقمی مالک</label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="مثال: ۰۰۱۲۳۴۵۶۷۸"
                  value={nationalId}
                  onChange={e => setNationalId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">عنوان نمایشی یا یادداشت مالک (اختیاری)</label>
                <input
                  type="text"
                  placeholder="مثال: مالک مستقیم بدون واسطه"
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="sm:col-span-2 space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="barterCheck"
                    checked={isBarterAccepted}
                    onChange={e => setIsBarterAccepted(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-slate-950 border-slate-800"
                  />
                  <label htmlFor="barterCheck" className="text-xs font-bold text-white cursor-pointer">
                    پذیرش عمومی تهاتر برای املاک و پروژه‌های من فعال باشد
                  </label>
                </div>

                {isBarterAccepted && (
                  <div className="pt-2">
                    <label className="block text-[11px] text-slate-400 mb-1">شرح ترجیحات عمومی معاوضه و دارایی‌های مدنظر</label>
                    <textarea
                      rows={3}
                      placeholder="دارایی‌های ترجیحی خود را بنویسید (مثال: آمادگی تهاتر املاک کلنگی با آپارتمان نوساز در منطقه ۱ تا ۳ با تسویه نقدی سرانه)..."
                      value={barterTargetDescription}
                      onChange={e => setBarterTargetDescription(e.target.value)}
                      className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs leading-relaxed focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveProfile()}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? "در حال ذخیره‌سازی..." : "ذخیره تنظیمات مالک"}</span>
              </button>
            </div>
          </div>

          {/* Inline Account Management (Role Switch, Password, Logout, Delete — zero modals) */}
          <AccountManagementSections />
        </div>
      )}
      </DashboardSidebarShell>

      <UndoDeleteToast
        item={pendingUndoDelete}
        onClear={() => setPendingUndoDelete(null)}
      />

      <PropertyShareModal
        property={shareProperty}
        onClose={() => setShareProperty(null)}
      />
    </div>
  );
}
