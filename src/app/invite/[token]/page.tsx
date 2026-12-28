"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogIn,
  UserPlus,
  Home,
  Clock
} from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import ModuleGate from "@/components/modules/ModuleGate";
import { useUser } from "@/context/UserContext";

interface InviteDetails {
  status: "pending" | "accepted" | "revoked" | "expired" | string;
  expiresAt: string;
  maskedPhone: string;
  agency: {
    id: string;
    name: string;
    logo?: string | null;
    city?: string | null;
    isVerified?: boolean;
  };
  isAuthenticated: boolean;
  currentUserRole: string | null;
  matchesCurrentUserPhone: boolean;
  alreadyInThisAgency: boolean;
  inAnotherAgency: boolean;
}

export default function InviteLandingPage() {
  const params = useParams();
  const router = useRouter();
  const { updateBaseUser } = useUser();
  const token = typeof params?.token === "string" ? params.token : "";

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acceptedMsg, setAcceptedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`/api/agency/invitations/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !data?.success) {
          setLoadError(data?.error || "لینک دعوت‌نامه معتبر نیست.");
        } else {
          setInvite(data.invitation);
        }
      })
      .catch(() => {
        if (active) setLoadError("خطا در برقراری ارتباط با سامانه.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setActionError(null);
    try {
      const res = await fetch("/api/agency/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setActionError(data?.error || "خطا در پذیرش دعوت‌نامه.");
        return;
      }
      setAcceptedMsg(
        data.message || `عضویت شما در دپارتمان «${invite?.agency.name || ""}» با موفقیت انجام شد.`
      );
      updateBaseUser({
        agencyApprovalState: "approved",
        isRestrictedAsGuest: false,
        pendingAgencyName: null
      });
      setTimeout(() => {
        router.push("/profile");
      }, 1500);
    } catch {
      setActionError("خطا در برقراری ارتباط با سرور.");
    } finally {
      setAccepting(false);
    }
  };

  const nextParam = encodeURIComponent(`/invite/${token}`);

  return (
    <ModuleGate moduleId="agencies">
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 font-sans"
      >
      <Link href="/" className="flex items-center gap-2.5 mb-6">
        <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-amber-500/30">
          <Image src="/logo.jpg" alt="یه خونه" fill className="object-cover" />
        </div>
        <span className="text-xl font-black text-amber-400">یه خونه</span>
      </Link>

      <div className="max-w-md w-full rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 text-center">
        {loading ? (
          <div className="py-10 flex flex-col items-center gap-3 text-slate-400">
            <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
            <span className="text-xs font-bold">در حال بررسی دعوت‌نامه...</span>
          </div>
        ) : loadError || !invite ? (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h1 className="text-lg font-black text-white">لینک دعوت‌نامه نامعتبر است</h1>
            <p className="text-xs text-slate-400 leading-relaxed">{loadError}</p>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>بازگشت به صفحه اصلی</span>
            </Link>
          </div>
        ) : acceptedMsg ? (
          <div className="space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-lg font-black text-white">عضویت شما تکمیل شد!</h1>
            <p className="text-xs text-emerald-200 leading-relaxed">{acceptedMsg}</p>
            <p className="text-[11px] text-slate-400">در حال انتقال به پنل مشاور...</p>
          </div>
        ) : (
          <>
            {/* Agency Identity */}
            <div className="space-y-3">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-950 border-2 border-sky-500/35 flex items-center justify-center mx-auto shadow-lg">
                {invite.agency.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={invite.agency.logo}
                    alt={invite.agency.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Building2 className="w-9 h-9 text-sky-400" />
                )}
              </div>

              <div className="space-y-1">
                <div className="inline-flex items-center justify-center gap-1.5">
                  <h1 className="text-lg sm:text-xl font-black text-white">
                    {invite.agency.name}
                  </h1>
                  {invite.agency.isVerified && <VerifiedBadge size="md" />}
                </div>
                {invite.agency.city && (
                  <p className="text-xs text-slate-400">{invite.agency.city}</p>
                )}
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                مدیریت این دپارتمان املاک شما را برای پیوستن به کادر مشاوران خود در سامانه «یه خونه» دعوت کرده است.
              </p>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] text-slate-400">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>صادرشده برای شماره:</span>
                <strong dir="ltr" className="text-slate-200 font-sans">
                  {invite.maskedPhone}
                </strong>
              </div>
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300 font-bold">
                {actionError}
              </div>
            )}

            {/* Status / Actions */}
            {invite.status !== "pending" ? (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                {invite.status === "accepted"
                  ? "این دعوت‌نامه قبلاً پذیرفته شده و استفاده شده است."
                  : invite.status === "revoked"
                  ? "این دعوت‌نامه توسط مدیریت دپارتمان لغو شده است."
                  : "مهلت زمانی ۷ روزه این دعوت‌نامه به پایان رسیده است."}
              </div>
            ) : !invite.isAuthenticated ? (
              <div className="space-y-2.5 pt-2">
                <Link
                  href={`/auth?mode=signup&role=agent&next=${nextParam}`}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ثبت‌نام به‌عنوان مشاور و پیوستن</span>
                </Link>
                <Link
                  href={`/auth?mode=signin&next=${nextParam}`}
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition-colors"
                >
                  <LogIn className="w-4 h-4 text-sky-400" />
                  <span>قبلاً ثبت‌نام کرده‌ام — ورود</span>
                </Link>
              </div>
            ) : invite.alreadyInThisAgency ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-bold">
                  شما هم‌اکنون عضو فعال این دپارتمان هستید.
                </div>
                <Link
                  href="/profile"
                  className="block w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm"
                >
                  ورود به پروفایل
                </Link>
              </div>
            ) : invite.currentUserRole !== "agent" ? (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                این دعوت‌نامه مخصوص حساب‌های <strong>مشاور املاک</strong> است. لطفاً با حساب مشاور وارد شوید یا نقش کاربری خود را ارتقا دهید.
              </div>
            ) : !invite.matchesCurrentUserPhone ? (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 leading-relaxed">
                شماره موبایل حساب فعلی شما با شماره دعوت‌شده ({invite.maskedPhone}) مطابقت ندارد. لطفاً با شماره دعوت‌شده وارد شوید.
              </div>
            ) : invite.inAnotherAgency ? (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                شما هم‌اکنون عضو دپارتمان دیگری هستید. برای پیوستن به «{invite.agency.name}»، ابتدا از دپارتمان فعلی در تب تنظیمات خارج شوید.
              </div>
            ) : (
              <button
                type="button"
                disabled={accepting}
                onClick={handleAccept}
                className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-60 cursor-pointer"
              >
                {accepting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>پذیرش دعوت‌نامه و پیوستن به دپارتمان</span>
              </button>
            )}
          </>
        )}
      </div>
      </div>
    </ModuleGate>
  );
}
