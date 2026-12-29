"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import MessengerAlertsPanel from "@/components/MessengerAlertsPanel";
import { useModules } from "@/context/ModulesContext";
import { UndoDeleteToast, type PendingUndoItem } from "@/components/UndoDeleteToast";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import PropertySoldToggleButton from "@/components/profile/PropertySoldToggleButton";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import BrandLogoUploader from "@/components/BrandLogoUploader";
import VerifiedBadge from "@/components/VerifiedBadge";
import ActiveAgentSearchPicker, { type ActiveAgentSuggestion } from "@/components/profile/ActiveAgentSearchPicker";

const AgencyCoveragePicker = dynamic(
  () => import("@/components/AgencyCoveragePicker"),
  {
    ssr: false,
    loading: () => (
      <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950/70 text-xs text-slate-400">
        در حال بارگذاری انتخابگر مناطق و نقشه...
      </div>
    )
  }
);
import {
  Building2,
  Bookmark,
  BarChart3,
  MessageSquare,
  Radio,
  Users,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Save,
  Plus,
  Sparkles,
  ArrowRightLeft,
  RefreshCw,
  UserCheck,
  UserPlus,
  X,
  Trash2,
  ArrowUpCircle,
  Search,
  AlertTriangle,
  Phone,
  Key,
  Settings,
  Share2,
  Clock,
  Edit3
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";

interface AgencyProperty {
  id: number;
  title: string;
  address: string;
  district: string;
  meters: number;
  bedrooms: number;
  createdAt?: string;
  moderationStatus?: string;
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
  images?: string | string[];
  isBarter?: boolean;
  isPartnership?: boolean;
  type?: string;
  agentName?: string;
  agentPhone?: string;
  lastAlgorithmicBump?: string | null;
}

interface AgentListItem {
  id: string;
  userId: string;
  name: string;
  phone: string;
  email?: string | null;
  role: string;
  specialtyDistrict: string;
  rating: number;
  dealsCount: number;
  activeListingsCount: number;
  isVerifiedByAgency?: boolean;
}

interface AgencyNeshasstSession {
  id: string;
  title?: string;
  status: string;
  scheduledDate: string;
  scheduledTime: string;
  propertyAddress?: string;
  hostAgentName?: string;
  hostAgencyName?: string;
  buyerName?: string;
  sellerName?: string;
  contractDraft?: string;
}

interface AgencyData {
  id?: string;
  name?: string;
  licenseNumber?: string | null;
  managerName?: string;
  supervisorName?: string | null;
  phone?: string;
  officePhone?: string | null;
  address?: string | null;
  logo?: string | null;
  province?: string | null;
  city?: string | null;
  description?: string | null;
  districtsCovered?: string | null;
  isVerified?: boolean;
}

interface AgencyMetrics {
  totalAgents: number;
  totalListings: number;
  saleCount: number;
  rentCount: number;
  barterCount: number;
  partnershipCount: number;
  totalSessions: number;
  activeSessions: number;
  concludedSessions: number;
  pendingInvitationsCount: number;
  acceptedInvitationsCount: number;
}

export default function AgencyDashboardView({
  initialTab = "listings",
  onOpenSettings
}: {
  initialTab?: "listings" | "agents" | "neshasst" | "barter_jv" | "chat" | "alerts" | "analytics" | "favorites" | "legal_settings";
  onOpenSettings?: () => void;
} = {}) {
  const { isModuleEnabled } = useModules();
  const neshasstEnabled = isModuleEnabled("neshasst");
  const liveChatEnabled = isModuleEnabled("liveChat");
  const favoritesEnabled = isModuleEnabled("favorites");
  const botsEnabled = isModuleEnabled("messengerBots");
  const agenciesEnabled = isModuleEnabled("agencies");
  const barterOrPartEnabled =
    isModuleEnabled("barter") || isModuleEnabled("partnership");
  const [activeTab, setActiveTab] = useState<"listings" | "agents" | "neshasst" | "barter_jv" | "chat" | "alerts" | "analytics" | "favorites" | "legal_settings">(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }
  const effectiveTab =
    (activeTab === "neshasst" && !neshasstEnabled) ||
    (activeTab === "chat" && !liveChatEnabled) ||
    (activeTab === "favorites" && !favoritesEnabled) ||
    (activeTab === "alerts" && !botsEnabled) ||
    (activeTab === "agents" && !agenciesEnabled) ||
    (activeTab === "barter_jv" && !barterOrPartEnabled)
      ? "listings"
      : activeTab;
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Agency Data
  const [agency, setAgency] = useState<AgencyData | null>(null);
  const [name, setName] = useState("دپارتمان املاک سرمایه‌گذاری سعادت‌آباد");
  const [licenseNumber, setLicenseNumber] = useState("۸۴۹۲۰۱");
  const [managerName, setManagerName] = useState("دکتر مهران حیدری");
  const [supervisorName, setSupervisorName] = useState("مهندس فرهمند (مدیر ارشد قراردادها)");
  const [phone, setPhone] = useState("۰۲۱۲۲۱۱۴۴۰۰");
  const [officePhone, setOfficePhone] = useState("۰۲۱۲۲۱۱۴۴۰۱");
  const [address, setAddress] = useState("تهران، سعادت‌آباد، میدان کاج، خیابان سرو غربی، پلاک ۲۴، ساختمان دپارتمان مرکزی");
  const [description, setDescription] = useState("دپارتمان تخصصی معاملات مسکن، فایلینگ انحصاری، تهاتر دارایی و مشارکت در ساخت منطقه ۲ و ۱ تهران.");
  const [districtsCovered, setDistrictsCovered] = useState<string[]>(["سعادت‌آباد", "شهرک غرب", "پونک", "نیاوران", "فرمانیه"]);
  const [logo, setLogo] = useState<string | null>(null);

  // Master lists
  const [agencyProperties, setAgencyProperties] = useState<AgencyProperty[]>([]);
  const [agentsList, setAgentsList] = useState<AgentListItem[]>([]);
  const [neshasstSessions, setNeshasstSessions] = useState<AgencyNeshasstSession[]>([]);
  const [metrics, setMetrics] = useState<AgencyMetrics | null>(null);

  // Filters & Search
  const [propertyFilter, setPropertyFilter] = useState("all");
  const [propertySearchQuery, setPropertySearchQuery] = useState("");
  const [agentSearchQuery, setAgentSearchQuery] = useState("");

  // Modals & Action States
  const [issuedTokenModal, setIssuedTokenModal] = useState<{
    phone: string;
    token: string;
    inviteUrl?: string;
    smsDelivered?: boolean;
    smsProvider?: string;
    agencyName: string;
  } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Agent Removal
  const [removingAgent, setRemovingAgent] = useState<AgentListItem | null>(null);
  const [isRemovingAgentLoading, setIsRemovingAgentLoading] = useState(false);

  // Direct Agent Creation & Existing Agent Linking & Join Requests
  const [pendingJoinRequests, setPendingJoinRequests] = useState<Array<{
    id: string;
    userId: string;
    nationalCode?: string | null;
    licenseCode?: string | null;
    specialtyDistrict?: string | null;
    createdAt: string;
    user: { id: string; fullName: string; contact: string; phone?: string | null };
  }>>([]);
  const [isCreatingAgent, setIsCreatingAgent] = useState(false);
  const [createAgentFirstName, setCreateAgentFirstName] = useState("");
  const [createAgentLastName, setCreateAgentLastName] = useState("");
  const [createAgentContact, setCreateAgentContact] = useState("");
  const [createAgentPassword, setCreateAgentPassword] = useState("");
  const [createAgentDistrict, setCreateAgentDistrict] = useState("");
  const [createAgentLoading, setCreateAgentLoading] = useState(false);
  const [createAgentError, setCreateAgentError] = useState<string | null>(null);

  const [isAddingExistingAgent, setIsAddingExistingAgent] = useState(false);
  const [existingAgentContact, setExistingAgentContact] = useState("");
  const [selectedActiveAgent, setSelectedActiveAgent] = useState<ActiveAgentSuggestion | null>(null);
  const [addExistingLoading, setAddExistingLoading] = useState(false);
  const [addExistingError, setAddExistingError] = useState<string | null>(null);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);

  // Property Actions (Delete with 5s Undo)
  const [deletingProperty, setDeletingProperty] = useState<AgencyProperty | null>(null);
  const [isDeletingPropertyLoading, setIsDeletingPropertyLoading] = useState(false);
  const [pendingUndoDelete, setPendingUndoDelete] = useState<PendingUndoItem | null>(null);
  const [shareProperty, setShareProperty] = useState<ShareableProperty | null>(null);

  // Invitations Management State
  const [invitationsList, setInvitationsList] = useState<Array<{
    id: string;
    inviteePhone: string;
    status: string;
    expiresAt: string;
    createdAt: string;
    acceptedBy?: { id: string; fullName: string; phone?: string | null } | null;
  }>>([]);

  const showSuccess = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 5000);
  };

  useEffect(() => {
    let isMounted = true;
    async function loadAgencyData() {
      try {
        setLoading(true);
        const res = await fetch("/api/profile/agency");
        if (!res.ok) throw new Error("خطا در بارگذاری اطلاعات دپارتمان");
        const data = await res.json();
        if (isMounted && data.success) {
          if (data.agency) {
            setAgency(data.agency);
            if (data.agency.name) setName(data.agency.name);
            if (data.agency.licenseNumber) setLicenseNumber(data.agency.licenseNumber);
            if (data.agency.managerName) setManagerName(data.agency.managerName);
            if (data.agency.supervisorName) setSupervisorName(data.agency.supervisorName);
            if (data.agency.phone) setPhone(data.agency.phone);
            if (data.agency.officePhone) setOfficePhone(data.agency.officePhone);
            if (data.agency.address) setAddress(data.agency.address);
            if (data.agency.description) setDescription(data.agency.description);
            setLogo(data.agency.logo || null);
            if (data.agency.districtsCovered) {
              try {
                const parsed = JSON.parse(data.agency.districtsCovered);
                if (Array.isArray(parsed)) setDistrictsCovered(parsed);
              } catch {}
            }
          }
          if (data.agencyProperties) setAgencyProperties(data.agencyProperties);
          if (data.agentsList) setAgentsList(data.agentsList);
          if (data.pendingJoinRequests) setPendingJoinRequests(data.pendingJoinRequests);
          if (data.neshasstSessions) setNeshasstSessions(data.neshasstSessions);
          if (data.metrics) setMetrics(data.metrics);
        }

        // Fetch agency issued invitations
        const invRes = await fetch("/api/agency/invitations");
        if (invRes.ok) {
          const invData = await invRes.json();
          if (isMounted && Array.isArray(invData.invitations)) {
            setInvitationsList(invData.invitations);
          }
        }
      } catch (err: unknown) {
        console.error("Agency load error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadAgencyData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Save Legal & Admin Settings
  const reloadAgencySummary = async () => {
    try {
      const res = await fetch("/api/profile/agency");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        if (data.agentsList) setAgentsList(data.agentsList);
        if (data.pendingJoinRequests) setPendingJoinRequests(data.pendingJoinRequests);
        if (data.metrics) setMetrics(data.metrics);
      }
    } catch {}
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateAgentError(null);
    setCreateAgentLoading(true);
    try {
      const res = await fetch("/api/agency/agents/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: createAgentFirstName.trim(),
          lastName: createAgentLastName.trim(),
          contact: createAgentContact.trim(),
          password: createAgentPassword,
          specialtyDistrict: createAgentDistrict.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setCreateAgentError(data.error || "خطا در ثبت‌نام مشاور جدید");
      } else {
        showSuccess("مشاور جدید با موفقیت ثبت‌نام و به دپارتمان اضافه شد.");
        setIsCreatingAgent(false);
        setCreateAgentFirstName("");
        setCreateAgentLastName("");
        setCreateAgentContact("");
        setCreateAgentPassword("");
        setCreateAgentDistrict("");
        await reloadAgencySummary();
      }
    } catch {
      setCreateAgentError("خطا در ارتباط با سرور");
    } finally {
      setCreateAgentLoading(false);
    }
  };

  const handleAddExistingAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddExistingError(null);
    if (!selectedActiveAgent && !existingAgentContact.trim()) {
      setAddExistingError("لطفاً یک مشاور را از نتایج جستجو انتخاب کنید یا شماره موبایل ۱۱ رقمی او را وارد نمایید.");
      return;
    }
    setAddExistingLoading(true);
    try {
      const payload = selectedActiveAgent
        ? { agentUserId: selectedActiveAgent.id }
        : { contact: existingAgentContact.trim() };
      const res = await fetch("/api/agency/agents/add-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAddExistingError(data.error || "خطا در صدور دعوت‌نامه مشاور");
      } else {
        if (data.invitation?.token) {
          setIssuedTokenModal({
            phone: data.invitation.inviteePhone || selectedActiveAgent?.maskedPhone || existingAgentContact.trim(),
            token: data.invitation.token,
            inviteUrl: data.inviteUrl || data.invitation.inviteUrl,
            smsDelivered: Boolean(data.smsDelivery?.delivered),
            smsProvider: data.smsDelivery?.provider,
            agencyName: agency?.name || "دپارتمان املاک"
          });
          const invRes = await fetch("/api/agency/invitations");
          if (invRes.ok) {
            const invData = await invRes.json();
            if (Array.isArray(invData.invitations)) setInvitationsList(invData.invitations);
          }
        }
        showSuccess(data.message || "دعوت‌نامه رسمی برای مشاور صادر شد.");
        setIsAddingExistingAgent(false);
        setExistingAgentContact("");
        setSelectedActiveAgent(null);
        await reloadAgencySummary();
      }
    } catch {
      setAddExistingError("خطا در ارتباط با سرور");
    } finally {
      setAddExistingLoading(false);
    }
  };

  const handleJoinRequestAction = async (agentUserId: string, action: "approve" | "reject") => {
    setProcessingRequestId(agentUserId);
    try {
      const res = await fetch("/api/agency/agents/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentUserId, action })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showSuccess(action === "approve" ? "درخواست مشاور تأیید و به تیم اضافه شد." : "درخواست عضویت رد شد.");
        await reloadAgencySummary();
      } else {
        alert(data.error || "خطا در پردازش درخواست");
      }
    } catch {
      alert("خطا در ارتباط با سرور");
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleSaveLegal = async () => {
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/profile/agency", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          licenseNumber,
          managerName,
          supervisorName,
          phone,
          officePhone,
          address,
          description,
          districtsCovered,
          logo
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره‌سازی");
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setSaving(false);
    }
  };

  const handleAgencyLogoChange = async (nextLogo: string | null) => {
    setLogo(nextLogo);
    const res = await fetch("/api/profile/agency", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logo: nextLogo })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "خطا در ذخیره لوگوی دپارتمان");
    }
    setAgency((prev) => (prev ? { ...prev, logo: nextLogo } : prev));
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("yekhoone:brand-logo-updated", {
          detail: { role: "agency", logo: nextLogo }
        })
      );
    }
  };

  useEffect(() => {
    const onLogoUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ role?: string; logo?: string | null }>).detail;
      if (detail?.role === "agency") {
        setLogo(detail.logo ?? null);
        setAgency((prev) => (prev ? { ...prev, logo: detail.logo ?? null } : prev));
      }
    };
    window.addEventListener("yekhoone:brand-logo-updated", onLogoUpdated);
    return () => window.removeEventListener("yekhoone:brand-logo-updated", onLogoUpdated);
  }, []);

  // Revoke Agency Invitation (DELETE /api/agency/invitations)
  const handleRevokeInvitation = async (invId: string) => {
    setRevokingId(invId);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/agency/invitations?id=${invId}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در لغو دعوت‌نامه");

      setInvitationsList(prev =>
        prev.map(inv => (inv.id === invId ? { ...inv, status: "revoked" } : inv))
      );
      showSuccess("دعوت‌نامه با موفقیت لغو شد.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در لغو دعوت‌نامه");
    } finally {
      setRevokingId(null);
    }
  };

  // Remove Agent from Agency Roster (POST /api/agency/agents/remove)
  const handleConfirmRemoveAgent = async () => {
    if (!removingAgent) return;
    setIsRemovingAgentLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/agency/agents/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentUserId: removingAgent.userId,
          agentId: removingAgent.id
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در خروج مشاور از کادر");

      setAgentsList(prev => prev.filter(a => a.id !== removingAgent.id && a.userId !== removingAgent.userId));
      setRemovingAgent(null);
      showSuccess(data.message || "مشاور با موفقیت از کادر دپارتمان خارج گردید.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در برقراری ارتباط با سرور");
    } finally {
      setIsRemovingAgentLoading(false);
    }
  };

  // Delete Property Listing with 5-second Undo countdown (DELETE /api/properties/[id])
  const handleConfirmDeleteProperty = () => {
    if (!deletingProperty) return;
    const target = deletingProperty;
    setErrorMessage(null);
    setDeletingProperty(null);
    setAgencyProperties((prev) => prev.filter((p) => p.id !== target.id));

    setPendingUndoDelete({
      id: `agency-prop-${target.id}-${Date.now()}`,
      label: `حذف فایل «${target.title}»`,
      sublabel: "تا ۵ ثانیه فرصت بازگشت دارید...",
      durationMs: 5000,
      onUndo: () => {
        setAgencyProperties((prev) =>
          prev.some((p) => p.id === target.id) ? prev : [target, ...prev]
        );
        showSuccess("حذف فایل ملکی لغو شد و به فهرست بازگشت.");
      },
      onCommit: async () => {
        setIsDeletingPropertyLoading(true);
        try {
          const res = await fetch(`/api/properties/${target.id}`, { method: "DELETE" });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "خطا در حذف فایل ملکی");
          }
          showSuccess("فایل ملکی با موفقیت حذف گردید.");
        } catch (err: unknown) {
          setAgencyProperties((prev) =>
            prev.some((p) => p.id === target.id) ? prev : [target, ...prev]
          );
          setErrorMessage(err instanceof Error ? err.message : "خطا در حذف فایل ملکی");
        } finally {
          setIsDeletingPropertyLoading(false);
        }
      }
    });
  };

  // Filtered Properties
  const filteredProperties = useMemo(() => {
    return agencyProperties.filter(p => {
      // Type match
      let matchesType = true;
      if (propertyFilter === "sale") matchesType = p.type === "sale";
      else if (propertyFilter === "rent") matchesType = p.type === "rent";
      else if (propertyFilter === "barter") matchesType = Boolean(p.isBarter || p.type === "barter");
      else if (propertyFilter === "partnership") matchesType = Boolean(p.isPartnership || p.type === "partnership");

      if (!matchesType) return false;

      // Query search match
      if (propertySearchQuery.trim()) {
        const q = propertySearchQuery.trim().toLowerCase();
        const matchesTitle = p.title?.toLowerCase().includes(q);
        const matchesAddress = p.address?.toLowerCase().includes(q);
        const matchesDistrict = p.district?.toLowerCase().includes(q);
        const matchesAgent = p.agentName?.toLowerCase().includes(q);
        return matchesTitle || matchesAddress || matchesDistrict || matchesAgent;
      }

      return true;
    });
  }, [agencyProperties, propertyFilter, propertySearchQuery]);

  // Filtered Agents
  const filteredAgents = useMemo(() => {
    if (!agentSearchQuery.trim()) return agentsList;
    const q = agentSearchQuery.trim().toLowerCase();
    return agentsList.filter(a =>
      a.name?.toLowerCase().includes(q) ||
      a.phone?.includes(q) ||
      a.specialtyDistrict?.toLowerCase().includes(q) ||
      a.role?.toLowerCase().includes(q)
    );
  }, [agentsList, agentSearchQuery]);

  // Barter and JV Properties
  const barterAndJvProperties = useMemo(() => {
    return agencyProperties.filter(p => p.isBarter || p.isPartnership || p.type === "barter" || p.type === "partnership");
  }, [agencyProperties]);

  const totalAgentsCount = metrics?.totalAgents ?? agentsList.length;
  const totalListingsCount = metrics?.totalListings ?? agencyProperties.length;
  const activeSessionsCount = metrics?.activeSessions ?? neshasstSessions.filter(s => s.status === "live" || s.status === "scheduled").length;
  const pendingInvitationsCount = metrics?.pendingInvitationsCount ?? invitationsList.filter(i => i.status === "pending").length;

  return (
    <div className="space-y-6">
      {/* Toast Feedbacks */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button type="button" onClick={() => setSuccessToast(null)} className="text-emerald-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center gap-3 text-xs sm:text-sm animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>مشخصات حقوقی، پروانه کسب و اطلاعات دپارتمان با موفقیت ذخیره شد.</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 flex items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* One-Time Invitation Token Display Modal */}
      {issuedTokenModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-purple-500/40 p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">صدور موفقیت‌آمیز دعوت‌نامه رسمی</h3>
              </div>
              <button
                type="button"
                onClick={() => setIssuedTokenModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                دعوت‌نامه رسمی دپارتمان برای شماره همراه <strong className="text-white font-mono">{issuedTokenModal.phone}</strong> با موفقیت صادر شد.
              </p>

              {/* SMS Delivery Status */}
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  issuedTokenModal.smsDelivered
                    ? issuedTokenModal.smsProvider === "dev"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-200"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {issuedTokenModal.smsDelivered
                    ? issuedTokenModal.smsProvider === "dev"
                      ? "پیامک دارای لینک مستقیم در حالت آزمایشی (dev) صادر و در لاگ سرور ثبت شد."
                      : "پیامک رسمی «یه خونه» به همراه لینک مستقیم دعوت برای این شماره ارسال شد."
                    : "ارسال خودکار پیامک انجام نشد؛ لطفاً لینک مستقیم زیر را کپی و برای مشاور بفرستید."}
                </span>
              </div>

              {/* Direct Invite Link */}
              {issuedTokenModal.inviteUrl && (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-400">
                    لینک مستقیم دعوت‌نامه (ارسال‌شده در پیامک):
                  </label>
                  <div
                    dir="ltr"
                    className="p-3 rounded-xl bg-slate-950 border border-sky-500/30 font-mono text-sky-300 text-xs break-all select-all text-left"
                  >
                    {issuedTokenModal.inviteUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(issuedTokenModal.inviteUrl || "");
                      setLinkCopied(true);
                      setTimeout(() => setLinkCopied(false), 3000);
                    }}
                    className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-500/20 cursor-pointer"
                  >
                    {linkCopied ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                        <span>لینک مستقیم کپی شد!</span>
                      </>
                    ) : (
                      <span>کپی لینک مستقیم دعوت‌نامه</span>
                    )}
                  </button>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  کد اختصاصی امنیتی (اختیاری جهت ورود دستی در پروفایل):
                </label>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-purple-300 text-xs break-all select-all">
                  {issuedTokenModal.token}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(issuedTokenModal.token);
                  setTokenCopied(true);
                  setTimeout(() => setTokenCopied(false), 3000);
                }}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-purple-500/20 cursor-pointer"
              >
                {tokenCopied ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>کد امنیتی کپی شد!</span>
                  </>
                ) : (
                  <span>کپی کد اختصاصی دعوت‌نامه</span>
                )}
              </button>

              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 leading-relaxed">
                <strong>توجه امنیتی:</strong> به منظور حفاظت از محرمانگی اطلاعات، این کد اختصاصی تنها <strong>یک‌بار</strong> در این پنجره نمایش داده می‌شود و در سرور به صورت هش یک‌طرفه (SHA-256) نگهداری می‌گردد. لطفاً این کد را کپی کرده و در اختیار مشاور قرار دهید.
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setIssuedTokenModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium"
              >
                بستن پنجره
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Agent Confirmation Modal */}
      {removingAgent && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">تأیید خروج مشاور از کادر دپارتمان</h3>
              </div>
              <button
                type="button"
                disabled={isRemovingAgentLoading}
                onClick={() => setRemovingAgent(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                آیا از خروج مشاور <strong className="text-white">{removingAgent.name}</strong> ({removingAgent.phone}) از کادر رسمی دپارتمان اطمینان دارید؟
              </p>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-1.5 leading-relaxed">
                <p>• حساب کاربری و پرونده‌های شخصی مشاور محفوظ می‌ماند و حذف نخواهد شد.</p>
                <p>• وضعیت مشاور به «مشاور مستقل» تغییر یافته و دسترسی به فایل‌ها، مذاکرات و جلسات قرارداد این دپارتمان به صورت بلادرنگ قطع می‌گردد.</p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isRemovingAgentLoading}
                onClick={() => setRemovingAgent(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={isRemovingAgentLoading}
                onClick={handleConfirmRemoveAgent}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {isRemovingAgentLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال خروج...</span>
                  </>
                ) : (
                  <span>تأیید و خروج از دپارتمان</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Property Confirmation Modal */}
      {deletingProperty && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">تأیید حذف فایل ملکی</h3>
              </div>
              <button
                type="button"
                disabled={isDeletingPropertyLoading}
                onClick={() => setDeletingProperty(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                آیا از حذف دائمی فایل ملکی <strong className="text-white">{deletingProperty.title}</strong> از سامانه یک‌خونه اطمینان دارید؟
              </p>
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 leading-relaxed">
                <strong>حفاظت از قرارداد:</strong> چنانچه برای این فایل جلسه نشست یا قرارداد ثبت شده باشد، سامانه از حذف آن جلوگیری خواهد کرد.
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeletingPropertyLoading}
                onClick={() => setDeletingProperty(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={isDeletingPropertyLoading}
                onClick={handleConfirmDeleteProperty}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {isDeletingPropertyLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال حذف...</span>
                  </>
                ) : (
                  <span>حذف قطعی فایل</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Database-Backed KPI Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 text-center">
          <span className="block text-2xl font-black text-purple-400">
            {formatPersianNumber(totalListingsCount)}
          </span>
          <span className="text-xs text-slate-400 font-medium mt-1">کل فایل‌های دپارتمان</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 text-center">
          <span className="block text-2xl font-black text-blue-400">
            {formatPersianNumber(totalAgentsCount)}
          </span>
          <span className="text-xs text-slate-400 font-medium mt-1">مشاوران رسمی دپارتمان</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 text-center">
          <span className="block text-2xl font-black text-emerald-400">
            {formatPersianNumber(activeSessionsCount)}
          </span>
          <span className="text-xs text-slate-400 font-medium mt-1">اتاق قرارداد و نشست فعال</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 text-center">
          <span className="block text-2xl font-black text-amber-400">
            {formatPersianNumber(pendingInvitationsCount)}
          </span>
          <span className="text-xs text-slate-400 font-medium mt-1">دعوت‌نامه‌های معلق مشاوران</span>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => setActiveTab("listings")}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "listings"
              ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
              : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
          }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span>فایلینگ دپارتمان ({formatPersianNumber(totalListingsCount)})</span>
        </button>

        {agenciesEnabled && (
          <button
            type="button"
            onClick={() => setActiveTab("agents")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              effectiveTab === "agents"
                ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>مشاوران و رنج‌ها ({formatPersianNumber(totalAgentsCount)})</span>
          </button>
        )}

        {neshasstEnabled && (
          <button
            type="button"
            onClick={() => setActiveTab("neshasst")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              effectiveTab === "neshasst"
                ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>اتاق‌های نشست ({formatPersianNumber(neshasstSessions.length)})</span>
          </button>
        )}

        {barterOrPartEnabled && (
          <button
            type="button"
            onClick={() => setActiveTab("barter_jv")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              effectiveTab === "barter_jv"
                ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
            <span>تهاتر و مشارکت ({formatPersianNumber(barterAndJvProperties.length)})</span>
          </button>
        )}

        {liveChatEnabled && (
          <button
            type="button"
            onClick={() => setActiveTab("chat")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              effectiveTab === "chat"
                ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>گفتگوها و چت</span>
          </button>
        )}

        {botsEnabled && (
          <button
            type="button"
            onClick={() => setActiveTab("alerts")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              effectiveTab === "alerts"
                ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>ربات‌ها و گوش‌به‌زنگ</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("analytics")}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "analytics"
              ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
              : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
          <span>آمار بازدید</span>
        </button>

        {favoritesEnabled && (
          <button
            type="button"
            onClick={() => setActiveTab("favorites")}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              effectiveTab === "favorites"
                ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
                : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" />
            <span>نشان‌شده‌ها</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("legal_settings")}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
            activeTab === "legal_settings"
              ? "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20"
              : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800/60"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>اطلاعات حقوقی و پروانه</span>
        </button>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 bg-slate-900/60 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800/60"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>تنظیمات</span>
          </button>
        )}
      </div>

      {/* TAB: Chat Inbox */}
      {effectiveTab === "chat" && liveChatEnabled && <ChatInboxPanel />}

      {/* TAB: Messenger Bots & Alerts */}
      {activeTab === "alerts" && <MessengerAlertsPanel />}

      {/* TAB: Views Analytics */}
      {activeTab === "analytics" && <ViewsAnalyticsPanel />}

      {/* TAB: Bookmarked Properties */}
      {activeTab === "favorites" && <BookmarkedPropertiesPanel />}

      {/* TAB 1: Master Agency Listings */}
      {activeTab === "listings" && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="جستجو در فایل‌ها (عنوان، نشانی، محله، مشاور)..."
                value={propertySearchQuery}
                onChange={e => setPropertySearchQuery(e.target.value)}
                className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-white text-xs focus:outline-none focus:border-purple-500 transition-colors"
              />
              {propertySearchQuery && (
                <button
                  type="button"
                  onClick={() => setPropertySearchQuery("")}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/submit-property"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت مستقیم فایل سازمانی</span>
              </Link>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: "همه فایل‌های دپارتمان" },
              { id: "sale", label: "فروش قطعی" },
              { id: "rent", label: "رهن و اجاره" },
              { id: "barter", label: "معاوضه تهاتر" },
              { id: "partnership", label: "پروژه‌های مشارکت" }
            ].map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPropertyFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  propertyFilter === f.id
                    ? "bg-purple-600 text-white shadow-sm shadow-purple-500/20"
                    : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredProperties.length === 0 ? (
            <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-3">
              <Building2 className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">هیچ فایلی با معیارهای انتخابی یافت نشد.</p>
              <p className="text-xs text-slate-500">می‌توانید فیلترها را تغییر داده یا فایل جدیدی ثبت نمایید.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProperties.map(prop => {
                let firstImage: string | null = null;
                if (prop.images) {
                  try {
                    const parsed = typeof prop.images === "string" ? JSON.parse(prop.images) : prop.images;
                    if (Array.isArray(parsed)) {
                      const valid = parsed.find(
                        (img: unknown) => typeof img === "string" && img.trim().length > 0
                      );
                      if (valid) firstImage = valid.trim();
                    } else if (typeof parsed === "string" && parsed.trim().length > 0) {
                      firstImage = parsed.trim();
                    }
                  } catch {
                    if (typeof prop.images === "string" && prop.images.trim().length > 0) {
                      firstImage = prop.images.trim();
                    }
                  }
                }

                return (
                  <div
                    key={prop.id}
                    className="rounded-3xl bg-slate-900/60 border border-slate-800 overflow-hidden flex flex-col justify-between hover:border-purple-500/40 transition-all group"
                  >
                    <div className="relative h-48 w-full bg-slate-950 overflow-hidden">
                      {firstImage ? (
                        <Image
                          src={firstImage}
                          alt={prop.title}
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

                      <div className="absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center gap-1.5 pointer-events-none">
                        <span className="px-2 py-0.5 rounded-lg bg-purple-500 text-white text-[10px] font-bold">
                          فایل دپارتمان
                        </span>
                        {prop.isBarter && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-black">
                            تهاتر
                          </span>
                        )}
                        {prop.isPartnership && (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black">
                            مشارکت
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-purple-400 transition-colors">
                          {prop.title}
                        </h4>
                        <p className="text-xs text-slate-400 line-clamp-1 mt-1">
                          {prop.address}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-purple-300 font-medium mt-1">
                          <UserCheck className="w-3.5 h-3.5 text-purple-400" />
                          <span>مشاور پرونده: {prop.agentName || "دپارتمان مرکزی"}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-800/60">
                        <span className="text-slate-400">
                          {prop.meters} متر • {prop.bedrooms} خواب
                        </span>
                        <span className="font-extrabold text-amber-400">
                          {prop.totalPrice || (prop.rent ? `اجاره: ${prop.rent}` : "توافقی")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{formatRelativePostedTime(prop.createdAt)}</span>
                        </span>
                        <span>شناسه: #{prop.id}</span>
                      </div>

                      <div className="pt-2 flex items-center gap-2">
                        <Link
                          href={`/property/${prop.id}`}
                          className="flex-1 text-center py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all"
                        >
                          مشاهده
                        </Link>

                        <Link
                          href={`/property/${prop.id}/edit`}
                          className="px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-all"
                          title="ویرایش کامل آگهی"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>ویرایش</span>
                        </Link>

                        <PropertySoldToggleButton
                          propertyId={prop.id}
                          currentStatus={prop.moderationStatus}
                          compact
                          onStatusChanged={(nextStatus, msg) => {
                            setAgencyProperties((prev) =>
                              prev.map((item) =>
                                item.id === prop.id
                                  ? { ...item, moderationStatus: nextStatus }
                                  : item
                              )
                            );
                            setSuccessToast(msg);
                          }}
                        />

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
                          className="p-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 transition-all cursor-pointer"
                          title="اشتراک‌گذاری آگهی"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingProperty(prop)}
                          className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 transition-all"
                          title="حذف فایل ملکی"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Agent Roster & Team Governance */}
      {activeTab === "agents" && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-400" />
                <span>کادر مشاوران و رنج‌های معاملاتی دپارتمان</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                مدیریت مشاوران رسمی، پایش قراردادها، تخصیص رنج‌ها و سنجش رضایت مشتریان.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !isCreatingAgent;
                  setIsCreatingAgent(next);
                  setIsAddingExistingAgent(false);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-all shrink-0 ${
                  isCreatingAgent
                    ? "bg-emerald-500 text-slate-950 ring-2 ring-emerald-300 shadow-lg shadow-emerald-500/30 underline underline-offset-4"
                    : "bg-emerald-600/90 hover:bg-emerald-500 text-white shadow-md shadow-emerald-500/20"
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>ثبت‌نام مشاور جدید</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !isAddingExistingAgent;
                  setIsAddingExistingAgent(next);
                  setIsCreatingAgent(false);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-l from-sky-500 to-indigo-600 text-white font-bold text-xs transition-all shrink-0 ${
                  isAddingExistingAgent
                    ? "ring-2 ring-sky-300 shadow-lg shadow-sky-500/40 underline underline-offset-4"
                    : "shadow-md shadow-sky-500/20 opacity-95 hover:opacity-100"
                }`}
              >
                <Users className="w-4 h-4" />
                <span>دعوت مشاور (جستجو یا شماره)</span>
              </button>
            </div>
          </div>

          {/* Search Filter for Agents */}
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="جستجوی مشاور بر اساس نام، شماره همراه یا محله تخصصی..."
              value={agentSearchQuery}
              onChange={e => setAgentSearchQuery(e.target.value)}
              className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-white text-xs focus:outline-none focus:border-purple-500 transition-colors"
            />
            {agentSearchQuery && (
              <button
                type="button"
                onClick={() => setAgentSearchQuery("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Direct Create Agent Form */}
          {isCreatingAgent && (
            <form
              onSubmit={handleCreateAgent}
              className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-emerald-500/40 space-y-4 shadow-xl animate-in zoom-in-95"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>ثبت‌نام مستقیم مشاور جدید زیرمجموعه دپارتمان</span>
              </h3>

              {createAgentError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-bold">
                  {createAgentError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">نام</label>
                  <input
                    type="text"
                    required
                    value={createAgentFirstName}
                    onChange={(e) => setCreateAgentFirstName(e.target.value)}
                    placeholder="نام مشاور"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">نام خانوادگی</label>
                  <input
                    type="text"
                    required
                    value={createAgentLastName}
                    onChange={(e) => setCreateAgentLastName(e.target.value)}
                    placeholder="نام خانوادگی مشاور"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">شماره موبایل</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={createAgentContact}
                    onChange={(e) => setCreateAgentContact(e.target.value)}
                    placeholder="09123456789"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs text-left font-sans"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">کلمه عبور اولیه (حداقل ۶ کاراکتر)</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={createAgentPassword}
                    onChange={(e) => setCreateAgentPassword(e.target.value)}
                    placeholder="******"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs text-left font-sans"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">منطقه تخصصی (اختیاری)</label>
                  <input
                    type="text"
                    value={createAgentDistrict}
                    onChange={(e) => setCreateAgentDistrict(e.target.value)}
                    placeholder="مثلاً منطقه ۱ و ۳"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingAgent(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={createAgentLoading}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg disabled:opacity-50"
                >
                  {createAgentLoading ? "در حال ثبت..." : "ثبت‌نام و افزودن مشاور"}
                </button>
              </div>
            </form>
          )}

          {/* Unified Invite Agent Form (Live Search for Active Agents OR Raw Mobile Number for New Agents) */}
          {isAddingExistingAgent && (
            <form
              onSubmit={handleAddExistingAgent}
              className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-sky-500/40 space-y-4 shadow-xl animate-in zoom-in-95"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>دعوت مشاور (جستجو یا شماره)</span>
                </h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  برای دعوت <strong>مشاوران فعال در یه خونه</strong> نام، نام خانوادگی یا شماره موبایلشان را جستجو و انتخاب کنید؛ یا برای مشاوری که هنوز ثبت‌نام نکرده، شماره موبایل ۱۱ رقمی (با ۰۹) را وارد کنید تا کد دعوت امنیتی ۷ روزه صادر شود.
                </p>
              </div>

              {addExistingError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-bold">
                  {addExistingError}
                </div>
              )}

              <div className="max-w-lg space-y-1.5">
                <label className="block text-[11px] text-slate-300 font-bold">
                  جستجوی مشاور فعال در یه خونه یا ورود شماره موبایل جدید
                </label>
                <ActiveAgentSearchPicker
                  query={existingAgentContact}
                  onQueryChange={(val) => {
                    setExistingAgentContact(val);
                    if (addExistingError) setAddExistingError(null);
                  }}
                  selectedAgent={selectedActiveAgent}
                  onSelectAgent={(ag) => {
                    setSelectedActiveAgent(ag);
                    if (addExistingError) setAddExistingError(null);
                  }}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingExistingAgent(false);
                    setSelectedActiveAgent(null);
                    setExistingAgentContact("");
                    setAddExistingError(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={addExistingLoading || (!selectedActiveAgent && !existingAgentContact.trim())}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  {addExistingLoading ? "در حال ارسال دعوت‌نامه..." : "ارسال دعوت‌نامه به مشاور"}
                </button>
              </div>
            </form>
          )}

          {/* Pending Join Requests from Agents */}
          {pendingJoinRequests.length > 0 && (
            <div className="p-5 rounded-3xl bg-amber-500/5 border border-amber-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>درخواست‌های پیوستن مشاوران ({pendingJoinRequests.length})</span>
                </h3>
                <span className="text-[11px] text-slate-400">مشاورانی که هنگام ثبت‌نام نام آژانس شما را انتخاب کرده‌اند</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pendingJoinRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-bold text-white truncate">{req.user.fullName}</div>
                      <div className="text-[11px] text-slate-400 font-sans" dir="ltr">
                        {req.user.phone || req.user.contact}
                      </div>
                      {req.nationalCode && (
                        <div className="text-[10px] text-slate-500 flex items-center gap-2">
                          <span>کد ملی: {req.nationalCode}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={processingRequestId === req.userId}
                        onClick={() => handleJoinRequestAction(req.userId, "approve")}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold disabled:opacity-50"
                      >
                        تأیید و افزودن
                      </button>
                      <button
                        type="button"
                        disabled={processingRequestId === req.userId}
                        onClick={() => handleJoinRequestAction(req.userId, "reject")}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white text-[11px] font-bold disabled:opacity-50"
                      >
                        رد
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Agents Grid */}
          {filteredAgents.length === 0 ? (
            <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-3">
              <Users className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">هیچ مشاوری در این دپارتمان ثبت نشده است.</p>
              <p className="text-xs text-slate-500">از طریق دکمه «صدور دعوت‌نامه جدید»، مشاوران مورد نظر خود را به دپارتمان ملحق نمایید.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAgents.map(agent => (
                <div
                  key={agent.id}
                  className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between space-y-4 hover:border-purple-500/40 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white font-bold flex items-center justify-center text-lg shrink-0">
                        {agent.name ? agent.name.charAt(0) : "م"}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-white">{agent.name}</h4>
                          {agent.isVerifiedByAgency && (
                            <span title="عضو تأییدشده کادر دپارتمان">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-purple-400 font-semibold">{agent.role}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-800/60 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>حوزه تمرکز تخصصی:</span>
                      <span className="text-white font-medium">{agent.specialtyDistrict}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>فایل‌های فعال سازمانی:</span>
                      <span className="text-amber-400 font-bold">{formatPersianNumber(agent.activeListingsCount)} فایل</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>قراردادهای به سرانجام رسیده:</span>
                      <span className="text-emerald-400 font-bold">{formatPersianNumber(agent.dealsCount)} قرارداد</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>شاخص رضایت:</span>
                      <span className="text-yellow-400 font-bold">{agent.rating} ★</span>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <a
                      href={`tel:${agent.phone}`}
                      className="flex-1 text-center py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>تماس ({agent.phone})</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setRemovingAgent(agent)}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold transition-all flex items-center gap-1"
                      title="خروج مشاور از کادر دپارتمان"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>خروج از کادر</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Issued Invitations Management */}
          <div className="pt-6 border-t border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-purple-400" />
                  <span>دعوت‌نامه‌های رسمی صادرشده برای مشاوران</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  پایش وضعیت پذیرش، اعتبار زمانی و امکان لغو دعوت‌نامه‌های معلق.
                </p>
              </div>
              <span className="text-xs text-slate-400">
                {formatPersianNumber(invitationsList.length)} دعوت‌نامه
              </span>
            </div>

            {invitationsList.length === 0 ? (
              <div className="p-8 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
                <Users className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400">تاکنون دعوت‌نامه‌ای برای مشاوران صادر نشده است.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {invitationsList.map(inv => {
                  const isPending = inv.status === "pending";
                  const isAccepted = inv.status === "accepted";
                  const isRevoked = inv.status === "revoked";

                  return (
                    <div
                      key={inv.id}
                      className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-mono font-bold text-white" dir="ltr">
                            {inv.inviteePhone}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPending
                                ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                : isAccepted
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                : isRevoked
                                ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                                : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                            }`}
                          >
                            {isPending
                              ? "در انتظار پذیرش"
                              : isAccepted
                              ? "پذیرفته‌شده"
                              : isRevoked
                              ? "لغو شده"
                              : "منقضی شده"}
                          </span>
                        </div>

                        {inv.acceptedBy && (
                          <p className="text-xs text-emerald-300">
                            پذیرفته شده توسط: <strong>{inv.acceptedBy.fullName}</strong>
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between gap-3 text-xs">
                        <span className="text-[11px] text-slate-500">
                          {isPending ? "اعتبار: ۷ روز از زمان صدور" : "پایان چرخه دعوت‌نامه"}
                        </span>
                        {isPending && (
                          <button
                            type="button"
                            disabled={revokingId === inv.id}
                            onClick={() => handleRevokeInvitation(inv.id)}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold transition-all disabled:opacity-50"
                          >
                            {revokingId === inv.id ? "در حال لغو..." : "لغو دعوت‌نامه"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Neshasst Legal Supervision */}
      {effectiveTab === "neshasst" && neshasstEnabled && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center gap-3 text-xs text-purple-300 flex-1">
              <ShieldCheck className="w-5 h-5 text-purple-400 shrink-0" />
              <span>
                نظارت عالیه حقوقی: می‌توانید اتاق نشست آنلاین با کنترل محرمانگی تصویر و تغییر صدای خریدار و فروشنده تنظیم کنید.
              </span>
            </div>
            <Link
              href="/neshasst"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>ورود / تنظیم اتاق نشست</span>
            </Link>
          </div>

          {neshasstSessions.length === 0 ? (
            <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-4">
              <Calendar className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">در حال حاضر هیچ جلسه نشست فعالی برای این دپارتمان ثبت نشده است.</p>
              <p className="text-xs text-slate-500">همین حالا می‌توانید یک اتاق نشست جدید با تنظیمات محرمانگی دلخواه ایجاد کنید.</p>
              <Link
                href="/neshasst"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>تنظیم اولین اتاق نشست</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {neshasstSessions.map(session => (
                <div
                  key={session.id}
                  className="p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:border-purple-500/40 transition-all"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                        {session.status === "live" ? "در حال مذاکره رسمی" : "هماهنگ‌شده"}
                      </span>
                      <h4 className="text-sm sm:text-base font-bold text-white">{session.title}</h4>
                    </div>
                    <p className="text-xs text-slate-400">{session.propertyAddress}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span>زمان: {session.scheduledDate} ساعت {session.scheduledTime}</span>
                      <span>خریدار: <strong className="text-white">{session.buyerName || "محرمانه"}</strong></span>
                      <span>مالک: <strong className="text-white">{session.sellerName || "محرمانه"}</strong></span>
                      <span>مشاور پرونده: <strong className="text-purple-300">{session.hostAgentName}</strong></span>
                    </div>
                  </div>

                  <Link
                    href={`/neshasst?sessionId=${session.id}`}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-purple-500 to-indigo-600 hover:from-purple-400 text-white font-bold text-xs shrink-0 shadow-md shadow-purple-500/20 transition-all hover:scale-105 flex items-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>ورود به عنوان ناظر ارشد حقوقی</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Barter & JV Desk */}
      {activeTab === "barter_jv" && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-xs text-amber-300">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              میز تهاتر دارایی و مشارکت در ساخت: پرونده‌های با ارزش سنگین مالی که مستلزم ارزیابی کارشناسی خودرو، زمین یا تضامین بانکی سازنده برند می‌باشند.
            </span>
          </div>

          {barterAndJvProperties.length === 0 ? (
            <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-3">
              <ArrowRightLeft className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">هیچ فایل تهاتر یا مشارکت در ساختی در این دپارتمان ثبت نشده است.</p>
              <p className="text-xs text-slate-500">هنگام ثبت فایل‌های جدید می‌توانید گزینه‌های تهاتر و مشارکت در ساخت را فعال نمایید.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {barterAndJvProperties.map(prop => (
                <div key={prop.id} className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                      {prop.isBarter ? "تهاتر ملک" : "مشارکت در ساخت"}
                    </span>
                    <span className="text-[11px] text-slate-500">{prop.district}</span>
                  </div>
                  <h4 className="text-sm font-bold text-white">{prop.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    نشانی: {prop.address} • متراژ: {prop.meters} متر مربع
                  </p>
                  <div className="pt-2 flex justify-between items-center text-xs border-t border-slate-800 text-slate-400">
                    <span>مشاور مسئول: {prop.agentName || "دپارتمان مرکزی"}</span>
                    <Link
                      href={`/property/${prop.id}`}
                      className="text-purple-400 font-bold hover:underline"
                    >
                      مشاهده جزئیات پرونده
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Legal & Administrative Settings */}
      {activeTab === "legal_settings" && (
        <div className="max-w-3xl space-y-6">
          {/* Verification Status Card */}
          <div className={`p-5 rounded-3xl border ${
            agency?.isVerified
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-amber-500/10 border-amber-500/30 text-amber-300"
          } space-y-2`}>
            <div className="flex items-center gap-2 font-bold text-sm">
              {agency?.isVerified ? (
                <>
                  <VerifiedBadge size="md" title="دپارتمان املاک تأییدشده توسط سوپر ادمین" />
                  <span className="text-sky-300">دپارتمان دارای پروانه کسب و نشان رسمی تأیید شده است</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-amber-400" />
                  <span>نشان تأیید رسمی: در انتظار بررسی و استعلام اتحادیه املاک</span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {agency?.isVerified
                ? "مدارک صنفی، پروانه کسب و نشانی دفتر مرکزی این دپارتمان توسط تیم نظارت حقوقی یک‌خونه احراز گردیده است."
                : "به منظور حفظ امنیت معاملات ملکی، نشان تأیید رسمی پس از استعلام برخط شماره پروانه کسب توسط کارشناسان حقوقی سامانه فعال می‌گردد و از این بخش قابل تغییر دستی نیست."}
            </p>
          </div>

          <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-5 sm:p-7 space-y-6">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-400" />
                <span>اطلاعات حقوقی، پروانه کسب و مشخصات دپارتمان</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                این مشخصات به عنوان مشخصات رسمی دپارتمان بر روی قراردادها و کارت معرفی سازمانی درج می‌گردد.
              </p>
            </div>

            <BrandLogoUploader
              value={logo}
              onChange={handleAgencyLogoChange}
              label="لوگوی رسمی دپارتمان / آژانس املاک"
              helperText="لوگوی آژانس در معرفی دفتر و کارت‌های سازمانی نمایش داده می‌شود؛ پس از انتخاب امکان برش مربعی و بهینه‌سازی هوشمند دارد."
              accent="purple"
              fallbackIcon="agency"
              defaultPlaceholderUrl="/logo.jpg"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">نام رسمی دپارتمان / آژانس املاک</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">شماره پروانه کسب اتحادیه املاک تهران</label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={e => setLicenseNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">تلفن سانترال دپارتمان (خطوط ویژه)</label>
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نام مدیر عامل / دارنده جواز کسب</label>
                <input
                  type="text"
                  value={managerName}
                  onChange={e => setManagerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">سرپرست ارشد و ناظر حقوقی قراردادها</label>
                <input
                  type="text"
                  value={supervisorName}
                  onChange={e => setSupervisorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-bold focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">نشانی پستی دفتر مرکزی دپارتمان</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm font-medium focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="sm:col-span-2">
                <AgencyCoveragePicker
                  province={agency?.province || "تهران"}
                  city={agency?.city || "تهران"}
                  value={districtsCovered}
                  onChange={setDistrictsCovered}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveLegal}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-purple-500 to-indigo-600 hover:from-purple-400 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-500/20 transition-all disabled:opacity-50"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? "در حال ذخیره‌سازی..." : "ذخیره اطلاعات رسمی دپارتمان"}</span>
              </button>
            </div>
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
