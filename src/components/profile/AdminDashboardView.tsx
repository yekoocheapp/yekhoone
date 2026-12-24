"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import MessengerAlertsPanel from "@/components/MessengerAlertsPanel";
import CmsSiteControlPanel from "@/components/profile/cms/CmsSiteControlPanel";
import AdminEvidencePanel from "@/components/profile/AdminEvidencePanel";
import AdminFinancePanel from "@/components/profile/AdminFinancePanel";
import AdminOverviewPanel, {
  type AdminOverviewAuditLog,
  type AdminOverviewMetrics
} from "@/components/profile/AdminOverviewPanel";
import { useUser } from "@/context/UserContext";
import {
  ADMIN_ROLE_META,
  type AdminRole,
  VALID_ADMIN_ROLES,
  hasAdminPermission
} from "@/lib/cms/permissions";
import {
  ShieldAlert,
  Sliders,
  Bookmark,
  BarChart3,
  MessageSquare,
  Radio,
  Users,
  Building2,
  FileText,
  AlertTriangle,
  History,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  RefreshCw,
  Eye,
  Check,
  X,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Ban,
  Trash2,
  Wallet
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";

interface UserItem {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  contact: string;
  phone?: string | null;
  email?: string | null;
  role: string;
  adminRole?: string | null;
  effectiveAdminRole?: AdminRole | null;
  isVerified: boolean;
  agencyId?: string | null;
  agency?: { id: string; name: string } | null;
  _count?: { properties: number };
  createdAt: string;
}

interface AgencyItem {
  id: string;
  name: string;
  managerName: string;
  supervisorName?: string | null;
  licenseNumber?: string | null;
  phone: string;
  officePhone?: string | null;
  address?: string | null;
  isVerified: boolean;
  createdAt: string;
  _count?: { agents: number; properties: number; users: number };
}

interface ModerationReasonItem {
  code: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  weight: number;
  labelFa: string;
  detailFa: string;
}

interface ModerationAnalysisItem {
  id: string;
  mode: string;
  riskScore: number;
  verdict: "approve" | "review" | "hold_soft" | "block_pending_review";
  reasonsJson: string;
  adminSummaryFa: string;
  userHintFa?: string | null;
  trustScore: number;
  reportScore: number;
  suspectedRaid: boolean;
  engineVersion: string;
  updatedAt: string;
}

const AI_VERDICT_BADGES: Record<
  ModerationAnalysisItem["verdict"],
  { label: string; className: string }
> = {
  approve: {
    label: "سالم",
    className: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
  },
  review: {
    label: "نیازمند بررسی",
    className: "bg-amber-500/10 text-amber-300 border-amber-500/30"
  },
  hold_soft: {
    label: "مشکوک",
    className: "bg-orange-500/10 text-orange-300 border-orange-500/30"
  },
  block_pending_review: {
    label: "پرریسک",
    className: "bg-rose-500/15 text-rose-300 border-rose-500/40"
  }
};

const QUICK_REJECTION_TEMPLATES: Array<{ key: string; label: string; text: string }> = [
  {
    key: "unrealistic_price",
    label: "قیمت غیرواقعی",
    text: "قیمت اعلام‌شده با عرف محدوده و مشخصات ملک همخوانی ندارد. لطفاً قیمت واقعی را اصلاح و مجدداً ثبت نمایید."
  },
  {
    key: "irrelevant_image",
    label: "تصویر نامرتبط/بنر",
    text: "تصاویر بارگذاری‌شده مرتبط با ملک نیستند یا حاوی بنر/کارت ویزیت تبلیغاتی هستند. لطفاً تصویر واقعی ملک را درج کنید."
  },
  {
    key: "duplicate_listing",
    label: "آگهی تکراری",
    text: "این فایل پیش‌تر در سامانه ثبت شده است. برای جلوگیری از تکرار، لطفاً از به‌روزرسانی آگهی قبلی استفاده کنید."
  },
  {
    key: "suspected_fraud",
    label: "مشکوک به کلاهبرداری",
    text: "آگهی جهت بررسی‌های تکمیلی و امنیتی موقتاً تعلیق شد. در صورت مالکیت واقعی، می‌توانید از طریق پشتیبانی اقدام کنید."
  },
  {
    key: "inappropriate_content",
    label: "محتوای نامناسب",
    text: "متن یا تصاویر آگهی مغایر با قوانین و شئونات سامانه یه‌خونه است و امکان انتشار آن وجود ندارد."
  },
  {
    key: "incomplete_specs",
    label: "تناقض مشخصات",
    text: "برخی از مشخصات ثبت‌شده (مانند متراژ، تعداد خواب یا طبقه) با متن توضیحات تناقض دارد. لطفاً اطلاعات را اصلاح فرمایید."
  }
];

function parseModerationReasons(reasonsJson?: string | null): ModerationReasonItem[] {
  if (!reasonsJson) return [];
  try {
    const parsed = JSON.parse(reasonsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface PropertyItem {
  id: number;
  title: string;
  district: string;
  address: string;
  type: string;
  propertyType: string;
  meters: number;
  totalPrice?: string | null;
  rent?: string | null;
  deposit?: string | null;
  moderationStatus: "approved" | "pending" | "rejected" | "suspended";
  moderationComment?: string | null;
  moderationAnalysis?: ModerationAnalysisItem | null;
  user?: { id: string; fullName: string; contact: string; role: string } | null;
  agency?: { id: string; name: string; isVerified: boolean } | null;
  _count?: { neshasstSessions: number; favorites: number };
  createdAt: string;
}

interface ReportItem {
  id: string;
  reporterId: string;
  targetType: "property" | "user" | "agency";
  targetId: string;
  reason: string;
  description?: string | null;
  status: "pending" | "reviewing" | "resolved" | "dismissed";
  resolutionNote?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  reporter?: { id: string; fullName: string; contact: string; role: string };
  createdAt: string;
}

interface AuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

const ROLE_LABELS: Record<string, string> = {
  buyer: "متقاضی مسکن",
  seller: "مالک",
  developer: "انبوه‌ساز / شرکت سازنده",
  agent: "مشاور املاک",
  agency: "مدیر املاک",
  admin: "مدیر ارشد سیستم"
};

const MODERATION_LABELS: Record<string, { label: string; color: string }> = {
  approved: { label: "تأیید و منتشر شده", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
  pending: { label: "در انتظار ممیزی", color: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  rejected: { label: "رد انتشار", color: "bg-rose-500/10 text-rose-400 border-rose-500/30" },
  suspended: { label: "تعلیق موقت", color: "bg-slate-500/10 text-slate-400 border-slate-500/30" }
};

const REPORT_REASONS: Record<string, string> = {
  fraud: "کلاهبرداری یا مدارک جعلی",
  incorrect_price: "قیمت‌گذاری غیرواقعی یا صوری",
  duplicate: "فایل آگهی تکراری",
  inappropriate: "محتوا یا تصاویر نامناسب",
  non_responsive: "عدم پاسخگویی مالک یا مشاور",
  other: "سایر تخلفات"
};

interface RoleUpgradeRequestItem {
  id: string;
  userId: string;
  currentRole: string;
  requestedRole: string;
  nationalCode?: string | null;
  licenseCode?: string | null;
  agencyName?: string | null;
  notes?: string | null;
  status: string;
  adminComment?: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    contact: string;
    phone?: string | null;
    role: string;
    isVerified: boolean;
  };
}

export type AdminDashboardTab =
  | "overview"
  | "finance"
  | "cms"
  | "users"
  | "role_requests"
  | "agencies"
  | "properties"
  | "reports"
  | "evidence"
  | "audit_logs"
  | "chat"
  | "alerts"
  | "analytics"
  | "favorites";

export default function AdminDashboardView({
  initialTab = "overview",
  adminRole: propAdminRole
}: {
  initialTab?: AdminDashboardTab;
  adminRole?: AdminRole;
} = {}) {
  const { baseUser } = useUser();
  const effectiveAdminRole: AdminRole = propAdminRole || baseUser?.adminRole || "super_admin";
  const canManageUsers = hasAdminPermission(effectiveAdminRole, "users:manage");
  const canManageAdminRoles = hasAdminPermission(effectiveAdminRole, "users:manage_admin_roles");

  const [activeTab, setActiveTab] = useState<AdminDashboardTab>(initialTab);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }
  const [roleRequestsList, setRoleRequestsList] = useState<RoleUpgradeRequestItem[]>([]);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Overview Data
  const [overviewRange, setOverviewRange] = useState<"7d" | "30d">("7d");
  const [metrics, setMetrics] = useState<AdminOverviewMetrics | null>(null);
  const [recentAuditLogs, setRecentAuditLogs] = useState<AdminOverviewAuditLog[]>([]);

  // Users Tab State
  const [usersList, setUsersList] = useState<UserItem[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Agencies Tab State
  const [agenciesList, setAgenciesList] = useState<AgencyItem[]>([]);
  const [agencySearch, setAgencySearch] = useState("");
  const [updatingAgencyId, setUpdatingAgencyId] = useState<string | null>(null);

  // Properties Tab State
  const [propertiesList, setPropertiesList] = useState<PropertyItem[]>([]);
  const [propSearch, setPropSearch] = useState("");
  const [propStatusFilter, setPropStatusFilter] = useState("");
  const [moderatingPropId, setModeratingPropId] = useState<number | null>(null);
  const [moderationCommentInput, setModerationCommentInput] = useState("");
  const [moderationReasonTag, setModerationReasonTag] = useState<string>("");
  const [isRunningShadowScan, setIsRunningShadowScan] = useState(false);
  const [confirmBanDelete, setConfirmBanDelete] = useState(false);
  const [sendBanSmsToggle, setSendBanSmsToggle] = useState(true);
  const [notifyNetworkToggle, setNotifyNetworkToggle] = useState(true);
  const [suspendOthersToggle, setSuspendOthersToggle] = useState(true);
  const [selectedPropertyForModal, setSelectedPropertyForModal] = useState<PropertyItem | null>(null);

  // Reports Tab State
  const [reportsList, setReportsList] = useState<ReportItem[]>([]);
  const [reportStatusFilter, setReportStatusFilter] = useState("");
  const [resolvingReport, setResolvingReport] = useState<ReportItem | null>(null);
  const [resolutionNoteInput, setResolutionNoteInput] = useState("");
  const [isResolvingLoading, setIsResolvingLoading] = useState(false);

  // Audit Logs Tab State
  const [auditLogsList, setAuditLogsList] = useState<AuditLogItem[]>([]);
  const [auditActionFilter, setAuditActionFilter] = useState("");
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogItem | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  // 1. Fetch Overview Metrics
  const fetchOverview = useCallback(async (rangeOverride?: "7d" | "30d") => {
    try {
      setLoading(true);
      const activeRange = rangeOverride || overviewRange;
      const res = await fetch(`/api/admin/overview?range=${activeRange}`);
      if (!res.ok) throw new Error("خطا در بارگذاری آمار کلان سامانه");
      const data = await res.json();
      if (data.metrics) setMetrics(data.metrics);
      if (Array.isArray(data.recentAuditLogs)) setRecentAuditLogs(data.recentAuditLogs);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }, [overviewRange]);

  // 2. Fetch Users
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (userSearch) params.set("q", userSearch);
      if (userRoleFilter) params.set("role", userRoleFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در بارگذاری لیست کاربران");
      const data = await res.json();
      if (Array.isArray(data.users)) setUsersList(data.users);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در دریافت کاربران");
    } finally {
      setLoading(false);
    }
  }, [userSearch, userRoleFilter]);

  // 3. Fetch Agencies
  const fetchAgencies = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (agencySearch) params.set("q", agencySearch);
      const res = await fetch(`/api/admin/agencies?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در بارگذاری دپارتمان‌ها");
      const data = await res.json();
      if (Array.isArray(data.agencies)) setAgenciesList(data.agencies);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در دریافت دپارتمان‌ها");
    } finally {
      setLoading(false);
    }
  }, [agencySearch]);

  // 4. Fetch Properties for Moderation
  const fetchProperties = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (propSearch) params.set("q", propSearch);
      if (propStatusFilter) params.set("status", propStatusFilter);
      const res = await fetch(`/api/admin/properties?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در بارگذاری فایل‌های ملکی");
      const data = await res.json();
      if (Array.isArray(data.properties)) setPropertiesList(data.properties);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در دریافت املاک");
    } finally {
      setLoading(false);
    }
  }, [propSearch, propStatusFilter]);

  // 5. Fetch Reports
  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (reportStatusFilter) params.set("status", reportStatusFilter);
      const res = await fetch(`/api/admin/reports?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در بارگذاری گزارش‌ها");
      const data = await res.json();
      if (Array.isArray(data.reports)) setReportsList(data.reports);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در دریافت گزارش‌ها");
    } finally {
      setLoading(false);
    }
  }, [reportStatusFilter]);

  // 6. Fetch Audit Logs
  const fetchAuditLogs = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (auditActionFilter) params.set("action", auditActionFilter);
      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      if (!res.ok) throw new Error("خطا در بارگذاری دفترچه وقایع");
      const data = await res.json();
      if (Array.isArray(data.auditLogs)) setAuditLogsList(data.auditLogs);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در دریافت لاگ‌ها");
    } finally {
      setLoading(false);
    }
  }, [auditActionFilter]);

  const fetchRoleRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/role-requests");
      const data = await res.json();
      if (data.success && Array.isArray(data.requests)) {
        setRoleRequestsList(data.requests);
      }
    } catch {
      setErrorMessage("خطا در دریافت درخواست‌های ارتقای رسته.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRoleRequestAction = async (id: string, action: "approve" | "reject") => {
    setProcessingRequestId(id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/role-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setToastMessage(data.message || "وضعیت درخواست به‌روزرسانی شد.");
        fetchRoleRequests();
      } else {
        setErrorMessage(data.error || "خطا در بررسی درخواست.");
      }
    } catch {
      setErrorMessage("خطا در ارتباط با سرور.");
    } finally {
      setProcessingRequestId(null);
    }
  };

  useEffect(() => {
    let ignore = false;
    const timer = setTimeout(() => {
      if (ignore) return;
      if (activeTab === "overview") fetchOverview();
      else if (activeTab === "users") fetchUsers();
      else if (activeTab === "role_requests") fetchRoleRequests();
      else if (activeTab === "agencies") fetchAgencies();
      else if (activeTab === "properties") fetchProperties();
      else if (activeTab === "reports") fetchReports();
      else if (activeTab === "audit_logs") fetchAuditLogs();
    }, 0);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [activeTab, fetchOverview, fetchUsers, fetchRoleRequests, fetchAgencies, fetchProperties, fetchReports, fetchAuditLogs]);

  // User Actions: Toggle Verified & Change Role
  const handleToggleUserVerification = async (user: UserItem) => {
    setUpdatingUserId(user.id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, isVerified: !user.isVerified })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تغییر وضعیت تأیید");
      setUsersList(prev => prev.map(u => (u.id === user.id ? { ...u, isVerified: !u.isVerified } : u)));
      showToast(`وضعیت احراز هویت «${user.fullName}» به‌روزرسانی شد.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleUpdateUserRole = async (userId: string, newRole: string) => {
    setUpdatingUserId(userId);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: newRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تغییر نقش");
      setUsersList(prev =>
        prev.map(u =>
          u.id === userId
            ? {
                ...u,
                role: newRole,
                adminRole: data.user?.adminRole ?? (newRole === "admin" ? "moderator" : null),
                effectiveAdminRole: data.user?.effectiveAdminRole ?? (newRole === "admin" ? "moderator" : null)
              }
            : u
        )
      );
      showToast(`نقش کاربری با موفقیت به «${ROLE_LABELS[newRole] || newRole}» تغییر یافت.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در تغییر نقش");
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleUpdateAdminSubRole = async (userId: string, newAdminRole: AdminRole) => {
    setUpdatingUserId(userId);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, adminRole: newAdminRole })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تغییر سطح دسترسی مدیریتی");
      setUsersList(prev =>
        prev.map(u =>
          u.id === userId
            ? { ...u, adminRole: newAdminRole, effectiveAdminRole: newAdminRole }
            : u
        )
      );
      showToast(`نقش مدیریتی با موفقیت به «${ADMIN_ROLE_META[newAdminRole].shortLabel}» تغییر یافت.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در تغییر نقش مدیریتی");
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Agency Action: Toggle Verified
  const handleToggleAgencyVerification = async (agency: AgencyItem) => {
    setUpdatingAgencyId(agency.id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/agencies", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId: agency.id, isVerified: !agency.isVerified })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تغییر اعتبار دپارتمان");
      setAgenciesList(prev => prev.map(a => (a.id === agency.id ? { ...a, isVerified: !a.isVerified } : a)));
      showToast(`نشان رسمی و اعتبار دپارتمان «${agency.name}» به‌روزرسانی گردید.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setUpdatingAgencyId(null);
    }
  };

  // Experimental Shadow-Mode AI Batch Scan
  const handleRunShadowAiScan = async () => {
    setIsRunningShadowScan(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/properties/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در اجرای اسکن آزمایشی AI");
      await fetchProperties();
      showToast(data.message || "اسکن آزمایشی در حالت سایه انجام شد.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setIsRunningShadowScan(false);
    }
  };

  // Property Moderation Action
  const handleModerateProperty = async (propertyId: number, status: "approved" | "pending" | "rejected" | "suspended") => {
    setModeratingPropId(propertyId);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/properties", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          moderationStatus: status,
          moderationComment: moderationCommentInput.trim() || undefined,
          reasonTag: moderationReasonTag || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ممیزی فایل");

      setPropertiesList(prev =>
        prev.map(p =>
          p.id === propertyId
            ? { ...p, moderationStatus: status, moderationComment: moderationCommentInput.trim() || p.moderationComment }
            : p
        )
      );
      setSelectedPropertyForModal(null);
      setModerationCommentInput("");
      setModerationReasonTag("");
      showToast(data.message || "وضعیت ممیزی فایل ملکی با موفقیت ثبت شد.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در اعمال ممیزی");
    } finally {
      setModeratingPropId(null);
    }
  };

  // Delete property (+ optional evidence archive, user blacklist & legal SMS)
  const handleDeleteProperty = async (
    propertyId: number,
    options: {
      archiveFirst: boolean;
      blacklistUser: boolean;
      sendLegalSms: boolean;
      notifyNetwork?: boolean;
      suspendOtherListings?: boolean;
    }
  ) => {
    setModeratingPropId(propertyId);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/properties", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          archiveFirst: options.archiveFirst,
          blacklistUser: options.blacklistUser,
          sendLegalSms: options.sendLegalSms,
          notifyNetwork: options.notifyNetwork,
          suspendOtherListings: options.suspendOtherListings,
          reason: moderationCommentInput.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در حذف فایل");

      setPropertiesList(prev => prev.filter(p => p.id !== propertyId));
      setSelectedPropertyForModal(null);
      setModerationCommentInput("");
      setModerationReasonTag("");
      setConfirmBanDelete(false);
      showToast(data.message || "فایل با موفقیت حذف شد.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در حذف فایل");
    } finally {
      setModeratingPropId(null);
    }
  };

  // Report Resolution Action
  const handleResolveReport = async (status: "resolved" | "dismissed") => {
    if (!resolvingReport) return;
    setIsResolvingLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/admin/reports/${resolvingReport.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          resolutionNote: resolutionNoteInput.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ثبت رسیدگی به گزارش");

      setReportsList(prev =>
        prev.map(r =>
          r.id === resolvingReport.id
            ? { ...r, status, resolutionNote: resolutionNoteInput.trim() || r.resolutionNote }
            : r
        )
      );
      setResolvingReport(null);
      setResolutionNoteInput("");
      showToast(data.message || "رسیدگی به گزارش با موفقیت ثبت شد.");
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "خطا در ثبت نتیجه رسیدگی");
    } finally {
      setIsResolvingLoading(false);
    }
  };

  return (
    <div className="space-y-6 text-slate-100">
      {/* Toast Feedbacks */}
      {toastMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button type="button" onClick={() => setToastMessage(null)} className="text-emerald-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 flex items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Property Moderation Modal */}
      {selectedPropertyForModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-amber-500/40 p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">میز ممیزی و بازبینی فایل ملکی</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPropertyForModal(null);
                  setConfirmBanDelete(false);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-slate-400">عنوان فایل:</span>
                <p className="font-bold text-white text-sm">{selectedPropertyForModal.title}</p>
                <p className="text-slate-400">{selectedPropertyForModal.address} ({selectedPropertyForModal.district})</p>
                <p className="text-amber-400 font-extrabold mt-1">
                  {selectedPropertyForModal.totalPrice || selectedPropertyForModal.rent || "توافقی"}
                </p>
              </div>

              {selectedPropertyForModal.moderationAnalysis && (() => {
                const ai = selectedPropertyForModal.moderationAnalysis;
                const badge = AI_VERDICT_BADGES[ai.verdict] || AI_VERDICT_BADGES.approve;
                const reasons = parseModerationReasons(ai.reasonsJson);
                return (
                  <div className="p-3 rounded-2xl bg-slate-950/90 border border-sky-500/30 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-300">
                        تحلیل آزمایشی AI (حالت سایه · {ai.engineVersion})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${badge.className}`}>
                          {badge.label} · ریسک {formatPersianNumber(ai.riskScore)}/۱۰۰
                        </span>
                        <span className="px-2 py-0.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 text-[10px]">
                          اعتماد {formatPersianNumber(ai.trustScore)}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-300">{ai.adminSummaryFa}</p>
                    {ai.suspectedRaid && (
                      <p className="text-[11px] text-amber-300 font-bold">
                        ⚠ هشدار خرابکاری احتمالی (Raid): گزارش‌های این آگهی عمدتاً از حساب‌های تازه‌ساخته‌شده است.
                      </p>
                    )}
                    {reasons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {reasons.map((r, idx) => (
                          <span
                            key={`${r.code}-${idx}`}
                            title={r.detailFa}
                            className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] text-slate-200"
                          >
                            {r.labelFa}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5">
                  دلایل آماده (یک‌کلیک برای پر کردن پیام و ذخیره بازخورد آموزشی):
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {QUICK_REJECTION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => {
                        setModerationCommentInput(tpl.text);
                        setModerationReasonTag(tpl.key);
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all ${
                        moderationReasonTag === tpl.key
                          ? "bg-amber-500/20 border-amber-500/60 text-amber-200"
                          : "bg-slate-950 border-slate-700 text-slate-300 hover:border-amber-500/40"
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  یادداشت یا دلیل ممیزی (جهت اطلاع ثبت‌کننده):
                </label>
                <textarea
                  rows={3}
                  value={moderationCommentInput}
                  onChange={e => setModerationCommentInput(e.target.value)}
                  placeholder="مثال: قیمت اعلامی با نرخ میانگین منطقه ۲ مغایرت دارد..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-2 flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  disabled={moderatingPropId === selectedPropertyForModal.id}
                  onClick={() => handleModerateProperty(selectedPropertyForModal.id, "approved")}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>تأیید و انتشار عمومی</span>
                </button>

                <button
                  type="button"
                  disabled={moderatingPropId === selectedPropertyForModal.id}
                  onClick={() => handleModerateProperty(selectedPropertyForModal.id, "suspended")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
                >
                  <Ban className="w-4 h-4" />
                  <span>تعلیق موقت</span>
                </button>

                <button
                  type="button"
                  disabled={moderatingPropId === selectedPropertyForModal.id}
                  onClick={() => handleModerateProperty(selectedPropertyForModal.id, "rejected")}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  <span>رد انتشار فایل</span>
                </button>
              </div>

              {/* Severe Violation Actions: Permanent Delete / Evidence Archive / Blacklist + Legal SMS */}
              <div className="pt-3 border-t border-slate-800 space-y-2.5">
                {!confirmBanDelete ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={moderatingPropId === selectedPropertyForModal.id}
                      onClick={() =>
                        handleDeleteProperty(selectedPropertyForModal.id, {
                          archiveFirst: false,
                          blacklistUser: false,
                          sendLegalSms: false
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-rose-950/50 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 text-[11px] font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف کامل آگهی و عکس‌ها</span>
                    </button>

                    <button
                      type="button"
                      disabled={moderatingPropId === selectedPropertyForModal.id}
                      onClick={() => setConfirmBanDelete(true)}
                      className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/50 text-rose-200 text-[11px] font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>بایگانی مدرک + حذف + لیست سیاه کاربر</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/50 space-y-2.5">
                    <p className="text-[11px] text-rose-200 leading-relaxed">
                      <strong>تأیید اقدام شدید:</strong> تصاویر و متن این آگهی به‌عنوان مدرک در بایگانی خصوصی ذخیره می‌شوند، آگهی و فایل‌های عمومی آن پاک می‌شوند و شماره کاربر در <strong>لیست سیاه</strong> قرار می‌گیرد.
                    </p>
                    <label className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendBanSmsToggle}
                        onChange={(e) => setSendBanSmsToggle(e.target.checked)}
                        className="accent-rose-500"
                      />
                      <span>ارسال پیامک اخطار حقوقی (حق پیگیری قانونی) به خود کاربر متخلف</span>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyNetworkToggle}
                        onChange={(e) => setNotifyNetworkToggle(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <span>اعلان درون‌سیستمی بی‌طرف به آژانس و مخاطبین ۷ روز اخیر (بدون پیامک و بدون ذکر نوع جرم)</span>
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={suspendOthersToggle}
                        onChange={(e) => setSuspendOthersToggle(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <span>تعلیق موقت سایر آگهی‌های فعال این کاربر</span>
                    </label>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmBanDelete(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        disabled={moderatingPropId === selectedPropertyForModal.id}
                        onClick={() =>
                          handleDeleteProperty(selectedPropertyForModal.id, {
                            archiveFirst: true,
                            blacklistUser: true,
                            sendLegalSms: sendBanSmsToggle,
                            notifyNetwork: notifyNetworkToggle,
                            suspendOtherListings: suspendOthersToggle
                          })
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>اجرای قطعی بایگانی و لیست سیاه</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report Resolution Modal */}
      {resolvingReport && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-purple-500/40 p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">رسیدگی به گزارش تخلف</h3>
              </div>
              <button
                type="button"
                disabled={isResolvingLoading}
                onClick={() => setResolvingReport(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>نوع موجودیت:</span>
                  <span className="text-white font-bold">{resolvingReport.targetType}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>علت گزارش:</span>
                  <span className="text-amber-400 font-bold">{REPORT_REASONS[resolvingReport.reason] || resolvingReport.reason}</span>
                </div>
                {resolvingReport.description && (
                  <p className="text-slate-300 pt-1 border-t border-slate-800 mt-1">
                    توضیحات: {resolvingReport.description}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  یادداشت رسیدگی و نتیجه بررسی کارشناسی:
                </label>
                <textarea
                  rows={3}
                  value={resolutionNoteInput}
                  onChange={e => setResolutionNoteInput(e.target.value)}
                  placeholder="اقدامات انجام‌شده، استعلام یا تذکر داده‌شده به متخلف..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={isResolvingLoading}
                  onClick={() => handleResolveReport("dismissed")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
                >
                  رد گزارش / فاقد تخلف
                </button>
                <button
                  type="button"
                  disabled={isResolvingLoading}
                  onClick={() => handleResolveReport("resolved")}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>تأیید تخلف و مختومه شدن</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Details Modal */}
      {selectedAuditLog && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-purple-400" />
                <span>جزئیات رویداد نظارتی #{selectedAuditLog.id}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedAuditLog(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2 text-slate-300">
                <p>عامل: <strong className="text-white">{selectedAuditLog.actorName}</strong> ({selectedAuditLog.actorRole})</p>
                <p>عملیات: <strong className="text-amber-400 font-mono">{selectedAuditLog.action}</strong></p>
                <p>موجودیت: <strong className="text-white">{selectedAuditLog.targetType}</strong> ({selectedAuditLog.targetId})</p>
                <p>زمان: <strong className="text-slate-400 font-mono">{new Date(selectedAuditLog.createdAt).toLocaleString("fa-IR")}</strong></p>
              </div>

              <div>
                <span className="block text-slate-400 mb-1 font-bold">داده‌های رویداد (Sanitized Snapshot):</span>
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-purple-300 overflow-x-auto max-h-60" dir="ltr">
                  {selectedAuditLog.details ? JSON.stringify(JSON.parse(selectedAuditLog.details), null, 2) : "بدون جزئیات تکمیلی"}
                </pre>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAuditLog(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs"
              >
                بستن پنجره
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Tab Navigation (RBAC-filtered) */}
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-800/80">
        {[
          { id: "overview", label: "آمار کلان سامانه", icon: ShieldAlert, allowed: hasAdminPermission(effectiveAdminRole, "admin:overview") },
          { id: "finance", label: "حسابداری و مالی", icon: Wallet, allowed: hasAdminPermission(effectiveAdminRole, "finance:read") },
          { id: "cms", label: "مدیریت سایت (CMS)", icon: Sliders, allowed: hasAdminPermission(effectiveAdminRole, "cms:read") },
          { id: "users", label: "مدیریت کاربران و تیم", icon: Users, allowed: hasAdminPermission(effectiveAdminRole, "users:read") },
          { id: "role_requests", label: "درخواست‌های ارتقای رسته", icon: CheckCircle2, allowed: hasAdminPermission(effectiveAdminRole, "moderation:role_requests") },
          { id: "agencies", label: "احراز دپارتمان‌ها", icon: Building2, allowed: hasAdminPermission(effectiveAdminRole, "moderation:agencies") },
          { id: "properties", label: "میز ممیزی املاک", icon: FileText, allowed: hasAdminPermission(effectiveAdminRole, "moderation:properties") },
          { id: "reports", label: "گزارش‌های تخلف", icon: AlertTriangle, allowed: hasAdminPermission(effectiveAdminRole, "moderation:reports") },
          { id: "evidence", label: "بایگانی مدارک و لیست سیاه", icon: ShieldAlert, allowed: hasAdminPermission(effectiveAdminRole, "moderation:properties") },
          { id: "audit_logs", label: "دفترچه ثبت وقایع", icon: History, allowed: hasAdminPermission(effectiveAdminRole, "audit:read") },
          { id: "chat", label: "گفتگوها و چت", icon: MessageSquare, allowed: true },
          { id: "alerts", label: "ربات‌ها و گوش‌به‌زنگ", icon: Radio, allowed: true },
          { id: "analytics", label: "آمار بازدید", icon: BarChart3, allowed: true },
          { id: "favorites", label: "نشان‌شده‌ها", icon: Bookmark, allowed: true }
        ].filter(t => t.allowed).map(t => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as AdminDashboardTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all shrink-0 cursor-pointer ${
                isActive
                  ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                  : t.id === "cms"
                  ? "bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20"
                  : "bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: FINANCE, ACCOUNTING & PAYMENT GATEWAY */}
      {activeTab === "finance" && hasAdminPermission(effectiveAdminRole, "finance:read") && (
        <AdminFinancePanel
          canWrite={hasAdminPermission(effectiveAdminRole, "finance:write")}
          canExport={hasAdminPermission(effectiveAdminRole, "finance:export")}
        />
      )}

      {/* TAB: CMS SITE CONTROL CENTER */}
      {activeTab === "cms" && hasAdminPermission(effectiveAdminRole, "cms:read") && (
        <CmsSiteControlPanel />
      )}

      {/* TAB: EVIDENCE ARCHIVE & BLACKLIST */}
      {activeTab === "evidence" && hasAdminPermission(effectiveAdminRole, "moderation:properties") && (
        <AdminEvidencePanel canManageUsers={canManageUsers} />
      )}

      {/* TAB: CHAT INBOX */}
      {activeTab === "chat" && <ChatInboxPanel />}

      {/* TAB: MESSENGER BOTS & ALERTS */}
      {activeTab === "alerts" && <MessengerAlertsPanel />}

      {/* TAB: VIEWS ANALYTICS */}
      {activeTab === "analytics" && <ViewsAnalyticsPanel />}

      {/* TAB: BOOKMARKED PROPERTIES */}
      {activeTab === "favorites" && <BookmarkedPropertiesPanel />}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <AdminOverviewPanel
          metrics={metrics}
          recentAuditLogs={recentAuditLogs}
          loading={loading}
          range={overviewRange}
          onRangeChange={(nextRange) => {
            setOverviewRange(nextRange);
          }}
          onRefresh={() => void fetchOverview(overviewRange)}
          onNavigateTab={(tab) => setActiveTab(tab as AdminDashboardTab)}
          onSelectAuditLog={(log) => setSelectedAuditLog(log)}
        />
      )}

      {/* TAB 2: USERS */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="جستجوی کاربر با نام، شماره تماس یا ایمیل..."
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={userRoleFilter}
                onChange={e => setUserRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
              >
                <option value="">همه نقش‌ها</option>
                <option value="buyer">متقاضی مسکن</option>
                <option value="seller">مالک</option>
                <option value="developer">انبوه‌ساز / شرکت سازنده</option>
                <option value="agent">مشاور املاک</option>
                <option value="agency">مدیر املاک</option>
                <option value="admin">مدیر ارشد</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {usersList.map(u => (
              <div
                key={u.id}
                className="p-4 sm:p-5 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-slate-700 transition-all"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{u.fullName}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-bold">
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                    {u.role === "admin" && (
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                          ADMIN_ROLE_META[u.effectiveAdminRole || "super_admin"].badgeClass
                        }`}
                      >
                        {ADMIN_ROLE_META[u.effectiveAdminRole || "super_admin"].shortLabel}
                      </span>
                    )}
                    {u.isVerified ? (
                      <span className="flex items-center gap-1 text-[11px] text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>احراز شده</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        <span>تأیید نشده</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 font-mono">
                    <span>همراه: {u.contact}</span>
                    {u.agency && <span className="font-sans text-purple-300">دپارتمان: {u.agency.name}</span>}
                    <span className="font-sans text-slate-500">فایل‌ها: {formatPersianNumber(u._count?.properties || 0)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={u.role}
                    disabled={updatingUserId === u.id || !canManageUsers}
                    onChange={e => handleUpdateUserRole(u.id, e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500 disabled:opacity-50"
                  >
                    <option value="buyer">متقاضی مسکن</option>
                    <option value="seller">مالک / سازنده</option>
                    <option value="agent">مشاور املاک</option>
                    <option value="agency">مدیر دپارتمان</option>
                    {canManageAdminRoles && <option value="admin">تیم مدیریت (Admin)</option>}
                  </select>

                  {u.role === "admin" && canManageAdminRoles && (
                    <select
                      value={u.effectiveAdminRole || "super_admin"}
                      disabled={updatingUserId === u.id}
                      onChange={e => handleUpdateAdminSubRole(u.id, e.target.value as AdminRole)}
                      title="سطح دسترسی نقش مدیریتی (RBAC)"
                      className="px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/40 text-xs text-amber-200 focus:outline-none focus:border-amber-400 disabled:opacity-50"
                    >
                      {VALID_ADMIN_ROLES.map(r => (
                        <option key={r} value={r}>
                          {ADMIN_ROLE_META[r].shortLabel}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={updatingUserId === u.id || !canManageUsers}
                    onClick={() => handleToggleUserVerification(u)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all disabled:opacity-40 ${
                      u.isVerified
                        ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    }`}
                  >
                    {u.isVerified ? "لغو احراز" : "تأیید احراز هویت"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: AGENCIES */}
      {activeTab === "agencies" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="جستجوی دپارتمان با نام، شماره پروانه یا مدیر..."
              value={agencySearch}
              onChange={e => setAgencySearch(e.target.value)}
              className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agenciesList.map(agency => (
              <div
                key={agency.id}
                className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3 flex flex-col justify-between hover:border-purple-500/40 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white">{agency.name}</h4>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        agency.isVerified
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                      }`}
                    >
                      {agency.isVerified ? "پروانه تأیید شده" : "فاقد تأییدیه رسمی"}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-slate-400">
                    <p>مدیر مسئول: <strong className="text-white">{agency.managerName}</strong></p>
                    {agency.licenseNumber && <p>شماره پروانه کسب: <span className="font-mono text-purple-300">{agency.licenseNumber}</span></p>}
                    <p>تلفن سانترال: <span className="font-mono text-white">{agency.phone}</span></p>
                    {agency.address && <p className="line-clamp-1">نشانی: {agency.address}</p>}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {formatPersianNumber(agency._count?.agents || 0)} مشاور • {formatPersianNumber(agency._count?.properties || 0)} فایل
                  </span>

                  <button
                    type="button"
                    disabled={updatingAgencyId === agency.id}
                    onClick={() => handleToggleAgencyVerification(agency)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      agency.isVerified
                        ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    }`}
                  >
                    {agency.isVerified ? "تعلیق نشان رسمی" : "اعطای نشان رسمی اتحادیه"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PROPERTY MODERATION */}
      {activeTab === "properties" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="جستجوی فایل بر اساس عنوان، محله، نشانی..."
                value={propSearch}
                onChange={e => setPropSearch(e.target.value)}
                className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRunShadowAiScan}
                disabled={isRunningShadowScan}
                className="px-3.5 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 font-bold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRunningShadowScan ? "animate-spin" : ""}`} />
                <span>{isRunningShadowScan ? "در حال اسکن سایه..." : "اسکن آزمایشی AI (حالت سایه)"}</span>
              </button>

              <select
                value={propStatusFilter}
                onChange={e => setPropStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
              >
                <option value="">همه وضعیت‌ها</option>
                <option value="approved">تأیید و منتشر شده</option>
                <option value="pending">در انتظار ممیزی</option>
                <option value="suspended">تعلیق موقت</option>
                <option value="rejected">رد انتشار</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {propertiesList.map(prop => {
              const modInfo = MODERATION_LABELS[prop.moderationStatus] || MODERATION_LABELS.pending;
              const ai = prop.moderationAnalysis;
              const aiBadge = ai ? AI_VERDICT_BADGES[ai.verdict] || AI_VERDICT_BADGES.approve : null;
              const aiReasons = ai ? parseModerationReasons(ai.reasonsJson) : [];
              return (
                <div
                  key={prop.id}
                  className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-amber-500/40 transition-all"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${modInfo.color}`}>
                        {modInfo.label}
                      </span>
                      {ai && aiBadge && (
                        <span
                          title={ai.adminSummaryFa}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${aiBadge.className}`}
                        >
                          AI سایه: {aiBadge.label} ({formatPersianNumber(ai.riskScore)}/۱۰۰)
                        </span>
                      )}
                      {ai?.suspectedRaid && (
                        <span className="px-2 py-0.5 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                          احتمال خرابکاری گزارش
                        </span>
                      )}
                      <h4 className="text-sm font-bold text-white">{prop.title}</h4>
                    </div>

                    <p className="text-xs text-slate-400">
                      {prop.address} ({prop.district}) • {prop.meters} متر • {prop.totalPrice || prop.rent || "توافقی"}
                    </p>

                    {aiReasons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {aiReasons.slice(0, 4).map((r, idx) => (
                          <span
                            key={`${r.code}-${idx}`}
                            className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] text-slate-300"
                          >
                            {r.labelFa}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span>ثبت‌کننده: <strong className="text-white">{prop.user?.fullName || "نامشخص"}</strong></span>
                      {ai && <span>اعتماد: <strong className="text-sky-300">{formatPersianNumber(ai.trustScore)}</strong></span>}
                      {ai && ai.reportScore > 0 && (
                        <span>امتیاز گزارش: <strong className="text-amber-300">{ai.reportScore}</strong></span>
                      )}
                      {prop.agency && <span>دپارتمان: <strong className="text-purple-300">{prop.agency.name}</strong></span>}
                      {prop.moderationComment && (
                        <span className="text-rose-300">علت ممیزی: {prop.moderationComment}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/property/${prop.id}`}
                      target="_blank"
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all"
                      title="مشاهده زنده در سایت"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPropertyForModal(prop);
                        setModerationCommentInput(prop.moderationComment || "");
                        setModerationReasonTag("");
                        setConfirmBanDelete(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-amber-500/20"
                    >
                      اقدام ممیزی
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: CITIZEN REPORTS */}
      {activeTab === "reports" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">
              صف رسیدگی به شکایات و گزارش‌های تخلف ثبت‌شده توسط متقاضیان و کاربران
            </span>

            <select
              value={reportStatusFilter}
              onChange={e => setReportStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            >
              <option value="">همه گزارش‌ها</option>
              <option value="pending">در انتظار بررسی</option>
              <option value="reviewing">در حال بررسی</option>
              <option value="resolved">مختومه شده</option>
              <option value="dismissed">رد شده</option>
            </select>
          </div>

          {reportsList.length === 0 ? (
            <div className="p-12 rounded-3xl bg-slate-900/40 border border-slate-800 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-slate-300">هیچ گزارش تخلفی در صف بررسی وجود ندارد.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reportsList.map(report => (
                <div
                  key={report.id}
                  className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3 flex flex-col justify-between"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold">
                        {REPORT_REASONS[report.reason] || report.reason}
                      </span>
                      <span className="text-xs text-slate-400">
                        موجودیت: <strong className="text-white">{report.targetType} #{report.targetId}</strong>
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        report.status === "pending"
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : report.status === "resolved"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                      }`}
                    >
                      {report.status === "pending"
                        ? "در انتظار رسیدگی"
                        : report.status === "resolved"
                        ? "رسیدگی و مختومه شده"
                        : report.status === "dismissed"
                        ? "رد شده / فاقد تخلف"
                        : "در حال بررسی"}
                    </span>
                  </div>

                  {report.description && (
                    <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-3 rounded-2xl border border-slate-800/80">
                      شرح گزارش: {report.description}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-slate-500">
                      گزارش‌دهنده: {report.reporter?.fullName || "کاربر سامانه"} ({report.reporter?.contact}) • زمان: {new Date(report.createdAt).toLocaleDateString("fa-IR")}
                    </span>

                    {report.status === "pending" || report.status === "reviewing" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setResolvingReport(report);
                          setResolutionNoteInput(report.resolutionNote || "");
                        }}
                        className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                      >
                        ثبت رسیدگی
                      </button>
                    ) : (
                      <span className="text-emerald-400 text-[11px]">
                        مختومه توسط: {report.resolvedBy || "کارشناس نظارت"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: AUDIT TRAIL */}
      {activeTab === "audit_logs" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">
              دفترچه ثبت رویدادهای اداری و تصمیمات نظارتی (حفاظت‌شده و غیرقابل دستکاری)
            </span>

            <select
              value={auditActionFilter}
              onChange={e => setAuditActionFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            >
              <option value="">همه رویدادها</option>
              <option value="PROPERTY_MODERATE">ممیزی ملک</option>
              <option value="USER_ROLE_UPDATE">تغییر نقش کاربر</option>
              <option value="USER_VERIFY_TOGGLE">احراز هویت کاربر</option>
              <option value="AGENCY_VERIFY_TOGGLE">احراز هویت دپارتمان</option>
              <option value="REPORT_RESOLVE">رسیدگی به گزارش</option>
            </select>
          </div>

          <div className="space-y-2">
            {auditLogsList.map(log => (
              <div
                key={log.id}
                className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-4 text-xs hover:border-slate-700 transition-all"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-amber-400">{log.action}</span>
                    <span className="text-slate-400">بر روی {log.targetType} #{log.targetId}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    توسط: <strong className="text-white">{log.actorName}</strong> ({log.actorRole}) • {new Date(log.createdAt).toLocaleString("fa-IR")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedAuditLog(log)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>مشاهده اسنپ‌شات</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ROLE UPGRADE REQUESTS */}
      {activeTab === "role_requests" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white">درخواست‌های ارتقای رسته کاربری (مشاور / آژانس)</h3>
            <button
              type="button"
              onClick={fetchRoleRequests}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
            >
              بروزرسانی لیست
            </button>
          </div>

          {roleRequestsList.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-900/50 border border-slate-800 text-center text-xs text-slate-400">
              درخواستی برای ارتقای رسته کاربری ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {roleRequestsList.map((req) => (
                <div
                  key={req.id}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-white text-sm">{req.user.fullName}</span>
                      <span dir="ltr" className="text-slate-400">{req.user.contact}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/30 font-bold">
                        درخواست: {req.requestedRole === "agent" ? "مشاور رسمی" : "آژانس املاک"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg font-bold ${
                          req.status === "approved"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : req.status === "rejected"
                            ? "bg-rose-500/15 text-rose-400"
                            : "bg-amber-500/15 text-amber-400"
                        }`}
                      >
                        {req.status === "approved" ? "تأیید شده" : req.status === "rejected" ? "رد شده" : "در انتظار بررسی"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-slate-300">
                      {req.nationalCode && <span>کد ملی: <strong dir="ltr">{req.nationalCode}</strong></span>}
                      {req.licenseCode && <span>شماره پروانه: <strong dir="ltr">{req.licenseCode}</strong></span>}
                      {req.agencyName && <span>نام آژانس: <strong>{req.agencyName}</strong></span>}
                    </div>
                    {req.notes && <p className="text-slate-400">توضیحات: {req.notes}</p>}
                  </div>

                  {req.status === "pending" && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={processingRequestId === req.id}
                        onClick={() => handleRoleRequestAction(req.id, "approve")}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                      >
                        تأیید و ارتقا
                      </button>
                      <button
                        type="button"
                        disabled={processingRequestId === req.id}
                        onClick={() => handleRoleRequestAction(req.id, "reject")}
                        className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-bold transition-all disabled:opacity-50"
                      >
                        رد درخواست
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
