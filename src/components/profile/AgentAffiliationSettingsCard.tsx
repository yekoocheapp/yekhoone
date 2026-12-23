"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Search,
  Send,
  LogOut,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X
} from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useUser } from "@/context/UserContext";

interface AgencySummary {
  id: string;
  name: string;
  legalEntityName?: string | null;
  logo?: string | null;
  city?: string | null;
  isVerified?: boolean;
}

export default function AgentAffiliationSettingsCard() {
  const { updateBaseUser } = useUser();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [currentAgency, setCurrentAgency] = useState<AgencySummary | null>(null);
  const [requestedAgency, setRequestedAgency] = useState<AgencySummary | null>(null);
  const [agencies, setAgencies] = useState<AgencySummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/profile/agent", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/agencies/public", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
    ])
      .then(([agentData, agenciesData]) => {
        if (!active) return;
        if (agentData?.success) {
          setCurrentAgency(agentData.agency || null);
          setRequestedAgency(agentData.requestedAgency || null);
        }
        if (agenciesData?.success && Array.isArray(agenciesData.agencies)) {
          setAgencies(agenciesData.agencies);
        }
      })
      .catch(() => {
        if (active) setErrorMsg("خطا در بارگذاری وضعیت وابستگی به دپارتمان املاک.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredAgencies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return agencies;
    return agencies.filter(
      (ag) =>
        ag.name.toLowerCase().includes(q) ||
        (ag.city || "").toLowerCase().includes(q) ||
        (ag.legalEntityName || "").toLowerCase().includes(q)
    );
  }, [agencies, searchQuery]);

  const handleRequestJoin = async () => {
    if (!selectedAgencyId) {
      setErrorMsg("لطفاً ابتدا یک دپارتمان املاک را انتخاب نمایید.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/profile/agent", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_agency_join",
          agencyId: selectedAgencyId
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "خطا در ارسال درخواست عضویت.");
        return;
      }
      setRequestedAgency(data.requestedAgency || null);
      setSelectedAgencyId("");
      setSearchQuery("");
      setSuccessMsg(data.message || "درخواست عضویت با موفقیت برای دپارتمان ارسال شد.");
      window.dispatchEvent(new CustomEvent("yekhoone:agent-affiliation-updated"));
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/profile/agent", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel_agency_request" })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "خطا در لغو درخواست عضویت.");
        return;
      }
      setRequestedAgency(null);
      setSuccessMsg(data.message || "درخواست عضویت لغو شد.");
      updateBaseUser({
        agencyApprovalState: "none",
        isRestrictedAsGuest: false,
        pendingAgencyName: null
      });
      window.dispatchEvent(new CustomEvent("yekhoone:agent-affiliation-updated"));
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveAgency = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/agency/invitations/leave", {
        method: "POST"
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "خطا در خروج از دپارتمان املاک.");
        return;
      }
      setCurrentAgency(null);
      setConfirmLeave(false);
      setSuccessMsg(
        data.message || "شما از دپارتمان خارج شدید و هم‌اکنون مشاور شخصی مستقل هستید."
      );
      updateBaseUser({
        agencyApprovalState: "none",
        isRestrictedAsGuest: false,
        pendingAgencyName: null
      });
      window.dispatchEvent(new CustomEvent("yekhoone:agent-affiliation-updated"));
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
          <Building2 className="w-4 h-4 text-blue-400" />
          <span>وضعیت همکاری با دپارتمان املاک</span>
        </div>
        <span
          className={`text-[11px] px-2.5 py-0.5 rounded-full border font-bold ${
            currentAgency
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
              : requestedAgency
              ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
              : "bg-slate-800 text-slate-300 border-slate-700"
          }`}
        >
          {currentAgency
            ? "مشاور عضو دپارتمان"
            : requestedAgency
            ? "مشاور شخصی (در انتظار تأیید املاک)"
            : "مشاور شخصی مستقل"}
        </span>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
          <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
          <span>در حال دریافت وضعیت همکاری...</span>
        </div>
      ) : currentAgency ? (
        /* State 1: Affiliated with an agency */
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0">
                {currentAgency.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={currentAgency.logo}
                    alt={currentAgency.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Building2 className="w-5 h-5 text-blue-400" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-black text-white truncate">
                    {currentAgency.name}
                  </span>
                  {currentAgency.isVerified && <VerifiedBadge size="xs" title="دپارتمان تأییدشده" />}
                </div>
                {currentAgency.city && (
                  <span className="text-[11px] text-slate-400">{currentAgency.city}</span>
                )}
              </div>
            </div>
          </div>

          {!confirmLeave ? (
            <button
              type="button"
              onClick={() => setConfirmLeave(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>خروج از این املاک و تبدیل به مشاور شخصی مستقل</span>
            </button>
          ) : (
            <div className="p-3.5 rounded-xl bg-rose-950/35 border border-rose-500/40 space-y-2.5">
              <p className="text-xs text-rose-200 leading-relaxed">
                آیا مطمئن هستید که می‌خواهید از <strong>«{currentAgency.name}»</strong> خارج شده و به‌عنوان مشاور شخصی مستقل ادامه دهید؟
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleLeaveAgency}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>بله، خروج و تبدیل به مشاور شخصی</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmLeave(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </div>
          )}
        </div>
      ) : requestedAgency ? (
        /* State 2: Pending join request */
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-amber-950/25 border border-amber-500/35 space-y-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <Clock className="w-4 h-4 shrink-0" />
              <span>درخواست عضویت در انتظار تأیید مدیریت املاک</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              درخواست شما برای پیوستن به <strong>«{requestedAgency.name}»</strong> ارسال شده است. پس از تأیید مدیریت این دپارتمان، به‌عنوان مشاور رسمی آن شناخته خواهید شد.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleCancelRequest}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>لغو درخواست عضویت</span>
          </button>
        </div>
      ) : (
        /* State 3: Independent personal agent — choose an agency and request to join */
        <div className="space-y-3">
          <p className="text-xs text-slate-400 leading-relaxed">
            اکنون به‌عنوان <strong>مشاور شخصی مستقل</strong> فعالیت می‌کنید. اگر با دپارتمان املاک خاصی همکاری دارید، آن را انتخاب کنید تا درخواست عضویت برای مدیریت آن املاک ارسال شود:
          </p>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام یا شهر دپارتمان املاک..."
              className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {filteredAgencies.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
              دپارتمان املاکی با این عبارت یافت نشد.
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
              {filteredAgencies.map((ag) => {
                const isSelected = selectedAgencyId === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setSelectedAgencyId(ag.id)}
                    className={`w-full text-right p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? "bg-blue-500/15 border-blue-500 text-white"
                        : "bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg overflow-hidden bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0">
                        {ag.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ag.logo}
                            alt={ag.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Building2 className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold truncate">{ag.name}</span>
                          {ag.isVerified && <VerifiedBadge size="xs" />}
                        </div>
                        {ag.city && (
                          <span className="text-[10px] text-slate-400 block">{ag.city}</span>
                        )}
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={!selectedAgencyId || submitting}
            onClick={handleRequestJoin}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white text-xs font-black shadow-lg shadow-blue-500/20 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>ارسال درخواست عضویت به املاک انتخاب‌شده</span>
          </button>
        </div>
      )}
    </div>
  );
}
