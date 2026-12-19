"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import PropertyMediaUpload from "@/components/PropertyMediaUpload";
import PersianPriceInput from "@/components/PersianPriceInput";
import PropertySubmissionForm from "@/components/PropertySubmissionForm";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import { UndoDeleteToast, type PendingUndoItem } from "@/components/UndoDeleteToast";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import {
  Building2,
  Bookmark,
  BarChart3,
  MessageSquare,
  Phone,
  CheckCircle2,
  Save,
  Plus,
  PlusCircle,
  MapPin,
  Maximize2,
  Sparkles,
  Calendar,
  ExternalLink,
  Rocket,
  RefreshCw,
  Users,
  Award,
  Trash2,
  Edit3,
  Search,
  X,
  Check,
  AlertTriangle,
  Settings,
  Clock
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";
import { formatPriceCommas } from "@/lib/persianNumberWords";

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

interface AgentProperty {
  id: number;
  userId?: string | null;
  title: string;
  address: string;
  district: string;
  type?: string;
  propertyType?: string;
  meters: number;
  bedrooms: number;
  floor?: number;
  totalFloors?: number;
  deposit?: string | null;
  rent?: string | null;
  totalPrice?: string | null;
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
  agencyName?: string | null;
  agentPhone?: string | null;
  lastAlgorithmicBump?: string | null;
  nextAlgorithmicBump?: string | null;
  barterTerms?: BarterTermsItem | null;
  partnershipTerms?: PartnershipTermsItem | null;
}

interface BuyerLead {
  id: string;
  buyerName: string;
  demandType: string;
  budgetLabel?: string;
  minBudgetTomans?: string;
  maxBudgetTomans?: string;
  desiredDistricts?: string[];
  minMeters?: number;
  minBedrooms?: number;
  contact?: string;
}

interface AgentNeshasstSession {
  id: string;
  title?: string;
  status: string;
  scheduledDate: string;
  scheduledTime: string;
  propertyAddress?: string;
  buyerName?: string;
  sellerName?: string;
  hostAgencyName?: string;
  contractDraft?: string;
}

interface AgentProfileData {
  id?: string;
  licenseCode?: string | null;
  nationalCode?: string | null;
  agencyName?: string | null;
  officePhone?: string | null;
  specialtyDistrict?: string | null;
  specialtyDistricts?: string | null;
  dealTypesSpecialty?: string | null;
  bio?: string | null;
  rating?: number;
  dealsCount?: number;
  isVerifiedByAgency?: boolean;
}

interface AgentStats {
  totalManagedListings: number;
  saleCount: number;
  rentCount: number;
  barterCount: number;
  partnershipCount: number;
  activeSessionsCount: number;
  pendingInvitationsCount: number;
}

interface AgencyData {
  id: string;
  name: string;
  managerName?: string | null;
  supervisorName?: string | null;
  licenseNumber?: string | null;
  phone?: string | null;
  officePhone?: string | null;
  address?: string | null;
  logo?: string | null;
  city?: string | null;
  isVerified: boolean;
}

interface PendingInvitation {
  id: string;
  token?: string;
  agencyId: string;
  inviteePhone: string;
  role: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  agency: {
    id: string;
    name: string;
    managerName?: string | null;
    phone?: string | null;
    address?: string | null;
    isVerified: boolean;
  };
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

const TEHRAN_DISTRICTS = [
  "سعادت‌آباد",
  "شهرک غرب",
  "پونک",
  "نیاوران",
  "فرمانیه",
  "زعفرانیه",
  "ولنجک",
  "قیطریه",
  "الهیه",
  "محمودیه",
  "دروس",
  "پاسداران",
  "یوسف‌آباد",
  "تهرانپارس",
  "جنت‌آباد",
  "مرزداران",
  "گیشا",
  "صادقیه"
];

export type AgentTab = "listings" | "chat" | "analytics" | "favorites" | "affiliation" | "leads" | "neshasst" | "license";

interface AgentDashboardViewProps {
  initialTab?: AgentTab;
  standaloneMode?: boolean;
  onOpenSettings?: () => void;
}

export default function AgentDashboardView({
  initialTab = "listings",
  standaloneMode = false,
  onOpenSettings
}: AgentDashboardViewProps = {}) {
  const [activeTab, setActiveTab] = useState<AgentTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // User & Profile State
  const [currentUser, setCurrentUser] = useState<{ id: string; fullName?: string; firstName?: string; lastName?: string; phone?: string; contact?: string; agencyId?: string | null } | null>(null);
  const [agentProfile, setAgentProfile] = useState<AgentProfileData | null>(null);
  const [agency, setAgency] = useState<AgencyData | null>(null);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);

  // Agency Invitation State
  const [manualToken, setManualToken] = useState("");
  const [cardTokens, setCardTokens] = useState<Record<string, string>>({});
  const [acceptingToken, setAcceptingToken] = useState<string | null>(null);
  const [leavingAgency, setLeavingAgency] = useState(false);
  const [confirmLeaveModal, setConfirmLeaveModal] = useState(false);

  // Profile Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nationalCode, setNationalCode] = useState("");
  const [licenseCode, setLicenseCode] = useState("");
  const [officePhone, setOfficePhone] = useState("");
  const [specialtyDistricts, setSpecialtyDistricts] = useState<string[]>(["سعادت‌آباد", "شهرک غرب"]);
  const [bio, setBio] = useState("");

  // Data
  const [managedProperties, setManagedProperties] = useState<AgentProperty[]>([]);
  const [buyerLeads, setBuyerLeads] = useState<BuyerLead[]>([]);
  const [neshasstSessions, setNeshasstSessions] = useState<AgentNeshasstSession[]>([]);
  const [agentRequests, setAgentRequests] = useState<AgentProperty[]>([]);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  // Filter & Search
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Bump State
  const [pendingUndoDelete, setPendingUndoDelete] = useState<PendingUndoItem | null>(null);
  const [shareProperty, setShareProperty] = useState<ShareableProperty | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Delete State
  const [deletingPropertyId, setDeletingPropertyId] = useState<number | null>(null);
  const [confirmDeleteProperty, setConfirmDeleteProperty] = useState<AgentProperty | null>(null);

  // Create & Edit Listing Modal State
  const [isCreateOrEditOpen, setIsCreateOrEditOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<AgentProperty | null>(null);

  // Form State
  const [formDealType, setFormDealType] = useState<"sale" | "rent" | "barter" | "partnership">("sale");
  const [formPropertyType, setFormPropertyType] = useState<string>("آپارتمان");
  const [formTitle, setFormTitle] = useState("");
  const [formDistrict, setFormDistrict] = useState("سعادت‌آباد");
  const [formAddress, setFormAddress] = useState("");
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

  // Barter Terms
  const [formBarterTargetAsset, setFormBarterTargetAsset] = useState("apartment");
  const [formBarterTargetLabel, setFormBarterTargetLabel] = useState("");
  const [formBarterCashDelta, setFormBarterCashDelta] = useState("");
  const [formBarterDirectSwap, setFormBarterDirectSwap] = useState(false);
  const [formBarterNotes, setFormBarterNotes] = useState("");

  // Partnership Terms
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

  useEffect(() => {
    let isMounted = true;
    async function loadAgentData() {
      try {
        setLoading(true);
        const res = await fetch("/api/profile/agent");
        if (!res.ok) throw new Error("Failed to load agent profile");
        const data = await res.json();
        if (isMounted && data.success) {
          if (data.user) {
            setCurrentUser(data.user);
            if (data.user.firstName) setFirstName(data.user.firstName);
            if (data.user.lastName) setLastName(data.user.lastName);
          }
          if (data.agentProfile) {
            setAgentProfile(data.agentProfile);
            if (data.agentProfile.licenseCode) setLicenseCode(data.agentProfile.licenseCode);
            if (data.agentProfile.nationalCode) setNationalCode(data.agentProfile.nationalCode);
            if (data.agentProfile.officePhone) setOfficePhone(data.agentProfile.officePhone);
            if (data.agentProfile.bio) setBio(data.agentProfile.bio);
            if (data.agentProfile.specialtyDistricts) {
              try {
                const parsed = JSON.parse(data.agentProfile.specialtyDistricts);
                if (Array.isArray(parsed)) setSpecialtyDistricts(parsed);
              } catch {}
            }
          }
          if (data.agency) setAgency(data.agency);
          if (data.stats) setStats(data.stats);
          if (data.managedProperties) setManagedProperties(data.managedProperties);
          if (Array.isArray(data.agentRequests)) setAgentRequests(data.agentRequests);
          if (data.buyerLeads) setBuyerLeads(data.buyerLeads);
          if (data.neshasstSessions) setNeshasstSessions(data.neshasstSessions);
          if (data.pendingInvitations) setPendingInvitations(data.pendingInvitations);
        }
      } catch (err: unknown) {
        console.error("Agent load error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadAgentData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingProperty(null);
    setFormDealType("sale");
    setFormPropertyType("آپارتمان");
    setFormTitle("");
    setFormDistrict("سعادت‌آباد");
    setFormAddress("");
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

  // Open Edit Modal
  const handleOpenEditModal = (prop: AgentProperty) => {
    setEditingProperty(prop);
    const resolvedType = (prop.type === "rent" || prop.type === "barter" || prop.type === "partnership" || prop.type === "sale")
      ? prop.type
      : prop.isBarter ? "barter" : prop.isPartnership ? "partnership" : "sale";
    setFormDealType(resolvedType);
    setFormPropertyType(prop.propertyType || "آپارتمان");
    setFormTitle(prop.title || "");
    setFormDistrict(prop.district || "سعادت‌آباد");
    setFormAddress(prop.address || "");
    setFormMeters(String(prop.meters || ""));
    setFormBedrooms(String(prop.bedrooms ?? "2"));
    setFormFloor(String(prop.floor ?? "1"));
    setFormTotalFloors(String(prop.totalFloors ?? "5"));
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

  // Submit Create or Edit Property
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

    const payload: Record<string, unknown> = {
      title: trimmedTitle,
      district: trimmedDistrict,
      address: formAddress.trim() || `تهران، ${trimmedDistrict}`,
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

        setManagedProperties(prev =>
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
          setManagedProperties(prev => [data.property, ...prev]);
        }
        setActionToast(`فایل ملکی جدید «${trimmedTitle}» با موفقیت در سامانه یه خونه ثبت شد.`);
      }

      setIsCreateOrEditOpen(false);
      setEditingProperty(null);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در برقراری ارتباط با سرور");
    } finally {
      setFormSubmitting(false);
      setTimeout(() => setActionToast(null), 5000);
    }
  };

  // Delete Property with 5-second Undo countdown
  const handleDeleteProperty = (propId: number) => {
    const target = managedProperties.find((p) => p.id === propId);
    if (!target) return;
    setErrorMessage(null);
    setConfirmDeleteProperty(null);
    setManagedProperties((prev) => prev.filter((p) => p.id !== propId));

    setPendingUndoDelete({
      id: `agent-prop-${propId}-${Date.now()}`,
      label: `حذف فایل «${target.title}»`,
      sublabel: "تا ۵ ثانیه فرصت بازگشت دارید...",
      durationMs: 5000,
      onUndo: () => {
        setManagedProperties((prev) =>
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
          setActionToast("فایل ملکی با موفقیت از سیستم حذف گردید.");
        } catch (err: unknown) {
          setManagedProperties((prev) =>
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

  // Save Credentials
  const handleSaveCredentials = async () => {
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/profile/agent", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          licenseCode,
          nationalCode,
          officePhone,
          specialtyDistrict: specialtyDistricts.join(" و "),
          specialtyDistricts,
          bio
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره‌سازی");
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
      if (data.agentProfile) {
        setAgentProfile(data.agentProfile);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در برقراری ارتباط");
    } finally {
      setSaving(false);
    }
  };

  // Accept Agency Invitation
  const handleAcceptInvitation = async (tokenToAccept: string) => {
    const trimmed = (tokenToAccept || "").trim();
    if (!trimmed) {
      setErrorMessage("کد اختصاصی توکن دعوت‌نامه نمی‌تواند خالی باشد.");
      return;
    }
    setAcceptingToken(trimmed);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/agency/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: trimmed })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در پذیرش دعوت‌نامه دپارتمان");

      setActionToast(data.message || "عضویت شما در دپارتمان با موفقیت تأیید گردید.");
      setTimeout(() => setActionToast(null), 5000);
      setManualToken("");

      // Reload fresh data from server
      const refreshRes = await fetch("/api/profile/agent");
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        if (refreshed.agentProfile) setAgentProfile(refreshed.agentProfile);
        if (refreshed.agency) setAgency(refreshed.agency);
        if (refreshed.stats) setStats(refreshed.stats);
        if (refreshed.pendingInvitations) setPendingInvitations(refreshed.pendingInvitations);
        if (refreshed.user) setCurrentUser(refreshed.user);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در پذیرش دعوت‌نامه");
    } finally {
      setAcceptingToken(null);
    }
  };

  // Leave Current Agency
  const handleLeaveAgency = async () => {
    setLeavingAgency(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/agency/invitations/leave", {
        method: "POST"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در لغو عضویت دپارتمان");

      setActionToast("عضویت شما در دپارتمان با موفقیت لغو شد و حساب شما به عنوان مشاور مستقل ثبت گردید.");
      setTimeout(() => setActionToast(null), 5000);
      setConfirmLeaveModal(false);
      setAgency(null);
      setAgentProfile(prev => prev ? { ...prev, agencyId: null, agencyName: null, isVerifiedByAgency: false } : null);
      if (currentUser) {
        setCurrentUser({ ...currentUser, agencyId: null });
      }

      // Refresh stats and invitations
      const refreshRes = await fetch("/api/profile/agent");
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        if (refreshed.stats) setStats(refreshed.stats);
        if (refreshed.pendingInvitations) setPendingInvitations(refreshed.pendingInvitations);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در لغو عضویت دپارتمان");
    } finally {
      setLeavingAgency(false);
    }
  };

  const toggleDistrict = (district: string) => {
    if (specialtyDistricts.includes(district)) {
      setSpecialtyDistricts(specialtyDistricts.filter(d => d !== district));
    } else {
      setSpecialtyDistricts([...specialtyDistricts, district]);
    }
  };

  // Filtered Properties for Display
  const filteredProperties = managedProperties.filter(prop => {
    if (propertyFilter === "sale" && prop.type !== "sale") return false;
    if (propertyFilter === "rent" && prop.type !== "rent") return false;
    if (propertyFilter === "barter" && !prop.isBarter && prop.type !== "barter") return false;
    if (propertyFilter === "partnership" && !prop.isPartnership && prop.type !== "partnership") return false;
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
        <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/40 text-cyan-300 flex items-center gap-3 text-xs sm:text-sm animate-in fade-in">
          <Rocket className="w-5 h-5 text-cyan-400 shrink-0" />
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
          <span>اطلاعات پروانه و دپارتمان مشاور با موفقیت در پایگاه داده به‌روزرسانی شد.</span>
        </div>
      )}

      {/* Tab Navigation (matching BuyerDashboardView layout) */}
      {!standaloneMode && (
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab("listings")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "listings"
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>پیشخوان و خلاصه</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("chat")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "chat"
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>گفتگوها و چت</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("analytics")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "analytics"
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>آمار بازدید</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("favorites")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "favorites"
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>نشان‌شده‌ها</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("license")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "license"
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Award className="w-4 h-4" />
            <span>پروانه و مشخصات تخصصی</span>
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            >
              <Settings className="w-4 h-4" />
              <span>تنظیمات</span>
            </button>
          )}
        </div>
      )}

      {/* TAB: Chat Inbox */}
      {activeTab === "chat" && <ChatInboxPanel />}

      {/* TAB: Views Analytics */}
      {activeTab === "analytics" && <ViewsAnalyticsPanel />}

      {/* TAB: Bookmarked Properties */}
      {activeTab === "favorites" && <BookmarkedPropertiesPanel />}

      {/* TAB 1: Overview & Managed Listings */}
      {activeTab === "listings" && (
        <div className="space-y-6 animate-fadeIn">
          {/* KPI Counters Grid (matching BuyerDashboardView 4-card layout) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {/* KPI 1: Buyer Leads */}
            <Link
              href="/profile/agent/leads"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">رادار متقاضیان و سرنخ‌ها</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatPersianNumber(buyerLeads.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">متقاضیان فعال و آماده پیشنهاد</span>
            </Link>

            {/* KPI 2: Agency Affiliation & Invitations */}
            <Link
              href="/profile/agent/affiliation"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">دپارتمان و دعوت‌نامه‌ها</span>
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatPersianNumber(pendingInvitations.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block truncate">
                {agency ? `عضو ${agency.name}` : "مشاور مستقل (دعوت‌نامه‌ها)"}
              </span>
            </Link>

            {/* KPI 3: Barter & Partnership */}
            <Link
              href="/profile/agent/license"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">امتیاز و پروانه تخصصی</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Award className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                {agentProfile?.rating ? `${formatPersianNumber(agentProfile.rating)} ★` : "۵.۰ ★"}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                {formatPersianNumber(stats?.totalManagedListings ?? managedProperties.length)} فایل تحت مدیریت
              </span>
            </Link>

            {/* KPI 4: Neshasst Sessions */}
            <Link
              href="/profile/agent/neshasst"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">اتاق‌های نشست و قرارداد</span>
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Calendar className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatPersianNumber(neshasstSessions.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">نشست‌های هماهنگ‌شده با دفاتر</span>
            </Link>
          </div>
          {/* Controls: Search, Filters, and New Listing Trigger */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search and Deal Type Filters */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              {/* Search Box */}
              <div className="relative min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="جستجو در عنوان، محله یا آدرس..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-3 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Deal Type Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "all", label: "همه فایل‌ها" },
                  { id: "sale", label: "فروش قطعی" },
                  { id: "rent", label: "رهن و اجاره" },
                  { id: "barter", label: "تهاتر" },
                  { id: "partnership", label: "مشارکت در ساخت" }
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPropertyFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      propertyFilter === f.id
                        ? "bg-blue-500 text-white shadow-sm shadow-blue-500/20"
                        : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Create New Listing & Demand Request Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsRequestModalOpen(true)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white font-black text-xs shadow-md shadow-violet-500/20 border border-violet-400/30 transition-all hover:scale-[1.02]"
              >
                <PlusCircle className="w-4 h-4" />
                <span>ثبت درخواست ملک</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت فایل ملکی جدید</span>
              </button>
            </div>
          </div>

          {filteredProperties.length === 0 ? (
            <div className="text-center p-12 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Building2 className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">
                {searchQuery ? "فایلی مطابق عبارت جستجو یافت نشد" : "فایلی در این دسته‌بندی یافت نشد"}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {searchQuery
                  ? "لطفاً عبارت جستجو را ویرایش کنید یا فیلتر دسته‌بندی را تغییر دهید."
                  : "برای افزودن فایل جدید به میز کار، دکمه «ثبت فایل ملکی جدید» را انتخاب فرمایید."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProperties.map(prop => {
                let cardImg: string | null = null;
                if (prop.images) {
                  try {
                    const parsed = typeof prop.images === "string" ? JSON.parse(prop.images) : prop.images;
                    if (Array.isArray(parsed)) {
                      const valid = parsed.find(
                        (img: unknown) => typeof img === "string" && img.trim().length > 0
                      );
                      if (valid) cardImg = valid.trim();
                    } else if (typeof parsed === "string" && parsed.trim().length > 0) {
                      cardImg = parsed.trim();
                    }
                  } catch {
                    if (typeof prop.images === "string" && prop.images.trim().length > 0) {
                      cardImg = prop.images.trim();
                    }
                  }
                }

                return (
                  <div
                    key={prop.id}
                    className="rounded-3xl bg-slate-900/60 border border-slate-800 overflow-hidden flex flex-col justify-between hover:border-blue-500/40 transition-all group"
                  >
                    <div className="relative h-48 w-full bg-slate-950 overflow-hidden">
                      {cardImg ? (
                        <Image
                          src={cardImg}
                          alt={prop.title || "ملک"}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-600">
                          <Building2 className="w-12 h-12" />
                        </div>
                      )}

                    <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 pointer-events-none">
                      <span
                        title={prop.district}
                        className="px-2.5 py-1 rounded-xl bg-slate-950/85 backdrop-blur-md text-[11px] font-bold text-amber-400 border border-slate-800 max-w-full truncate"
                      >
                        {prop.district}
                      </span>
                    </div>

                    {(prop.isBarter || prop.isPartnership) && (
                      <div className="absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center gap-1.5 pointer-events-none">
                        {prop.isBarter && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-black whitespace-nowrap">
                            تهاتر
                          </span>
                        )}
                        {prop.isPartnership && (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black whitespace-nowrap">
                            مشارکت در ساخت
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1 min-w-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-950 text-slate-400 border border-slate-800 shrink-0 whitespace-nowrap">
                          {prop.propertyType || "آپارتمان"}
                        </span>
                        {prop.agencyName && (
                          <span
                            title={prop.agencyName}
                            className="text-[10px] text-blue-400 font-medium truncate min-w-0"
                          >
                            {prop.agencyName}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-blue-400 transition-colors">
                        {prop.title}
                      </h4>
                      <p className="text-xs text-slate-400 line-clamp-1 mt-1">
                        {prop.address}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/60">
                      <span className="text-slate-400">
                        {formatPersianNumber(prop.meters)} متر • {formatPersianNumber(prop.bedrooms)} خواب
                      </span>
                      <span className="font-extrabold text-amber-400">
                        {prop.type === "rent"
                          ? `ودیعه: ${prop.deposit || "توافقی"} / اجاره: ${prop.rent || "توافقی"}`
                          : prop.totalPrice || "توافقی"}
                      </span>
                    </div>

                    {/* Property Card Actions */}
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{formatRelativePostedTime((prop as unknown as { createdAt?: string }).createdAt)}</span>
                      </span>
                      <span>شناسه: #{prop.id}</span>
                    </div>
                    <div className="pt-2 flex items-center gap-1.5">
                      {/* Share Button */}
                      <button
                        type="button"
                        onClick={() =>
                          setShareProperty({
                            id: prop.id,
                            title: prop.title,
                            district: prop.district,
                            priceLabel:
                              prop.type === "rent"
                                ? `ودیعه: ${prop.deposit || "توافقی"} / اجاره: ${prop.rent || "توافقی"}`
                                : prop.totalPrice || "توافقی"
                          })
                        }
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs font-bold transition-all cursor-pointer"
                        title="اشتراک‌گذاری آگهی"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>اشتراک</span>
                      </button>

                      {/* Edit Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(prop)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold transition-all"
                        title="ویرایش مشخصات فایل ملکی"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>ویرایش</span>
                      </button>

                      {/* Delete Button - Only shown if authenticated agent is creator/owner */}
                      {(!prop.userId || prop.userId === currentUser?.id) && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProperty(prop)}
                          className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 hover:text-rose-300 transition-all"
                          title="حذف فایل ملکی"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* View Property Public Page */}
                      <Link
                        href={`/property/${prop.id}`}
                        target="_blank"
                        className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all"
                        title="مشاهده صفحه فایل"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}

          {/* Dedicated Section: Agent's Own Property Demand Posts */}
          <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-5 mt-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white">پست‌های تقاضای ملک من</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30">
                  {formatPersianNumber(agentRequests.length)} درخواست فعال
                </span>
              </div>
              <p className="text-xs text-slate-400">
                درخواست‌های ملکی که برای مشتریان خود یا نیاز شخصی ثبت کرده‌اید (کاملاً مجزا از فایل‌های فروش و اجاره).
              </p>
            </div>

            {agentRequests.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-2xl bg-slate-950/50 border border-dashed border-slate-800 space-y-2.5 max-w-lg mx-auto">
                <p className="text-xs text-slate-400">
                  هنوز پست تقاضای ملکی ثبت نکرده‌اید. اگر برای مشتری خود یا شخصاً دنبال ملک خاصی هستید، می‌توانید اینجا ثبت کنید.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {agentRequests.map((req) => {
                  const dealLabel =
                    req.type === "rent"
                      ? "درخواست رهن و اجاره"
                      : req.type === "barter"
                      ? "درخواست تهاتر"
                      : req.type === "partnership"
                      ? "درخواست مشارکت"
                      : "درخواست خرید";

                  let budgetDisplay = "توافقی";
                  if (req.type === "rent") {
                    const dep = req.deposit ? formatPriceCommas(req.deposit) : "";
                    const rnt = req.rent ? formatPriceCommas(req.rent) : "";
                    if (dep && rnt) budgetDisplay = `رهن ${dep} • اجاره ${rnt} تومان`;
                    else if (dep) budgetDisplay = `رهن ${dep} تومان`;
                    else if (rnt) budgetDisplay = `اجاره ${rnt} تومان`;
                  } else if (req.totalPrice && req.totalPrice !== "توافقی") {
                    budgetDisplay = `${formatPriceCommas(req.totalPrice)} تومان`;
                  }

                  return (
                    <div
                      key={req.id}
                      className="p-5 rounded-3xl bg-slate-950/70 border border-violet-500/30 hover:border-violet-400/60 transition-all flex flex-col justify-between gap-4 shadow-lg"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-violet-500/20 text-violet-300 border border-violet-500/30">
                              درخواست ملک
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-700">
                              {dealLabel}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-semibold">{req.propertyType}</span>
                        </div>

                        <h4 className="text-sm sm:text-base font-black text-white leading-snug">{req.title}</h4>

                        <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-400">بودجه:</span>
                          <span className="text-xs sm:text-sm font-black text-violet-300">{budgetDisplay}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center gap-1.5 text-slate-300">
                            <MapPin className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                            <span className="truncate font-bold">{req.district}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center gap-1.5 text-slate-300">
                            <Maximize2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="font-bold">
                              {formatPersianNumber(req.meters)} متر •{" "}
                              {req.bedrooms > 0 ? `${formatPersianNumber(req.bedrooms)} خواب` : "بدون خواب"}
                            </span>
                          </div>
                        </div>

                        {req.description && (
                          <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{req.description}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                        <Link
                          href={`/property/${req.id}`}
                          target="_blank"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 text-xs font-bold transition-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>مشاهده</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setShareProperty({
                              id: req.id,
                              title: req.title,
                              district: req.district
                            })
                          }
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 text-xs font-bold transition-all cursor-pointer"
                        >
                          <span>اشتراک</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm("آیا از حذف این درخواست ملک اطمینان دارید؟")) return;
                            const targetReq = req;
                            setAgentRequests((prev) => prev.filter((item) => item.id !== targetReq.id));
                            setPendingUndoDelete({
                              id: `agent-req-${targetReq.id}-${Date.now()}`,
                              label: `حذف درخواست «${targetReq.title}»`,
                              sublabel: "تا ۵ ثانیه فرصت بازگشت دارید...",
                              durationMs: 5000,
                              onUndo: () => {
                                setAgentRequests((prev) =>
                                  prev.some((item) => item.id === targetReq.id) ? prev : [targetReq, ...prev]
                                );
                              },
                              onCommit: async () => {
                                await fetch(`/api/properties/${targetReq.id}`, { method: "DELETE" });
                              }
                            });
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Agency Affiliation & Invitations */}
      {activeTab === "affiliation" && (
        <div className="space-y-6">
          {agency ? (
            /* Affiliated with Agency */
            <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-blue-500/30 space-y-6 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                    <Building2 className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-white">{agency.name}</h3>
                      {agency.isVerified && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30">
                          دپارتمان رسمی و تأییدشده
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {agency.address || "تهران"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmLeaveModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:text-rose-300 text-xs font-bold transition-all shrink-0 flex items-center gap-2"
                >
                  <X className="w-4 h-4" />
                  <span>لغو عضویت و خروج از دپارتمان</span>
                </button>
              </div>

              {/* Agency Credentials Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400">مدیریت دپارتمان</span>
                  <span className="block text-sm font-bold text-white">{agency.managerName || "ثبت نشده"}</span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400">شماره پروانه صنفی دپارتمان</span>
                  <span className="block text-sm font-bold text-white font-mono">{agency.licenseNumber || "ثبت نشده"}</span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400">تلفن مستقیم دفتر</span>
                  <span className="block text-sm font-bold text-white font-mono" dir="ltr">{agency.officePhone || agency.phone || "ثبت نشده"}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-300 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0" />
                <span>
                  شما به عنوان مشاور رسمی این دپارتمان در سامانه ثبت شده‌اید. فایل‌های ملکی شما با نشان تجاری این آژانس منتشر می‌شوند و در جلسات نشست رسمی قرارداد، پشتیبانی حقوقی دپارتمان در کنار شما خواهد بود.
                </span>
              </div>
            </div>
          ) : (
            /* Independent Agent: Pending Invitations & Join with Token */
            <div className="space-y-6">
              {/* Independent Status Card */}
              <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white">مشاور مستقل (بدون وابستگی دپارتمانی)</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      در حال حاضر به صورت مستقل فعالیت می‌کنید. با پذیرش دعوت‌نامه رسمی از مدیر دپارتمان، می‌توانید به یک آژانس ملکی معتبر ملحق شوید.
                    </p>
                  </div>
                </div>
              </div>

              {/* Pending Invitations Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>دعوت‌نامه‌های رسمی دریافتی</span>
                  </h4>
                  <span className="text-xs text-slate-400">
                    {formatPersianNumber(pendingInvitations.length)} دعوت‌نامه فعال
                  </span>
                </div>

                {pendingInvitations.length === 0 ? (
                  <div className="p-8 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
                    <Award className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-xs text-slate-400">هیچ دعوت‌نامه جدیدی برای شماره همراه شما ثبت نشده است.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingInvitations.map(inv => (
                      <div
                        key={inv.id}
                        className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-4 hover:border-blue-500/30 transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-white">{inv.agency.name}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-bold">
                              دعوت‌نامه رسمی مشاور
                            </span>
                          </div>
                          {inv.agency.managerName && (
                            <p className="text-xs text-slate-400">
                              مدیریت: <strong className="text-white">{inv.agency.managerName}</strong>
                            </p>
                          )}
                          {inv.agency.address && (
                            <p className="text-xs text-slate-500 line-clamp-1">{inv.agency.address}</p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-800/60 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>مهلت اعتبار: ۷ روز از صدور</span>
                            <span>ثبت کد امنیتی دریافتی از مدیر</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="کد دعوت‌نامه دریافتی..."
                              value={cardTokens[inv.id] || ""}
                              onChange={e => setCardTokens({ ...cardTokens, [inv.id]: e.target.value })}
                              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                            />
                            <button
                              type="button"
                              disabled={acceptingToken === cardTokens[inv.id] || !cardTokens[inv.id]?.trim()}
                              onClick={() => handleAcceptInvitation(cardTokens[inv.id])}
                              className="px-4 py-1.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                            >
                              {acceptingToken === cardTokens[inv.id] ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>پذیرش</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual Token Acceptance Input */}
              <div className="p-6 rounded-3xl bg-slate-900/40 border border-slate-800 space-y-3">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white">ورود دستی کد اختصاصی دعوت‌نامه</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    اگر مدیر دپارتمان کد دعوت‌نامه امنیتی را مستقیماً برای شما ارسال نموده است، آن را وارد فرمایید:
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    placeholder="کد ۶۴ کاراکتری دعوت‌نامه..."
                    value={manualToken}
                    onChange={e => setManualToken(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    disabled={acceptingToken === manualToken || !manualToken.trim()}
                    onClick={() => handleAcceptInvitation(manualToken)}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
                  >
                    {acceptingToken === manualToken ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>ثبت و تایید عضویت در دپارتمان</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Buyer Leads Radar */}
      {activeTab === "leads" && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center gap-3 text-xs text-blue-300">
            <Sparkles className="w-5 h-5 text-blue-400 shrink-0" />
            <span>
              رادار تقاضای یه خونه: متقاضیان فعال که معیارهای بودجه و محله‌های مورد نظرشان با تخصص و فایل‌های شما در منطقه همخوانی دارند.
            </span>
          </div>

          {buyerLeads.length === 0 ? (
            <div className="text-center p-12 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Users className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">متقاضی فعالی در حال حاضر ثبت نشده است</h3>
              <p className="text-xs text-slate-400">به محض ثبت تقاضای جدید توسط خریداران، در این بخش نمایش داده می‌شود.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyerLeads.map(lead => (
                <div
                  key={lead.id}
                  className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between space-y-4 hover:border-blue-500/30 transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-white">{lead.buyerName}</span>
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {lead.demandType === "buy" ? "خرید مسکن" : lead.demandType === "rent" ? "رهن و اجاره" : "تهاتر دارایی"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {lead.desiredDistricts && lead.desiredDistricts.map((d: string) => (
                        <span key={d} className="px-2 py-0.5 rounded-md bg-slate-950 text-slate-300 text-[10px] border border-slate-800">
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-slate-800/60 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>محدوده بودجه:</span>
                      <span className="font-bold text-white">
                        {lead.budgetLabel ||
                          (lead.minBudgetTomans && lead.maxBudgetTomans
                            ? `${formatPriceCommas(lead.minBudgetTomans)} تا ${formatPriceCommas(lead.maxBudgetTomans)} تومان`
                            : "توافقی")}
                      </span>
                    </div>
                    {lead.minMeters && (
                      <div className="flex justify-between text-slate-400">
                        <span>حداقل فضا:</span>
                        <span className="text-white font-medium">{lead.minMeters} متر • {lead.minBedrooms || 2} خواب</span>
                      </div>
                    )}
                  </div>

                  {lead.contact && (
                    <div className="pt-2 flex items-center gap-2">
                      <a
                        href={`tel:${lead.contact}`}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-emerald-500/20"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>تماس و پیشنهاد فایل</span>
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Neshasst Sessions */}
      {activeTab === "neshasst" && (
        <div className="space-y-6">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              <span>اتاق جلسات نشست و قرارداد آنلاین</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              جلسات قرارداد که شما به عنوان مشاور ارشد و کارشناس پرونده در آن‌ها حضور دارید.
            </p>
          </div>

          {neshasstSessions.length === 0 ? (
            <div className="text-center p-12 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Calendar className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">جلسه نشست فعالی ثبت نشده است</h3>
              <p className="text-xs text-slate-400">پس از هماهنگی بازدید با خریدار و توافق اولیه، اتاق قرارداد توسط سرپرست دپارتمان تشکیل می‌شود.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {neshasstSessions.map(session => (
                <div
                  key={session.id}
                  className="p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30">
                        {session.status === "live" ? "در حال برگزاری (آنلاین)" : "تعیین شده"}
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-white">{session.title}</h4>
                    </div>
                    <p className="text-xs text-slate-400">{session.propertyAddress}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span>زمان: {session.scheduledDate} ساعت {session.scheduledTime}</span>
                      <span>خریدار: {session.buyerName}</span>
                      <span>مالک: {session.sellerName}</span>
                    </div>
                  </div>

                  <Link
                    href={`/neshasst?session=${session.id}`}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 text-white font-bold text-xs shrink-0 shadow-md shadow-blue-500/20 transition-all hover:scale-105"
                  >
                    ورود به اتاق مذاکره و تنظیم قرارداد
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: License & Credentials */}
      {activeTab === "license" && (
        <div className="max-w-2xl space-y-6">
          <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-5 sm:p-7 space-y-6">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-400" />
                <span>مشخصات پروانه صنفی و دپارتمان مشاور</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                این اطلاعات روی شناسنامه فایل‌های ملکی و کارت رسمی شما در سامانه یه خونه نمایش داده می‌شود.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نام</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نام خانوادگی</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">کد ملی</label>
                <input
                  type="text"
                  value={nationalCode}
                  onChange={e => setNationalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-mono focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">کد صنفی / شماره پروانه مشاور</label>
                <input
                  type="text"
                  value={licenseCode}
                  onChange={e => setLicenseCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">تلفن دفتر / خط ثابت دپارتمان</label>
                <input
                  type="text"
                  value={officePhone}
                  onChange={e => setOfficePhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">دپارتمان یا آژانس املاک وابسته (تایید سیستمی)</label>
                <div className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-slate-300 text-xs sm:text-sm flex items-center justify-between">
                  <span>{agency ? agency.name : "مشاور مستقل (بدون وابستگی به آژانس)"}</span>
                  {agency ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-400 border border-blue-500/30">
                      عضو رسمی
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-400">
                      مستقل
                    </span>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-[11px] text-slate-400">مناطق و محله‌های تخصصی فعالیت</label>
                <div className="flex flex-wrap gap-2">
                  {TEHRAN_DISTRICTS.map(district => {
                    const isSelected = specialtyDistricts.includes(district);
                    return (
                      <button
                        key={district}
                        type="button"
                        onClick={() => toggleDistrict(district)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                          isSelected
                            ? "bg-blue-500 text-white font-black shadow-sm shadow-blue-500/20"
                            : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                        }`}
                      >
                        {district}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">بیوگرافی و تخصص کاری (نمایش عمومی)</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs leading-relaxed focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCredentials}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? "در حال ذخیره‌سازی..." : "ذخیره اطلاعات پروانه"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE & EDIT PROPERTY MODAL */}
      {isCreateOrEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-hidden">
          <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    {editingProperty ? "ویرایش فایل ملکی تحت مدیریت" : "ثبت فایل ملکی جدید"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {editingProperty ? "ویرایش مشخصات، متراژ، قیمت و شرایط قرارداد فایل" : "ورود اطلاعات دقیق و انتشار در بازار یه خونه"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreateOrEditOpen(false);
                  setEditingProperty(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* اسکرول‌بار در سمت راست با حفظ چینش کاملاً راست‌به‌چپ (RTL) فرم */}
            <div className="flex-1 overflow-y-auto [direction:ltr] scrollbar-thin scrollbar-thumb-slate-700 pr-1 pl-1">
              <form id="property-form" onSubmit={handleSaveProperty} className="space-y-5 px-4 sm:px-6 py-2 [direction:rtl]">
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-300 flex items-center justify-between text-xs animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {/* ۱. نوع معامله */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-white">۱. ماهیت معامله و قرارداد</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "sale", label: "فروش قطعی" },
                    { id: "rent", label: "رهن و اجاره" },
                    { id: "barter", label: "تهاتر ملک" },
                    { id: "partnership", label: "مشارکت در ساخت" }
                  ].map(dt => (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => setFormDealType(dt.id as "sale" | "rent" | "barter" | "partnership")}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                        formDealType === dt.id
                          ? "bg-blue-500 text-white border-blue-400 shadow-sm shadow-blue-500/30"
                          : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
                      }`}
                    >
                      {dt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ۲. نوع کاربری و موقعیت مکانی */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">نوع ملک</label>
                  <select
                    value={formPropertyType}
                    onChange={e => setFormPropertyType(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-bold text-white focus:outline-none focus:border-blue-500"
                  >
                    {PROPERTY_TYPE_OPTIONS.map(opt => (
                      <option key={opt} value={opt} className="bg-slate-950">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {/* منطقه و محله در ۲ باکس عریض و بزرگ */}
                <TehranDistrictSelect
                  value={formDistrict}
                  onChange={(dist) => setFormDistrict(dist)}
                />
              </div>

              {/* ۳. عنوان و آدرس */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">عنوان فایل ملکی (جذاب و توصیفی)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: آپارتمان ۱۶۰ متری تک‌واحدی، دید مشجر، سعادت‌آباد"
                    value={formTitle}
                    onChange={e => setFormTitle(e.target.value)}
                    onInvalid={(e) => {
                      e.preventDefault();
                      e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
                    }}
                    onInput={(e) => e.currentTarget.setCustomValidity("")}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-bold focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">آدرس / محدوده ملک</label>
                  <input
                    type="text"
                    placeholder="مثال: سعادت‌آباد، میدان کاج، خ صرافها شمالی"
                    value={formAddress}
                    onChange={e => setFormAddress(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* ۴. متراژ و فضا */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">متراژ مفید (متر)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="مثال: 120"
                    value={formMeters}
                    onChange={e => setFormMeters(e.target.value)}
                    onInvalid={(e) => {
                      e.preventDefault();
                      if (e.currentTarget.validity.valueMissing) {
                        e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
                      } else if (e.currentTarget.validity.rangeUnderflow) {
                        e.currentTarget.setCustomValidity("متراژ باید حداقل ۱ متر باشد");
                      }
                    }}
                    onInput={(e) => e.currentTarget.setCustomValidity("")}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-bold focus:outline-none focus:border-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">تعداد اتاق خواب</label>
                  <select
                    value={formBedrooms}
                    onChange={e => setFormBedrooms(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
                  >
                    {[0, 1, 2, 3, 4, 5].map(n => (
                      <option key={n} value={n} className="bg-slate-950">
                        {n === 0 ? "بدون خواب (سوئیت)" : `${n} خواب`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">طبقه واحد</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="1"
                    value={formFloor}
                    onChange={e => setFormFloor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">تعداد کل طبقات</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="5"
                    value={formTotalFloors}
                    onChange={e => setFormTotalFloors(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* ۵. قیمت‌گذاری دوطرفه هوشمند (عددی + حروفی) */}
              {formDealType === "rent" ? (
                <div className="space-y-3">
                  <PersianPriceInput
                    label="مبلغ ودیعه / رهن"
                    subLabel="قرض‌الحسنه"
                    required
                    placeholder="مثال: ۸۰۰,۰۰۰,۰۰۰"
                    wordsPlaceholder="مثال: هشتصد میلیون تومان یا توافقی"
                    value={formDeposit}
                    onChange={(numericVal) => {
                      setFormDeposit(numericVal);
                      if (formPriceError) setFormPriceError(null);
                    }}
                    error={formPriceError}
                  />
                  <PersianPriceInput
                    label="اجاره ماهیانه"
                    required
                    placeholder="مثال: ۲۵,۰۰۰,۰۰۰"
                    wordsPlaceholder="مثال: بیست و پنج میلیون تومان یا توافقی"
                    value={formRent}
                    onChange={(numericVal) => {
                      setFormRent(numericVal);
                      if (formPriceError) setFormPriceError(null);
                    }}
                    error={formPriceError}
                  />
                </div>
              ) : (
                <PersianPriceInput
                  label="قیمت کل اعلامی"
                  required
                  placeholder="مثال: ۱۲,۵۰۰,۰۰۰,۰۰۰"
                  wordsPlaceholder="مثال: دوازده میلیارد و پانصد میلیون تومان یا توافقی"
                  value={formTotalPrice}
                  onChange={(numericVal) => {
                    setFormTotalPrice(numericVal);
                    if (formPriceError) setFormPriceError(null);
                  }}
                  error={formPriceError}
                />
              )}

              {/* ۶. امکانات و مشاعات */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-white">امکانات و مشاعات شاخص</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { state: formHasParking, setter: setFormHasParking, label: "پارکینگ سندی" },
                    { state: formHasElevator, setter: setFormHasElevator, label: "آسانسور" },
                    { state: formHasStorage, setter: setFormHasStorage, label: "انباری سندی" },
                    { state: formHasBalcony, setter: setFormHasBalcony, label: "بالکن / تراس" }
                  ].map((fac, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => fac.setter(!fac.state)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-bold transition-all ${
                        fac.state
                          ? "bg-blue-500/10 border-blue-500/40 text-blue-300"
                          : "bg-slate-950 border-slate-800 text-slate-500"
                      }`}
                    >
                      <span>{fac.label}</span>
                      <div className={`w-4 h-4 rounded-md border flex items-center justify-center ${fac.state ? "bg-blue-500 border-blue-400 text-white" : "border-slate-700"}`}>
                        {fac.state && <Check className="w-3 h-3" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* شروط تهاتر (در صورت انتخاب تهاتر) */}
              {formDealType === "barter" && (
                <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30 space-y-3">
                  <span className="block text-xs font-black text-amber-400">شروط و هدف تهاتر و معاوضه</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">دارایی هدف جهت معاوضه</label>
                      <select
                        value={formBarterTargetAsset}
                        onChange={e => setFormBarterTargetAsset(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                      >
                        <option value="apartment">آپارتمان مسکونی کوچک‌تر یا بزرگ‌تر</option>
                        <option value="land">زمین / کلنگی مناسب ساخت</option>
                        <option value="villa">ویلای شمال یا اطراف تهران</option>
                        <option value="car">خودرو وارداتی / پلاک ملی</option>
                        <option value="other">سایر دارایی‌های با ارزش</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">شرح توافق و مابه‌التفاوت نقدی</label>
                      <input
                        type="text"
                        placeholder="مثال: تا ۳ میلیارد تومان سرک نقدی پرداخت می‌شود"
                        value={formBarterCashDelta}
                        onChange={e => setFormBarterCashDelta(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* شروط مشارکت در ساخت (در صورت انتخاب مشارکت) */}
              {formDealType === "partnership" && (
                <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/30 space-y-3">
                  <span className="block text-xs font-black text-emerald-400">شروط اولیه مشارکت در ساخت</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">سهم مالک (درصد)</label>
                      <input
                        type="number"
                        min="1"
                        max="99"
                        value={formOwnerShare}
                        onChange={e => setFormOwnerShare(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">سهم سازنده (درصد)</label>
                      <input
                        type="number"
                        min="1"
                        max="99"
                        value={formBuilderShare}
                        onChange={e => setFormBuilderShare(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">مدت زمان قرارداد (ماه)</label>
                      <input
                        type="number"
                        min="1"
                        value={formProjectDuration}
                        onChange={e => setFormProjectDuration(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-bold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* رسانه‌ها: تصاویر اختصاصی با انتخاب کاور توسط کاربر، ویدیو و تور ۳۶۰ */}
              <PropertyMediaUpload
                images={formImages}
                onChangeImages={setFormImages}
                videoUrl={formVideoUrl}
                onChangeVideoUrl={setFormVideoUrl}
                hasVirtualTour={formHasVirtualTour}
                onChangeHasVirtualTour={setFormHasVirtualTour}
                virtualTourData={formVirtualTourData}
                onChangeVirtualTourData={setFormVirtualTourData}
              />

              {/* توضیحات تکمیلی */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="block text-xs font-bold text-white">توضیحات و نکات تکمیلی مشاور</label>
                <textarea
                  rows={3}
                  placeholder="توضیحات کاملی در خصوص نور، امکانات دسترسی، سند و شرایط هماهنگی بازدید ارائه دهید..."
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white leading-relaxed focus:outline-none focus:border-blue-500"
                />
              </div>
              </form>
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsCreateOrEditOpen(false);
                  setEditingProperty(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-medium transition-all"
              >
                انصراف
              </button>

              <button
                type="submit"
                form="property-form"
                disabled={formSubmitting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition-all disabled:opacity-50"
              >
                {formSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>در حال ذخیره...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{editingProperty ? "ذخیره تغییرات فایل" : "ثبت و انتشار قطعی فایل"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {confirmDeleteProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/30 rounded-3xl p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-black text-white">حذف قطعی فایل ملکی</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                آیا از حذف فایل ملکی «<span className="text-white font-bold">{confirmDeleteProperty.title}</span>» اطمینان دارید؟
                <br />
                در صورت وجود نشست و قرارداد آنلاین فعال، این عملیات از سمت سرور لغو خواهد شد.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProperty(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-all"
              >
                انصراف
              </button>

              <button
                type="button"
                disabled={deletingPropertyId === confirmDeleteProperty.id}
                onClick={() => handleDeleteProperty(confirmDeleteProperty.id)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {deletingPropertyId === confirmDeleteProperty.id ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>تایید و حذف</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEAVE AGENCY CONFIRMATION MODAL */}
      {confirmLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/30 rounded-3xl p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-base font-black text-white">لغو عضویت و خروج از دپارتمان</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                آیا از خروج از دپارتمان «<span className="text-white font-bold">{agency?.name}</span>» اطمینان دارید؟
                <br />
                پس از خروج، حساب شما به عنوان مشاور مستقل ثبت شده و نشان تجاری دپارتمان از فایل‌های شما برداشته می‌شود.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-all"
              >
                انصراف
              </button>

              <button
                type="button"
                disabled={leavingAgency}
                onClick={handleLeaveAgency}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {leavingAgency ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <X className="w-4 h-4" />
                )}
                <span>تایید خروج</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal: ثبت درخواست ملک برای مشاور */}
      {isRequestModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
          dir="rtl"
        >
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-950 border border-violet-500/30 shadow-2xl shadow-violet-950/50 p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-400 flex items-center justify-center">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white">ثبت آگهی درخواست ملک (مشاور)</h3>
                  <p className="text-[11px] text-slate-400">
                    درخواست ملکی خود را برای مشتری یا نیاز شخصی ثبت کنید تا جدا از فایل‌های فروش نمایش داده شود.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsRequestModalOpen(false)}
                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-colors"
                title="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <PropertySubmissionForm
              isModal
              forcePostKind="buyer_request"
              onCancel={() => setIsRequestModalOpen(false)}
              onSuccess={async () => {
                setTimeout(async () => {
                  setIsRequestModalOpen(false);
                  const res = await fetch("/api/profile/agent");
                  if (res.ok) {
                    const d = await res.json();
                    if (Array.isArray(d.agentRequests)) setAgentRequests(d.agentRequests);
                    if (Array.isArray(d.managedProperties)) setManagedProperties(d.managedProperties);
                  }
                }, 900);
              }}
            />
          </div>
        </div>
      )}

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
