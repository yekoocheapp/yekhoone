"use client";

import React from "react";
import Link from "next/link";
import {
  Ruler,
  MapPin,
  Wrench,
  Scale,
  FileText,
  Lock,
  ExternalLink,
  CheckCircle2,
  Building2,
  AlertTriangle
} from "lucide-react";
import { formatPersianNumber, type Property } from "@/data/properties";
import {
  CONSTRAINT_OPTIONS,
  INHERITANCE_STATUS_OPTIONS,
  LAND_SHAPE_OPTIONS,
  LAND_SLOPE_OPTIONS,
  LEGAL_ISSUE_OPTIONS,
  OCCUPANCY_STATUS_OPTIONS,
  PLOT_POSITION_OPTIONS,
  UTILITY_OPTIONS,
  ZONING_OPTIONS,
  getOptionLabel,
  parseSafePartnershipDocs,
  parseSafeStringArray
} from "@/lib/partnershipSpecs";

interface PartnershipDetailsSectionProps {
  property: Property & {
    partnershipTerms?: (Property["partnershipTerms"] & {
      documentsCount?: number;
    }) | null;
  };
  canViewDocuments: boolean;
  isRestrictedGuest: boolean;
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
      <span className="text-slate-400 shrink-0">{label}:</span>
      <span className="font-bold text-white text-left">{value}</span>
    </div>
  );
}

