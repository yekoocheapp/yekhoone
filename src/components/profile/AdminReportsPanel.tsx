"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  LifeBuoy,
  MessageSquareWarning,
  RefreshCw,
  Search,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";

interface ReportPreviewProperty {
  kind: "property";
  id: number;
  title: string;
  district: string;
  type: string;
  priceLabel: string;
  coverImage: string | null;
  moderationStatus: string;
  ownerId: string | null;
  ownerName: string | null;
  ownerContact: string | null;
  ownerIsBlacklisted: boolean;
  aiRiskScore: number | null;
  aiVerdict: string | null;
  suspectedRaid: boolean;
  aiSummary: string | null;
}

interface ReportPreviewUser {
  kind: "user";
  id: string;
  fullName: string;
  contact: string;
  role: string;
  isVerified: boolean;
  isBlacklisted: boolean;
  propertiesCount: number;
}

interface ReportPreviewAgency {
  kind: "agency";
  id: string;
  name: string;
  managerName: string;
  phone: string;
  isVerified: boolean;
  agentsCount: number;
  propertiesCount: number;
}

interface ReportPreviewChatMessage {
  kind: "chat_message";
  messageId: string;
  conversationId: string | null;
  propertyId: number | null;
  propertyTitle: string | null;
  propertyDistrict: string | null;
  senderId: string | null;
  senderName: string;
  senderContact: string | null;
  senderRole: string | null;
  senderIsBlacklisted: boolean;
  messageType: string;
  body: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  locationLabel: string | null;
  createdAt: string;
}

interface EnrichedReportItem {
  id: string;
  reporterId: string;
  targetType: "property" | "user" | "agency" | "chat_message";
  targetId: string;
  reportSource?: string | null;
  caseKey: string;
  openCountOnTarget: number;
  reason: string;
  description?: string | null;
  attachmentFiles?: string[];
  status: "pending" | "reviewing" | "resolved" | "dismissed";
  priority: string;
  effectivePriority: "critical" | "high" | "normal";
  actionTaken?: string | null;
  reporterNotified: boolean;
  resolutionNote?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  waitHours: number;
  createdAt: string;
  reporter?: {
    id: string;
    fullName: string;
    contact: string;
    role: string;
    isVerified: boolean;
  };
  reporterTrust: {
    accountAgeDays: number;
    totalReports: number;
    resolvedReports: number;
    dismissedReports: number;
    isSuspiciousReporter: boolean;
  };
  targetPreview:
    | ReportPreviewProperty
    | ReportPreviewUser
    | ReportPreviewAgency
    | ReportPreviewChatMessage
    | null;
}

interface AvailabilityReportItem {
  id: string;
  propertyId: number;
  reason: string;
  note?: string | null;
  status: string;
  openCountOnProperty: number;
  ownerNotifiedAt?: string | null;
  createdAt: string;
  reporter: { id: string; fullName: string; contact: string; role: string };
  property: {
    id: number;
    title: string;
    district: string;
    type: string;
    moderationStatus: string;
    user?: { id: string; fullName: string; contact: string } | null;
  };
}

interface AdminTicketItem {
  id: string;
  category: string;
  targetType?: string | null;
  targetId?: string | null;
  subject: string;
  description: string;
  attachmentFiles: string[];
  status: string;
  adminReply?: string | null;
  handledBy?: string | null;
  handledAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    contact: string;
    role: string;
    isVerified: boolean;
  };
}

const REPORT_REASONS: Record<string, string> = {
  fraud: "کلاهبرداری یا مدارک جعلی",
  incorrect_price: "قیمت‌گذاری غیرواقعی یا صوری",
  duplicate: "فایل آگهی تکراری",
  inappropriate: "محتوا یا تصاویر نامناسب",
  non_responsive: "عدم پاسخگویی مالک یا مشاور",
  harassment: "مزاحمت یا الفاظ نامناسب",
  phishing: "لینک مشکوک یا فیشینگ",
  misleading_cover: "تصویر کاور گمراه‌کننده / جعلی",
  clickbait_title: "عنوان فریبنده / کلیک‌بیت",
  other: "سایر تخلفات",
};

const AVAILABILITY_REASONS: Record<string, string> = {
  sold_or_rented: "فروخته / اجاره رفته",
  unavailable: "ملک ناموجود",
  wrong_number: "شماره اشتباه / عدم پاسخ",
};

