"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  AlertTriangle,
  Clock,
  Edit3,
  KeyRound,
  LifeBuoy,
  Lock,
  RefreshCw,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import PropertySubmissionForm from "@/components/PropertySubmissionForm";
import ModuleGate from "@/components/modules/ModuleGate";

interface EditablePropertyRecord extends Record<string, unknown> {
  id: number;
  title?: string;
  postKind?: string;
  moderationStatus?: string;
  moderationComment?: string | null;
  canEdit?: boolean;
}

export default function EditPropertyPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);
  const { currentRole, baseUser, locationReady } = useUser();

  const isGuest = !baseUser || currentRole === "guest";
  const [property, setProperty] = useState<EditablePropertyRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!locationReady || isGuest) return;
    if (!id || Number.isNaN(id) || id <= 0) {
      const t = setTimeout(() => {
        setErrorMsg("شناسه آگهی نامعتبر است.");
        setLoading(false);
      }, 0);
      return () => clearTimeout(t);
    }

    let cancelled = false;
    const startTimer = setTimeout(() => {
      if (!cancelled) {
        setLoading(true);
        setErrorMsg(null);
      }
    }, 0);

    fetch(`/api/properties/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data?.property) {
          setErrorMsg(data?.error || "آگهی مورد نظر یافت نشد.");
          setProperty(null);
          return;
        }
        setProperty(data.property as EditablePropertyRecord);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg("خطا در دریافت اطلاعات آگهی از سرور.");
          setProperty(null);
        }
      })
      .finally(() => {
        clearTimeout(startTimer);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
    };
  }, [id, locationReady, isGuest]);

  const backHref = id > 0 ? `/property/${id}` : "/profile";
  const isDemand = property?.postKind === "buyer_request";

  return (
    <ModuleGate moduleId="propertySubmission" requireWrite>
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link
            href={backHref}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white transition-all group"
          >
            <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
            <span>بازگشت به صفحه آگهی</span>
          </Link>

          <Link href="/" className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-amber-500/30">
              <Image src="/logo.jpg" alt="یه خونه" fill className="object-cover" />
            </div>
            <span className="text-lg font-black text-amber-400">یه خونه</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 lg:px-12 py-8 sm:py-10 space-y-6">
        {/* Page Title */}
        <div className="text-center sm:text-right flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold mb-2">
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isDemand ? "ویرایش آگهی درخواست ملک" : "ویرایش کامل فایل ملکی"}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {property?.title ? `ویرایش: ${property.title}` : "ویرایش آگهی"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              تمام مشخصات، قیمت، موقعیت نقشه، تصاویر، ویدیو، تور ۳۶۰° و تنظیمات تماس را می‌توانید به‌روزرسانی کنید.
            </p>
          </div>
          {id > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-400">
              #{id}
            </span>
          )}
        </div>

        {/* Auth Gate */}
        {locationReady && isGuest ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-2xl text-center space-y-5">
            <div className="w-16 h-16 rounded-3xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <KeyRound className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-black text-white">برای ویرایش آگهی، وارد حساب خود شوید</h2>
              <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                جهت حفظ امنیت آگهی‌ها، فقط مالک فایل، مشاور منتسب، مدیر املاک مربوطه یا مدیریت سامانه امکان ویرایش دارند.
              </p>
            </div>
            <Link
              href={`/auth?next=${encodeURIComponent(`/property/${id}/edit`)}`}
              className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
            >
              ورود یا ثبت‌نام در یه‌خونه
            </Link>
          </div>
        ) : !locationReady || loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
            <RefreshCw className="w-7 h-7 text-amber-400 animate-spin" />
            <span>در حال دریافت اطلاعات کامل آگهی...</span>
          </div>
        ) : errorMsg || !property ? (
          <div className="p-8 rounded-3xl bg-slate-900/70 border border-rose-500/30 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="text-base font-black text-white">امکان بارگذاری آگهی وجود ندارد</h2>
            <p className="text-xs text-slate-400">{errorMsg || "آگهی مورد نظر یافت نشد."}</p>
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
            >
              بازگشت به پروفایل
            </Link>
          </div>
        ) : !property.canEdit ? (
          <div className="p-8 rounded-3xl bg-slate-900/70 border border-amber-500/30 text-center space-y-4">
            <Lock className="w-10 h-10 text-amber-400 mx-auto" />
            <h2 className="text-base font-black text-white">شما مجاز به ویرایش این آگهی نیستید</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              ویرایش هر فایل ملکی فقط برای مالک آگهی، مشاور منتسب یا مدیر دپارتمان املاک مربوطه فعال است.
            </p>
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
            >
              مشاهده صفحه آگهی
            </Link>
          </div>
        ) : (
          <>
            {/* Contextual Moderation Status Banners */}
            {property.moderationStatus === "rejected" && (
              <div className="p-4 sm:p-5 rounded-3xl bg-rose-950/35 border border-rose-500/40 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-rose-300 font-black">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>این آگهی توسط تیم نظارت رد شده است</span>
                  </div>
                  <Link
                    href={`/support?category=appeal_property&targetId=${property.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 font-bold transition-colors"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    <span>ثبت اعتراض / درخواست بازبینی</span>
                  </Link>
                </div>
                {property.moderationComment && (
                  <p className="text-rose-100/90 leading-relaxed">
                    دلیل: {property.moderationComment}
                  </p>
                )}
                <p className="text-[11px] text-slate-300">
                  با اصلاح موارد و ذخیره تغییرات، آگهی شما به‌صورت خودکار برای بازبینی مجدد در صف ممیزی قرار می‌گیرد.
                </p>
              </div>
            )}

            {property.moderationStatus === "suspended" && (
              <div className="p-4 sm:p-5 rounded-3xl bg-amber-950/35 border border-amber-500/40 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-300 font-black">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>این آگهی موقتاً تعلیق شده است</span>
                  </div>
                  <Link
                    href={`/support?category=appeal_property&targetId=${property.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-bold transition-colors"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    <span>ثبت اعتراض / درخواست بازبینی</span>
                  </Link>
                </div>
                {property.moderationComment && (
                  <p className="text-amber-100/90 leading-relaxed">
                    توضیح: {property.moderationComment}
                  </p>
                )}
              </div>
            )}

            {property.moderationStatus === "pending" && (
              <div className="p-4 sm:p-5 rounded-3xl bg-sky-950/35 border border-sky-500/35 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-sky-300 font-black">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>این آگهی در صف ممیزی و بازبینی است</span>
                </div>
                {property.moderationComment && (
                  <p className="text-sky-100/90 leading-relaxed">{property.moderationComment}</p>
                )}
              </div>
            )}

            <PropertySubmissionForm
              key={property.id}
              initialProperty={property}
              forcePostKind={isDemand ? "buyer_request" : "property_listing"}
              onSuccess={() => {
                setTimeout(() => router.push(`/property/${id}`), 900);
              }}
              onCancel={() => router.push(`/property/${id}`)}
            />
          </>
        )}
      </main>
      </div>
    </ModuleGate>
  );
}