export default function PartnershipDetailsSection({
  property,
  canViewDocuments,
  isRestrictedGuest
}: PartnershipDetailsSectionProps) {
  const pt = property.partnershipTerms;
  if (!pt) return null;

  const isDemand =
    property.agentRole === "متقاضی" ||
    property.agencyName === "درخواست متقاضی" ||
    (Array.isArray(property.tags) && property.tags.includes("درخواست متقاضی"));

  const constraints = parseSafeStringArray(pt.constraintsJson ?? pt.constraints);
  const utilities = parseSafeStringArray(pt.utilitiesJson ?? pt.utilities);
  const legalIssues = parseSafeStringArray(pt.legalIssuesJson ?? pt.legalIssues);
  const desiredDistricts = parseSafeStringArray(pt.desiredDistrictsJson ?? pt.desiredDistricts);
  const docs = canViewDocuments ? parseSafePartnershipDocs(pt.documentsJson ?? pt.documents) : [];
  const totalDocCount = docs.length || Number(pt.documentsCount || 0);

  if (isDemand) {
    return (
      <div className="space-y-5">
        <div className="bg-slate-900/80 border border-violet-500/30 rounded-3xl p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-violet-400" />
            <span>مشخصات زمین / کلنگی مدنظر متقاضی مشارکت</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(pt.minDesiredMeters || pt.maxDesiredMeters) && (
              <InfoRow
                label="متراژ مدنظر"
                value={`${pt.minDesiredMeters ? formatPersianNumber(pt.minDesiredMeters) : "—"} تا ${pt.maxDesiredMeters ? formatPersianNumber(pt.maxDesiredMeters) : "—"} متر`}
              />
            )}
            {property.frontageMeters ? (
              <InfoRow label="حداقل بر زمین" value={`${formatPersianNumber(property.frontageMeters)} متر`} />
            ) : null}
            {property.streetWidth ? (
              <InfoRow label="حداقل عرض گذر" value={`${formatPersianNumber(property.streetWidth)} متر`} />
            ) : null}
            {pt.zoningCode && (
              <InfoRow label="پهنه مدنظر" value={getOptionLabel(ZONING_OPTIONS, pt.zoningCode)} />
            )}
            {typeof pt.isWornTexture === "boolean" && (
              <InfoRow label="ترجیح بافت فرسوده" value={pt.isWornTexture ? "بله" : "الزامی نیست"} />
            )}
          </div>
          {desiredDistricts.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <span className="text-xs font-bold text-slate-300 block">مناطق مدنظر:</span>
              <div className="flex flex-wrap gap-1.5">
                {desiredDistricts.map((d) => (
                  <span key={d} className="px-2.5 py-1 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-200 text-xs font-bold">
                    {d}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Supply Mode KPI highlights (strictly genuine values only)
  const kpiCards: Array<{ label: string; value: string; accent?: string }> = [];
  if (property.meters > 0) {
    kpiCards.push({ label: "مساحت سند", value: `${formatPersianNumber(property.meters)} متر` });
  }
  if (typeof pt.netAreaMeters === "number" && pt.netAreaMeters > 0) {
    kpiCards.push({ label: "پس از اصلاحی", value: `${formatPersianNumber(pt.netAreaMeters)} متر`, accent: "text-emerald-400" });
  }
  if (property.frontageMeters && property.frontageMeters > 0) {
    const dimText = pt.landLengthMeters && pt.landLengthMeters > 0
      ? `${formatPersianNumber(property.frontageMeters)} × ${formatPersianNumber(pt.landLengthMeters)} م`
      : `${formatPersianNumber(property.frontageMeters)} متر`;
    kpiCards.push({ label: pt.landLengthMeters ? "بر × عمق" : "طول بر زمین", value: dimText, accent: "text-amber-400" });
  }
  if (property.streetWidth && property.streetWidth > 0) {
    kpiCards.push({ label: "عرض گذر", value: `${formatPersianNumber(property.streetWidth)} متر` });
  }
  if (pt.zoningCode) {
    kpiCards.push({ label: "کد پهنه", value: pt.zoningCode, accent: "text-sky-400" });
  }
  if (pt.permittedFloors) {
    kpiCards.push({ label: "طبقات مجاز", value: `${formatPersianNumber(pt.permittedFloors)} طبقه` });
  }

  return (
    <div className="space-y-5">
      {/* KPI Highlights */}
      {kpiCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {kpiCards.map((c) => (
            <div key={c.label} className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-center space-y-1">
              <span className="text-[11px] text-slate-400 block">{c.label}</span>
              <span className={`font-black text-sm ${c.accent || "text-white"}`}>{c.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Geometry & Street Access */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
          <Ruler className="w-5 h-5 text-amber-400" />
          <span>هندسه زمین، ابعاد و گذر</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {property.meters > 0 && <InfoRow label="مساحت طبق سند" value={`${formatPersianNumber(property.meters)} متر`} />}
          {typeof pt.correctionMeters === "number" && (
            <InfoRow label="بر اصلاحی / عقب‌نشینی" value={`${formatPersianNumber(pt.correctionMeters)} متر`} />
          )}
          {typeof pt.netAreaMeters === "number" && (
            <InfoRow label="مساحت خالص پس از اصلاحی" value={<span className="text-emerald-400">{formatPersianNumber(pt.netAreaMeters)} متر</span>} />
          )}
          {property.frontageMeters ? <InfoRow label="طول بر زمین" value={`${formatPersianNumber(property.frontageMeters)} متر`} /> : null}
          {pt.landLengthMeters ? <InfoRow label="عمق / طول زمین" value={`${formatPersianNumber(pt.landLengthMeters)} متر`} /> : null}
          {property.streetWidth ? <InfoRow label="عرض گذر اصلی" value={`${formatPersianNumber(property.streetWidth)} متر`} /> : null}
          {pt.secondaryStreetWidth ? <InfoRow label="عرض گذر فرعی" value={`${formatPersianNumber(pt.secondaryStreetWidth)} متر`} /> : null}
          {pt.landShape && <InfoRow label="شکل هندسی" value={getOptionLabel(LAND_SHAPE_OPTIONS, pt.landShape)} />}
          {pt.plotPosition && <InfoRow label="موقعیت قطعه" value={getOptionLabel(PLOT_POSITION_OPTIONS, pt.plotPosition)} />}
          {property.orientation && <InfoRow label="جهت نورگیری" value={property.orientation} />}
          {pt.landSlope && <InfoRow label="شیب زمین" value={getOptionLabel(LAND_SLOPE_OPTIONS, pt.landSlope)} />}
          {typeof pt.hasSoilTest === "boolean" && <InfoRow label="آزمایش خاک / ژئوتکنیک" value={pt.hasSoilTest ? "انجام شده" : "انجام نشده"} />}
        </div>
      </div>

      {/* Zoning & Municipality */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
          <MapPin className="w-5 h-5 text-sky-400" />
          <span>طرح تفصیلی و ضوابط شهرداری</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pt.permitStatus && <InfoRow label="وضعیت دستور نقشه / پروانه" value={pt.permitStatus} />}
          {pt.zoningCode && <InfoRow label="کد پهنه طرح تفصیلی" value={getOptionLabel(ZONING_OPTIONS, pt.zoningCode)} />}
          {property.densityPermit && <InfoRow label="توضیح تراکم / جواز" value={property.densityPermit} />}
          {pt.permittedFloors ? <InfoRow label="طبقات مجاز روی زمین" value={`${formatPersianNumber(pt.permittedFloors)} طبقه`} /> : null}
          {typeof pt.permittedBasements === "number" ? <InfoRow label="زیرزمین مجاز" value={`${formatPersianNumber(pt.permittedBasements)} طبقه`} /> : null}
          {pt.occupancyPercent ? <InfoRow label="سطح اشغال مجاز" value={`${formatPersianNumber(pt.occupancyPercent)}٪`} /> : null}
          {typeof pt.isWornTexture === "boolean" && (
            <InfoRow
              label="واقع در بافت فرسوده"
              value={pt.isWornTexture ? <span className="text-emerald-400">بله (مشمول تشویقی)</span> : "خیر"}
            />
          )}
          {typeof pt.canAggregate === "boolean" && (
            <InfoRow label="قابلیت تجمیع" value={pt.canAggregate ? "بله" : "خیر"} />
          )}
          {typeof pt.hasUtmMap === "boolean" && (
            <InfoRow label="نقشه UTM / بروکف" value={pt.hasUtmMap ? "دارد" : "ندارد"} />
          )}
        </div>

        {constraints.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>ملاحظات و حریم‌های خاص:</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {constraints.map((c) => (
                <span
                  key={c}
                  className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                    c === "none"
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/15 border-amber-500/30 text-amber-200"
                  }`}
                >
                  {getOptionLabel(CONSTRAINT_OPTIONS, c)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Existing Building */}
      {(pt.existingFloors !== null && pt.existingFloors !== undefined) ||
      (pt.existingUnits !== null && pt.existingUnits !== undefined) ||
      pt.occupancyStatus ||
      utilities.length > 0 ? (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-orange-400" />
            <span>وضعیت بنای موجود (کلنگی)</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {typeof pt.existingFloors === "number" && (
              <InfoRow label="طبقات فعلی" value={`${formatPersianNumber(pt.existingFloors)} طبقه`} />
            )}
            {typeof pt.existingUnits === "number" && (
              <InfoRow label="واحدهای فعلی" value={`${formatPersianNumber(pt.existingUnits)} واحد`} />
            )}
            {property.age > 0 && (
              <InfoRow label="سن تقریبی بنا" value={`${formatPersianNumber(property.age)} سال`} />
            )}
            {pt.occupancyStatus && (
              <InfoRow label="وضعیت تخلیه / سکونت" value={getOptionLabel(OCCUPANCY_STATUS_OPTIONS, pt.occupancyStatus)} />
            )}
          </div>
          {utilities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
              {utilities.map((u) => (
                <span key={u} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{getOptionLabel(UTILITY_OPTIONS, u)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Legal & Ownership */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
          <Scale className="w-5 h-5 text-purple-400" />
          <span>وضعیت حقوقی، ثبتی و مالکیت</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {property.deedStatus && <InfoRow label="نوع سند" value={property.deedStatus} />}
          {typeof pt.ownersCount === "number" && pt.ownersCount > 0 && (
            <InfoRow label="تعداد مالکین" value={`${formatPersianNumber(pt.ownersCount)} نفر`} />
          )}
          {pt.inheritanceStatus && pt.inheritanceStatus !== "none" && (
            <InfoRow label="انحصار وراثت" value={getOptionLabel(INHERITANCE_STATUS_OPTIONS, pt.inheritanceStatus)} />
          )}
        </div>
        {legalIssues.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
            {legalIssues.map((issue) => (
              <span
                key={issue}
                className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${
                  issue === "free"
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                    : "bg-rose-500/15 border-rose-500/30 text-rose-200"
                }`}
              >
                {getOptionLabel(LEGAL_ISSUE_OPTIONS, issue)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Private Technical Documents (Accessible to ANY authenticated non-guest member) */}
      {totalDocCount > 0 && (
        <div className="bg-slate-900/80 border border-sky-500/30 rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-sky-400" />
              <span>مدارک فنی پیوست‌شده ({formatPersianNumber(totalDocCount)} فایل)</span>
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-[10px] font-bold text-amber-300">
              <Lock className="w-3 h-3" />
              <span>اختصاصی اعضای احرازشده یه خونه</span>
            </span>
          </div>

          {canViewDocuments && docs.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {docs.map((doc) => (
                <a
                  key={doc.filename}
                  href={`/api/properties/documents/${encodeURIComponent(doc.filename)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950 hover:bg-sky-950/30 border border-slate-800 hover:border-sky-500/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white block truncate">{doc.label}</span>
                      <span className="text-[10px] text-slate-400">
                        {doc.mime === "application/pdf" ? "PDF" : "تصویر"} • {formatPersianNumber(Math.max(1, Math.round(doc.size / 1024)))} کیلوبایت
                      </span>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-sky-400 shrink-0" />
                </a>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                {isRestrictedGuest
                  ? "تا زمان تأیید دپارتمان املاک (یا تبدیل به مشاور شخصی)، دسترسی به مدارک فنی محدود است."
                  : "برای مشاهده و دانلود مدارک فنی (دستور نقشه / نقشه UTM)، لطفاً وارد حساب کاربری خود شوید."}
              </span>
              <Link
                href={isRestrictedGuest ? "/profile" : `/auth?next=${encodeURIComponent(`/property/${property.id}`)}`}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs text-center shrink-0"
              >
                {isRestrictedGuest ? "مدیریت حساب" : "ورود / ثبت‌نام"}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
