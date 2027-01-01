"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  StickyNote,
  Trash2,
  Unlock,
  Users,
  X,
} from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { ADMIN_ROLE_META, type AdminRole } from "@/lib/cms/permissions";
import { formatPersianNumber } from "@/data/properties";

interface AdminUserRow {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  contact: string;
  phone?: string | null;
  email?: string | null;
  role: string;
  adminRole?: string | null;
  effectiveAdminRole?: AdminRole | null;
  province: string;
  city: string;
  isVerified: boolean;
  totpEnabled: boolean;
  hasPassword: boolean;
  lastSeenAt?: string | null;
  agencyId?: string | null;
  agency?: { id: string; name: string; isVerified: boolean } | null;
  isBlacklisted: boolean;
  evidenceCount: number;
  platforms: string[];
  _count: {
    properties: number;
    reports: number;
    sentChatMessages: number;
    adminNotes: number;
  };
  createdAt: string;
}

interface UserDetailPayload {
  id: string;
  fullName: string;
  contact: string;
  phone?: string | null;
  email?: string | null;
  role: string;
  effectiveAdminRole?: AdminRole | null;
  province: string;
  city: string;
  isVerified: boolean;
  totpEnabled: boolean;
  lastSeenAt?: string | null;
  createdAt: string;
  agency?: { id: string; name: string; isVerified: boolean } | null;
  properties: Array<{
    id: number;
    title: string;
    district: string;
    type: string;
    moderationStatus: string;
    viewsCount: number;
  }>;
  adminNotes: Array<{
    id: string;
    authorName: string;
    note: string;
    createdAt: string;
  }>;
  reportsAgainst: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
  }>;
  evidenceCount: number;
  blacklistRecord: { id: string; reason: string; bannedBy: string; createdAt: string } | null;
  activeSessions: Array<{
    id: string;
    platform?: string | null;
    deviceName?: string | null;
    createdAt: string;
  }>;
  _count: {
    properties: number;
    reports: number;
    buyerConversations: number;
    ownerConversations: number;
    sentChatMessages: number;
    favorites: number;
    savedSearches: number;
  };
}

const ROLE_LABELS: Record<string, string> = {
  buyer: "متقاضی مسکن",
  seller: "مالک",
  developer: "انبوه‌ساز / شرکت سازنده",
  agent: "مشاور املاک",
  agency: "مدیر املاک",
  admin: "مدیر ارشد سیستم",
};

