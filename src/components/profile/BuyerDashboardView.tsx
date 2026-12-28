"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import MessengerAlertsPanel from "@/components/MessengerAlertsPanel";
import { useModules } from "@/context/ModulesContext";
import { UndoDeleteToast, type PendingUndoItem } from "@/components/UndoDeleteToast";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import {
  Sparkles,
  BarChart3,
  MessageSquare,
  Radio,
  SlidersHorizontal,
  Bookmark,
  Search,
  ArrowRightLeft,
  Calendar,
  Settings,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Save,
  LogOut,
  ExternalLink,
  ChevronLeft,
  Phone,
  Mail,
  Clock,
  MapPin,
  BedDouble,
  Maximize2,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
  KeyRound,
  Briefcase,
  Building,
  HardHat,
  Share2,
  X,
  PlusCircle
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { formatPersianNumber } from "@/data/properties";
import PersianPriceInput from "@/components/PersianPriceInput";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import PropertySubmissionForm from "@/components/PropertySubmissionForm";
import { formatPriceCommas } from "@/lib/persianNumberWords";
import {
  getDealTypeLabel,
  normalizeSavedFilterCriteria,
  serializeCriteriaForStorage,
  serializeCriteriaToUrlParams,
  toPersianDigits
} from "@/lib/savedFilters";

const PROPERTY_TYPES_OPTIONS = [
  "آپارتمان مسکونی",
  "ویلایی / باغ‌ویلا",
  "زمین مسکونی",
  "کلنگی تجمیعی",
  "اداری و موقعیت اداری",
  "مستغلات دربست"
];

const AMENITY_OPTIONS = [
  { id: "parking", label: "پارکینگ سندی" },
  { id: "elevator", label: "آسانسور" },
  { id: "storage", label: "انباری سندی" },
  { id: "balcony", label: "بالکن / تراس" },
  { id: "master", label: "اتاق خواب مستر" },
  { id: "lobby", label: "لابی مجلل و لابی‌من" },
  { id: "pool", label: "استخر، سونا و جکوزی" },
  { id: "smart", label: "سیستم هوشمند (BMS)" }
];

const URGENCY_OPTIONS = [
  { id: "immediate", label: "فوری (کمتر از ۲ هفته)", badge: "فوریت بالا" },
  { id: "1month", label: "ظرف یک ماه آینده", badge: "معمول" },
  { id: "3months", label: "طی ۱ تا ۳ ماه", badge: "برنامه‌ریزی میان‌مدت" },
  { id: "flexible", label: "انعطاف‌پذیر و بدون عجله", badge: "بررسی گزینه‌ها" }
];

export type BuyerTab =
  | "overview"
  | "analytics"
  | "chat"
  | "alerts"
  | "favorites"
  | "saved_searches"
  | "barter"
  | "neshasst"
  | "settings";

interface BuyerRequestPost {
  id: number;
  title: string;
  district: string;
  address: string;
  type: string;
  propertyType: string;
  meters: number;
  bedrooms: number;
  floor?: number;
  totalFloors?: number;
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
  hasParking: boolean;
  hasElevator: boolean;
  hasStorage: boolean;
  hasBalcony: boolean;
  description: string;
  moderationStatus?: string;
  createdAt?: string;
}

interface UserProfileData {
  id: number;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  contact?: string;
  phone?: string;
  email?: string;
  isVerified?: boolean;
  role?: string;
}

interface DemandProfile {
  id: string;
  demandType: "buy" | "rent" | "barter";
  minBudget: string;
  maxBudget: string;
  desiredDistricts: string[];
  propertyTypes: string[];
  minMeters: string;
  minBedrooms: string;
  amenities: string[];
  urgency: string;
  additionalNotes: string;
}

interface BuyerProfileData {
  id?: number;
  demandType?: string;
  budgetLabel?: string;
  minBudgetTomans?: string | null;
  maxBudgetTomans?: string | null;
  desiredDistricts?: string | null;
  minMeters?: number | null;
  minBedrooms?: number | null;
  propertyTypes?: string | null;
  demandItemsJson?: string | null;
  amenities?: string | null;
  urgency?: string | null;
  additionalNotes?: string | null;
  barterAssetsJson?: string | null;
}

interface FavoriteProperty {
  id: number;
  title: string;
  district: string;
  meters: number;
  bedrooms: number;
  floor?: number;
  coverImage?: string;
  images?: string[];
  type?: string;
  propertyType?: string;
  priceTomans?: number;
  depositTomans?: number;
}

interface SavedSearchData {
  id: string;
  title: string;
  filters: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

interface NeshasstSessionData {
  id: number;
  title?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  status?: string;
  supervisorName?: string;
  agencyName?: string;
  locationType?: string;
  property?: {
    id: number;
    title: string;
    district: string;
  };
}

interface BarterAssetData {
  id: string;
  category: string;
  title: string;
  valuationTomans: string;
  cashDelta: string;
  deedType: string;
}

interface BuyerDashboardViewProps {
  initialTab?: BuyerTab;
  standaloneMode?: boolean;
}

export default function BuyerDashboardView({
  initialTab = "overview",
  standaloneMode = false
}: BuyerDashboardViewProps = {}) {
  const { baseUser, logout, updateBaseUser, toggleFavorite, currentRole, setCurrentRole } = useUser();
  const { isModuleEnabled } = useModules();
  const neshasstEnabled = isModuleEnabled("neshasst");
  const liveChatEnabled = isModuleEnabled("liveChat");
  const favoritesEnabled = isModuleEnabled("favorites");
  const botsEnabled = isModuleEnabled("messengerBots");
  const savedSearchesEnabled = isModuleEnabled("savedSearches");
  const barterEnabled = isModuleEnabled("barter");
  const [activeTab, setActiveTab] = useState<BuyerTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState<BuyerTab>(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }
  const effectiveTab: BuyerTab =
    (activeTab === "neshasst" && !neshasstEnabled) ||
    (activeTab === "chat" && !liveChatEnabled) ||
    (activeTab === "favorites" && !favoritesEnabled) ||
    (activeTab === "alerts" && !botsEnabled) ||
    (activeTab === "saved_searches" && !savedSearchesEnabled) ||
    (activeTab === "barter" && !barterEnabled)
      ? "overview"
      : activeTab;

  // Role Switcher & Delete Account States (Inside Settings)
  const [roleSwitching, setRoleSwitching] = useState(false);
  const [selectedNewRole, setSelectedNewRole] = useState<"buyer" | "seller" | "developer" | "agent" | "agency">("buyer");
  const [upgradeNationalCode, setUpgradeNationalCode] = useState("");
  const [upgradeLicenseCode, setUpgradeLicenseCode] = useState("");
  const [upgradeAgencyName, setUpgradeAgencyName] = useState("");
  const [upgradeNotes, setUpgradeNotes] = useState("");
  const [roleSuccessMsg, setRoleSuccessMsg] = useState<string | null>(null);
  const [roleErrorMsg, setRoleErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingUndoDelete, setPendingUndoDelete] = useState<PendingUndoItem | null>(null);
  const [shareProperty, setShareProperty] = useState<ShareableProperty | null>(null);

  const handleSwitchRole = async (newRole: "buyer" | "seller" | "developer" | "agent" | "agency") => {
    if (newRole === currentRole) return;
    setRoleSwitching(true);
    setRoleErrorMsg(null);
    setRoleSuccessMsg(null);
    try {
      const res = await fetch("/api/profile/role", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: newRole,
          nationalCode: upgradeNationalCode,
          licenseCode: upgradeLicenseCode,
          agencyName: upgradeAgencyName,
          notes: upgradeNotes
        })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.pendingApproval) {
          setRoleSuccessMsg(
            data.message || "درخواست ارتقای رسته کاربری شما ثبت شد و پس از بررسی و تأیید مدیریت فعال خواهد شد."
          );
        } else {
          setCurrentRole(newRole);
          if (baseUser) {
            const updated = { ...baseUser, selectedCategory: newRole };
            localStorage.setItem("yekhoone_base_user", JSON.stringify(updated));
          }
          localStorage.setItem("yekhoone_user_role", newRole);
          setRoleSuccessMsg("رسته کاربری شما با موفقیت تغییر یافت. صفحه در حال به‌روزرسانی است...");
          setTimeout(() => {
            window.location.reload();
          }, 1000);
        }
      } else {
        setRoleErrorMsg(data.error || "خطا در تغییر رسته کاربری.");
      }
    } catch (e) {
      setRoleErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setRoleSwitching(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch("/api/auth/delete-account", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-Confirm-Delete": "true"
        },
        body: JSON.stringify({ confirmDelete: "DELETE_MY_ACCOUNT" })
      });
      if (res.ok) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("yekhoone_base_user");
          localStorage.setItem("yekhoone_user_role", "guest");
          localStorage.removeItem("yekhoone_buyer_profile");
          localStorage.removeItem("yekhoone_seller_profile");
          localStorage.removeItem("yekhoone_agent_profile");
          localStorage.removeItem("yekhoone_agency_profile");
        }
        alert("حساب کاربری شما با موفقیت حذف گردید.");
        window.location.href = "/";
      } else {
        const data = await res.json();
        alert(data.error || "خطا در حذف حساب کاربری.");
      }
    } catch (e) {
      alert("خطا در برقراری ارتباط با سرور.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Loading & Action feedback
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [favoriteToast, setFavoriteToast] = useState<string | null>(null);

  // Authenticated Profile Data
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfileData | null>(null);
  const [criteriaCompleteness, setCriteriaCompleteness] = useState<number>(0);
  const [favorites, setFavorites] = useState<FavoriteProperty[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearchData[]>([]);
  const [neshasstSessions, setNeshasstSessions] = useState<NeshasstSessionData[]>([]);
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequestPost[]>([]);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  // Criteria Form State
  const [demandType, setDemandType] = useState<"buy" | "rent" | "barter">("buy");
  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [desiredDistricts, setDesiredDistricts] = useState<string[]>(["سعادت‌آباد", "شهرک غرب"]);
  const [minMeters, setMinMeters] = useState("100");
  const [minBedrooms, setMinBedrooms] = useState("2");
  const [selectedPropertyTypes, setSelectedPropertyTypes] = useState<string[]>(["آپارتمان مسکونی"]);
  const [demands, setDemands] = useState<DemandProfile[]>([
    {
      id: "demand-1",
      demandType: "buy",
      minBudget: "",
      maxBudget: "",
      desiredDistricts: ["سعادت‌آباد", "شهرک غرب"],
      propertyTypes: ["آپارتمان مسکونی"],
      minMeters: "100",
      minBedrooms: "2",
      amenities: ["parking", "elevator", "storage"],
      urgency: "1month",
      additionalNotes: ""
    }
  ]);
  const [activeDemandIndex, setActiveDemandIndex] = useState(0);
  const [isEditingCriteria, setIsEditingCriteria] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(["parking", "elevator", "storage"]);
  const [urgency, setUrgency] = useState("1month");
  const [additionalNotes, setAdditionalNotes] = useState("");

  // Personal Info Form State (Settings)
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Saved Searches Actions State
  const [isAddingSearch, setIsAddingSearch] = useState(false);
  const [newSearchTitle, setNewSearchTitle] = useState("");
  const [newSearchDealType, setNewSearchDealType] = useState("sale");
  const [newSearchDistrict, setNewSearchDistrict] = useState("سعادت‌آباد");
  const [newSearchCategory, setNewSearchCategory] = useState("آپارتمان مسکونی");
  const [newSearchQuery, setNewSearchQuery] = useState("");
  const [editingSearchId, setEditingSearchId] = useState<string | null>(null);
  const [editingSearchTitle, setEditingSearchTitle] = useState("");
  const [searchToast, setSearchToast] = useState<string | null>(null);

  // Barter Assets State
  const [barterAssets, setBarterAssets] = useState<BarterAssetData[]>([]);
  const [isAddingAsset, setIsAddingAsset] = useState(false);
  const [newAssetCategory, setNewAssetCategory] = useState("خودرو سواری");
  const [newAssetTitle, setNewAssetTitle] = useState("");
  const [newAssetValuation, setNewAssetValuation] = useState("");
  const [newAssetDelta, setNewAssetDelta] = useState("امکان پرداخت مابه‌التفاوت نقدی");
  const [newAssetDeed, setNewAssetDeed] = useState("سند رسمی قطعی");
  const [barterToast, setBarterToast] = useState<string | null>(null);

  // Multi-demand profile helpers (declared before loadBuyerData so React Compiler sees stable binding)
  const applyDemandToForm = (d: DemandProfile) => {
    setDemandType(d.demandType || "buy");
    setMinBudget(d.minBudget || "");
    setMaxBudget(d.maxBudget || "");
    setDesiredDistricts(Array.isArray(d.desiredDistricts) ? d.desiredDistricts : []);
    setSelectedPropertyTypes(Array.isArray(d.propertyTypes) ? d.propertyTypes : []);
    setMinMeters(d.minMeters || "");
    setMinBedrooms(d.minBedrooms || "2");
    setSelectedAmenities(Array.isArray(d.amenities) ? d.amenities : []);
    setUrgency(d.urgency || "1month");
    setAdditionalNotes(d.additionalNotes || "");
  };

  // Load all buyer data from /api/profile/buyer
  const loadBuyerData = async () => {
    try {
      setErrorMessage(null);
      const res = await fetch("/api/profile/buyer");
      if (!res.ok) {
        if (res.status === 401) return;
        throw new Error("خطا در دریافت اطلاعات پروفایل متقاضی");
      }
      const data = await res.json();
      if (data.success) {
        if (data.user) {
          setUserProfile(data.user);
          setFirstName(data.user.firstName || "");
          setLastName(data.user.lastName || "");
        }
        if (data.buyerProfile) {
          const bp = data.buyerProfile;
          setBuyerProfile(bp);
          const normalizeBudgetVal = (val: string | null | undefined): string => {
            if (!val) return "";
            if (String(val).trim() === "توافقی") return "توافقی";
            const raw = String(val).replace(/[,_\s]/g, "");
            const n = Number(raw);
            if (!isNaN(n) && n > 0 && n < 1000) {
              return formatPriceCommas(n * 1_000_000_000);
            }
            return formatPriceCommas(val);
          };

          const initDemandType: "buy" | "rent" | "barter" =
            bp.demandType === "rent" || bp.demandType === "barter" ? bp.demandType : "buy";
          const initMinBudget = normalizeBudgetVal(bp.minBudgetTomans);
          const initMaxBudget = normalizeBudgetVal(bp.maxBudgetTomans);

          let initDistricts: string[] = [];
          if (bp.desiredDistricts) {
            try {
              const parsed = JSON.parse(bp.desiredDistricts);
              if (Array.isArray(parsed)) initDistricts = parsed;
            } catch {}
          }

          let initPropertyTypes: string[] = ["آپارتمان مسکونی"];
          if (bp.propertyTypes) {
            try {
              const parsed = JSON.parse(bp.propertyTypes);
              if (Array.isArray(parsed) && parsed.length > 0) initPropertyTypes = parsed;
            } catch {}
          }

          let initAmenities: string[] = ["parking", "elevator", "storage"];
          if (bp.amenities) {
            try {
              const parsed = JSON.parse(bp.amenities);
              if (Array.isArray(parsed)) initAmenities = parsed;
            } catch {}
          }

          const initMinMeters = bp.minMeters ? String(bp.minMeters) : "100";
          const initMinBedrooms = bp.minBedrooms !== undefined && bp.minBedrooms !== null ? String(bp.minBedrooms) : "2";
          const initUrgency = bp.urgency || "1month";
          const initNotes = bp.additionalNotes || "";

          let loadedDemands: DemandProfile[] = [];
          if (bp.demandItemsJson) {
            try {
              const parsedItems = JSON.parse(bp.demandItemsJson);
              if (Array.isArray(parsedItems) && parsedItems.length > 0 && "demandType" in parsedItems[0]) {
                loadedDemands = parsedItems;
              }
            } catch {}
          }

          if (loadedDemands.length === 0) {
            loadedDemands = [
              {
                id: "demand-1",
                demandType: initDemandType,
                minBudget: initMinBudget,
                maxBudget: initMaxBudget,
                desiredDistricts: initDistricts,
                propertyTypes: initPropertyTypes,
                minMeters: initMinMeters,
                minBedrooms: initMinBedrooms,
                amenities: initAmenities,
                urgency: initUrgency,
                additionalNotes: initNotes
              }
            ];
          }

          setDemands(loadedDemands);
          setActiveDemandIndex(0);
          applyDemandToForm(loadedDemands[0]);
          if (bp.barterAssetsJson) {
            try {
              const parsed = JSON.parse(bp.barterAssetsJson);
              if (Array.isArray(parsed)) setBarterAssets(parsed);
            } catch {}
          }
        }
        if (typeof data.criteriaCompleteness === "number") {
          setCriteriaCompleteness(data.criteriaCompleteness);
        }
        if (Array.isArray(data.favorites)) {
          setFavorites(data.favorites);
        }
        if (Array.isArray(data.savedSearches)) {
          setSavedSearches(data.savedSearches);
        }
        if (Array.isArray(data.neshasstSessions)) {
          setNeshasstSessions(data.neshasstSessions);
        }
        if (Array.isArray(data.buyerRequests)) {
          setBuyerRequests(data.buyerRequests);
        }
      }
    } catch (err: unknown) {
      console.error("BuyerDashboardView load error:", err);
      const msg = err instanceof Error ? err.message : "خطا در بارگذاری اطلاعات";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadBuyerData();
  }, []);

  // Toggle district pill
  const toggleDistrict = (district: string) => {
    if (desiredDistricts.includes(district)) {
      setDesiredDistricts(desiredDistricts.filter((d) => d !== district));
    } else {
      setDesiredDistricts([...desiredDistricts, district]);
    }
  };

  // Toggle property type
  const togglePropertyType = (type: string) => {
    if (selectedPropertyTypes.includes(type)) {
      setSelectedPropertyTypes(selectedPropertyTypes.filter((t) => t !== type));
    } else {
      setSelectedPropertyTypes([...selectedPropertyTypes, type]);
    }
  };

  const snapshotCurrentDemand = (): DemandProfile => ({
    id: demands[activeDemandIndex]?.id || `demand-${Date.now()}`,
    demandType,
    minBudget,
    maxBudget,
    desiredDistricts,
    propertyTypes: selectedPropertyTypes,
    minMeters,
    minBedrooms,
    amenities: selectedAmenities,
    urgency,
    additionalNotes
  });

  const handleSelectDemand = (index: number) => {
    if (index === activeDemandIndex || index < 0 || index >= demands.length) return;
    const updated = demands.map((d, i) => (i === activeDemandIndex ? snapshotCurrentDemand() : d));
    setDemands(updated);
    setActiveDemandIndex(index);
    applyDemandToForm(updated[index]);
    setErrorMessage(null);
    setSaveSuccess(false);
  };

  const handleAddNewDemand = () => {
    const updated = isEditingCriteria
      ? demands.map((d, i) => (i === activeDemandIndex ? snapshotCurrentDemand() : d))
      : demands;
    const newDemand: DemandProfile = {
      id: `demand-${Date.now()}`,
      demandType: "buy",
      minBudget: "",
      maxBudget: "",
      desiredDistricts: [],
      propertyTypes: ["آپارتمان مسکونی"],
      minMeters: "",
      minBedrooms: "2",
      amenities: ["parking", "elevator", "storage"],
      urgency: "1month",
      additionalNotes: ""
    };
    const nextDemands = [...updated, newDemand];
    setDemands(nextDemands);
    setActiveDemandIndex(nextDemands.length - 1);
    applyDemandToForm(newDemand);
    setIsEditingCriteria(true);
    setErrorMessage(null);
    setSaveSuccess(false);
  };

  const handleRemoveDemand = async (index: number) => {
    if (demands.length <= 1) return;
    const base = isEditingCriteria
      ? demands.map((d, i) => (i === activeDemandIndex ? snapshotCurrentDemand() : d))
      : demands;
    const updated = base.filter((_, i) => i !== index);
    const nextIdx = Math.min(
      activeDemandIndex === index ? 0 : activeDemandIndex > index ? activeDemandIndex - 1 : activeDemandIndex,
      updated.length - 1
    );
    setDemands(updated);
    setActiveDemandIndex(nextIdx);
    applyDemandToForm(updated[nextIdx]);
    setErrorMessage(null);

    try {
      const primary = updated[0];
      const res = await fetch("/api/profile/buyer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          demandType: primary.demandType,
          minBudgetTomans: primary.minBudget === "توافقی" ? "توافقی" : primary.minBudget.replace(/[,_\s]/g, "").trim() || null,
          maxBudgetTomans: primary.maxBudget === "توافقی" ? "توافقی" : primary.maxBudget.replace(/[,_\s]/g, "").trim() || null,
          desiredDistricts: primary.desiredDistricts,
          minMeters: primary.minMeters.trim() || null,
          minBedrooms: primary.minBedrooms.trim() || null,
          propertyTypes: primary.propertyTypes,
          demandItemsJson: updated,
          amenities: primary.amenities,
          urgency: primary.urgency,
          additionalNotes: primary.additionalNotes.trim() || null
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.buyerProfile) setBuyerProfile(data.buyerProfile);
      }
    } catch (err) {
      console.error("Failed to sync removed demand:", err);
    }
  };

  // Toggle amenity
  const toggleAmenity = (id: string) => {
    if (selectedAmenities.includes(id)) {
      setSelectedAmenities(selectedAmenities.filter((a) => a !== id));
    } else {
      setSelectedAmenities([...selectedAmenities, id]);
    }
  };

  // Remove property from favorites
  const handleRemoveFavorite = async (propertyId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Optimistic UI removal
    setFavorites((prev) => prev.filter((p) => p.id !== propertyId));
    if (toggleFavorite) {
      toggleFavorite(propertyId);
    }

    try {
      const res = await fetch(`/api/favorites?propertyId=${propertyId}`, {
        method: "DELETE"
      });
      if (!res.ok) {
        throw new Error("خطا در حذف ملک");
      }
      setFavoriteToast("ملک با موفقیت از نشان‌شده‌ها حذف شد.");
      setTimeout(() => setFavoriteToast(null), 3000);
    } catch (err) {
      console.error("Failed to delete favorite:", err);
      // Re-load to ensure accurate state on failure
      loadBuyerData();
    }
  };

  // Create new saved search
  const handleCreateSavedSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSearchTitle.trim()) return;

    try {
      const filters = serializeCriteriaForStorage({
        dealType: newSearchDealType as "sale" | "rent" | "barter" | "partnership" | "demand" | "all",
        districts: newSearchDistrict && newSearchDistrict !== "همه" ? [newSearchDistrict] : [],
        propertyType: newSearchCategory,
        search: newSearchQuery.trim()
      });

      const res = await fetch("/api/profile/buyer/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newSearchTitle.trim(),
          filters
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ایجاد جستجو");

      setSavedSearches((prev) => [data.savedSearch, ...prev]);
      setIsAddingSearch(false);
      setNewSearchTitle("");
      setNewSearchQuery("");
      setSearchToast("جستجوی جدید با موفقیت ذخیره شد.");
      setTimeout(() => setSearchToast(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در ثبت جستجو";
      alert(msg);
    }
  };

  // Rename saved search
  const handleRenameSavedSearch = async (id: string) => {
    if (!editingSearchTitle.trim()) return;
    try {
      const res = await fetch("/api/profile/buyer/saved-searches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          title: editingSearchTitle.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ویرایش عنوان");

      setSavedSearches((prev) =>
        prev.map((s) => (s.id === id ? { ...s, title: data.savedSearch.title } : s))
      );
      setEditingSearchId(null);
      setEditingSearchTitle("");
      setSearchToast("عنوان جستجو با موفقیت تغییر یافت.");
      setTimeout(() => setSearchToast(null), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در ویرایش عنوان";
      alert(msg);
    }
  };

  // Delete saved search
  const handleDeleteSavedSearch = async (id: string) => {
    if (!window.confirm("آیا از حذف این جستجوی ذخیره‌شده اطمینان دارید؟")) return;

    // Optimistic UI removal
    setSavedSearches((prev) => prev.filter((s) => s.id !== id));

    try {
      const res = await fetch(`/api/profile/buyer/saved-searches?id=${id}`, {
        method: "DELETE"
      });
      if (!res.ok) throw new Error("خطا در حذف جستجو");
      setSearchToast("جستجو با موفقیت حذف شد.");
      setTimeout(() => setSearchToast(null), 3000);
    } catch (err: unknown) {
      console.error(err);
      loadBuyerData();
    }
  };

  // Add Barter Asset
  const handleAddBarterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssetTitle.trim()) return;

    const newItem = {
      id: `asset-${Date.now()}`,
      category: newAssetCategory,
      title: newAssetTitle.trim(),
      valuationTomans: newAssetValuation.trim() || "توافقی کارشناسی",
      cashDelta: newAssetDelta,
      deedType: newAssetDeed
    };

    const updated = [newItem, ...barterAssets];
    setBarterAssets(updated);
    setIsAddingAsset(false);
    setNewAssetTitle("");
    setNewAssetValuation("");

    try {
      await fetch("/api/profile/buyer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barterAssetsJson: updated })
      });
      setBarterToast("دارایی جدید با موفقیت به کیف تهاتر افزوده شد.");
      setTimeout(() => setBarterToast(null), 3000);
    } catch (err) {
      console.error("Failed to sync barter asset:", err);
    }
  };

  // Remove Barter Asset
  const handleRemoveBarterAsset = async (id: string) => {
    const updated = barterAssets.filter((a) => a.id !== id);
    setBarterAssets(updated);

    try {
      await fetch("/api/profile/buyer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barterAssetsJson: updated })
      });
      setBarterToast("دارایی از کیف تهاتر حذف شد.");
      setTimeout(() => setBarterToast(null), 3000);
    } catch (err) {
      console.error("Failed to delete barter asset:", err);
    }
  };

  // Save criteria to /api/profile/buyer
  const handleSaveCriteria = async () => {
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);

    // Client-side budget validation
    const isMinAgreement = minBudget.trim() === "توافقی";
    const isMaxAgreement = maxBudget.trim() === "توافقی";
    const cleanMinStr = isMinAgreement ? "توافقی" : minBudget.replace(/[,_\s]/g, "").trim();
    const cleanMaxStr = isMaxAgreement ? "توافقی" : maxBudget.replace(/[,_\s]/g, "").trim();

    const parsedMin = !isMinAgreement && cleanMinStr ? parseFloat(cleanMinStr) : null;
    const parsedMax = !isMaxAgreement && cleanMaxStr ? parseFloat(cleanMaxStr) : null;

    if (parsedMin !== null && (isNaN(parsedMin) || parsedMin < 0)) {
      setErrorMessage("حداقل بودجه باید یک مقدار عددی مثبت باشد.");
      setSaving(false);
      return;
    }
    if (parsedMax !== null && (isNaN(parsedMax) || parsedMax < 0)) {
      setErrorMessage("سقف بودجه باید یک مقدار عددی مثبت باشد.");
      setSaving(false);
      return;
    }
    if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
      setErrorMessage("حداقل بودجه نمی‌تواند بیشتر از سقف بودجه باشد.");
      setSaving(false);
      return;
    }

    try {
      let finalBudgetLabel = "تعیین شده توسط متقاضی";
      if (isMinAgreement && isMaxAgreement) {
        finalBudgetLabel = "توافقی";
      } else if (isMinAgreement && parsedMax !== null) {
        finalBudgetLabel = `توافقی تا سقف ${formatPriceCommas(parsedMax)} تومان`;
      } else if (parsedMin !== null && isMaxAgreement) {
        finalBudgetLabel = `حداقل ${formatPriceCommas(parsedMin)} تومان (سقف توافقی)`;
      } else if (parsedMin !== null && parsedMax !== null) {
        finalBudgetLabel = `${formatPriceCommas(parsedMin)} تا ${formatPriceCommas(parsedMax)} تومان`;
      } else if (parsedMin !== null) {
        finalBudgetLabel = `حداقل ${formatPriceCommas(parsedMin)} تومان`;
      } else if (parsedMax !== null) {
        finalBudgetLabel = `تا سقف ${formatPriceCommas(parsedMax)} تومان`;
      } else if (isMinAgreement || isMaxAgreement) {
        finalBudgetLabel = "توافقی";
      }

      const latestDemands = demands.map((d, i) =>
        i === activeDemandIndex ? snapshotCurrentDemand() : d
      );
      setDemands(latestDemands);

      const primary = latestDemands[0] || snapshotCurrentDemand();
      const primaryMinAg = primary.minBudget.trim() === "توافقی";
      const primaryMaxAg = primary.maxBudget.trim() === "توافقی";
      const primaryMinClean = primaryMinAg ? "توافقی" : primary.minBudget.replace(/[,_\s]/g, "").trim();
      const primaryMaxClean = primaryMaxAg ? "توافقی" : primary.maxBudget.replace(/[,_\s]/g, "").trim();

      const res = await fetch("/api/profile/buyer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          demandType: primary.demandType,
          minBudgetTomans: primaryMinClean || null,
          maxBudgetTomans: primaryMaxClean || null,
          budgetLabel: activeDemandIndex === 0 ? finalBudgetLabel : undefined,
          desiredDistricts: primary.desiredDistricts,
          minMeters: primary.minMeters.trim() || null,
          minBedrooms: primary.minBedrooms.trim() || null,
          propertyTypes: primary.propertyTypes,
          demandItemsJson: latestDemands,
          amenities: primary.amenities,
          urgency: primary.urgency,
          additionalNotes: primary.additionalNotes.trim() || null
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در ذخیره‌سازی معیارها");
      }

      setSaveSuccess(true);
      setIsEditingCriteria(false);
      if (data.buyerProfile) {
        setBuyerProfile(data.buyerProfile);
      }
      // Re-fetch completeness calculation
      const refetch = await fetch("/api/profile/buyer");
      if (refetch.ok) {
        const d = await refetch.json();
        if (typeof d.criteriaCompleteness === "number") {
          setCriteriaCompleteness(d.criteriaCompleteness);
        }
      }
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در ارتباط با سرور";
      setErrorMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  // Save personal info in Settings tab
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(false);

    if (firstName.trim().length < 2) {
      setSettingsError("نام باید حداقل ۲ کاراکتر باشد.");
      return;
    }
    if (lastName.trim().length < 2) {
      setSettingsError("نام خانوادگی باید حداقل ۲ کاراکتر باشد.");
      return;
    }

    try {
      setSavingSettings(true);
      const res = await fetch("/api/profile/buyer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim()
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در به‌روزرسانی مشخصات");
      }

      setSettingsSuccess(true);
      if (data.user) {
        setUserProfile(data.user);
        if (updateBaseUser) {
          updateBaseUser({
            firstName: data.user.firstName,
            lastName: data.user.lastName,
            fullName: data.user.fullName
          });
        }
      }
      setTimeout(() => setSettingsSuccess(false), 3500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در ذخیره‌سازی";
      setSettingsError(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  // Helper: parsed districts for overview summary
  let parsedDistricts: string[] = [];
  if (buyerProfile?.desiredDistricts) {
    try {
      const p = JSON.parse(buyerProfile.desiredDistricts);
      if (Array.isArray(p)) parsedDistricts = p;
    } catch {}
  }

  // Helper: parsed property types & demand items for overview summary
  let parsedPropertyTypes: string[] = [];
  if (buyerProfile?.propertyTypes) {
    try {
      const p = JSON.parse(buyerProfile.propertyTypes);
      if (Array.isArray(p)) parsedPropertyTypes = p;
    } catch {}
  }

  let parsedDemands: DemandProfile[] = [];
  if (buyerProfile?.demandItemsJson) {
    try {
      const p = JSON.parse(buyerProfile.demandItemsJson);
      if (Array.isArray(p) && p.length > 0 && "demandType" in p[0]) parsedDemands = p;
    } catch {}
  }

  // Helper: demand intent label
  let demandIntentLabel = "خرید نقدی";
  if (buyerProfile?.demandType === "rent") {
    demandIntentLabel = "رهن و اجاره";
  } else if (buyerProfile?.demandType === "barter") {
    demandIntentLabel = "تهاتر و معاوضه";
  }

  const TAB_ITEMS: { id: BuyerTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: "overview", label: "پیشخوان و خلاصه", icon: Sparkles },
    ...(liveChatEnabled ? [{ id: "chat" as BuyerTab, label: "گفتگوها و چت", icon: MessageSquare }] : []),
    ...(botsEnabled ? [{ id: "alerts" as BuyerTab, label: "ربات‌ها و گوش‌به‌زنگ", icon: Radio }] : []),
    { id: "analytics", label: "آمار بازدید", icon: BarChart3 },
    { id: "settings", label: "تنظیمات و هویت", icon: Settings }
  ];

  const handleDeleteBuyerRequest = (propertyId: number) => {
    const target = buyerRequests.find((p) => p.id === propertyId);
    if (!target) return;
    if (!window.confirm("آیا از حذف این آگهی درخواست اطمینان دارید؟")) return;
    setBuyerRequests((prev) => prev.filter((p) => p.id !== propertyId));

    setPendingUndoDelete({
      id: `buyer-req-${propertyId}-${Date.now()}`,
      label: `حذف آگهی درخواست «${target.title}»`,
      sublabel: "تا ۵ ثانیه فرصت بازگشت دارید...",
      durationMs: 5000,
      onUndo: () => {
        setBuyerRequests((prev) =>
          prev.some((p) => p.id === target.id) ? prev : [target, ...prev]
        );
      },
      onCommit: async () => {
        try {
          const res = await fetch(`/api/properties/${propertyId}`, { method: "DELETE" });
          if (!res.ok) {
            loadBuyerData();
          }
        } catch {
          loadBuyerData();
        }
      }
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-4 rounded-3xl bg-slate-900/40 border border-slate-800">
        <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
        <span className="text-sm font-semibold text-slate-400">در حال دریافت اطلاعات میز کار متقاضی...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Tab Navigation Bar */}
      {!standaloneMode && (
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-800/80">
          {TAB_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 ${
                  isActive
                    ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                    : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" && tab.count > 0 && (
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full font-black ${
                      isActive
                        ? "bg-slate-950/30 text-slate-950"
                        : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                    }`}
                  >
                    {formatPersianNumber(tab.count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* TAB: CHAT INBOX */}
      {effectiveTab === "chat" && liveChatEnabled && <ChatInboxPanel />}

      {/* TAB: MESSENGER BOTS & ALERTS */}
      {activeTab === "alerts" && <MessengerAlertsPanel />}

      {/* TAB: VIEWS ANALYTICS */}
      {activeTab === "analytics" && <ViewsAnalyticsPanel />}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-fadeIn">
          {/* KPI Counters Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {/* KPI 1: Favorites */}
            <Link
              href="/profile/favorites"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">نشان‌شده‌ها</span>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Bookmark className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatPersianNumber(favorites.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">املاک ذخیره شده برای بازبینی</span>
            </Link>

            {/* KPI 2: Saved Searches */}
            <Link
              href="/profile/saved-searches"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">جستجوهای ذخیره‌شده</span>
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Search className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white">
                {formatPersianNumber(savedSearches.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">فیلترهای آماده با اجرای ۱ کلیکه</span>
            </Link>

            {/* KPI 3: Barter Assets */}
            <Link
              href="/profile/barter"
              className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-all group block"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400">کیف دارایی‌های تهاتر</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                {formatPersianNumber(barterAssets.length)}
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">دارایی‌های قابل معاوضه و تهاتر</span>
            </Link>

            {/* KPI 4: Neshasst Sessions */}
            {neshasstEnabled && (
              <Link
                href="/profile/neshasst"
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
            )}
          </div>

          {/* Buyer Request Posts Section */}
          <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">آگهی‌های درخواست ملک من</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30">
                    {formatPersianNumber(buyerRequests.length)} پست فعال
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  درخواست‌های ثبت‌شده شما همزمان در صفحه اصلی سایت و در این پیشخوان به صورت پست نمایش داده می‌شوند.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsRequestModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white text-xs font-black transition-all shadow-lg shadow-violet-500/20 shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>ثبت آگهی متقاضی</span>
              </button>
            </div>

            {buyerRequests.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl bg-slate-950/50 border border-dashed border-slate-800 space-y-3 max-w-lg mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center mx-auto">
                  <PlusCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-white">هنوز آگهی درخواستی ثبت نکرده‌اید</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    با ثبت آگهی متقاضی، نیاز ملکی خود را مشخص کنید تا به شکل پست در پروفایل شما و صفحه اصلی منتشر شود.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-violet-500/20 transition-all"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>ثبت اولین آگهی متقاضی</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {buyerRequests.map((req) => {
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
                      className="p-5 sm:p-6 rounded-3xl bg-slate-950/70 border border-violet-500/30 hover:border-violet-400/60 transition-all flex flex-col justify-between gap-4 shadow-lg"
                    >
                      <div className="space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-violet-500/20 text-violet-300 border border-violet-500/30">
                              درخواست متقاضی
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-200 border border-slate-700">
                              {dealLabel}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-semibold">{req.propertyType}</span>
                        </div>

                        <h4 className="text-base font-black text-white leading-snug">{req.title}</h4>

                        <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-400">بودجه:</span>
                          <span className="text-xs sm:text-sm font-black text-violet-300">{budgetDisplay}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 text-xs">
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

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{formatRelativePostedTime(req.createdAt)}</span>
                        </span>
                        <span>شناسه: #{req.id}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                        <Link
                          href={`/property/${req.id}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 text-xs font-bold transition-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>مشاهده آگهی</span>
                        </Link>
                        <Link
                          href={`/property/${req.id}/edit`}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold transition-all"
                          title="ویرایش درخواست ملک"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>ویرایش</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setShareProperty({
                              id: req.id,
                              title: req.title,
                              district: req.district,
                              priceLabel: budgetDisplay
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 text-xs font-bold transition-all cursor-pointer"
                          title="اشتراک‌گذاری آگهی"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>اشتراک</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBuyerRequest(req.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition-all"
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

      {/* TAB 3: FAVORITES */}
      {activeTab === "favorites" && (
        <div className="space-y-6 animate-fadeIn">
          {favoriteToast && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{favoriteToast}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-amber-400 fill-amber-400" />
                <span>املاک نشان‌شده شما</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-400 font-bold border border-slate-700">
                  {formatPersianNumber(favorites.length)} ملک
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                املاکی که جهت بررسی، مقایسه یا برگزاری جلسه نشست نشان‌گذاری کرده‌اید.
              </p>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700/60 self-start sm:self-auto"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span>جستجو و افزودن املاک بیشتر</span>
            </Link>
          </div>

          {favorites.length === 0 ? (
            <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto text-slate-500">
                <Bookmark className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">لیست نشان‌شده‌های شما خالی است</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  هنگام گشت‌وگذار در املاک صفحه اصلی یا نقشه هوشمند، با کلیک بر روی آیکون نشان (بوکمارک)، ملک به این بخش اضافه می‌شود.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all hover:scale-[1.02]"
              >
                <span>مشاهده کاتالوگ املاک</span>
                <ChevronLeft className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {favorites.map((prop) => {
                const cover =
                  (prop.coverImage && prop.coverImage.trim().length > 0 && prop.coverImage.trim()) ||
                  (Array.isArray(prop.images) &&
                    prop.images.find(
                      (img) => typeof img === "string" && img.trim().length > 0
                    )) ||
                  "/properties/p1.jpg";
                const dealTypeLabel =
                  prop.type === "rent"
                    ? "رهن و اجاره"
                    : prop.type === "barter"
                    ? "تهاتر دارایی"
                    : prop.type === "partnership"
                    ? "مشارکت در ساخت"
                    : "خرید مسکونی";

                const priceDisplay =
                  prop.type === "rent"
                    ? prop.depositTomans
                      ? `ودیعه: ${formatPersianNumber(prop.depositTomans)} تومان`
                      : "ودیعه و اجاره توافقی"
                    : prop.priceTomans
                    ? `${formatPersianNumber(prop.priceTomans)} تومان`
                    : "قیمت توافقی کارشناسی";

                return (
                  <div
                    key={prop.id}
                    className="group rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 overflow-hidden transition-all duration-300 flex flex-col shadow-lg hover:shadow-2xl"
                  >
                    {/* Image & Badges */}
                    <div className="relative aspect-[16/10] bg-slate-950 overflow-hidden">
                      <Image
                        src={cover}
                        alt={prop.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/40" />

                      {/* Top Badges */}
                      <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-xl bg-slate-950/80 backdrop-blur-md text-[11px] font-black text-amber-400 border border-amber-500/30">
                          {dealTypeLabel}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => handleRemoveFavorite(prop.id, e)}
                          title="حذف از نشان‌شده‌ها"
                          className="w-8 h-8 rounded-xl bg-slate-950/80 backdrop-blur-md text-rose-400 hover:text-white hover:bg-rose-600/80 border border-slate-700/80 flex items-center justify-center transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Bottom District & Type on Image */}
                      <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2 text-xs text-white">
                        <span title={prop.district} className="flex items-center gap-1 font-bold drop-shadow min-w-0 truncate">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="truncate">{prop.district}</span>
                        </span>
                        <span className="text-[11px] text-slate-300 font-semibold drop-shadow shrink-0 whitespace-nowrap">
                          {prop.propertyType || "مسکونی"}
                        </span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <h4 className="text-sm font-black text-white group-hover:text-amber-400 transition-colors line-clamp-1">
                          {prop.title}
                        </h4>

                        {/* Specs Pills */}
                        <div className="flex items-center gap-3 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
                            {formatPersianNumber(prop.meters)} متر
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <BedDouble className="w-3.5 h-3.5 text-slate-500" />
                            {formatPersianNumber(prop.bedrooms)} خواب
                          </span>
                          {prop.floor !== undefined && (
                            <>
                              <span>•</span>
                              <span>طبقه {formatPersianNumber(prop.floor)}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Pricing & CTA */}
                      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <span className="text-[10px] text-slate-500 block">ارزش اعلامی:</span>
                          <span className="text-xs sm:text-sm font-black text-amber-400">
                            {priceDisplay}
                          </span>
                        </div>

                        <Link
                          href={`/property/${prop.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-all group/btn"
                        >
                          <span>مشاهده فایل</span>
                          <ChevronLeft className="w-3.5 h-3.5 group-hover/btn:-translate-x-0.5 transition-transform" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SAVED SEARCHES */}
      {activeTab === "saved_searches" && (
        <div className="space-y-6 animate-fadeIn">
          {searchToast && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{searchToast}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Search className="w-5 h-5 text-blue-400" />
                <span>جستجوهای ذخیره‌شده و فیلترهای آماده</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-blue-400 font-bold border border-slate-700">
                  {formatPersianNumber(savedSearches.length)} فیلتر
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                فیلترهایی که ذخیره کرده‌اید را می‌توانید با یک کلیک روی صفحه اصلی اجرا نمایید.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAddingSearch(!isAddingSearch)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/20 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن جستجوی جدید</span>
            </button>
          </div>

          {/* New Search Form Modal / Expander */}
          {isAddingSearch && (
            <form
              onSubmit={handleCreateSavedSearch}
              className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-blue-500/30 space-y-4 shadow-xl animate-fadeIn"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-white">ذخیره یک فیلتر جستجوی اختصاصی</h4>
                <button
                  type="button"
                  onClick={() => setIsAddingSearch(false)}
                  className="text-slate-500 hover:text-white text-xs font-bold"
                >
                  انصراف
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">عنوان جستجو</label>
                  <input
                    type="text"
                    required
                    value={newSearchTitle}
                    onChange={(e) => setNewSearchTitle(e.target.value)}
                    placeholder="مثال: آپارتمان ۳ خوابه سعادت‌آباد"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500/50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">نوع معامله</label>
                  <select
                    value={newSearchDealType}
                    onChange={(e) => setNewSearchDealType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500/50"
                  >
                    <option value="sale">خرید مسکونی</option>
                    <option value="rent">رهن و اجاره</option>
                    <option value="barter">تهاتر دارایی</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">محله / منطقه</label>
                  <TehranDistrictSelect
                    value={newSearchDistrict}
                    onChange={(val) => setNewSearchDistrict(val)}
                    placeholder="انتخاب هوشمند محله یا منطقه..."
                    showLabels={false}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">دسته‌بندی</label>
                  <select
                    value={newSearchCategory}
                    onChange={(e) => setNewSearchCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500/50"
                  >
                    {PROPERTY_TYPES_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">کلیدواژه اختصاصی (اختیاری)</label>
                <input
                  type="text"
                  value={newSearchQuery}
                  onChange={(e) => setNewSearchQuery(e.target.value)}
                  placeholder="مثال: نوساز، مستر، لابی‌من"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500/50"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingSearch(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-md shadow-blue-600/20"
                >
                  ذخیره جستجو
                </button>
              </div>
            </form>
          )}

          {/* Saved Searches Grid */}
          {savedSearches.length === 0 ? (
            <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto text-slate-500">
                <Search className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">لیست جستجوهای ذخیره‌شده خالی است</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  با ایجاد فیلترهای از پیش آماده، می‌توانید در مراجعات بعدی با ۱ کلیک نتایج تازه را روی صفحه اصلی مشاهده فرمایید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddingSearch(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/20 transition-all hover:scale-[1.02]"
              >
                <span>افزودن اولین جستجو</span>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedSearches.map((item) => {
                const normalized = normalizeSavedFilterCriteria(item.filters || {});
                const runUrl = `/?${serializeCriteriaToUrlParams(normalized).toString()}`;
                const districtsList = normalized.districts || [];
                const munDist = normalized.municipalDistrict ?? null;

                const isEditing = editingSearchId === item.id;

                return (
                  <div
                    key={item.id}
                    className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingSearchTitle}
                            onChange={(e) => setEditingSearchTitle(e.target.value)}
                            className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/50 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSavedSearch(item.id)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black"
                          >
                            ثبت
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSearchId(null)}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-400 text-xs"
                          >
                            لغو
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-black text-white line-clamp-1">{item.title}</h4>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSearchId(item.id);
                                setEditingSearchTitle(item.title);
                              }}
                              title="تغییر نام جستجو"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSavedSearch(item.id)}
                              title="حذف جستجو"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Filter Chips */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {normalized.city && (
                          <span className="px-2.5 py-1 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-amber-400" />
                            {normalized.city}
                          </span>
                        )}
                        {normalized.dealType && normalized.dealType !== "all" && (
                          <span className="px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">
                            {getDealTypeLabel(normalized.dealType)}
                          </span>
                        )}
                        {munDist !== null && (
                          <span className="px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/25 font-bold">
                            کل منطقه {toPersianDigits(munDist)}
                          </span>
                        )}
                        {districtsList.map((nb) => (
                          <span
                            key={nb}
                            className="px-2.5 py-1 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 flex items-center gap-1"
                          >
                            <MapPin className="w-3 h-3 text-slate-500" />
                            {nb}
                          </span>
                        ))}
                        {normalized.propertyType && normalized.propertyType !== "همه" && (
                          <span className="px-2.5 py-1 rounded-xl bg-slate-950 text-slate-300 border border-slate-800">
                            {normalized.propertyType}
                          </span>
                        )}
                        {normalized.search && (
                          <span className="px-2.5 py-1 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            کلیدواژه: {normalized.search}
                          </span>
                        )}
                        {normalized.onlyVirtualTour && (
                          <span className="px-2.5 py-1 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
                            فقط تور ۳۶۰°
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Run CTA */}
                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR") : "به‌تازگی"}
                      </span>

                      <Link
                        href={runUrl}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/30 text-blue-400 text-xs font-black transition-all group"
                      >
                        <span>اجرای جستجو در سامانه</span>
                        <ExternalLink className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: BARTER WALLET */}
      {activeTab === "barter" && (
        <div className="space-y-6 animate-fadeIn">
          {barterToast && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{barterToast}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-emerald-400" />
                <span>کیف دارایی‌های تهاتر (Barter Wallet)</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-bold border border-slate-700">
                  {formatPersianNumber(barterAssets.length)} دارایی
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                دارایی‌های قابل معاوضه خود (خودرو، آپارتمان، زمین یا تجاری) را ثبت کنید تا با املاک متناسب تهاتر شوند.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAddingAsset(!isAddingAsset)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت دارایی جدید</span>
            </button>
          </div>

          {/* Add Asset Form Modal / Expander */}
          {isAddingAsset && (
            <form
              onSubmit={handleAddBarterAsset}
              className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-emerald-500/30 space-y-4 shadow-xl animate-fadeIn"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-white">معرفی دارایی برای تهاتر ملکی</h4>
                <button
                  type="button"
                  onClick={() => setIsAddingAsset(false)}
                  className="text-slate-500 hover:text-white text-xs font-bold"
                >
                  انصراف
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">دسته‌بندی دارایی</label>
                  <select
                    value={newAssetCategory}
                    onChange={(e) => setNewAssetCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="خودرو سواری">خودرو سواری (ایرانی یا خارجی)</option>
                    <option value="ملک مسکونی">ملک مسکونی (آپارتمان یا ویلا)</option>
                    <option value="زمین / باغ">زمین مسکونی یا باغ‌ویلا</option>
                    <option value="واحد تجاری / اداری">واحد تجاری یا اداری</option>
                    <option value="سایر دارایی‌های ارزشمند">سایر دارایی‌های ارزشمند</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-300">عنوان و مشخصات دارایی</label>
                  <input
                    type="text"
                    required
                    value={newAssetTitle}
                    onChange={(e) => setNewAssetTitle(e.target.value)}
                    placeholder="مثال: لکسوس NX مدل ۲۰۱۷ سفید بی‌رنگ یا آپارتمان ۸۵ متری پونک"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">ارزش تقریبی برآوردی (تومان)</label>
                  <input
                    type="text"
                    value={newAssetValuation}
                    onChange={(e) => setNewAssetValuation(e.target.value)}
                    placeholder="مثال: ۵,۵۰۰,۰۰۰,۰۰۰ یا توافقی کارشناسی"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">وضعیت سند و مدارک مالکیت</label>
                  <select
                    value={newAssetDeed}
                    onChange={(e) => setNewAssetDeed(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="سند رسمی قطعی">سند رسمی قطعی</option>
                    <option value="سند تک‌برگ عرصه و اعیان">سند تک‌برگ عرصه و اعیان</option>
                    <option value="قولنامه معتبر با کد رهگیری">قولنامه معتبر با کد رهگیری</option>
                    <option value="سند کمپانی / شناسنامه خودرو">سند کمپانی / شناسنامه خودرو</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300">شرایط مابه‌التفاوت نقدی</label>
                  <select
                    value={newAssetDelta}
                    onChange={(e) => setNewAssetDelta(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  >
                    <option value="امکان پرداخت مابه‌التفاوت نقدی">امکان پرداخت مابه‌التفاوت نقدی (سرک نقدی)</option>
                    <option value="دریافت سرک نقدی توافقی">دریافت سرک نقدی از ملک مقابل</option>
                    <option value="تهاتر سر به سر">تهاتر سر به سر بدون رد و بدل وجه</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingAsset(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md shadow-emerald-600/20"
                >
                  ثبت در کیف دارایی
                </button>
              </div>
            </form>
          )}

          {/* Barter Assets List */}
          {barterAssets.length === 0 ? (
            <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto text-slate-500">
                <ArrowRightLeft className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">کیف دارایی‌های تهاتر خالی است</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  اگر خودرو، ملک یا دارایی ارزشمندی دارید که مایل به معاوضه آن با املاک این سامانه هستید، آن را ثبت نمایید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddingAsset(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02]"
              >
                <span>ثبت اولین دارایی</span>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {barterAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        {asset.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBarterAsset(asset.id)}
                        title="حذف دارایی"
                        className="text-slate-500 hover:text-rose-400 p-1 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <h4 className="text-sm font-black text-white leading-snug">{asset.title}</h4>

                    <div className="space-y-1 pt-1 text-xs text-slate-400">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">ارزش تخمینی:</span>
                        <span className="font-bold text-white">{asset.valuationTomans}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">مدرک مالکیت:</span>
                        <span className="text-slate-300">{asset.deedType}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-800/80 text-[11px] text-amber-400/90 font-medium">
                    {asset.cashDelta}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: NESHASST CONTRACT SESSIONS */}
      {effectiveTab === "neshasst" && neshasstEnabled && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-purple-400" />
                <span>جلسات نشست و قرارداد (اتاق نشست رسمی)</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-purple-400 font-bold border border-slate-700">
                  {formatPersianNumber(neshasstSessions.length)} جلسه
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                نشست‌های حضوری یا آنلاین هماهنگ‌شده با دپارتمان‌های رسمی املاک و نظارت کارشناسان حقوقی.
              </p>
            </div>

            <Link
              href="/neshasst"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/30 text-purple-400 text-xs font-bold transition-all self-start sm:self-auto"
            >
              <span>آشنایی با قوانین اتاق نشست</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          {neshasstSessions.length === 0 ? (
            <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto text-slate-500">
                <Calendar className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">در حال حاضر جلسه نشستی برای شما تنظیم نشده است</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  هنگامی که ملکی را پسندیدید و با مشاور یا مالک به توافق اولیه رسیدید، جلسه رسمی تنظیم مبایعه‌نامه یا اجاره‌نامه با نظارت مدیر قرارداد در این بخش درج می‌گردد.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all"
              >
                <span>بازگشت به جستجوی املاک</span>
                <ChevronLeft className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {neshasstSessions.map((session) => {
                const isLive = session.status === "live";
                const isScheduled = session.status === "scheduled";
                const isConcluded = session.status === "concluded";

                const statusBadge = isLive ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    در حال برگزاری
                  </span>
                ) : isScheduled ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    <Clock className="w-3.5 h-3.5" />
                    برنامه‌ریزی‌شده
                  </span>
                ) : isConcluded ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    خاتمه‌یافته
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                    لغوشده
                  </span>
                );

                return (
                  <div
                    key={session.id}
                    className={`p-5 sm:p-6 rounded-3xl border transition-all flex flex-col justify-between space-y-4 ${
                      isLive
                        ? "bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/20 border-emerald-500/40 shadow-xl shadow-emerald-500/5"
                        : "bg-slate-900/60 border-slate-800"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        {statusBadge}
                        <span className="text-xs text-slate-400 font-bold">
                          {session.scheduledDate
                            ? new Date(session.scheduledDate).toLocaleDateString("fa-IR")
                            : "تاریخ تعیین شده"}
                          {session.scheduledTime && ` - ساعت ${session.scheduledTime}`}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-black text-white">
                          {session.title || "نشست هماهنگی و بررسی مدارک ملکی"}
                        </h4>
                        {session.property && (
                          <div className="flex items-center gap-1.5 text-xs text-amber-400 mt-1 font-semibold">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {session.property.title} ({session.property.district})
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1 text-xs text-slate-400">
                        {session.supervisorName && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">مدیر نشست / ناظر حقوقی:</span>
                            <span className="font-bold text-white">{session.supervisorName}</span>
                          </div>
                        )}
                        {session.agencyName && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">دپارتمان برگزارکننده:</span>
                            <span className="font-semibold text-slate-300">{session.agencyName}</span>
                          </div>
                        )}
                        {session.locationType && (
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">نحوه برگزاری:</span>
                            <span className="font-semibold text-slate-300">
                              {session.locationType === "online" ? "اتاق مجازی آنلاین" : "حضور در دفتر املاک"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {isLive && (
                      <Link
                        href={`/neshasst?sessionId=${session.id}`}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-emerald-500 to-emerald-600 hover:from-emerald-400 text-slate-950 font-black text-xs text-center shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-1.5"
                      >
                        <span>ورود فوری به اتاق جلسه آنلاین</span>
                        <ChevronLeft className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: SETTINGS & IDENTITY */}
      {activeTab === "settings" && (
        <div className="space-y-6 animate-fadeIn max-w-3xl">
          <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-6">
            <div>
              <h3 className="text-base font-black text-white">مشخصات هویتی و حساب کاربری</h3>
              <p className="text-xs text-slate-400 mt-1">
                اطلاعات شناسنامه‌ای و راه‌های ارتباطی ثبت‌شده شما در سامانه یه خونه.
              </p>
            </div>

            {settingsSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>مشخصات فردی شما با موفقیت در پایگاه داده به‌روزرسانی شد.</span>
              </div>
            )}

            {settingsError && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{settingsError}</span>
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">نام</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="مثال: آرش"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">نام خانوادگی</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="مثال: رادمنش"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500/50"
                  />
                </div>
              </div>

              {/* Read-Only Account Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">شماره همراه حساب (غیرقابل تغییر مستقیم)</label>
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span dir="ltr">{userProfile?.contact || userProfile?.phone || baseUser?.contact || "—"}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">پست الکترونیکی</label>
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span>{userProfile?.email || baseUser?.email || "ثبت نشده"}</span>
                  </div>
                </div>
              </div>

              {/* True Database Verification Status */}
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between gap-4 mt-2">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-white block">وضعیت احراز هویت متقاضی</span>
                  <span className="text-[11px] text-slate-400 block">
                    {userProfile?.isVerified || baseUser?.isVerified
                      ? "هویت شما با مدارک شناسایی تایید گردیده است."
                      : "احراز هویت اولیه؛ مدارک برای تایید نهایی در حال بررسی است."}
                  </span>
                </div>

                {userProfile?.isVerified || baseUser?.isVerified ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    احراز هویت شده
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-500/10 text-amber-400 border border-amber-500/30 shrink-0">
                    <AlertCircle className="w-3.5 h-3.5" />
                    در انتظار تایید هویت
                  </span>
                )}
              </div>

              <div className="pt-3 flex items-center justify-between">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all shadow-md shadow-amber-500/20 disabled:opacity-50"
                >
                  {savingSettings ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>ذخیره تغییرات مشخصات</span>
                </button>

                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-800/60 text-xs font-semibold text-slate-300 hover:text-rose-400 transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج از حساب</span>
                </button>
              </div>
            </form>
          </div>

          {/* DEDICATED SETTINGS SECTION: CHANGE USER CATEGORY (تغییر رسته کاربری) */}
          <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-white text-xs sm:text-sm">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>تغییر رسته کاربری</span>
              </div>
              <span className="text-[11px] text-slate-400">
                رسته فعال کنونی: <strong className="text-amber-400">متقاضی و خریدار مسکن</strong>
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              رسته کاربری شما در زمان ثبت‌نام تعیین گردیده است و نوع پنل و ابزارهای شما را مشخص می‌کند. در صورتی که تمایل دارید به عنوان مالک، سازنده، مشاور یا دپارتمان فعالیت کنید، رسته مورد نظر خود را انتخاب کرده و تایید فرمایید:
            </p>

            {roleSuccessMsg && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{roleSuccessMsg}</span>
              </div>
            )}

            {roleErrorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{roleErrorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {[
                { role: "buyer" as const, title: "متقاضی و خریدار مسکن", desc: "جستجوی ملک، رهن و اجاره، خرید، تهاتر دارایی و ذخیره فایل‌ها", icon: Sparkles, requiresApproval: false },
                { role: "seller" as const, title: "مالک شخصی", desc: "ثبت مستقیم ملک شخصی برای فروش، رهن، اجاره یا تهاتر", icon: KeyRound, requiresApproval: false },
                { role: "developer" as const, title: "سازنده و انبوه‌ساز شرکتی", desc: "مدیریت پروژه‌های ساختمانی، پیش‌فروش واحدها، رزومه و هویت حقوقی شرکت", icon: HardHat, requiresApproval: true },
                { role: "agent" as const, title: "مشاور رسمی املاک", desc: "فایلینگ تخصصی، همراهی مشتریان و حضور در اتاق نشست آنلاین", icon: Briefcase, requiresApproval: true },
                { role: "agency" as const, title: "دفتر یا سرپرست آژانس", desc: "پنل سازمانی دپارتمان، مدیریت مشاوران، فایلینگ و نظارت قرارداد", icon: Building, requiresApproval: true }
              ].map((r) => {
                const isSelected = selectedNewRole === r.role;
                const Icon = r.icon;
                return (
                  <div
                    key={r.role}
                    onClick={() => setSelectedNewRole(r.role)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 select-none ${
                      isSelected
                        ? "bg-amber-500/15 border-amber-500 text-white shadow-md shadow-amber-500/10 ring-1 ring-amber-500/60"
                        : "bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className={`p-2 rounded-xl shrink-0 ${isSelected ? "bg-amber-500 text-slate-950 font-bold" : "bg-slate-900 text-amber-400"}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className={`font-bold text-xs ${isSelected ? "text-amber-300" : "text-white"}`}>
                          {r.title}
                        </span>
                        {r.requiresApproval && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 font-bold">
                            نیازمند تأیید مدیریت
                          </span>
                        )}
                      </div>
                      <span className="block text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {r.desc}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {(selectedNewRole === "developer" || selectedNewRole === "agent" || selectedNewRole === "agency") && (
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-violet-500/30 space-y-3 animate-fadeIn">
                <div className="flex items-center gap-2 text-xs font-black text-violet-300">
                  <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>مدارک احراز هویت برای درخواست ارتقا به نقش حرفه‌ای</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  جهت حفظ امنیت و اعتبار مشاوران و دپارتمان‌های «یه خونه»، ارتقا به این رسته پس از بررسی و تأیید مدیریت فعال می‌شود.
                </p>
                <div className={`grid grid-cols-1 ${selectedNewRole === "agent" ? "" : "sm:grid-cols-2"} gap-3`}>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">کد ملی ۱۰ رقمی <span className="text-rose-400">*</span></label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={10}
                      value={upgradeNationalCode}
                      onChange={(e) => setUpgradeNationalCode(e.target.value)}
                      placeholder="0012345678"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  {selectedNewRole !== "agent" && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">
                        {selectedNewRole === "developer" ? "شماره پروانه انبوه‌سازی / صلاحیت ساخت" : "شماره پروانه کسب / جواز املاک"}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={upgradeLicenseCode}
                        onChange={(e) => setUpgradeLicenseCode(e.target.value)}
                        placeholder="مثال: 1403-8842"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                  )}
                </div>
                {(selectedNewRole === "agency" || selectedNewRole === "developer") && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">
                      {selectedNewRole === "developer" ? "نام شرکت یا گروه ساختمانی" : "نام دفتر یا دپارتمان املاک"} <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={upgradeAgencyName}
                      onChange={(e) => setUpgradeAgencyName(e.target.value)}
                      placeholder={selectedNewRole === "developer" ? "مثال: گروه ساختمانی آریا سازه" : "مثال: دپارتمان املاک پایتخت سعادت‌آباد"}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300">توضیحات و سوابق فعالیت (اختیاری)</label>
                  <input
                    type="text"
                    value={upgradeNotes}
                    onChange={(e) => setUpgradeNotes(e.target.value)}
                    placeholder="مثال: ۵ سال سابقه فعالیت در منطقه ۲ تهران"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end">
              <button
                type="button"
                disabled={roleSwitching || selectedNewRole === "buyer"}
                onClick={() => handleSwitchRole(selectedNewRole)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {roleSwitching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>
                  {selectedNewRole === "developer" || selectedNewRole === "agent" || selectedNewRole === "agency"
                    ? "ارسال درخواست ارتقای رسته برای تأیید مدیریت"
                    : "اعمال و ذخیره رسته کاربری جدید"}
                </span>
              </button>
            </div>
          </div>

          {/* DANGER ZONE: DELETE ACCOUNT (حذف حساب کاربری) */}
          <div className="p-6 rounded-3xl bg-rose-950/20 border border-rose-500/30 space-y-3.5">
            <div className="flex items-center gap-2 font-black text-rose-400 text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>منطقه حساس: حذف کامل حساب کاربری</span>
            </div>

            <p className="text-xs text-rose-200/80 leading-relaxed">
              با حذف حساب کاربری، تمامی داده‌های تقاضای مسکن، فایل‌های نشان‌شده، جستجوهای ذخیره‌شده و سوابق فعالیت شما برای همیشه و به صورت غیرقابل بازگشت از پایگاه داده حذف می‌گردد.
            </p>

            {confirmDelete ? (
              <div className="p-4 rounded-2xl bg-slate-950 border border-rose-500/40 space-y-3 animate-in fade-in">
                <p className="text-xs font-bold text-rose-300">
                  آیا کاملاً مطمئن هستید که می‌خواهید حساب کاربری خود را برای همیشه حذف فرمایید؟
                </p>
                <div className="flex items-center gap-2.5 justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDeleteAccount}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isDeleting ? "در حال حذف..." : "بله، حساب من را حذف کن"}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 hover:text-rose-200 text-xs font-bold transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>حذف حساب کاربری</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Modal: ثبت آگهی متقاضی */}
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
                  <h3 className="text-base sm:text-lg font-black text-white">ثبت آگهی متقاضی در «یه خونه»</h3>
                  <p className="text-[11px] text-slate-400">
                    پس از ثبت، درخواست شما هم در صفحه اصلی و هم به عنوان یک پست در پیشخوان شما نمایش داده می‌شود.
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
              onCancel={() => setIsRequestModalOpen(false)}
              onSuccess={() => {
                setTimeout(() => {
                  setIsRequestModalOpen(false);
                  setActiveTab("overview");
                  loadBuyerData();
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
