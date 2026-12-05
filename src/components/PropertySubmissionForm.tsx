"use client";

import React, { useState } from "react";
import { useUser } from "@/context/UserContext";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import PropertyMediaUpload from "@/components/PropertyMediaUpload";
import PersianPriceInput from "@/components/PersianPriceInput";
import {
  PlusCircle,
  Building2,
  CheckCircle2,
  AlertCircle,
  ArrowRightLeft,
  Check
} from "lucide-react";

const PROPERTY_TYPE_OPTIONS = [
  "آپارتمان",
  "ویلایی / باغ‌ویلا",
  "زمین مسکونی",
  "کلنگی تجمیعی",
  "مستغلات",
  "دفتر کار اداری",
  "مغازه و تجاری"
];

interface PropertySubmissionFormProps {
  onSuccess?: (createdProperty?: unknown) => void;
  onCancel?: () => void;
  isModal?: boolean;
  forcePostKind?: "property_listing" | "buyer_request";
}

export default function PropertySubmissionForm({
  onSuccess,
  onCancel,
  isModal = false,
  forcePostKind
}: PropertySubmissionFormProps) {
  const { currentRole, baseUser } = useUser();

  const isGuest = !baseUser || currentRole === "guest";
  const isBuyer = !isGuest && currentRole === "buyer";
  const [selectedPostKind, setSelectedPostKind] = useState<"property_listing" | "buyer_request">(
    forcePostKind || (isBuyer ? "buyer_request" : "property_listing")
  );
  const isDemandMode = isBuyer || forcePostKind === "buyer_request" || selectedPostKind === "buyer_request";

  // Form State
  const [dealType, setDealType] = useState<"sale" | "rent" | "barter" | "partnership">("sale");
  const [propertyType, setPropertyType] = useState<string>("آپارتمان");
  const [title, setTitle] = useState("");
  const [district, setDistrict] = useState("سعادت‌آباد");
  const [address, setAddress] = useState("");
  const [meters, setMeters] = useState("");
  const [bedrooms, setBedrooms] = useState("2");
  const [floor, setFloor] = useState("1");
  const [totalFloors, setTotalFloors] = useState("5");

  // Pricing
  const [totalPrice, setTotalPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [rent, setRent] = useState("");

  // Features
  const [hasParking, setHasParking] = useState(true);
  const [hasElevator, setHasElevator] = useState(true);
  const [hasStorage, setHasStorage] = useState(true);
  const [hasBalcony, setHasBalcony] = useState(false);
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [hasVirtualTour, setHasVirtualTour] = useState<boolean>(false);
  const [virtualTourData, setVirtualTourData] = useState<string | null>(null);

  // Barter Terms
  const [barterTargetAsset] = useState("apartment");
  const [barterTargetLabel, setBarterTargetLabel] = useState("");
  const [barterCashDelta, setBarterCashDelta] = useState("");
  const [barterDirectSwap, setBarterDirectSwap] = useState(false);
  const [barterNotes] = useState("");

  // Partnership Terms
  const [ownerShare, setOwnerShare] = useState("60");
  const [builderShare, setBuilderShare] = useState("40");
  const [belaAvaz, setBelaAvaz] = useState("");
  const [projectDuration, setProjectDuration] = useState("24");
  const [permitStatus] = useState("دستور نقشه اخذ شده");
  const [builderNotes] = useState("");

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const m = Number(meters);
    if (isNaN(m) || m <= 0) {
      setErrorMsg("متراژ وارد شده باید عددی معتبر و بزرگتر از صفر باشد.");
      return;
    }

    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        type: dealType,
        propertyType,
        district,
        address: address.trim(),
        meters: m,
        bedrooms: Number(bedrooms) || 0,
        floor: Number(floor) || 0,
        totalFloors: Number(totalFloors) || 1,
        totalPrice: dealType === "sale" || dealType === "barter" ? totalPrice : null,
        deposit: dealType === "rent" ? deposit : null,
        rent: dealType === "rent" ? rent : null,
        hasParking,
        hasElevator,
        hasStorage,
        hasBalcony,
        description: description.trim(),
        images,
        videoUrl: videoUrl.trim() || null,
        videoTourUrl: videoUrl.trim() || null,
        hasVirtualTour,
        virtualTourData,
        postKind: isDemandMode ? "buyer_request" : "property_listing"
      };

      if (dealType === "barter") {
        payload.isBarter = true;
        payload.barterTerms = {
          targetAsset: barterTargetAsset,
          targetAssetLabel: barterTargetLabel.trim() || "آپارتمان کوچکتر یا معاوضه",
          cashDeltaTomans: barterCashDelta.trim() || null,
          isDirectSwap: barterDirectSwap,
          notes: barterNotes.trim() || null
        };
      }

      if (dealType === "partnership") {
        payload.isPartnership = true;
        payload.partnershipTerms = {
          ownerSharePercent: Number(ownerShare) || 60,
          builderSharePercent: Number(builderShare) || 40,
          belaAvazTomans: belaAvaz.trim() || null,
          projectDurationMonths: Number(projectDuration) || 24,
          permitStatus,
          builderReputationNotes: builderNotes.trim() || null
        };
      }

      const res = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در ثبت فایل در سامانه.");
      }

      setSuccessMsg(
        isDemandMode
          ? "آگهی درخواست ملک شما با موفقیت در سامانه «یه خونه» ثبت و منتشر شد."
          : "فایل ملکی شما با موفقیت در سامانه «یه خونه» ثبت شد و پس از بررسی منتشر خواهد شد."
      );

      if (onSuccess) {
        onSuccess(data.property);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در برقراری ارتباط با پایگاه داده.";
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={isModal ? "space-y-5" : "space-y-6"}>
      {/* Dual-mode Post Kind Toggle for Agents / Sellers / Agencies (when not forced) */}
      {!isBuyer && !forcePostKind && (
        <div className="p-2 rounded-2xl bg-slate-900 border border-slate-800 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSelectedPostKind("property_listing")}
            className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              !isDemandMode
                ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>ثبت فایل ملکی</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedPostKind("buyer_request")}
            className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              isDemandMode
                ? "bg-gradient-to-l from-violet-500 to-purple-600 text-white shadow-md shadow-violet-500/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>ثبت آگهی درخواست ملک</span>
          </button>
        </div>
      )}

      {isDemandMode && (
        <div className="p-4 rounded-2xl bg-violet-950/40 border border-violet-500/30 text-violet-200 text-xs flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-violet-400" />
          <span>
            {isDemandMode ? (
              <>
                شما به عنوان <strong className="text-white">متقاضی</strong> در حال ثبت آگهی درخواست ملک هستید. این آگهی در صفحه اصلی و پیشخوان پروفایل شما با نشان «درخواست متقاضی» منتشر می‌شود.
              </>
            ) : (
              <>
                شما در حال ثبت <strong className="text-white">آگهی درخواست ملک</strong> (برای مشتری یا نیاز شخصی خود) هستید. این پست به‌صورت مجزا از فایل‌های فروش شما ذخیره می‌شود.
              </>
            )}
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Step 1: Deal Type Selector */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۱. نوع معامله درخواستی را انتخاب فرمایید:" : "۱. نوع معامله را انتخاب فرمایید:"}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              id: "sale",
              label: isDemandMode ? "درخواست خرید" : "خرید و فروش",
              desc: isDemandMode ? "تقاضای خرید نقدی یا اقساطی" : "فروش نقدی یا اقساطی"
            },
            {
              id: "rent",
              label: isDemandMode ? "درخواست رهن و اجاره" : "رهن و اجاره",
              desc: isDemandMode ? "تقاضای رهن کامل یا ترکیبی" : "رهن کامل یا ترکیبی"
            },
            {
              id: "barter",
              label: isDemandMode ? "درخواست تهاتر" : "تهاتر و معاوضه",
              desc: isDemandMode ? "تقاضای معاوضه با ملک یا خودرو" : "معاوضه با ملک یا خودرو"
            },
            {
              id: "partnership",
              label: isDemandMode ? "درخواست مشارکت" : "مشارکت در ساخت",
              desc: isDemandMode ? "پیشنهاد سرمایه‌گذاری و ساخت" : "تعهد ساخت و بلاعوض"
            }
          ].map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => setDealType(item.id as "sale" | "rent" | "barter" | "partnership")}
              className={`p-3.5 rounded-2xl border text-right transition-all select-none ${
                dealType === item.id
                  ? "bg-amber-500/20 border-amber-500 text-white shadow-lg shadow-amber-500/10 ring-2 ring-amber-500/50"
                  : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/60"
              }`}
            >
              <span className={`block font-bold text-xs ${dealType === item.id ? "text-amber-400" : "text-white"}`}>
                {item.label}
              </span>
              <span className="block text-[11px] text-slate-400 mt-1">{item.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Main Info */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۲. مشخصات ملک مورد نیاز شما:" : "۲. مشخصات عمومی ملک:"}
        </label>

        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">
            {isDemandMode ? "عنوان آگهی درخواست شما" : "عنوان جذاب آگهی"} <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            required
            placeholder={
              isBuyer
                ? "مثال: نیازمند آپارتمان ۱۰۰ تا ۱۲۰ متری نوساز در سعادت‌آباد"
                : "مثال: آپارتمان ۱۱۰ متری نوساز کلید نخورده، علامه شمالی سعادت‌آباد"
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onInvalid={(e) => {
              e.preventDefault();
              e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
            }}
            onInput={(e) => e.currentTarget.setCustomValidity("")}
            className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 font-semibold placeholder-slate-500"
          />
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              نوع کاربری ملک <span className="text-red-400">*</span>
            </label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-sm font-bold text-white focus:outline-none focus:border-amber-500"
            >
              {PROPERTY_TYPE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>

          <TehranDistrictSelect
            value={district}
            onChange={(selectedNeighborhood) => setDistrict(selectedNeighborhood)}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">
            آدرس دقیق یا حدودی ملک <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="مثال: سعادت‌آباد، خیابان صرافها شمالی، کوچه هفدهم"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onInvalid={(e) => {
              e.preventDefault();
              e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
            }}
            onInput={(e) => e.currentTarget.setCustomValidity("")}
            className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 font-semibold placeholder-slate-500"
          />
        </div>

        {/* Specs: Meters, Bedrooms, Floor, Total Floors */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              متراژ (متر) <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              required
              min="1"
              placeholder="مثال: ۱۰۵"
              value={meters}
              onChange={(e) => setMeters(e.target.value)}
              onInvalid={(e) => {
                e.preventDefault();
                if (e.currentTarget.validity.valueMissing) {
                  e.currentTarget.setCustomValidity("تکمیل این فیلد الزامی است");
                } else if (e.currentTarget.validity.rangeUnderflow) {
                  e.currentTarget.setCustomValidity("متراژ باید حداقل ۱ متر باشد");
                }
              }}
              onInput={(e) => e.currentTarget.setCustomValidity("")}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">تعداد خواب</label>
            <input
              type="number"
              placeholder="مثال: ۲"
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">طبقه واحد</label>
            <input
              type="number"
              placeholder="مثال: ۳"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">کل طبقات</label>
            <input
              type="number"
              placeholder="مثال: ۶"
              value={totalFloors}
              onChange={(e) => setTotalFloors(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
        </div>
      </div>

      {/* Step 3: Financials / Terms according to Deal Type */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۳. حداکثر بودجه و شرایط مالی مدنظر:" : "۳. شرایط مالی و معامله:"}
        </label>

        {(dealType === "sale" || dealType === "barter") && (
          <PersianPriceInput
            label={isDemandMode ? "حداکثر بودجه پیشنهادی (تومان)" : "قیمت کل فروش یا ارزش ارزیابی"}
            required
            placeholder="مثال: ۱۵,۰۰۰,۰۰۰,۰۰۰"
            wordsPlaceholder="مثال: پانزده میلیارد تومان یا توافقی"
            value={totalPrice}
            onChange={(val) => setTotalPrice(val)}
          />
        )}

        {dealType === "rent" && (
          <div className="space-y-3">
            <PersianPriceInput
              label={isDemandMode ? "حداکثر ودیعه / رهن پیشنهادی" : "مبلغ ودیعه / رهن"}
              subLabel="قرض‌الحسنه"
              required
              placeholder="مثال: ۸۰۰,۰۰۰,۰۰۰"
              wordsPlaceholder="مثال: هشتصد میلیون تومان یا توافقی"
              value={deposit}
              onChange={(val) => setDeposit(val)}
            />
            <PersianPriceInput
              label={isDemandMode ? "حداکثر اجاره ماهانه پیشنهادی" : "اجاره ماهانه"}
              required
              placeholder="مثال: ۲۵,۰۰۰,۰۰۰"
              wordsPlaceholder="مثال: بیست و پنج میلیون تومان یا توافقی"
              value={rent}
              onChange={(val) => setRent(val)}
            />
          </div>
        )}

        {dealType === "barter" && (
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <ArrowRightLeft className="w-4 h-4" />
              <span>جزئیات شرایط تهاتر مدنظر شما:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">دارایی هدف تهاتر</label>
                <input
                  type="text"
                  placeholder="مثال: واحد کوچکتر در منطقه ۲ یا ۵ + نقد"
                  value={barterTargetLabel}
                  onChange={(e) => setBarterTargetLabel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">حداکثر مابه‌التفاوت نقدی (تومان)</label>
                <input
                  type="text"
                  placeholder="مثال: ۲,۰۰۰,۰۰۰,۰۰۰"
                  value={barterCashDelta}
                  onChange={(e) => setBarterCashDelta(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={barterDirectSwap}
                onChange={(e) => setBarterDirectSwap(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0"
              />
              <span className="text-xs text-slate-300">امکان تهاتر سر به سر (بدون رد و بدل شدن نقد) وجود دارد</span>
            </label>
          </div>
        )}

        {dealType === "partnership" && (
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-blue-500/30 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
              <Building2 className="w-4 h-4" />
              <span>شرایط پیشنهادی مشارکت در ساخت:</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">درصد مالک</label>
                <input
                  type="number"
                  placeholder="60"
                  value={ownerShare}
                  onChange={(e) => setOwnerShare(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">درصد سازنده</label>
                <input
                  type="number"
                  placeholder="40"
                  value={builderShare}
                  onChange={(e) => setBuilderShare(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">مبلغ بلاعوض (تومان)</label>
                <input
                  type="text"
                  placeholder="مثال: ۵۰۰,۰۰۰,۰۰۰"
                  value={belaAvaz}
                  onChange={(e) => setBelaAvaz(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">مدت پروژه (ماه)</label>
                <input
                  type="number"
                  placeholder="24"
                  value={projectDuration}
                  onChange={(e) => setProjectDuration(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Step 4: Amenities & Images */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <label className="block text-sm font-black text-white">
          {isDemandMode ? "۴. امکانات و توضیحات ملک مورد نیاز:" : "۴. امکانات و تصاویر نما:"}
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "پارکینگ سندی", state: hasParking, set: setHasParking },
            { label: "آسانسور", state: hasElevator, set: setHasElevator },
            { label: "انباری سندی", state: hasStorage, set: setHasStorage },
            { label: "بالکن / تراس", state: hasBalcony, set: setHasBalcony }
          ].map((item, idx) => (
            <button
              type="button"
              key={idx}
              onClick={() => item.set(!item.state)}
              className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all select-none ${
                item.state
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                  : "bg-slate-950 border-slate-800 text-slate-400"
              }`}
            >
              <Check className={`w-3.5 h-3.5 ${item.state ? "opacity-100" : "opacity-30"}`} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {!isDemandMode && (
          <PropertyMediaUpload
            images={images}
            onChangeImages={setImages}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            hasVirtualTour={hasVirtualTour}
            onChangeHasVirtualTour={setHasVirtualTour}
            virtualTourData={virtualTourData}
            onChangeVirtualTourData={setVirtualTourData}
          />
        )}

        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1.5">
            {isDemandMode ? "توضیحات تکمیلی و شرایط مورد نیاز شما" : "توضیحات جامع درباره ملک"}
          </label>
          <textarea
            rows={4}
            placeholder={
              isBuyer
                ? "نکات مهم مانند طبقه دلخواه، نورگیر بودن، سن بنا، دسترسی‌ها، زمان تحویل و شرایط ویژه معامله..."
                : "نکات مهم مانند نوع سند، نورگیر بودن، متریال ساخت، دسترسی‌ها و شرایط ویژه معامله..."
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 placeholder-slate-500"
          />
        </div>
      </div>

      {/* Submit Action */}
      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="py-3.5 px-6 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs sm:text-sm border border-slate-700 transition-all"
          >
            انصراف
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`flex items-center gap-2 py-3.5 px-8 rounded-2xl font-black text-sm shadow-xl transition-all hover:scale-[1.02] disabled:opacity-50 ${
            isBuyer
              ? "bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white shadow-violet-500/25 border border-violet-400/30"
              : "bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 shadow-amber-500/20"
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>
            {submitting
              ? "در حال ثبت..."
              : isBuyer
              ? "ثبت درخواست"
              : "ثبت نهایی و انتشار ملک در یه خونه"}
          </span>
        </button>
      </div>
    </form>
  );
}