const TICKET_CATS: Record<string, string> = {
  appeal_property: "اعتراض به رد/تعلیق آگهی",
  appeal_account: "اعتراض به محدودیت حساب",
  payment_issue: "مشکل پرداخت / فاکتور",
  bug: "گزارش خطای فنی",
  general_complaint: "شکایت عمومی",
};

const PRIORITY_META: Record<string, { label: string; className: string }> = {
  critical: { label: "بحرانی", className: "bg-rose-500/15 text-rose-300 border-rose-500/40" },
  high: { label: "اولویت بالا", className: "bg-amber-500/15 text-amber-300 border-amber-500/40" },
  normal: { label: "عادی", className: "bg-slate-800 text-slate-300 border-slate-700" },
};

const STATUS_META: Record<string, { label: string; className: string }> = {
  pending: { label: "در انتظار", className: "bg-amber-500/15 text-amber-300 border-amber-500/35" },
  reviewing: { label: "در حال بررسی", className: "bg-sky-500/15 text-sky-300 border-sky-500/35" },
  resolved: { label: "مختومه (تأیید تخلف)", className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" },
  dismissed: { label: "ردشده / فاقد تخلف", className: "bg-slate-800 text-slate-400 border-slate-700" },
};

export default function AdminReportsPanel({
  showToast,
}: {
  showToast: (msg: string, type?: "success" | "error") => void;
}) {
  const [section, setSection] = useState<"violations" | "availability" | "tickets">("violations");

  // Violations State
  const [reports, setReports] = useState<EnrichedReportItem[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    open: 0,
    critical: 0,
    reviewing: 0,
    resolvedToday: 0,
    uniqueOpenCases: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");

  // Availability State
  const [availItems, setAvailItems] = useState<AvailabilityReportItem[]>([]);
  const [availOpenCount, setAvailOpenCount] = useState(0);
  const [availLoading, setAvailLoading] = useState(false);

  // Tickets State
  const [tickets, setTickets] = useState<AdminTicketItem[]>([]);
  const [ticketsOpenCount, setTicketsOpenCount] = useState(0);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [activeTicket, setActiveTicket] = useState<AdminTicketItem | null>(null);
  const [ticketReply, setTicketReply] = useState("");
  const [ticketStatus, setTicketStatus] = useState("answered");
  const [ticketRestoreProp, setTicketRestoreProp] = useState(false);
  const [savingTicket, setSavingTicket] = useState(false);

  // Report Workbench Modal State
  const [activeReport, setActiveReport] = useState<EnrichedReportItem | null>(null);
  const [revealedAttachments, setRevealedAttachments] = useState<Set<string>>(new Set());
  const [wbStatus, setWbStatus] = useState("reviewing");
  const [wbAction, setWbAction] = useState("none");
  const [wbNote, setWbNote] = useState("");
  const [wbReporterMsg, setWbReporterMsg] = useState("");
  const [wbWarning, setWbWarning] = useState("");
  const [wbBulk, setWbBulk] = useState(true);
  const [wbNotifyReporter, setWbNotifyReporter] = useState(true);
  const [wbSendBanSms, setWbSendBanSms] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter !== "all") sp.set("status", statusFilter);
      if (typeFilter !== "all") sp.set("targetType", typeFilter);
      if (priorityFilter !== "all") sp.set("priority", priorityFilter);
      if (searchQ.trim()) sp.set("q", searchQ.trim());
      const res = await fetch(`/api/admin/reports?${sp.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setReports(data.reports || []);
        if (data.summary) setSummary(data.summary);
      } else {
        showToast(data.error || "خطا در واکشی صف گزارش‌ها", "error");
      }
    } catch {
      showToast("خطا در ارتباط با سرور", "error");
    } finally {
      setLoading(false);
    }
  };

  const loadAvailability = async () => {
    setAvailLoading(true);
    try {
      const res = await fetch("/api/admin/availability-reports", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setAvailItems(data.items || []);
        setAvailOpenCount(Number(data.openCount || 0));
      }
    } finally {
      setAvailLoading(false);
    }
  };

  const loadTickets = async () => {
    setTicketsLoading(true);
    try {
      const res = await fetch("/api/admin/tickets", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setTickets(data.tickets || []);
        setTicketsOpenCount(Number(data.openCount || 0));
      }
    } finally {
      setTicketsLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadReports();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter, priorityFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAvailability();
      void loadTickets();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const openWorkbench = (r: EnrichedReportItem) => {
    setActiveReport(r);
    setRevealedAttachments(new Set());
    setWbStatus(r.status === "pending" ? "resolved" : r.status);
    setWbAction(r.actionTaken || "none");
    setWbNote(r.resolutionNote || "");
    setWbReporterMsg("");
    setWbWarning("");
    setWbBulk(r.openCountOnTarget > 1);
    setWbNotifyReporter(true);
    setWbSendBanSms(false);
  };

  const handleSaveWorkbench = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/reports/${activeReport.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: wbStatus,
          actionTaken: wbAction,
          resolutionNote: wbNote,
          reporterMessage: wbReporterMsg.trim() || undefined,
          warningMessage: wbWarning.trim() || undefined,
          bulkResolveTarget: wbBulk,
          notifyReporter: wbNotifyReporter,
          sendBanSms: wbSendBanSms,
          notifyNetwork: true,
          suspendOtherListings: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "خطا در ثبت تصمیم", "error");
        return;
      }
      showToast(data.message || "تصمیم با موفقیت ثبت شد");
      window.dispatchEvent(new Event("yekhoone:refresh-notifications"));
      setActiveReport(null);
      void loadReports();
    } catch {
      showToast("خطا در ارتباط با سرور", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAvailAction = async (
    id: string,
    action: "confirm_active" | "mark_done_suspend" | "mark_stale"
  ) => {
    try {
      const res = await fetch("/api/admin/availability-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "خطا در به‌روزرسانی وضعیت", "error");
        return;
      }
      showToast(data.message || "به‌روزرسانی شد");
      void loadAvailability();
    } catch {
      showToast("خطا در ارتباط با سرور", "error");
    }
  };

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    setSavingTicket(true);
    try {
      const res = await fetch(`/api/admin/tickets/${activeTicket.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: ticketStatus,
          adminReply: ticketReply,
          restoreProperty: ticketRestoreProp,
          notifyUser: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "خطا در ثبت پاسخ", "error");
        return;
      }
      showToast(data.message || "پاسخ ثبت و ارسال شد");
      window.dispatchEvent(new Event("yekhoone:refresh-notifications"));
      setActiveTicket(null);
      void loadTickets();
    } catch {
      showToast("خطا در ارتباط با سرور", "error");
    } finally {
      setSavingTicket(false);
    }
  };

  const exportCsv = () => {
    const header = ["شناسه", "نوع", "هدف", "دلیل", "اولویت", "وضعیت", "تعداد گزارش باز", "گزارش‌دهنده", "تاریخ"];
    const rows = reports.map((r) => [
      r.id,
      r.targetType,
      r.targetId,
      REPORT_REASONS[r.reason] || r.reason,
      PRIORITY_META[r.effectivePriority]?.label || r.effectivePriority,
      STATUS_META[r.status]?.label || r.status,
      String(r.openCountOnTarget),
      r.reporter?.fullName || "",
      new Date(r.createdAt).toLocaleString("fa-IR"),
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((line) => line.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yekhoone-reports-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBlurredGallery = (files?: string[]) => {
    if (!files || files.length === 0) return null;
    return (
      <div className="space-y-2">
        <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
          <Eye className="w-3.5 h-3.5 text-amber-400" />
          <span>تصاویر مدرک پیوست (ذخیره کاملاً خصوصی — برای مشاهده کلیک کنید)</span>
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {files.map((fn) => {
            const revealed = revealedAttachments.has(fn);
            return (
              <button
                key={fn}
                type="button"
                onClick={() =>
                  setRevealedAttachments((prev) => {
                    const next = new Set(prev);
                    if (next.has(fn)) next.delete(fn);
                    else next.add(fn);
                    return next;
                  })
                }
                className="relative h-28 rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 cursor-pointer group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/admin/reports/attachments/${encodeURIComponent(fn)}`}
                  alt="مدرک گزارش"
                  className={`w-full h-full object-cover transition-all ${
                    revealed ? "blur-0" : "blur-xl scale-110 opacity-75"
                  }`}
                />
                {!revealed && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-950/40 text-white text-[10px] font-bold">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <span>کلیک برای نمایش مدرک</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 3 Sub-Tabs: Violations | Availability | Appeals & Tickets */}
      <div className="flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-slate-900/75 border border-slate-800">
        <button
          type="button"
          onClick={() => setSection("violations")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
            section === "violations"
              ? "bg-rose-500/20 border border-rose-500/40 text-rose-200"
              : "text-slate-400 hover:text-white border border-transparent"
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>گزارش‌های تخلف</span>
          {summary.open > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
              {formatPersianNumber(summary.open)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSection("availability")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
            section === "availability"
              ? "bg-amber-500/20 border border-amber-500/40 text-amber-200"
              : "text-slate-400 hover:text-white border border-transparent"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>آگهی‌های واگذارشده</span>
          {availOpenCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
              {formatPersianNumber(availOpenCount)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSection("tickets")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
            section === "tickets"
              ? "bg-sky-500/20 border border-sky-500/40 text-sky-200"
              : "text-slate-400 hover:text-white border border-transparent"
          }`}
        >
          <LifeBuoy className="w-4 h-4" />
          <span>اعتراضات و شکایات (Appeals)</span>
          {ticketsOpenCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-sky-500 text-slate-950 text-[10px] font-black">
              {formatPersianNumber(ticketsOpenCount)}
            </span>
          )}
        </button>
      </div>

      {/* ===================== SECTION 1: VIOLATIONS ===================== */}
      {section === "violations" && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-400">پرونده‌های باز</span>
              <p className="text-xl font-black text-amber-300 font-mono">
                {formatPersianNumber(summary.open)}
                <span className="text-[11px] text-slate-500 font-sans mr-1.5">
                  ({formatPersianNumber(summary.uniqueOpenCases)} پرونده یکتا)
                </span>
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/30 space-y-1">
              <span className="text-[11px] text-rose-300">گزارش‌های بحرانی</span>
              <p className="text-xl font-black text-rose-300 font-mono">
                {formatPersianNumber(summary.critical)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-sky-950/20 border border-sky-500/30 space-y-1">
              <span className="text-[11px] text-sky-300">در حال بررسی</span>
              <p className="text-xl font-black text-sky-300 font-mono">
                {formatPersianNumber(summary.reviewing)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 space-y-1">
              <span className="text-[11px] text-emerald-300">رسیدگی‌شده امروز</span>
              <p className="text-xl font-black text-emerald-300 font-mono">
                {formatPersianNumber(summary.resolvedToday)}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadReports();
              }}
              className="relative flex-1 min-w-[200px]"
            >
              <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="جستجو در نام هدف، پیام، گزارش‌دهنده..."
                className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500/50 focus:outline-none"
              />
            </form>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="pending">در انتظار</option>
              <option value="reviewing">در حال بررسی</option>
              <option value="resolved">مختومه (تأیید تخلف)</option>
              <option value="dismissed">ردشده / فاقد تخلف</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value="all">همه انواع</option>
              <option value="property">آگهی ملک</option>
              <option value="chat_message">پیام چت</option>
              <option value="user">کاربر</option>
              <option value="agency">دپارتمان املاک</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            >
              <option value="all">همه اولویت‌ها</option>
              <option value="critical">بحرانی</option>
              <option value="high">بالا</option>
              <option value="normal">عادی</option>
            </select>

            <button
              type="button"
              onClick={exportCsv}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void loadReports()}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loading ? "animate-spin" : ""}`} />
              <span>تازه‌سازی</span>
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال بارگذاری...</div>
          ) : reports.length === 0 ? (
            <div className="py-14 text-center rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-2">
              <CheckCircle2 className="w-9 h-9 text-emerald-400/70 mx-auto" />
              <p className="text-sm font-bold text-slate-300">صف گزارش‌ها پاک و بی‌دغدغه است!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => {
                const pMeta = PRIORITY_META[r.effectivePriority] || PRIORITY_META.normal;
                const sMeta = STATUS_META[r.status] || STATUS_META.pending;
                const tProp = r.targetPreview?.kind === "property" ? r.targetPreview : null;
                const tUser = r.targetPreview?.kind === "user" ? r.targetPreview : null;
                const tAgency = r.targetPreview?.kind === "agency" ? r.targetPreview : null;
                const tChat = r.targetPreview?.kind === "chat_message" ? r.targetPreview : null;
                return (
                  <div
                    key={r.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      r.effectivePriority === "critical" &&
                      (r.status === "pending" || r.status === "reviewing")
                        ? "bg-rose-950/15 border-rose-500/35"
                        : "bg-slate-900/65 border-slate-800"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${pMeta.className}`}>
                            {pMeta.label}
                          </span>
                          <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${sMeta.className}`}>
                            {sMeta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold">
                            {REPORT_REASONS[r.reason] || r.reason}
                          </span>
                          {r.reportSource === "preview_card" && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-bold">
                              گزارش از پیش‌نمایش
                            </span>
                          )}
                          {r.targetType === "chat_message" && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/35 text-purple-300 text-[10px] font-bold">
                              <MessageSquareWarning className="w-3 h-3" /> پیام چت
                            </span>
                          )}
                          {(r.attachmentFiles?.length || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[10px] font-bold">
                              {formatPersianNumber(r.attachmentFiles!.length)} مدرک پیوست
                            </span>
                          )}
                          {r.openCountOnTarget > 1 && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black">
                              {formatPersianNumber(r.openCountOnTarget)} گزارش روی همین هدف
                            </span>
                          )}
                          {tProp?.suspectedRaid && (
                            <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 border border-purple-500/40 text-purple-200 text-[10px] font-bold flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> مشکوک به حمله رقیب
                            </span>
                          )}
                          {r.waitHours > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                              <Clock className="w-3 h-3" /> انتظار: {formatPersianNumber(r.waitHours)} ساعت
                            </span>
                          )}
                        </div>

                        {tProp && (
                          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-3">
                            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                            <div className="min-w-0 flex-1 text-xs">
                              <p className="font-bold text-white truncate">
                                {tProp.title}
                                <span className="text-slate-500 font-normal mr-2">
                                  ({tProp.district} · #{tProp.id})
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                مالک: {tProp.ownerName || "نامشخص"} · وضعیت: {tProp.moderationStatus}
                              </p>
                            </div>
                            <Link
                              href={`/property/${tProp.id}`}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        )}

                        {tChat && (
                          <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-1 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-purple-200">
                                فرستنده پیام: {tChat.senderName} ({tChat.senderContact || "—"})
                              </span>
                              <span className="text-[10px] text-purple-300/80">
                                اسنپ‌شات محفوظ (حتی پس از حذف پیام)
                              </span>
                            </div>
                            <p className="text-slate-100 leading-relaxed line-clamp-2">«{tChat.body}»</p>
                          </div>
                        )}

                        {tUser && (
                          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-3 text-xs">
                            <User className="w-4 h-4 text-sky-400 shrink-0" />
                            <span className="font-bold text-white">{tUser.fullName}</span>
                            <span className="font-mono text-slate-400" dir="ltr">
                              {tUser.contact}
                            </span>
                          </div>
                        )}

                        {tAgency && (
                          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-3 text-xs">
                            <Building2 className="w-4 h-4 text-purple-400 shrink-0" />
                            <span className="font-bold text-white">{tAgency.name}</span>
                            <span className="text-slate-400">مدیر: {tAgency.managerName}</span>
                          </div>
                        )}

                        {r.description && (
                          <p className="text-xs text-slate-300 leading-relaxed">«{r.description}»</p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                          <span>
                            گزارش‌دهنده:{" "}
                            <strong className="text-slate-200">{r.reporter?.fullName || "—"}</strong>
                          </span>
                          <span>
                            سابقه: {formatPersianNumber(r.reporterTrust.resolvedReports)} تأیید /{" "}
                            {formatPersianNumber(r.reporterTrust.dismissedReports)} رد
                          </span>
                          {r.reporterTrust.isSuspiciousReporter && (
                            <span className="text-rose-400 font-bold flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> احتمال گزارش فیک
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openWorkbench(r)}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer shrink-0"
                      >
                        بررسی پرونده
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ===================== SECTION 2: AVAILABILITY REPORTS ===================== */}
      {section === "availability" && (
        <div className="space-y-3">
          {availLoading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال بارگذاری...</div>
          ) : availItems.length === 0 ? (
            <div className="py-12 text-center rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-500">
              فعلاً گزارشی از واگذاری یا عدم موجودی آگهی‌ها ثبت نشده است.
            </div>
          ) : (
            availItems.map((it) => (
              <div
                key={it.id}
                className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/property/${it.propertyId}`}
                      className="font-black text-white hover:text-amber-300 truncate"
                    >
                      {it.property.title}
                    </Link>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-bold">
                      {AVAILABILITY_REASONS[it.reason] || it.reason}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 text-[10px]">
                      وضعیت: {it.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {it.property.district} · مالک: {it.property.user?.fullName || "—"} · گزارش‌دهنده:{" "}
                    {it.reporter.fullName}
                  </p>
                  {it.note && <p className="text-slate-300">«{it.note}»</p>}
                </div>

                {it.status === "open" && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleAvailAction(it.id, "confirm_active")}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold text-[11px] cursor-pointer"
                    >
                      موجود است
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAvailAction(it.id, "mark_done_suspend")}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 font-bold text-[11px] cursor-pointer"
                    >
                      تعلیق / بایگانی آگهی
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ===================== SECTION 3: APPEALS & SUPPORT TICKETS ===================== */}
      {section === "tickets" && (
        <div className="space-y-3">
          {ticketsLoading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال بارگذاری...</div>
          ) : tickets.length === 0 ? (
            <div className="py-12 text-center rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-500">
              فعلاً اعتراض یا تیکتی ثبت نشده است.
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-white">{t.subject}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-bold">
                      {TICKET_CATS[t.category] || t.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 text-[10px]">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    کاربر: {t.user.fullName} ({t.user.contact})
                    {t.targetId ? ` · هدف: ${t.targetId}` : ""}
                  </p>
                  <p className="text-slate-300 leading-relaxed line-clamp-2">{t.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTicket(t);
                    setRevealedAttachments(new Set());
                    setTicketReply(t.adminReply || "");
                    setTicketStatus(t.status === "open" ? "answered" : t.status);
                    setTicketRestoreProp(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer shrink-0"
                >
                  پاسخ و تصمیم
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ===================== GLASSMORPHIC REPORT WORKBENCH MODAL ===================== */}
      {activeReport &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[105] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
          >
            <div className="fixed inset-0" onClick={() => setActiveReport(null)} />
            <form
              onSubmit={handleSaveWorkbench}
              className="relative z-10 w-full max-w-2xl max-h-[90vh] rounded-[28px] bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-slate-700/70 shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col text-xs"
            >
              <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-rose-500/10 blur-3xl" />

              <div className="relative px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">میز کار پرونده گزارش تخلف</h3>
                    <p className="text-[11px] text-slate-400">
                      {REPORT_REASONS[activeReport.reason] || activeReport.reason}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
                {activeReport.targetPreview?.kind === "chat_message" && (
                  <div className="p-4 rounded-2xl bg-purple-950/25 border border-purple-500/35 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-black text-purple-200">
                        اسنپ‌شات غیرقابل‌حذف پیام چت
                      </span>
                      <span className="text-purple-300/80 font-mono">
                        {new Date(activeReport.targetPreview.createdAt).toLocaleString("fa-IR")}
                      </span>
                    </div>
                    <p className="text-slate-200">
                      <strong>فرستنده:</strong> {activeReport.targetPreview.senderName} (
                      {activeReport.targetPreview.senderContact || "—"})
                    </p>
                    <p className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-white leading-6">
                      «{activeReport.targetPreview.body}»
                    </p>
                  </div>
                )}

                {activeReport.description && (
                  <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 text-slate-200 leading-6">
                    <span className="text-[10px] font-bold text-slate-400 block mb-1">
                      توضیح گزارش‌دهنده:
                    </span>
                    {activeReport.description}
                  </div>
                )}

                {renderBlurredGallery(activeReport.attachmentFiles)}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-300 font-bold">تصمیم نهایی</label>
                    <select
                      value={wbStatus}
                      onChange={(e) => setWbStatus(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    >
                      <option value="reviewing">در حال بررسی</option>
                      <option value="resolved">مختومه (تخلف تأیید شد)</option>
                      <option value="dismissed">رد گزارش (فاقد تخلف)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-300 font-bold">اقدام اجرایی همزمان</label>
                    <select
                      value={wbAction}
                      onChange={(e) => setWbAction(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    >
                      <option value="none">بدون اقدام خودکار</option>
                      <option value="archived_to_evidence">بایگانی در مدارک حقوقی (Evidence)</option>
                      {activeReport.targetType === "property" && (
                        <>
                          <option value="property_suspended">تعلیق موقت آگهی</option>
                          <option value="property_deleted">بایگانی و حذف کامل آگهی</option>
                        </>
                      )}
                      {activeReport.targetType === "agency" && (
                        <option value="agency_unverified">لغو تیک آبی دپارتمان</option>
                      )}
                      {activeReport.targetType !== "agency" && (
                        <option value="user_banned">مسدودسازی + لیست سیاه</option>
                      )}
                    </select>
                  </div>
                </div>

                {wbAction === "archived_to_evidence" && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-center gap-2 text-[11px]">
                    <Archive className="w-4 h-4 shrink-0" />
                    <span>اسنپ‌شات گزارش و تصویر مدرک به بایگانی حقوقی (`EvidenceRecord`) منتقل می‌شوند.</span>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={wbNote}
                  onChange={(e) => setWbNote(e.target.value)}
                  placeholder="یادداشت داخلی مدیریت (فقط برای تیم مدیریت)..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white"
                />

                {wbStatus === "resolved" && wbAction !== "user_banned" && (
                  <input
                    type="text"
                    value={wbWarning}
                    onChange={(e) => setWbWarning(e.target.value)}
                    placeholder="متن تذکر رسمی اختیاری به متخلف (پشتیبانی یه‌خونه)..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white"
                  />
                )}

                <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  {activeReport.openCountOnTarget > 1 && (
                    <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbBulk}
                        onChange={(e) => setWbBulk(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <span>
                        بستن یکجای همه{" "}
                        {formatPersianNumber(activeReport.openCountOnTarget)} گزارش باز روی این هدف
                      </span>
                    </label>
                  )}
                  <label className="flex items-center gap-2 text-sky-200 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wbNotifyReporter}
                      onChange={(e) => setWbNotifyReporter(e.target.checked)}
                      className="accent-sky-500"
                    />
                    <span>ارسال پیام رسمی آبی‌تیک به گزارش‌دهنده (در وضعیت در حال بررسی یا نهایی)</span>
                  </label>
                  {wbNotifyReporter && (
                    <textarea
                      rows={2}
                      value={wbReporterMsg}
                      onChange={(e) => setWbReporterMsg(e.target.value)}
                      placeholder="متن پیام دلخواه برای گزارش‌دهنده (اگر خالی بماند پیام استاندارد همان وضعیت ارسال می‌شود)..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-sky-500/30 focus:border-sky-500/60 focus:outline-none text-white text-xs leading-6"
                    />
                  )}
                  {wbAction === "user_banned" && (
                    <label className="flex items-center gap-2 text-rose-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wbSendBanSms}
                        onChange={(e) => setWbSendBanSms(e.target.checked)}
                        className="accent-rose-500"
                      />
                      <span>ارسال پیامک حقوقی هشدار مسدودسازی</span>
                    </label>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "در حال ذخیره..." : "ثبت تصمیم نهایی"}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* ===================== TICKET / APPEAL MODAL ===================== */}
      {activeTicket &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[105] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
          >
            <div className="fixed inset-0" onClick={() => setActiveTicket(null)} />
            <form
              onSubmit={handleSaveTicket}
              className="relative z-10 w-full max-w-xl max-h-[90vh] rounded-[28px] bg-gradient-to-b from-slate-900 to-slate-950 border border-sky-500/35 shadow-2xl overflow-hidden flex flex-col text-xs"
            >
              <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between shrink-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white truncate">{activeTicket.subject}</h3>
                  <p className="text-[11px] text-sky-300">
                    {activeTicket.user.fullName} · {TICKET_CATS[activeTicket.category] || activeTicket.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4 flex-1">
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-slate-200 leading-6 whitespace-pre-wrap">
                  {activeTicket.description}
                </div>

                {renderBlurredGallery(activeTicket.attachmentFiles)}

                <select
                  value={ticketStatus}
                  onChange={(e) => setTicketStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="in_review">در حال بررسی</option>
                  <option value="answered">پاسخ‌داده‌شده</option>
                  <option value="approved_restored">تأیید اعتراض و بازگردانی</option>
                  <option value="rejected">رد اعتراض / بسته شدن</option>
                </select>

                {activeTicket.category === "appeal_property" && activeTicket.targetId && (
                  <label className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ticketRestoreProp}
                      onChange={(e) => setTicketRestoreProp(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>انتشار مجدد خودکار آگهی شماره {activeTicket.targetId}</span>
                  </label>
                )}

                <textarea
                  rows={4}
                  required
                  value={ticketReply}
                  onChange={(e) => setTicketReply(e.target.value)}
                  placeholder="متن پاسخ رسمی پشتیبانی یه‌خونه..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white leading-6"
                />
              </div>

              <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/60 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={savingTicket}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black cursor-pointer disabled:opacity-50"
                >
                  {savingTicket ? "در حال ارسال..." : "ثبت و ارسال پاسخ رسمی"}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