function csvEscape(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? "" : String(val);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminUsersPanel({
  canManageUsers,
  canReset2fa,
  currentAdminId,
}: {
  canManageUsers: boolean;
  canReset2fa: boolean;
  currentAdminId?: string;
}) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    verified: 0,
    blacklisted: 0,
    admins: 0,
    with2fa: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Filters
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("");
  const [bannedFilter, setBannedFilter] = useState("");
  const [sort, setSort] = useState("newest");

  // Feedback
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Detail Drawer
  const [detailUserId, setDetailUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<UserDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [sysMsgTitle, setSysMsgTitle] = useState("پیام رسمی پشتیبانی یه‌خونه");
  const [sysMsgBody, setSysMsgBody] = useState("");

  // Delete / Ban Modal
  const [actionTarget, setActionTarget] = useState<AdminUserRow | null>(null);
  const [actionMode, setActionMode] = useState<"ban" | "delete">("ban");
  const [actionReason, setActionReason] = useState("");
  const [deletePropsToo, setDeletePropsToo] = useState(false);
  const [sendBanSms, setSendBanSms] = useState(false);
  const [notifyNetwork, setNotifyNetwork] = useState(true);
  const [suspendOthers, setSuspendOthers] = useState(true);
  const [confirmText, setConfirmText] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!active) return;
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (roleFilter) params.set("role", roleFilter);
        if (verifiedFilter) params.set("verified", verifiedFilter);
        if (bannedFilter) params.set("banned", bannedFilter);
        if (sort) params.set("sort", sort);

        const res = await fetch(`/api/admin/users?${params.toString()}`);
        const json = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(json.error || "خطا در دریافت کاربران");
        setUsers(json.users || []);
        if (json.summary) setSummary(json.summary);
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
      } finally {
        if (active) setLoading(false);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, roleFilter, verifiedFilter, bannedFilter, sort, refreshNonce]);

  useEffect(() => {
    if (!detailUserId) return;
    let active = true;
    const timer = setTimeout(async () => {
      if (!active) return;
      setDetailLoading(true);
      try {
        const res = await fetch(`/api/admin/users/${detailUserId}`);
        const json = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(json.error || "خطا در دریافت پرونده کاربر");
        setDetail(json.user);
      } catch (err) {
        if (active) setErrorMsg(err instanceof Error ? err.message : "خطا در دریافت جزئیات");
      } finally {
        if (active) setDetailLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [detailUserId, refreshNonce]);

  const reload = () => setRefreshNonce((n) => n + 1);

  const handleToggleVerify = async (u: Pick<AdminUserRow, "id" | "fullName" | "isVerified">) => {
    setBusyUserId(u.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: u.id, isVerified: !u.isVerified }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در تغییر وضعیت تأیید");
      showToast(
        !u.isVerified
          ? `تیک آبی رسمی برای «${u.fullName}» فعال شد.`
          : `تیک آبی رسمی «${u.fullName}» لغو شد.`
      );
      setDetail((prev) =>
        prev && prev.id === u.id ? { ...prev, isVerified: !u.isVerified } : prev
      );
      reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRoleChange = async (u: AdminUserRow, newRole: string) => {
    setBusyUserId(u.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: u.id, role: newRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در تغییر نقش");
      showToast(`نقش «${u.fullName}» به «${ROLE_LABELS[newRole] || newRole}» تغییر یافت.`);
      reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleUserPostAction = async (
    userId: string,
    payload: Record<string, unknown>
  ) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در اجرای عملیات");
      showToast(json.message);
      reload();
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا");
      return false;
    }
  };

  const handleConfirmBanOrDelete = async () => {
    if (!actionTarget) return;
    setSubmittingAction(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: actionTarget.id,
          mode: actionMode,
          reason: actionReason.trim() || undefined,
          deleteProperties: deletePropsToo,
          sendSms: sendBanSms,
          notifyNetwork,
          suspendOtherListings: suspendOthers,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در انجام عملیات");
      showToast(json.message);
      if (detailUserId === actionTarget.id && actionMode === "delete") {
        setDetailUserId(null);
        setDetail(null);
      }
      setActionTarget(null);
      setActionReason("");
      setConfirmText("");
      reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleExportCsv = () => {
    const rows: Array<Array<string | number | boolean | null | undefined>> = [
      ["نام کامل", "شناسه تماس", "نقش", "احرازشده", "لیست سیاه", "2FA", "شهر", "آگهی‌ها", "مدارک", "آخرین فعالیت", "تاریخ عضویت"],
      ...users.map((u) => [
        u.fullName,
        u.contact,
        ROLE_LABELS[u.role] || u.role,
        u.isVerified ? "بله" : "خیر",
        u.isBlacklisted ? "مسدود" : "فعال",
        u.totpEnabled ? "فعال" : "خاموش",
        `${u.province} / ${u.city}`,
        u._count.properties,
        u.evidenceCount,
        u.lastSeenAt ? new Date(u.lastSeenAt).toLocaleString("fa-IR") : "-",
        new Date(u.createdAt).toLocaleDateString("fa-IR"),
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yekhoone-users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 text-slate-100">
      {toast && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
        {[
          { label: "کل کاربران (فیلترشده)", value: summary.total, cls: "text-white" },
          { label: "احراز هویت شده", value: summary.verified, cls: "text-emerald-400" },
          { label: "در لیست سیاه", value: summary.blacklisted, cls: "text-rose-400" },
          { label: "دارای 2FA", value: summary.with2fa, cls: "text-sky-400" },
          { label: "تیم مدیریت (فقط‌خواندنی)", value: summary.admins, cls: "text-amber-400" },
        ].map((item) => (
          <div key={item.label} className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
            <span className="block text-[10px] text-slate-400 mb-0.5">{item.label}</span>
            <strong className={`text-lg font-black font-mono ${item.cls}`}>
              {formatPersianNumber(item.value)}
            </strong>
          </div>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="جستجو با نام، موبایل یا ایمیل..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
          >
            <option value="">همه نقش‌ها</option>
            <option value="buyer">متقاضی مسکن</option>
            <option value="seller">مالک</option>
            <option value="developer">انبوه‌ساز / شرکت سازنده</option>
            <option value="agent">مشاور املاک</option>
            <option value="agency">مدیر املاک</option>
            <option value="admin">مدیر ارشد سیستم</option>
          </select>
          <select
            value={verifiedFilter}
            onChange={(e) => setVerifiedFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
          >
            <option value="">وضعیت احراز</option>
            <option value="true">احرازشده</option>
            <option value="false">تأییدنشده</option>
          </select>
          <select
            value={bannedFilter}
            onChange={(e) => setBannedFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
          >
            <option value="">وضعیت حساب</option>
            <option value="false">فعال</option>
            <option value="true">مسدود (لیست سیاه)</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
          >
            <option value="newest">جدیدترین</option>
            <option value="last_seen">آخرین فعالیت</option>
            <option value="properties">بیشترین آگهی</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={reload}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            title="بروزرسانی"
          >
            <RefreshCw className={`w-4 h-4 text-amber-400 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Policy Notice */}
      <div className="p-3 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-[11px] text-amber-200/90 flex items-center gap-2">
        <Lock className="w-4 h-4 shrink-0 text-amber-400" />
        <span>
          حساب‌های تیم مدیریت (`admin`) در پنل وب کاملاً <strong>فقط‌خواندنی</strong> هستند؛ تغییر
          رمز، نقش یا حذف مدیران صرفاً از طریق CLI سرور (<code dir="ltr">npm run admin:manage</code>)
          انجام می‌شود.
        </span>
      </div>

      {/* Users List */}
      {users.length === 0 ? (
        <div className="p-10 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
          {loading ? "در حال بارگذاری کاربران..." : "کاربری با فیلترهای انتخاب‌شده یافت نشد."}
        </div>
      ) : (
        <div className="space-y-2.5">
          {users.map((u) => {
            const isAdminRow = u.role === "admin";
            const isSelf = currentAdminId === u.id;
            return (
              <div
                key={u.id}
                className={`p-4 rounded-3xl bg-slate-900/60 border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-all ${
                  u.isBlacklisted ? "border-rose-500/40" : "border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-white">{u.fullName}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                    {isAdminRow && u.effectiveAdminRole && (
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${ADMIN_ROLE_META[u.effectiveAdminRole].badgeClass}`}
                      >
                        {ADMIN_ROLE_META[u.effectiveAdminRole].shortLabel}
                      </span>
                    )}
                    {u.isBlacklisted && (
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                        مسدود (لیست سیاه)
                      </span>
                    )}
                    {u.isVerified ? (
                      <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> احرازشده
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Clock className="w-3 h-3" /> تأییدنشده
                      </span>
                    )}
                    {u.totpEnabled && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-sky-300 text-[10px] font-bold">
                        2FA
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    <span className="font-mono" dir="ltr">
                      {u.contact}
                    </span>
                    <span>
                      {u.province}، {u.city}
                    </span>
                    <span>فایل‌ها: {formatPersianNumber(u._count.properties)}</span>
                    {u.evidenceCount > 0 && (
                      <span className="text-rose-300">
                        مدارک تخلف: {formatPersianNumber(u.evidenceCount)}
                      </span>
                    )}
                    {u._count.adminNotes > 0 && (
                      <span className="text-sky-300">
                        یادداشت: {formatPersianNumber(u._count.adminNotes)}
                      </span>
                    )}
                    {u.platforms.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-teal-300">
                        <Smartphone className="w-3 h-3" />
                        {u.platforms.join(" / ")}
                      </span>
                    )}
                    {u.lastSeenAt && (
                      <span className="font-mono text-slate-500">
                        فعالیت: {new Date(u.lastSeenAt).toLocaleString("fa-IR")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailUserId(u.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-400" />
                    <span>پرونده</span>
                  </button>

                  {!isAdminRow && canManageUsers && (
                    <>
                      <select
                        value={u.role}
                        disabled={busyUserId === u.id}
                        onChange={(e) => void handleRoleChange(u, e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-white"
                      >
                        <option value="buyer">متقاضی</option>
                        <option value="seller">مالک</option>
                        <option value="developer">انبوه‌ساز</option>
                        <option value="agent">مشاور</option>
                        <option value="agency">مدیر املاک</option>
                      </select>

                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => void handleToggleVerify(u)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                          u.isVerified
                            ? "bg-[#1D9BF0]/15 border-[#1D9BF0]/40 text-sky-300 hover:bg-[#1D9BF0]/25"
                            : "bg-slate-950 border-slate-700 text-slate-300 hover:border-[#1D9BF0]/50 hover:text-sky-300"
                        }`}
                      >
                        <VerifiedBadge size="xs" />
                        <span>{u.isVerified ? "لغو تیک آبی" : "اعطای تیک آبی"}</span>
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => {
                            setActionTarget(u);
                            setActionMode(u.isBlacklisted ? "delete" : "ban");
                            setActionReason("");
                            setConfirmText("");
                            setDeletePropsToo(false);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-[11px] font-bold text-rose-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{u.isBlacklisted ? "حذف" : "مسدود / حذف"}</span>
                        </button>
                      )}
                    </>
                  )}
                  {isAdminRow && (
                    <span className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-[10px] text-slate-500 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> مدیریت از CLI
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* USER DETAIL MODAL (Executive Profile View) */}
      {detailUserId &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto yk-scroll-right bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-150">
            <div
              dir="rtl"
              className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-6"
              onClick={() => {
                setDetailUserId(null);
                setDetail(null);
              }}
            >
            <div
              className="relative z-10 w-full max-w-2xl rounded-[28px] bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-slate-700/70 shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Decorative Ambient Glow */}
              <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl" />
              <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl" />

              {/* Header */}
              <div className="relative px-6 py-4 border-b border-slate-800/80 bg-slate-950/50 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">پرونده کامل کاربر</h3>
                    <p className="text-[11px] text-slate-400">بررسی هویت، سوابق، امنیت و مکاتبات رسمی</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetailUserId(null);
                    setDetail(null);
                  }}
                  className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body (single unified outer viewport scrollbar) */}
              <div className="relative p-5 sm:p-6 space-y-5 text-xs">
                {detailLoading || !detail ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
                    <RefreshCw className="w-7 h-7 animate-spin text-amber-400" />
                    <span className="text-xs font-bold">در حال بارگذاری اطلاعات پرونده...</span>
                  </div>
                ) : (
                  <>
                    {/* Hero Identity Card */}
                    <div className="p-5 rounded-3xl bg-slate-950/75 border border-slate-800/90 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 shadow-lg border ${
                              detail.blacklistRecord
                                ? "bg-gradient-to-br from-rose-500/30 to-rose-900/40 text-rose-200 border-rose-500/40"
                                : "bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-slate-950 border-amber-300/50 shadow-amber-500/20"
                            }`}
                          >
                            {(detail.fullName || "ک").charAt(0)}
                          </div>
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-lg font-black text-white">{detail.fullName}</h4>
                              {detail.isVerified && <VerifiedBadge size="md" />}
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-bold">
                                {ROLE_LABELS[detail.role] || detail.role}
                              </span>
                              {detail.blacklistRecord ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-bold">
                                  مسدود (لیست سیاه)
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                                  حساب فعال
                                </span>
                              )}
                            </div>

                            {/* Meta Chips (Proper RTL alignment!) */}
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(detail.contact).then(
                                    () => showToast("شناسه تماس کپی شد."),
                                    () => {}
                                  );
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 font-mono text-[11px] cursor-pointer transition-colors"
                                title="کلیک برای کپی"
                              >
                                <Phone className="w-3 h-3 text-amber-400" />
                                <span dir="ltr">{detail.contact}</span>
                                <Copy className="w-3 h-3 text-slate-500" />
                              </button>

                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
                                <MapPin className="w-3 h-3 text-sky-400" />
                                {detail.province}، {detail.city}
                              </span>

                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-[11px]">
                                <Calendar className="w-3 h-3 text-slate-500" />
                                عضویت: {new Date(detail.createdAt).toLocaleDateString("fa-IR")}
                              </span>

                              {detail.agency && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[11px] font-bold">
                                  <Building2 className="w-3 h-3" />
                                  {detail.agency.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 4 Crisp Metric Tiles */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-800/80">
                        <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">آگهی‌ها</span>
                            <strong className="text-lg font-black text-white leading-tight font-mono">
                              {formatPersianNumber(detail._count.properties)}
                            </strong>
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
                            <MessageSquare className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">پیام چت</span>
                            <strong className="text-lg font-black text-white leading-tight font-mono">
                              {formatPersianNumber(detail._count.sentChatMessages)}
                            </strong>
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
                            <Smartphone className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">نشست فعال</span>
                            <strong className="text-lg font-black text-teal-300 leading-tight font-mono">
                              {formatPersianNumber(detail.activeSessions.length)}
                            </strong>
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                              detail.evidenceCount > 0
                                ? "bg-rose-500/15 border-rose-500/30 text-rose-400"
                                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                            }`}
                          >
                            <ShieldAlert className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">مدارک تخلف</span>
                            <strong
                              className={`text-lg font-black leading-tight font-mono ${
                                detail.evidenceCount > 0 ? "text-rose-300" : "text-emerald-300"
                              }`}
                            >
                              {formatPersianNumber(detail.evidenceCount)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* Balanced Security Action Row */}
                      {canManageUsers && detail.role !== "admin" && (
                        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800/80">
                          <button
                            type="button"
                            disabled={busyUserId === detail.id}
                            onClick={() =>
                              void handleToggleVerify({
                                id: detail.id,
                                fullName: detail.fullName,
                                isVerified: detail.isVerified,
                              })
                            }
                            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                              detail.isVerified
                                ? "bg-[#1D9BF0]/15 hover:bg-[#1D9BF0]/25 border-[#1D9BF0]/40 text-sky-300"
                                : "bg-slate-900 hover:bg-[#1D9BF0]/15 border-slate-700 hover:border-[#1D9BF0]/40 text-slate-200 hover:text-sky-300"
                            }`}
                          >
                            <VerifiedBadge size="xs" />
                            <span>{detail.isVerified ? "لغو تیک آبی" : "اعطای تیک آبی"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleUserPostAction(detail.id, { action: "revoke_sessions" })
                            }
                            className="flex-1 min-w-[160px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-amber-500/15 border border-slate-700 hover:border-amber-500/40 text-slate-200 hover:text-amber-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5 text-amber-400" />
                            <span>خروج اجباری از همه دستگاه‌ها</span>
                          </button>

                          {canReset2fa && detail.totpEnabled && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleUserPostAction(detail.id, { action: "reset_2fa" })
                              }
                              className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>بازنشانی 2FA</span>
                            </button>
                          )}

                          {detail.blacklistRecord && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleUserPostAction(detail.id, { action: "unban" })
                              }
                              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              <span>رفع مسدودسازی</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Official YeKhoone Support Message Composer */}
                    {canManageUsers && (
                      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-sky-950/30 to-slate-950/90 border border-sky-500/25 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/logo.jpg"
                              alt="یه‌خونه"
                              className="w-8 h-8 rounded-xl object-cover border border-sky-400/40"
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-black text-white text-xs">
                                  ارسال پیام از «پشتیبانی یه‌خونه»
                                </h4>
                                <VerifiedBadge size="xs" />
                              </div>
                              <p className="text-[10px] text-sky-300/80">
                                نمایش در کشوی رسمی و یک‌طرفه اعلان‌های کاربر
                              </p>
                            </div>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={sysMsgTitle}
                          onChange={(e) => setSysMsgTitle(e.target.value)}
                          placeholder="عنوان پیام رسمی..."
                          className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 focus:border-sky-500/60 focus:outline-none text-white text-xs transition-colors"
                        />
                        <textarea
                          rows={2}
                          value={sysMsgBody}
                          onChange={(e) => setSysMsgBody(e.target.value)}
                          placeholder="متن پیام رسمی برای این کاربر را بنویسید..."
                          className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 focus:border-sky-500/60 focus:outline-none text-white text-xs leading-6 transition-colors resize-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={!sysMsgBody.trim()}
                            onClick={async () => {
                              const ok = await handleUserPostAction(detail.id, {
                                action: "send_system_message",
                                title: sysMsgTitle,
                                message: sysMsgBody,
                              });
                              if (ok) setSysMsgBody("");
                            }}
                            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-sky-600/20 disabled:opacity-40 disabled:shadow-none transition-all cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>ارسال پیام رسمی</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Internal Admin Notes */}
                    <div className="p-4 sm:p-5 rounded-3xl bg-slate-950/75 border border-slate-800/90 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-black text-white text-xs flex items-center gap-2">
                          <StickyNote className="w-4 h-4 text-amber-400" />
                          <span>یادداشت‌های محرمانه مدیریت</span>
                        </h4>
                        <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
                          {formatPersianNumber(detail.adminNotes.length)}
                        </span>
                      </div>

                      {canManageUsers && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newNote}
                            onChange={(e) => setNewNote(e.target.value)}
                            placeholder="یادداشت داخلی ثبت کنید (فقط تیم مدیریت می‌بیند)..."
                            className="flex-1 px-3.5 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 focus:border-amber-500/60 focus:outline-none text-white text-xs transition-colors"
                          />
                          <button
                            type="button"
                            disabled={!newNote.trim()}
                            onClick={async () => {
                              const ok = await handleUserPostAction(detail.id, {
                                action: "add_note",
                                note: newNote,
                              });
                              if (ok) setNewNote("");
                            }}
                            className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs disabled:opacity-40 transition-all cursor-pointer shrink-0"
                          >
                            ثبت
                          </button>
                        </div>
                      )}

                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {detail.adminNotes.length === 0 ? (
                          <div className="py-4 text-center rounded-2xl bg-slate-900/50 border border-dashed border-slate-800 text-[11px] text-slate-500">
                            هنوز یادداشت داخلی برای این کاربر ثبت نشده است.
                          </div>
                        ) : (
                          detail.adminNotes.map((n) => (
                            <div
                              key={n.id}
                              className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-1.5"
                            >
                              <p className="text-slate-100 leading-6">{n.note}</p>
                              <div className="flex items-center justify-between text-[10px] text-slate-500">
                                <span className="text-amber-300/80 font-bold">{n.authorName}</span>
                                <span className="font-mono">
                                  {new Date(n.createdAt).toLocaleString("fa-IR")}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Recent Properties */}
                    {detail.properties.length > 0 && (
                      <div className="p-4 sm:p-5 rounded-3xl bg-slate-950/75 border border-slate-800/90 space-y-3">
                        <h4 className="font-black text-white text-xs flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-400" />
                          <span>آگهی‌های ثبت‌شده اخیر</span>
                        </h4>
                        <div className="space-y-2 max-h-52 overflow-y-auto">
                          {detail.properties.map((p) => (
                            <Link
                              key={p.id}
                              href={`/property/${p.id}`}
                              className="p-3 rounded-2xl bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-3 transition-all"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-slate-100 truncate">{p.title}</p>
                                <p className="text-[10px] text-slate-400">
                                  {p.district} · بازدید: {formatPersianNumber(p.viewsCount)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                                    p.moderationStatus === "approved"
                                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                      : p.moderationStatus === "pending"
                                      ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                      : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                                  }`}
                                >
                                  {p.moderationStatus === "approved"
                                    ? "منتشرشده"
                                    : p.moderationStatus === "pending"
                                    ? "در صف ممیزی"
                                    : p.moderationStatus === "suspended"
                                    ? "تعلیق"
                                    : "ردشده"}
                                </span>
                                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
            </div>
          </div>,
          document.body
        )}

      {/* BAN / HARD DELETE MODAL */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">
                مدیریت حساب «{actionTarget.fullName}»
              </h3>
              <button type="button" onClick={() => setActionTarget(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setActionMode("ban")}
                className={`p-2.5 rounded-xl border font-bold cursor-pointer ${
                  actionMode === "ban"
                    ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                <Ban className="w-4 h-4 mx-auto mb-1" />
                مسدودسازی + لیست سیاه
              </button>
              <button
                type="button"
                onClick={() => setActionMode("delete")}
                className={`p-2.5 rounded-xl border font-bold cursor-pointer ${
                  actionMode === "delete"
                    ? "bg-rose-500/15 border-rose-500/50 text-rose-200"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                <Trash2 className="w-4 h-4 mx-auto mb-1" />
                حذف دائمی کاربر
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-5">
              تعداد آگهی‌ها: <strong className="text-white">{formatPersianNumber(actionTarget._count.properties)}</strong>{" "}
              · مدارک تخلف: <strong className="text-rose-300">{formatPersianNumber(actionTarget.evidenceCount)}</strong>
            </p>

            <textarea
              rows={2}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="علت مسدودسازی یا حذف (ثبت در AuditLog)..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
            />

            {actionMode === "ban" ? (
              <div className="space-y-2 text-[11px] text-slate-300">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={suspendOthers} onChange={(e) => setSuspendOthers(e.target.checked)} />
                  <span>تعلیق موقت سایر آگهی‌های فعال کاربر</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={notifyNetwork} onChange={(e) => setNotifyNetwork(e.target.checked)} />
                  <span>ارسال هشدار خنثی «نقض قوانین» به آژانس و مخاطبین ۷ روز اخیر</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={sendBanSms} onChange={(e) => setSendBanSms(e.target.checked)} />
                  <span>ارسال پیامک اخطار حقوقی به متخلف</span>
                </label>
              </div>
            ) : (
              <div className="space-y-2.5 text-[11px]">
                <label className="flex items-center gap-2 text-rose-200">
                  <input
                    type="checkbox"
                    checked={deletePropsToo}
                    onChange={(e) => setDeletePropsToo(e.target.checked)}
                  />
                  <span>حذف کامل آگهی‌های کاربر (همراه با بایگانی مدارک)</span>
                </label>
                <div>
                  <label className="block text-slate-400 mb-1">
                    برای تأیید حذف دائمی، عبارت <strong className="text-rose-400 font-mono">DELETE</strong> را بنویسید:
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-rose-500/40 text-white font-mono"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={submittingAction || (actionMode === "delete" && confirmText !== "DELETE")}
                onClick={() => void handleConfirmBanOrDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold disabled:opacity-40 cursor-pointer"
              >
                {submittingAction
                  ? "در حال اجرا..."
                  : actionMode === "ban"
                  ? "تأیید و مسدودسازی"
                  : "تأیید و حذف دائمی"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
