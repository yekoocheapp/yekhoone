"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Building2,
  Ruler,
  MapPin,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  Upload,
  FileText,
  Trash2,
  AlertTriangle,
  Check,
  Lock,
  RefreshCw,
  Scale,
  Wrench
} from "lucide-react";
import {
  ZONING_OPTIONS,
  LAND_SHAPE_OPTIONS,
  PLOT_POSITION_OPTIONS,
  LAND_SLOPE_OPTIONS,
  PERMIT_STATUS_OPTIONS,
  OCCUPANCY_STATUS_OPTIONS,
  INHERITANCE_STATUS_OPTIONS,
  PARTNERSHIP_DEED_OPTIONS,
  CONSTRAINT_OPTIONS,
  UTILITY_OPTIONS,
  LEGAL_ISSUE_OPTIONS,
  PARTNERSHIP_DOC_KINDS,
  hasExistingBuildingForType,
  computeNetAreaAfterCorrection,
  checkLandIrregularity,
  calculatePartnershipCompletenessScore,
  type PartnershipDocumentItem
} from "@/lib/partnershipSpecs";
import PersianPriceInput from "@/components/PersianPriceInput";
import { formatPersianNumber } from "@/data/properties";

const AgencyCoveragePicker = dynamic(
  () => import("@/components/AgencyCoveragePicker"),
  {
    ssr: false,
    loading: () => (
      <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 text-xs text-slate-400">
        در حال بارگذاری انتخابگر هوشمند مناطق...
      </div>
    )
  }
);

export interface PartnershipFormState {
  ownerSharePercent: string;
  builderSharePercent: string;
  belaAvazTomans: string;
  belaAvazBasis: "total" | "per_meter";
  housingDepositTomans: string;
  housingRentTomans: string;
  projectDurationMonths: string;
  permitDurationMonths: string;
  targetBuildingTier: string;
  guaranteeTerms: string;
  builderReputationNotes: string;

  // Geometry (frontageMeters / streetWidth / densityPermit live on Property)
  frontageMeters: string;
  landLengthMeters: string;
  streetWidth: string;
  secondaryStreetWidth: string;
  correctionMeters: string;
  landShape: string;
  plotPosition: string;
  landSlope: string;
  orientation: string;
  hasSoilTest: boolean | null;

  // Zoning & Municipality
  permitStatus: string;
  zoningCode: string;
  permittedFloors: string;
  permittedBasements: string;
  occupancyPercent: string;
  densityPermit: string;
  isWornTexture: boolean | null;
  canAggregate: boolean | null;
  hasUtmMap: boolean | null;
  constraints: string[];

  // Existing building
  existingFloors: string;
  existingUnits: string;
  age: string;
  occupancyStatus: string;
  utilities: string[];

  // Legal & Ownership
  deedStatus: string;
  ownersCount: string;
  inheritanceStatus: string;
  legalIssues: string[];
  targetAmenities: string[];

  // Private technical docs
  documents: PartnershipDocumentItem[];

  // Demand-specific fields
  desiredDistricts: string[];
  minDesiredMeters: string;
  maxDesiredMeters: string;
}

export const DEFAULT_PARTNERSHIP_STATE: PartnershipFormState = {
  ownerSharePercent: "60",
  builderSharePercent: "40",
  belaAvazTomans: "",
  belaAvazBasis: "total",
  housingDepositTomans: "",
  housingRentTomans: "",
  projectDurationMonths: "24",
  permitDurationMonths: "",
  targetBuildingTier: "",
  guaranteeTerms: "",
  builderReputationNotes: "",

  frontageMeters: "",
  landLengthMeters: "",
  streetWidth: "",
  secondaryStreetWidth: "",
  correctionMeters: "",
  landShape: "",
  plotPosition: "",
  landSlope: "",
  orientation: "جنوبی",
  hasSoilTest: null,

  permitStatus: "نامشخص / استعلام نشده",
  zoningCode: "",
  permittedFloors: "",
  permittedBasements: "",
  occupancyPercent: "",
  densityPermit: "",
  isWornTexture: null,
  canAggregate: null,
  hasUtmMap: null,
  constraints: [],

  existingFloors: "",
  existingUnits: "",
  age: "30",
  occupancyStatus: "",
  utilities: [],

  deedStatus: "سند تک‌برگ شش‌دانگ",
  ownersCount: "",
  inheritanceStatus: "none",
  legalIssues: [],
  targetAmenities: [],

  documents: [],

  desiredDistricts: [],
  minDesiredMeters: "",
  maxDesiredMeters: ""
};

