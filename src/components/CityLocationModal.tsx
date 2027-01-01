"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ArrowRight,
  Search,
  Navigation,
  Loader2
} from "lucide-react";
import ProvinceCitySelect from "@/components/ProvinceCitySelect";
import { POPULAR_IRAN_CITIES, searchIranCities } from "@/data/iranLocations";
import { useUser } from "@/context/UserContext";

interface CityLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged?: (province: string, city: string) => void;
}

export default function CityLocationModal({
  isOpen,
  onClose,
  onChanged
}: CityLocationModalProps) {
  const { activeProvince, activeCity, baseUser, currentRole, updateActiveLocation } = useUser();
  const isLoggedIn = Boolean(baseUser && currentRole !== "guest");

  const [draftProvince, setDraftProvince] = useState(activeProvince);
  const [draftCity, setDraftCity] = useState(activeCity);
  const [searchQuery, setSearchQuery] = useState("");
  const [step, setStep] = useState<"select" | "warning">("select");
  const [saving, setSaving] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setDraftProvince(activeProvince);
      setDraftCity(activeCity);
      setSearchQuery("");
      setStep("select");
      setErrorMsg(null);
    }
  }

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchIranCities(searchQuery, 10);
  }, [searchQuery]);

  if (!isOpen) return null;

  const isSame = draftProvince === activeProvince && draftCity === activeCity;

  const applySelection = async (
    targetProv: string,
    targetCity: string,
    source: "guest_explicit" | "gps" = "guest_explicit"
  ) => {
    if (!targetProv || !targetCity) {
      setErrorMsg("لطفاً هر دو فیلد استان و شهر را انتخاب نمایید.");
      return;
    }
    if (targetProv === activeProvince && targetCity === activeCity) {
      onClose();
      return;
    }

    // Logged-in users MUST see and acknowledge the explicit warning first!
    if (isLoggedIn && step === "select") {
      setDraftProvince(targetProv);
      setDraftCity(targetCity);
      setErrorMsg(null);
      setStep("warning");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const res = await updateActiveLocation(targetProv, targetCity, source);
    setSaving(false);

    if (!res.success) {
      setErrorMsg(res.error || "خطا در تغییر استان و شهر.");
      return;
    }

    onChanged?.(targetProv, targetCity);
    onClose();
  };

  const handleDetectGps = () => {
    setErrorMsg(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg("مرورگر شما از موقعیت‌یاب GPS پشتیبانی نمی‌کند.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/location/detect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude
            })
          });
          const data = await res.json();
          if (res.ok && data?.success && data.province && data.city) {
            setDraftProvince(data.province);
            setDraftCity(data.city);
            setSearchQuery("");
            if (!isLoggedIn) {
              await applySelection(data.province, data.city, "gps");
            }
          } else {
            setErrorMsg(data?.error || "تشخیص شهر از GPS ناموفق بود.");
          }
        } catch {
          setErrorMsg("خطا در پردازش مختصات GPS.");
        } finally {
          setGpsLoading(false);
        }
      },
      () => {
        setGpsLoading(false);
        setErrorMsg("دسترسی GPS در مرورگر تایید نشد؛ می‌توانید شهر را جستجو یا انتخاب کنید.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div className="fixed inset-0 z-[115] overflow-y-auto yk-scroll-right bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150">
      <div
        dir="rtl"
        className="min-h-full flex items-start sm:items-center justify-center p-3 sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget && !saving) onClose();
        }}
      >
      <div
        className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                step === "warning"
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                  : "bg-emerald-500/15 border-emerald-500/35 text-emerald-400"
              }`}
            >
              {step === "warning" ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-black text-white">
                {step === "warning" ? "هشدار پیش از تغییر استان و شهر" : "انتخاب استان و شهر فعال"}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                موقعیت فعلی شما:{" "}
                <strong className="text-amber-300">
                  {activeProvince}، {activeCity}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          {step === "select" ? (
            <>
              {/* Quick GPS + Search Bar */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={gpsLoading}
                  onClick={handleDetectGps}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {gpsLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>در حال تشخیص شهر از روی GPS...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-3.5 h-3.5" />
                      <span>تشخیص خودکار موقعیت فعلی من با GPS (بدون اثر VPN)</span>
                    </>
                  )}
                </button>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجوی سریع نام شهر یا استان (مثلاً: شیراز، رشت، کیش)..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {searchQuery.trim() && (
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-1.5 space-y-1">
                    {searchResults.length === 0 ? (
                      <p className="text-center py-3 text-[11px] text-slate-500">شهری یافت نشد.</p>
                    ) : (
                      searchResults.map((item) => (
                        <button
                          key={`${item.province}-${item.city}`}
                          type="button"
                          onClick={() => {
                            setDraftProvince(item.province);
                            setDraftCity(item.city);
                            setSearchQuery("");
                            if (!isLoggedIn) {
                              applySelection(item.province, item.city, "guest_explicit");
                            }
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-amber-500/15 text-xs text-right cursor-pointer"
                        >
                          <span className="font-bold text-white">{item.city}</span>
                          <span className="text-[10px] text-slate-400">استان {item.province}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Popular Cities Quick Chips */}
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_IRAN_CITIES.slice(0, 8).map((item) => {
                  const active = draftProvince === item.province && draftCity === item.city;
                  return (
                    <button
                      key={`${item.province}-${item.city}`}
                      type="button"
                      onClick={() => {
                        setDraftProvince(item.province);
                        setDraftCity(item.city);
                        setErrorMsg(null);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? "bg-amber-500/20 border-amber-500 text-amber-300"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {item.city}
                    </button>
                  );
                })}
              </div>

              <ProvinceCitySelect
                province={draftProvince}
                city={draftCity}
                onChange={(p, c) => {
                  setDraftProvince(p);
                  setDraftCity(c);
                  setErrorMsg(null);
                }}
                compact={true}
                required={true}
              />

              {isLoggedIn && !isSame && draftProvince && draftCity && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90 leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    توجه: آگهی‌های ثبت‌شده قبلی شما همچنان فقط در شهر خودشان نمایش داده می‌شوند و به فید شهر جدید منتقل نمی‌گردند.
                  </span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  disabled={!draftProvince || !draftCity || isSame || saving}
                  onClick={() => applySelection(draftProvince, draftCity, "guest_explicit")}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isLoggedIn ? "ادامه و بررسی تغییر شهر" : "اعمال شهر انتخابی"}</span>
                </button>
              </div>
            </>
          ) : (
            /* Mandatory Warning Confirmation Step for Logged-in Users */
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-2.5">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-300">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>اخطار مهم درباره آگهی‌های ثبت‌شده شما</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  آگهی‌هایی که قبلاً در پروفایل خود ثبت کرده‌اید،{" "}
                  <strong className="text-amber-300">
                    فقط در همان شهر و استانی که برای آن‌ها ثبت شده‌اند نمایش داده می‌شوند
                  </strong>{" "}
                  و در فید استان یا شهر جدید (
                  <strong className="text-white">
                    {draftProvince}، {draftCity}
                  </strong>
                  ) نمایش داده نخواهند شد.
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  پس از تأیید، فید آگهی‌ها، نقشه هوشمند و پیش‌فرض ثبت آگهی جدید شما به{" "}
                  <strong className="text-emerald-300">
                    استان {draftProvince} — شهر {draftCity}
                  </strong>{" "}
                  تغییر خواهد کرد.
                </p>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setStep("select")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>بازگشت</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => applySelection(draftProvince, draftCity, "guest_explicit")}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/25 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>در حال اعمال تغییر...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>متوجه شدم، شهر را به «{draftCity}» تغییر بده</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
