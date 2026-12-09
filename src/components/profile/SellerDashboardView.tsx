"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import PropertyMediaUpload from "@/components/PropertyMediaUpload";
import PersianPriceInput from "@/components/PersianPriceInput";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import {
  Building2,
  Bookmark,
  BarChart3,
  MessageSquare,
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
  Settings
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
  type?: string;
  propertyType?: string;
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

export type SellerTab = "properties" | "chat" | "analytics" | "favorites" | "proposals" | "neshasst" | "resume" | "settings";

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
  const [activeTab, setActiveTab] = useState<SellerTab>(initialTab);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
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
  const [bumpingPropertyId, setBumpingPropertyId] = useState<number | null>(null);
  const [deletingPropertyId, setDeletingPropertyId] = useState<number | null>(null);
  const [confirmDeleteProperty, setConfirmDeleteProperty] = useState<SellerProperty | null>(null);

  // Create & Edit Listing Modal State
  const [isCreateOrEditOpen, setIsCreateOrEditOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<SellerProperty | null>(null);

  // Listing Form State (Modal)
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
  const handleDeleteProject = (projId: string) => {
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

  // Bump Property Action
  const handleBumpProperty = async (propId: number, propTitle: string) => {
    setBumpingPropertyId(propId);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/properties/bump", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId: propId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در نردبان فایل");
      setActionToast(`ملک «${propTitle}» با موفقیت نردبان شد و در صدر فایل‌های سامانه قرار گرفت.`);
      setOwnedProperties(prev =>
        prev.map(p =>
          p.id === propId
            ? { ...p, lastAlgorithmicBump: "لحظاتی پیش", nextAlgorithmicBump: "۶ ساعت دیگر" }
            : p
        )
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در نردبان ملک");
    } finally {
      setBumpingPropertyId(null);
      setTimeout(() => setActionToast(null), 5000);
    }
  };

  // Delete Property Action
  const handleDeleteProperty = async (propId: number) => {
    setDeletingPropertyId(propId);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/properties/${propId}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در حذف فایل ملکی");
      setOwnedProperties(prev => prev.filter(p => p.id !== propId));
      setConfirmDeleteProperty(null);
      setActionToast("فایل ملکی با موفقیت از پایگاه‌داده سامانه حذف گردید.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در حذف ملک");
    } finally {
      setDeletingPropertyId(null);
      setTimeout(() => setActionToast(null), 5000);
    }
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
          <span>مشخصات مالک و سازنده با موفقیت ذخیره شد.</span>
        </div>
      )}

      {/* Tab Navigation (matching Buyer & Agent profile layout) */}
      {!standaloneMode && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800/80 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab("properties")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "properties"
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
            onClick={() => setActiveTab("settings")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
              activeTab === "settings"
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>احراز هویت و اسناد مالکیت</span>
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

      {/* TAB 1: Overview & Owned Properties */}
      {activeTab === "properties" && (
        <div className="space-y-6 animate-fadeIn">
          {/* Sub-Persona Selector Banner (مالک شخصی vs سازنده و شرکت ساختمانی) */}
          <div className="p-4 rounded-3xl bg-slate-900/80 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-slate-950 font-bold flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20">
                {sellerType === "builder" ? <Hammer className="w-5 h-5" /> : <Home className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white">
                    {sellerType === "builder" ? "میز کار سازنده و شرکت ساختمانی" : "میز کار مالک شخصی و موجر مسکن"}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                    {sellerType === "builder" ? "پروژه‌ها و مشارکت" : "فروش و رهن شخصی"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {sellerType === "builder"
                    ? "مدیریت واحدهای نوساز، پیش‌فروش، شروط مشارکت در ساخت و ویترین رزومه سازنده."
                    : "مدیریت فایل ملکی شخصی، بررسی پیشنهادات معاوضه تهاتر و هماهنگی جلسات نشست رسمی."}
                </p>
              </div>
            </div>

            {/* Persona Switch Pills */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => handleSaveProfile("owner")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  sellerType === "owner"
                    ? "bg-emerald-500 text-slate-950 font-black shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                مالک شخصی مسکن
              </button>
              <button
                type="button"
                onClick={() => handleSaveProfile("builder")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  sellerType === "builder"
                    ? "bg-emerald-500 text-slate-950 font-black shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                سازنده و انبوه‌ساز
              </button>
            </div>
          </div>

          {/* KPI Counters Grid (matching Buyer & Agent 4-card layout) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {/* KPI 1: Inbound Proposals */}
            <Link
              href="/profile/seller/proposals"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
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
            </Link>

            {/* KPI 2: Neshasst Sessions */}
            <Link
              href="/profile/seller/neshasst"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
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
            </Link>

            {/* KPI 3: Builder Resume OR Properties Breakdown */}
            {sellerType === "builder" ? (
              <Link
                href="/profile/seller/resume"
                className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-blue-500/40 cursor-pointer transition-all group block"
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
              </Link>
            ) : (
              <Link
                href="/profile/seller/proposals"
                className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-blue-500/40 cursor-pointer transition-all group block"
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
              </Link>
            )}

            {/* KPI 4: Verification & Ownership */}
            <Link
              href="/profile/seller/settings"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">احراز هویت و اسناد</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-black text-emerald-400 py-1">
                {nationalIdVerified ? "تأیید شده" : "در انتظار تکمیل"}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">مدارک مالکیت و تنظیمات حساب</span>
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <span>املاک و فایل‌های فعال شما</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                مدیریت جامع فایل‌های ثبت‌شده، نردبان لحظه‌ای و کنترل قیمت‌گذاری در بازار مسکن تهران.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت ملک یا پروژه جدید</span>
            </button>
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
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت اولین ملک یا پروژه</span>
                </button>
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

                const isBumping = bumpingPropertyId === prop.id;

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

                      {/* Bump Information */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>آخرین نردبان: {prop.lastAlgorithmicBump || "لحظاتی پیش"}</span>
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
                            disabled={isBumping}
                            onClick={() => handleBumpProperty(prop.id, prop.title)}
                            className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold transition-all disabled:opacity-50"
                            title="نردبان فایل در صدر نتایج"
                          >
                            <ArrowUpCircle className={`w-3.5 h-3.5 ${isBumping ? "animate-spin" : ""}`} />
                            <span>{isBumping ? "..." : "نردبان"}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(prop)}
                            className="flex-1 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-all"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-emerald-400" />
                            <span>ویرایش مشخصات</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProperty(prop)}
                            className="py-1.5 px-3 rounded-xl bg-slate-950 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-800 text-xs font-medium flex items-center justify-center gap-1 transition-all"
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

          {/* Delete Confirmation Modal */}
          {confirmDeleteProperty && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">حذف قطعی فایل ملکی</h3>
                    <p className="text-xs text-slate-400">این عملیات غیرقابل بازگشت است.</p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  آیا از حذف فایل ملکی «<strong>{confirmDeleteProperty.title}</strong>» اطمینان دارید؟ در صورت وجود جلسات قرارداد رسمی فعال متصل به این ملک، سامانه به دلایل حقوقی مانع از حذف خواهد شد.
                </p>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    disabled={deletingPropertyId === confirmDeleteProperty.id}
                    onClick={() => setConfirmDeleteProperty(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300 hover:bg-slate-700 transition-all"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    disabled={deletingPropertyId === confirmDeleteProperty.id}
                    onClick={() => handleDeleteProperty(confirmDeleteProperty.id)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5"
                  >
                    {deletingPropertyId === confirmDeleteProperty.id ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>در حال حذف...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>تأیید و حذف فایل</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Create & Edit Listing Modal */}
          {isCreateOrEditOpen && (
            <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-hidden">
              <div className="w-full max-w-4xl rounded-3xl bg-slate-900 border border-emerald-500/40 p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 max-h-[92vh] flex flex-col justify-between">
                {/* Modal Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-600 text-slate-950 flex items-center justify-center font-bold shadow-md shadow-emerald-500/20">
                      {editingProperty ? <Edit3 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-black text-white">
                        {editingProperty ? `ویرایش مشخصات فایل ملکی: ${editingProperty.title}` : "ثبت فایل ملکی جدید در سامانه یه خونه"}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        فایل‌های ثبت‌شده مستقیماً در پایگاه‌داده مرکزی یه خونه همگام و منتشر می‌گردند.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateOrEditOpen(false);
                      setEditingProperty(null);
                    }}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* اسکرول‌بار در سمت راست با حفظ چینش کاملاً راست‌به‌چپ (RTL) فرم */}
                <div className="flex-1 overflow-y-auto [direction:ltr] scrollbar-thin scrollbar-thumb-slate-700 pr-1 pl-1">
                  <form id="property-form" onSubmit={handleSaveProperty} className="px-4 sm:px-6 py-4 space-y-6 [direction:rtl]">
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
                  {/* ۱. نوع معامله و دسته‌بندی ملک */}
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-white">۱. نوع معامله و واگذاری</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormDealType("sale")}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                          formDealType === "sale"
                            ? "bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-md shadow-emerald-500/20"
                            : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        فروش نقدی
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormDealType("rent")}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                          formDealType === "rent"
                            ? "bg-blue-500 text-slate-950 border-blue-400 font-black shadow-md shadow-blue-500/20"
                            : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        رهن و اجاره
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormDealType("barter")}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                          formDealType === "barter"
                            ? "bg-amber-500 text-slate-950 border-amber-400 font-black shadow-md shadow-amber-500/20"
                            : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        تهاتر و معاوضه
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormDealType("partnership")}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                          formDealType === "partnership"
                            ? "bg-purple-500 text-white border-purple-400 font-black shadow-md shadow-purple-500/20"
                            : "bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        مشارکت در ساخت
                      </button>
                    </div>
                  </div>

                  {/* دسته‌بندی نوع کاربری و موقعیت مکانی */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">دسته‌بندی نوع ملک</label>
                      <select
                        value={formPropertyType}
                        onChange={e => setFormPropertyType(e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-sm font-bold text-white focus:outline-none focus:border-emerald-500"
                      >
                        {PROPERTY_TYPE_OPTIONS.map(pt => (
                          <option key={pt} value={pt}>
                            {pt}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* منطقه و محله در ۲ باکس عریض و بزرگ */}
                    <TehranDistrictSelect
                      value={formDistrict}
                      onChange={dist => setFormDistrict(dist)}
                    />
                  </div>

                  {/* ۲. اطلاعات محوری و نشانی */}
                  <div className="space-y-4 pt-2 border-t border-slate-800">
                    <label className="block text-xs font-bold text-white">۲. مشخصات هویتی و نشانی ملک</label>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">عنوان جذاب و رسمی آگهی</label>
                      <input
                        type="text"
                        required
                        placeholder="مثال: آپارتمان ۱۶۵ متری سوپرلوکس، ویو ابدی، طبقه ۶ علامه شمالی"
                        value={formTitle}
                        onChange={e => setFormTitle(e.target.value)}
                        onInvalid={(e) => {
                          e.preventDefault();
                          e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
                        }}
                        onInput={(e) => e.currentTarget.setCustomValidity("")}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">آدرس و موقعیت مکانی ملک</label>
                      <input
                        type="text"
                        placeholder="مثال: سعادت‌آباد، خیابان علامه شمالی، بین کوچه ۱۸ و ۲۰"
                        value={formAddress}
                        onChange={e => setFormAddress(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* ۳. متراژ و مشخصات فنی */}
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <label className="block text-xs font-bold text-white">۳. ابعاد و مشخصات ساختمانی</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">متراژ مفید (متر مربع)</label>
                        <input
                          type="number"
                          required
                          min={1}
                          placeholder="۱۲۰"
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
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">تعداد اتاق خواب</label>
                        <select
                          value={formBedrooms}
                          onChange={e => setFormBedrooms(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                        >
                          <option value="0">بدون خواب / فلت</option>
                          <option value="1">۱ خواب</option>
                          <option value="2">۲ خواب</option>
                          <option value="3">۳ خواب</option>
                          <option value="4">۴ خواب</option>
                          <option value="5">۵ خواب یا بیشتر</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">طبقه واحد</label>
                        <input
                          type="number"
                          placeholder="۳"
                          value={formFloor}
                          onChange={e => setFormFloor(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">تعداد کل طبقات</label>
                        <input
                          type="number"
                          placeholder="۶"
                          value={formTotalFloors}
                          onChange={e => setFormTotalFloors(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* ۴. قیمت‌گذاری دوطرفه هوشمند (عددی + حروفی) */}
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <label className="block text-xs font-bold text-white">۴. شرایط مالی و قیمت‌گذاری</label>
                    {formDealType === "rent" ? (
                      <div className="space-y-3">
                        <PersianPriceInput
                          label="مبلغ رهن / ودیعه"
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
                        placeholder="مثال: ۱۸,۵۰۰,۰۰۰,۰۰۰"
                        wordsPlaceholder="مثال: هجده میلیارد و پانصد میلیون تومان یا توافقی"
                        value={formTotalPrice}
                        onChange={(numericVal) => {
                          setFormTotalPrice(numericVal);
                          if (formPriceError) setFormPriceError(null);
                        }}
                        error={formPriceError}
                      />
                    )}
                  </div>

                  {/* ۵. امکانات و مشاعات سندی */}
                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <label className="block text-xs font-bold text-white">۵. مشاعات و امکانات سندی</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-emerald-500/50">
                        <input
                          type="checkbox"
                          checked={formHasElevator}
                          onChange={e => setFormHasElevator(e.target.checked)}
                          className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-slate-900 border-slate-700"
                        />
                        <span className="text-xs text-slate-300">آسانسور سندی</span>
                      </label>

                      <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-emerald-500/50">
                        <input
                          type="checkbox"
                          checked={formHasParking}
                          onChange={e => setFormHasParking(e.target.checked)}
                          className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-slate-900 border-slate-700"
                        />
                        <span className="text-xs text-slate-300">پارکینگ سندی</span>
                      </label>

                      <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-emerald-500/50">
                        <input
                          type="checkbox"
                          checked={formHasStorage}
                          onChange={e => setFormHasStorage(e.target.checked)}
                          className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-slate-900 border-slate-700"
                        />
                        <span className="text-xs text-slate-300">انباری اختصاصی</span>
                      </label>

                      <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-emerald-500/50">
                        <input
                          type="checkbox"
                          checked={formHasBalcony}
                          onChange={e => setFormHasBalcony(e.target.checked)}
                          className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-400 bg-slate-900 border-slate-700"
                        />
                        <span className="text-xs text-slate-300">بالکن / تراس</span>
                      </label>
                    </div>
                  </div>

                  {/* ۶. شرایط اختصاصی تهاتر */}
                  {formDealType === "barter" && (
                    <div className="space-y-4 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30">
                      <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                        <Sparkles className="w-4 h-4" />
                        <span>۶. شروط معاوضه و دارایی‌های مدنظر جهت تهاتر</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">نوع دارایی مدنظر جهت معاوضه</label>
                          <select
                            value={formBarterTargetAsset}
                            onChange={e => setFormBarterTargetAsset(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                          >
                            <option value="apartment">آپارتمان مسکونی کوچک‌تر یا بزرگ‌تر</option>
                            <option value="villa">باغ و ویلا در حومه تهران / شمال</option>
                            <option value="land">زمین یا ملک کلنگی</option>
                            <option value="car">خودروی وارداتی / نقد</option>
                            <option value="any">هر نوع دارایی ارزنده معتبر</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">عنوان خلاصه شرایط تهاتر</label>
                          <input
                            type="text"
                            placeholder="مثال: تهاتر با ۲ واحد آپارتمان نوساز در منطقه ۵"
                            value={formBarterTargetLabel}
                            onChange={e => setFormBarterTargetLabel(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">سرانه و مابه‌التفاوت نقد (تومان)</label>
                          <input
                            type="text"
                            placeholder="مثال: ۲ تا ۳ میلیارد تومان سرانه نقد"
                            value={formBarterCashDelta}
                            onChange={e => setFormBarterCashDelta(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-6">
                          <input
                            type="checkbox"
                            id="directSwap"
                            checked={formBarterDirectSwap}
                            onChange={e => setFormBarterDirectSwap(e.target.checked)}
                            className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 bg-slate-950 border-slate-700"
                          />
                          <label htmlFor="directSwap" className="text-xs text-slate-300 cursor-pointer">
                            آمادگی معاوضه سر به سر (بدون سرانه نقدینگی)
                          </label>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-400 mb-1">توضیحات تکمیلی شرایط تهاتر</label>
                          <textarea
                            rows={2}
                            placeholder="توضیحات و ترجیحات خود را در خصوص موقعیت، سن بنا و ارزش ملک مورد نظر بنویسید..."
                            value={formBarterNotes}
                            onChange={e => setFormBarterNotes(e.target.value)}
                            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ۷. شرایط مشارکت در ساخت */}
                  {formDealType === "partnership" && (
                    <div className="space-y-4 p-4 rounded-2xl bg-purple-500/5 border border-purple-500/30">
                      <div className="flex items-center gap-2 text-purple-400 font-bold text-xs">
                        <Hammer className="w-4 h-4" />
                        <span>۷. شروط و توافقات مشارکت در ساخت</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">درصد سهم مالک (%)</label>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={formOwnerShare}
                            onChange={e => setFormOwnerShare(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-purple-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">درصد سهم سازنده (%)</label>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={formBuilderShare}
                            onChange={e => setFormBuilderShare(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-purple-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">مبلغ بلاعوض پیشنهادی (تومان)</label>
                          <input
                            type="text"
                            placeholder="مثال: ۵,۰۰۰,۰۰۰,۰۰۰ یا طبق عرف منطقه"
                            value={formBelaAvaz}
                            onChange={e => setFormBelaAvaz(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">مدت زمان قرارداد ساخت (ماه)</label>
                          <input
                            type="number"
                            value={formProjectDuration}
                            onChange={e => setFormProjectDuration(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-purple-500"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-400 mb-1">وضعیت جواز و پروانه شهرداری</label>
                          <input
                            type="text"
                            placeholder="مثال: دستور نقشه ۵ طبقه اخذ شده، آماده تخریب"
                            value={formPermitStatus}
                            onChange={e => setFormPermitStatus(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-400 mb-1">الزامات و رزومه مدنظر سازنده</label>
                          <textarea
                            rows={2}
                            placeholder="الزامات متریال ساختمانی درجه یک، سابقه ساخت سازنده برند در منطقه..."
                            value={formBuilderNotes}
                            onChange={e => setFormBuilderNotes(e.target.value)}
                            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ۸. رسانه‌ها: تصاویر اختصاصی با انتخاب کاور توسط کاربر، ویدیو و تور ۳۶۰ */}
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

                  {/* ۹. توضیحات کامل آگهی */}
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <label className="block text-xs font-bold text-white">۹. توضیحات و شرایط تکمیلی فایل</label>
                    <textarea
                      rows={3}
                      placeholder="توضیحات جامعی در خصوص نورگیر، مشاعات، سیستم سرمایش/گرمایش، شرایط بازدید و تخفیف پای معامله بنویسید..."
                      value={formDescription}
                      onChange={e => setFormDescription(e.target.value)}
                      className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white leading-relaxed focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </form>
              </div>

                {/* Modal Footer (Sticky Actions) */}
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
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 text-slate-950 font-bold text-xs shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50"
                  >
                    {formSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>در حال همگام‌سازی...</span>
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
      {activeTab === "neshasst" && (
        <div className="space-y-6">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-400" />
              <span>اتاق جلسات نشست و قرارداد آنلاین</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              جلسات قرارداد رسمی هماهنگ‌شده با حضور شما (مالک)، متقاضی و سرپرست حقوقی دپارتمان.
            </p>
          </div>

          {neshasstSessions.length === 0 ? (
            <div className="text-center p-12 rounded-3xl bg-slate-900/40 border border-slate-800 max-w-md mx-auto space-y-3">
              <Calendar className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">جلسه نشست فعالی ثبت نشده است</h3>
              <p className="text-xs text-slate-400">به محض توافق با یکی از خریداران، سرپرست دپارتمان اتاق قرارداد آنلاین را ایجاد می‌فرماید.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {neshasstSessions.map(session => (
                <div
                  key={session.id}
                  className="p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:border-blue-500/30 transition-all shadow-md"
                >
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
                        session.status === "live"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : session.status === "scheduled"
                          ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}>
                        {session.status === "live" && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
                        <span>
                          {session.status === "live"
                            ? "در حال برگزاری (اتاق آنلاین فعال)"
                            : session.status === "scheduled"
                            ? "جلسه هماهنگ‌شده رسمی"
                            : session.status === "concluded"
                            ? "خاتمه یافته / منعقد شده"
                            : "لغو شده"}
                        </span>
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-white">{session.title}</h4>
                      <span className="text-[11px] text-slate-500 font-mono">شناسه: #{session.id}</span>
                    </div>

                    <p className="text-xs text-slate-300 font-medium flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{session.propertyAddress}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-400 pt-1">
                      <span className="flex items-center gap-1 text-slate-300">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        <span>زمان جلسه: {session.scheduledDate} ساعت {session.scheduledTime}</span>
                      </span>
                      <span>خریدار / طرف دوم: <strong className="text-white">{session.buyerName || "متقاضی محترم"}</strong></span>
                      {session.buyerPhone && (
                        <span>همراه خریدار: <strong className="text-emerald-400 font-mono" dir="ltr">{session.buyerPhone}</strong></span>
                      )}
                      <span>دپارتمان ناظر: <strong className="text-slate-300">{session.hostAgencyName}</strong></span>
                    </div>

                    {session.contractDraft && (
                      <div className="text-[11px] text-amber-400/90 bg-amber-500/5 border border-amber-500/20 px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>پیش‌نویس قرارداد الکترونیک آماده بررسی و امضا می‌باشد.</span>
                      </div>
                    )}
                  </div>

                  <Link
                    href={`/neshasst?session=${session.id}`}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-400 text-slate-950 font-bold text-xs shrink-0 shadow-md shadow-emerald-500/20 transition-all hover:scale-105"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>ورود به اتاق مذاکره و امضای قرارداد</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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

      {/* TAB 5: Settings & Deed Verification */}
      {activeTab === "settings" && (
        <div className="max-w-3xl space-y-6">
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
                اطلاعات کاری، برند تجاری و شروط عمومی تهاتر که برای تمامی فایل‌های ملکی شما اعمال می‌گردد.
              </p>
            </div>

            {/* Sub-Persona Selector Inside Settings */}
            <div className="space-y-2">
              <label className="block text-[11px] text-slate-400 font-bold">نقش فعال در بازار مسکن</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={`p-3.5 rounded-2xl border cursor-pointer flex items-center gap-3 transition-all ${
                  sellerType === "owner"
                    ? "bg-emerald-500/10 border-emerald-500/50 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}>
                  <input
                    type="radio"
                    name="sellerTypeSetting"
                    value="owner"
                    checked={sellerType === "owner"}
                    onChange={() => setSellerType("owner")}
                    className="w-4 h-4 text-emerald-500 focus:ring-emerald-400"
                  />
                  <div>
                    <span className="text-xs font-bold block">مالک شخصی مسکن</span>
                    <span className="text-[10px] text-slate-400">فروش و رهن ملک مسکونی شخصی یا تهاتر مستقیم</span>
                  </div>
                </label>

                <label className={`p-3.5 rounded-2xl border cursor-pointer flex items-center gap-3 transition-all ${
                  sellerType === "builder"
                    ? "bg-emerald-500/10 border-emerald-500/50 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}>
                  <input
                    type="radio"
                    name="sellerTypeSetting"
                    value="builder"
                    checked={sellerType === "builder"}
                    onChange={() => setSellerType("builder")}
                    className="w-4 h-4 text-emerald-500 focus:ring-emerald-400"
                  />
                  <div>
                    <span className="text-xs font-bold block">سازنده و شرکت ساختمانی</span>
                    <span className="text-[10px] text-slate-400">مشارکت در ساخت، پیش‌فروش و مدیریت پروژه‌های نوساز</span>
                  </div>
                </label>
              </div>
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
                <label className="block text-[11px] text-slate-400 mb-1">نام شرکت، دفتر یا برند سازنده (اختیاری)</label>
                <input
                  type="text"
                  placeholder="مثال: گروه ساختمانی حیدری یا دفتر مهندسی پارس"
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
        </div>
      )}
    </div>
  );
}