interface PartnershipSubmissionSectionsProps {
  value: PartnershipFormState;
  onChange: (patch: Partial<PartnershipFormState>) => void;
  propertyType: string;
  totalMeters: string;
  totalPrice: string;
  onTotalPriceChange: (val: string) => void;
  isDemandMode: boolean;
  province: string;
  city: string;
}

function TriStateToggle({
  label,
  value,
  onChange
}: {
  label: string;
  value: boolean | null;
  onChange: (next: boolean | null) => void;
}) {
  return (
    <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
      <span className="block text-[11px] font-bold text-slate-300">{label}</span>
      <div className="grid grid-cols-3 gap-1">
        {[
          { v: true, l: "بله", activeCls: "bg-emerald-500/25 border-emerald-500 text-emerald-300" },
          { v: false, l: "خیر", activeCls: "bg-rose-500/20 border-rose-500/60 text-rose-300" },
          { v: null, l: "نامشخص", activeCls: "bg-slate-700 border-slate-500 text-white" }
        ].map((opt) => (
          <button
            key={opt.l}
            type="button"
            onClick={() => onChange(opt.v)}
            className={`py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
              value === opt.v
                ? opt.activeCls
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            {opt.l}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PartnershipSubmissionSections({
  value,
  onChange,
  propertyType,
  totalMeters,
  totalPrice,
  onTotalPriceChange,
  isDemandMode,
  province,
  city
}: PartnershipSubmissionSectionsProps) {
  const [docKind, setDocKind] = useState<PartnershipDocumentItem["kind"]>("dastoor_naghsh");
  const [docLabel, setDocLabel] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const showExistingBuilding = hasExistingBuildingForType(propertyType);

  const netArea = useMemo(
    () => computeNetAreaAfterCorrection(totalMeters, value.correctionMeters),
    [totalMeters, value.correctionMeters]
  );

  const irregularity = useMemo(
    () => checkLandIrregularity(totalMeters, value.frontageMeters, value.landLengthMeters),
    [totalMeters, value.frontageMeters, value.landLengthMeters]
  );

  const completeness = useMemo(
    () =>
      calculatePartnershipCompletenessScore({
        meters: totalMeters,
        frontageMeters: value.frontageMeters,
        landLengthMeters: value.landLengthMeters,
        streetWidth: value.streetWidth,
        correctionMeters: value.correctionMeters,
        landShape: value.landShape,
        plotPosition: value.plotPosition,
        zoningCode: value.zoningCode,
        permitStatus: value.permitStatus,
        permittedFloors: value.permittedFloors,
        occupancyPercent: value.occupancyPercent,
        isWornTexture: value.isWornTexture,
        deedStatus: value.deedStatus,
        ownersCount: value.ownersCount,
        ownerSharePercent: value.ownerSharePercent,
        belaAvazTomans: value.belaAvazTomans,
        projectDurationMonths: value.projectDurationMonths,
        hasDocuments: value.documents.length > 0
      }),
    [totalMeters, value]
  );

  const toggleMulti = (
    key: "constraints" | "utilities" | "legalIssues" | "targetAmenities",
    item: string
  ) => {
    const current = value[key];
    if (current.includes(item)) {
      onChange({ [key]: current.filter((x) => x !== item) });
    } else {
      // Mutually exclusive "none"/"free" chips
      if (item === "none" || item === "free") {
        onChange({ [key]: [item] });
      } else {
        onChange({
          [key]: [...current.filter((x) => x !== "none" && x !== "free"), item]
        });
      }
    }
  };

  const handleOwnerShareChange = (raw: string) => {
    const num = Math.floor(Number(raw));
    if (raw === "") {
      onChange({ ownerSharePercent: "", builderSharePercent: "" });
      return;
    }
    if (Number.isFinite(num) && num >= 0 && num <= 100) {
      onChange({
        ownerSharePercent: String(num),
        builderSharePercent: String(Math.max(0, 100 - num))
      });
    } else {
      onChange({ ownerSharePercent: raw });
    }
  };

  const handleDocFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setDocError(null);
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", docKind);
      if (docLabel.trim()) fd.append("label", docLabel.trim());
      const res = await fetch("/api/properties/documents/upload", {
        method: "POST",
        body: fd
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data.document) {
        setDocError(data?.error || "خطا در آپلود مدرک فنی.");
        return;
      }
      onChange({ documents: [...value.documents, data.document] });
      setDocLabel("");
    } catch {
      setDocError("خطا در ارتباط با سرور هنگام آپلود فایل.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const removeDoc = (filename: string) => {
    onChange({ documents: value.documents.filter((d) => d.filename !== filename) });
  };

  if (isDemandMode) {
    return (
      <div className="space-y-5">
        {/* Demand Banner */}
        <div className="p-4 rounded-2xl bg-violet-950/35 border border-violet-500/35 text-xs text-violet-200 leading-relaxed flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
          <span>
            در حال ثبت <strong>درخواست / تقاضای پروژه مشارکت در ساخت</strong> هستید. می‌توانید به‌عنوان سازنده، مشاور، دپارتمان املاک، مالک یا سرمایه‌گذار شرایط زمین یا کلنگی مدنظر خود را دقیق مشخص کنید.
          </span>
        </div>

        {/* Target Specs */}
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Ruler className="w-4 h-4 text-violet-400" />
            <span>مشخصات فنی زمین / کلنگی مدنظر</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">حداقل متراژ زمین (متر)</label>
              <input
                type="number"
                min="0"
                placeholder="مثال: ۲۰۰"
                value={value.minDesiredMeters}
                onChange={(e) => onChange({ minDesiredMeters: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">حداکثر متراژ زمین (متر)</label>
              <input
                type="number"
                min="0"
                placeholder="مثال: ۱۰۰۰"
                value={value.maxDesiredMeters}
                onChange={(e) => onChange({ maxDesiredMeters: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">حداقل عرض گذر (متر)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="مثال: ۸"
                value={value.streetWidth}
                onChange={(e) => onChange({ streetWidth: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">حداقل بر زمین (متر)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="مثال: ۱۰"
                value={value.frontageMeters}
                onChange={(e) => onChange({ frontageMeters: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">پهنه مدنظر (اختیاری)</label>
              <select
                value={value.zoningCode}
                onChange={(e) => onChange({ zoningCode: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-violet-500"
              >
                {ZONING_OPTIONS.map((o) => (
                  <option key={o.value || "empty"} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <TriStateToggle
              label="ترجیحاً در بافت فرسوده باشد؟"
              value={value.isWornTexture}
              onChange={(v) => onChange({ isWornTexture: v })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-300">
              مناطق و محله‌های مدنظر برای پروژه مشارکت
            </label>
            <AgencyCoveragePicker
              province={province}
              city={city}
              value={value.desiredDistricts}
              onChange={(next) => onChange({ desiredDistricts: next })}
            />
          </div>
        </div>

        {/* Offered Commercial Terms */}
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-400" />
            <span>شرایط پیشنهادی مشارکت و رزومه متقاضی</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                درصد سهم مالک <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                max="99"
                value={value.ownerSharePercent}
                onChange={(e) => handleOwnerShareChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">درصد سهم سازنده</label>
              <input
                type="number"
                min="1"
                max="99"
                value={value.builderSharePercent}
                onChange={(e) => onChange({ builderSharePercent: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">مدت ساخت (ماه)</label>
              <input
                type="number"
                min="1"
                placeholder="24"
                value={value.projectDurationMonths}
                onChange={(e) => onChange({ projectDurationMonths: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <PersianPriceInput
            label="سقف بلاعوض پیشنهادی (تومان)"
            placeholder="مثال: ۲,۰۰۰,۰۰۰,۰۰۰"
            wordsPlaceholder="مثال: دو میلیارد تومان یا توافقی"
            value={value.belaAvazTomans}
            onChange={(numericValue) => onChange({ belaAvazTomans: numericValue })}
          />

          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">رزومه یا شرایط خاص متقاضی</label>
            <textarea
              rows={2}
              placeholder="مثال: سابقه تحویل ۶ پروژه در منطقه ۲ و ۵، توان مالی نقدی کامل، آماده بازدید فوری..."
              value={value.builderReputationNotes}
              onChange={(e) => onChange({ builderReputationNotes: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Completeness Progress Meter */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-l from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/30 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-emerald-300">
            <Building2 className="w-4 h-4 shrink-0" />
            <span>میزان تکمیل شناسنامه فنی پروژه مشارکت</span>
          </div>
          <span className="text-sm font-black text-amber-300">
            {formatPersianNumber(completeness.score)}٪ ({formatPersianNumber(completeness.filled)} از {formatPersianNumber(completeness.total)})
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-l from-emerald-400 to-amber-400 transition-all duration-300"
            style={{ width: `${completeness.score}%` }}
          />
        </div>
        {completeness.missingHints.length > 0 && (
          <p className="text-[11px] text-slate-400">
            پیشنهاد برای جذب سریع‌تر سازندگان حرفه‌ای (همگی اختیاری):{" "}
            <span className="text-slate-200 font-semibold">
              {completeness.missingHints.join(" • ")}
            </span>
          </p>
        )}
      </div>

      {/* Section A: Land Geometry, Dimensions & Street Access */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Ruler className="w-4 h-4 text-amber-400" />
            <span>الف. هندسه زمین، ابعاد و گذر</span>
          </h3>
          <p className="text-[11px] text-slate-400">
            تمام این موارد اختیاری است، اما بر زمین، عرض گذر و متراژ پس از اصلاحی مهم‌ترین معیارهای امکان‌سنجی برای سازندگان هستند.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">طول بر زمین (متر)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="مثال: ۱۲"
              value={value.frontageMeters}
              onChange={(e) => onChange({ frontageMeters: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">عمق / طول زمین (متر)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="مثال: ۲۵"
              value={value.landLengthMeters}
              onChange={(e) => onChange({ landLengthMeters: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">عرض گذر اصلی (متر)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="مثال: ۱۰"
              value={value.streetWidth}
              onChange={(e) => onChange({ streetWidth: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">گذر فرعی (دونبش)</label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="مثال: ۸"
              value={value.secondaryStreetWidth}
              onChange={(e) => onChange({ secondaryStreetWidth: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[11px] font-bold text-slate-300 mb-1">متراژ بر اصلاحی (متر)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="مثال: ۰ یا ۱۵"
              value={value.correctionMeters}
              onChange={(e) => onChange({ correctionMeters: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Auto-calculated Net Area & Irregularity Warning */}
        <div className="flex flex-wrap items-center gap-3">
          {netArea !== null && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-bold">
              مساحت خالص قابل ساخت (پس از اصلاحی):{" "}
              <span className="text-white font-black">{formatPersianNumber(netArea)} متر</span>
            </div>
          )}
          {irregularity?.isLikelyIrregular && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                حاصل بر × عمق ({formatPersianNumber(irregularity.rectArea)}م) با مساحت سند {formatPersianNumber(irregularity.diffPercent)}٪ اختلاف دارد — احتمال قناسی زمین (توصیه به بررسی نقشه UTM).
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">شکل هندسی زمین</label>
            <select
              value={value.landShape}
              onChange={(e) => onChange({ landShape: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-amber-500"
            >
              {LAND_SHAPE_OPTIONS.map((o) => (
                <option key={o.value || "empty"} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">موقعیت قطعه</label>
            <select
              value={value.plotPosition}
              onChange={(e) => onChange({ plotPosition: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-amber-500"
            >
              {PLOT_POSITION_OPTIONS.map((o) => (
                <option key={o.value || "empty"} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">جهت نورگیری</label>
            <select
              value={value.orientation}
              onChange={(e) => onChange({ orientation: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-amber-500"
            >
              <option value="جنوبی">جنوبی</option>
              <option value="شمالی">شمالی</option>
              <option value="شرقی">شرقی</option>
              <option value="غربی">غربی</option>
              <option value="شمالی / جنوبی">دوکله (شمالی / جنوبی)</option>
              <option value="دو نبش">دونبش</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">شیب زمین</label>
            <select
              value={value.landSlope}
              onChange={(e) => onChange({ landSlope: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-amber-500"
            >
              {LAND_SLOPE_OPTIONS.map((o) => (
                <option key={o.value || "empty"} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Section B: Urban Planning & Detailed Plan */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
          <MapPin className="w-4 h-4 text-sky-400" />
          <span>ب. طرح تفصیلی و ضوابط شهرداری</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">وضعیت دستور نقشه / پروانه</label>
            <select
              value={value.permitStatus}
              onChange={(e) => onChange({ permitStatus: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-sky-500"
            >
              {PERMIT_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">کد پهنه طرح تفصیلی</label>
            <select
              value={value.zoningCode}
              onChange={(e) => onChange({ zoningCode: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-sky-500"
            >
              {ZONING_OPTIONS.map((o) => (
                <option key={o.value || "empty"} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">توضیح تراکم / جواز ساخت</label>
            <input
              type="text"
              placeholder="مثال: ۵ طبقه + ۲ زیرزمین (۳۰۰٪)"
              value={value.densityPermit}
              onChange={(e) => onChange({ densityPermit: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">تعداد طبقات مجاز روی زمین</label>
            <input
              type="number"
              min="1"
              max="80"
              placeholder="مثال: ۵"
              value={value.permittedFloors}
              onChange={(e) => onChange({ permittedFloors: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">تعداد زیرزمین مجاز</label>
            <input
              type="number"
              min="0"
              max="10"
              placeholder="مثال: ۲"
              value={value.permittedBasements}
              onChange={(e) => onChange({ permittedBasements: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">درصد سطح اشغال مجاز</label>
            <input
              type="number"
              min="10"
              max="100"
              placeholder="مثال: ۶۰"
              value={value.occupancyPercent}
              onChange={(e) => onChange({ occupancyPercent: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <TriStateToggle label="واقع در بافت فرسوده؟" value={value.isWornTexture} onChange={(v) => onChange({ isWornTexture: v })} />
          <TriStateToggle label="امکان تجمیع با پلاک مجاور؟" value={value.canAggregate} onChange={(v) => onChange({ canAggregate: v })} />
          <TriStateToggle label="دارای نقشه UTM؟" value={value.hasUtmMap} onChange={(v) => onChange({ hasUtmMap: v })} />
          <TriStateToggle label="آزمایش خاک / ژئوتکنیک انجام شده؟" value={value.hasSoilTest} onChange={(v) => onChange({ hasSoilTest: v })} />
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-slate-300">ملاحظات و حریم‌های خاص (چندانتخابی)</label>
          <div className="flex flex-wrap gap-2">
            {CONSTRAINT_OPTIONS.map((opt) => {
              const active = value.constraints.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleMulti("constraints", opt.value)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? opt.value === "none"
                        ? "bg-emerald-500/20 border-emerald-500/60 text-emerald-300"
                        : "bg-amber-500/20 border-amber-500/60 text-amber-200"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  <Check className={`w-3.5 h-3.5 ${active ? "opacity-100" : "opacity-25"}`} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section C: Existing Building (Shown only when asset has an existing structure) */}
      {showExistingBuilding && (
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Wrench className="w-4 h-4 text-orange-400" />
            <span>ج. وضعیت بنای موجود (کلنگی / قابل تخریب)</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">طبقات فعلی بنا</label>
              <input
                type="number"
                min="0"
                max="30"
                placeholder="مثال: ۲"
                value={value.existingFloors}
                onChange={(e) => onChange({ existingFloors: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">تعداد واحدهای فعلی</label>
              <input
                type="number"
                min="0"
                max="200"
                placeholder="مثال: ۲"
                value={value.existingUnits}
                onChange={(e) => onChange({ existingUnits: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">سن تقریبی بنا (سال)</label>
              <input
                type="number"
                min="0"
                max="150"
                placeholder="مثال: ۳۵"
                value={value.age}
                onChange={(e) => onChange({ age: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">وضعیت تخلیه / سکونت</label>
              <select
                value={value.occupancyStatus}
                onChange={(e) => onChange({ occupancyStatus: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-orange-500"
              >
                {OCCUPANCY_STATUS_OPTIONS.map((o) => (
                  <option key={o.value || "empty"} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-300">انشعابات فعلی ملک</label>
            <div className="flex flex-wrap gap-2">
              {UTILITY_OPTIONS.map((opt) => {
                const active = value.utilities.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleMulti("utilities", opt.value)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 ${active ? "opacity-100" : "opacity-25"}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Section D: Legal & Ownership */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
          <Scale className="w-4 h-4 text-purple-400" />
          <span>{showExistingBuilding ? "د." : "ج."} وضعیت حقوقی، ثبتی و مالکیت</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">وضعیت سند</label>
            <select
              value={value.deedStatus}
              onChange={(e) => onChange({ deedStatus: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-purple-500"
            >
              {PARTNERSHIP_DEED_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">تعداد مالکین</label>
            <input
              type="number"
              min="1"
              max="200"
              placeholder="مثال: ۱ (تک‌مالک)"
              value={value.ownersCount}
              onChange={(e) => onChange({ ownersCount: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">وضعیت انحصار وراثت</label>
            <select
              value={value.inheritanceStatus}
              onChange={(e) => onChange({ inheritanceStatus: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-purple-500"
            >
              {INHERITANCE_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-slate-300">وضعیت رهن، بدهی و معارضین</label>
          <div className="flex flex-wrap gap-2">
            {LEGAL_ISSUE_OPTIONS.map((opt) => {
              const active = value.legalIssues.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleMulti("legalIssues", opt.value)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? opt.value === "free"
                        ? "bg-emerald-500/20 border-emerald-500/60 text-emerald-300"
                        : "bg-rose-500/20 border-rose-500/60 text-rose-200"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  <Check className={`w-3.5 h-3.5 ${active ? "opacity-100" : "opacity-25"}`} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section E: Financial, Contract & Guarantee Terms */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>{showExistingBuilding ? "هـ." : "د."} شرایط مالی، قرارداد و ضمانت</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">
              درصد سهم مالک <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              required
              min="1"
              max="99"
              value={value.ownerSharePercent}
              onChange={(e) => handleOwnerShareChange(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">درصد سهم سازنده</label>
            <input
              type="number"
              min="1"
              max="99"
              value={value.builderSharePercent}
              onChange={(e) => onChange({ builderSharePercent: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">مدت ساخت (ماه)</label>
            <input
              type="number"
              min="1"
              max="120"
              placeholder="24"
              value={value.projectDurationMonths}
              onChange={(e) => onChange({ projectDurationMonths: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">مهلت اخذ جواز (ماه)</label>
            <input
              type="number"
              min="1"
              max="36"
              placeholder="مثال: ۶"
              value={value.permitDurationMonths}
              onChange={(e) => onChange({ permitDurationMonths: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-end">
              <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => onChange({ belaAvazBasis: "total" })}
                  className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                    value.belaAvazBasis === "total" ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
                  }`}
                >
                  کل مبلغ
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ belaAvazBasis: "per_meter" })}
                  className={`px-2.5 py-1 rounded-md font-bold cursor-pointer transition-colors ${
                    value.belaAvazBasis === "per_meter" ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
                  }`}
                >
                  هر متر
                </button>
              </div>
            </div>
            <PersianPriceInput
              label={value.belaAvazBasis === "per_meter" ? "مبلغ بلاعوض به ازای هر متر (تومان)" : "مبلغ بلاعوض کل (تومان)"}
              subLabel="تفکیک خودکار میلیون و میلیارد تومان"
              placeholder={value.belaAvazBasis === "per_meter" ? "مثال: ۱۰,۰۰۰,۰۰۰" : "مثال: ۲,۰۰۰,۰۰۰,۰۰۰"}
              wordsPlaceholder={value.belaAvazBasis === "per_meter" ? "مثال: ده میلیون تومان یا توافقی" : "مثال: دو میلیارد تومان یا توافقی"}
              value={value.belaAvazTomans}
              onChange={(numericValue) => onChange({ belaAvazTomans: numericValue })}
            />
          </div>

          <PersianPriceInput
            label="قرض‌الحسنه / ودیعه اسکان موقت (تومان)"
            placeholder="مثال: ۱,۵۰۰,۰۰۰,۰۰۰"
            wordsPlaceholder="مثال: یک میلیارد و پانصد میلیون تومان یا توافقی"
            value={value.housingDepositTomans}
            onChange={(numericValue) => onChange({ housingDepositTomans: numericValue })}
          />

          <PersianPriceInput
            label="اجاره ماهانه اسکان موقت (تومان)"
            placeholder="مثال: ۳۰,۰۰۰,۰۰۰"
            wordsPlaceholder="مثال: سی میلیون تومان یا توافقی"
            value={value.housingRentTomans}
            onChange={(numericValue) => onChange({ housingRentTomans: numericValue })}
          />
        </div>

        <PersianPriceInput
          label="ارزش کارشناسی زمین / کلنگی (اختیاری)"
          subLabel="برای محاسبه قیمت هر متر زمین"
          placeholder="مثال: ۵۰,۰۰۰,۰۰۰,۰۰۰"
          wordsPlaceholder="مثال: پنجاه میلیارد تومان یا توافقی"
          value={totalPrice}
          onChange={onTotalPriceChange}
        />

        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">حداقل رزومه سازنده / شرایط اختصاصی قرارداد</label>
          <textarea
            rows={2}
            placeholder="مثال: سازنده دارای رزومه تحویل حداقل ۳ پروژه مشابه در منطقه، توان مالی نقدی..."
            value={value.builderReputationNotes}
            onChange={(e) => onChange({ builderReputationNotes: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Section F: Private Technical Documents Upload (PDF / Image) */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-sky-400" />
              <span>{showExistingBuilding ? "و." : "هـ."} آپلود مدارک فنی (اختیاری — PDF یا تصویر)</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              دستور نقشه، نقشه UTM یا پروانه ساخت را بارگذاری کنید. این فایل‌ها به‌صورت خصوصی ذخیره می‌شوند و فقط برای <strong>اعضای احرازشده سایت</strong> (مالکان، مشاوران، دپارتمان‌ها و سازندگان) قابل مشاهده هستند.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-[10px] font-bold text-amber-300">
            <Lock className="w-3 h-3" />
            <span>محفوظ در مسیر خصوصی</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">نوع مدرک</label>
            <select
              value={docKind}
              onChange={(e) => setDocKind(e.target.value as PartnershipDocumentItem["kind"])}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-sky-500"
            >
              {PARTNERSHIP_DOC_KINDS.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">عنوان اختیاری مدرک</label>
            <input
              type="text"
              placeholder="مثال: دستور نقشه مهرماه ۱۴۰۵"
              value={docLabel}
              onChange={(e) => setDocLabel(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
          <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-bold cursor-pointer transition-colors">
            {uploadingDoc ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{uploadingDoc ? "در حال آپلود..." : "انتخاب فایل PDF یا تصویر"}</span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              disabled={uploadingDoc}
              onChange={handleDocFileChange}
              className="hidden"
            />
          </label>
        </div>

        {docError && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-300 font-bold">
            {docError}
          </div>
        )}

        {value.documents.length > 0 && (
          <div className="space-y-2">
            {value.documents.map((doc) => (
              <div
                key={doc.filename}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="font-bold text-white block truncate">{doc.label}</span>
                    <span className="text-[10px] text-slate-400">
                      {doc.mime === "application/pdf" ? "PDF" : "تصویر"} • {formatPersianNumber(Math.max(1, Math.round(doc.size / 1024)))} کیلوبایت
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeDoc(doc.filename)}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                  title="حذف مدرک"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
