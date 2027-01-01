"use client";

import React, { useEffect, useState } from "react";
import { Search, UserCheck, Building2, CheckCircle2, RefreshCw, X } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";

export interface ActiveAgentSuggestion {
  id: string;
  fullName: string;
  city: string;
  specialtyDistrict: string;
  agencyName: string | null;
  maskedPhone: string;
  isVerified: boolean;
  isSameAgency: boolean;
  hasOtherAgency: boolean;
  hasPendingInvite: boolean;
}

interface ActiveAgentSearchPickerProps {
  query: string;
  onQueryChange: (val: string) => void;
  selectedAgent: ActiveAgentSuggestion | null;
  onSelectAgent: (agent: ActiveAgentSuggestion | null) => void;
}

export default function ActiveAgentSearchPicker({
  query,
  onQueryChange,
  selectedAgent,
  onSelectAgent
}: ActiveAgentSearchPickerProps) {
  const [results, setResults] = useState<ActiveAgentSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (selectedAgent || trimmed.length < 2) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/agency/agents/search?q=${encodeURIComponent(trimmed)}`, {
        cache: "no-store"
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active) return;
          if (data?.success && Array.isArray(data.agents)) {
            setResults(data.agents);
          } else {
            setResults([]);
          }
          setSearched(true);
          setDropdownOpen(true);
        })
        .catch(() => {
          if (active) {
            setResults([]);
            setSearched(true);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, selectedAgent]);

  if (selectedAgent) {
    return (
      <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/40 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0">
            {selectedAgent.fullName.charAt(0) || "م"}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm font-black text-white truncate">
                {selectedAgent.fullName}
              </span>
              {selectedAgent.isVerified && <VerifiedBadge size="xs" />}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold">
                انتخاب‌شده
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 flex-wrap">
              <span dir="ltr" className="font-sans">
                {selectedAgent.maskedPhone}
              </span>
              {selectedAgent.city && <span>• {selectedAgent.city}</span>}
              {selectedAgent.specialtyDistrict && (
                <span className="truncate">• {selectedAgent.specialtyDistrict}</span>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onSelectAgent(null);
            onQueryChange("");
            setResults([]);
            setSearched(false);
            setDropdownOpen(false);
          }}
          className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          title="تغییر مشاور انتخاب‌شده"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative space-y-1.5">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            onQueryChange(val);
            if (val.trim().length < 2) {
              setResults([]);
              setSearched(false);
              setDropdownOpen(false);
            }
          }}
          onFocus={() => {
            if (query.trim().length >= 2 && (results.length > 0 || searched)) {
              setDropdownOpen(true);
            }
          }}
          placeholder="نام، نام خانوادگی یا شماره موبایل مشاور را بنویسید..."
          className="w-full pr-10 pl-10 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors"
        />
        {loading && (
          <RefreshCw className="w-4 h-4 text-sky-400 animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
        )}
        {!loading && query && (
          <button
            type="button"
            onClick={() => {
              onQueryChange("");
              setResults([]);
              setSearched(false);
              setDropdownOpen(false);
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
            title="پاک کردن جستجو"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Live Autocomplete Dropdown (Facebook / Instagram Style) */}
      {dropdownOpen && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-slate-700 shadow-2xl overflow-hidden">
          <div className="max-h-72 overflow-y-auto yk-scroll-right">
            <div dir="rtl">
          {loading && results.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400" />
              <span>در حال جستجوی مشاوران فعال...</span>
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center space-y-1">
              <p className="text-xs font-bold text-slate-300">مشاور فعالی با این مشخصات یافت نشد</p>
              <p className="text-[11px] text-slate-500">
                می‌توانید با نام دیگر جستجو کنید یا شماره موبایل ۱۱ رقمی (با ۰۹) را وارد و دعوت‌نامه بفرستید.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {results.map((agent) => {
                const disabled = agent.isSameAgency || agent.hasPendingInvite;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onSelectAgent(agent);
                      setDropdownOpen(false);
                    }}
                    className={`w-full text-right px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                      disabled
                        ? "opacity-60 cursor-not-allowed bg-slate-900/40"
                        : "hover:bg-sky-500/10 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {agent.fullName.charAt(0) || "م"}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">
                            {agent.fullName}
                          </span>
                          {agent.isVerified && <VerifiedBadge size="xs" />}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
                          <span dir="ltr" className="font-sans">
                            {agent.maskedPhone}
                          </span>
                          {agent.city && <span>• {agent.city}</span>}
                          {agent.specialtyDistrict && (
                            <span className="truncate max-w-[140px]">
                              • {agent.specialtyDistrict}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {agent.isSameAgency ? (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>عضو شما</span>
                        </span>
                      ) : agent.hasPendingInvite ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                          دعوت‌شده
                        </span>
                      ) : agent.hasOtherAgency ? (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          <span>{agent.agencyName || "دپارتمان دیگر"}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 font-bold">
                          <UserCheck className="w-3 h-3" />
                          <span>مشاور شخصی</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
