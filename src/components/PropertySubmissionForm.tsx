"use client";

import React, { useState } from "react";
import { useUser } from "@/context/UserContext";
import TehranDistrictSelect from "@/components/TehranDistrictSelect";
import PropertyMediaUpload from "@/components/PropertyMediaUpload";
import PersianPriceInput from "@/components/PersianPriceInput";
import LocationMapPicker, { TEHRAN_DISTRICT_CENTERS } from "@/components/LocationMapPicker";
import { ContactPreference, HOUR_OPTIONS } from "@/lib/contactSchedule";
import {
  PlusCircle,
  Building2,
  CheckCircle2,
  AlertCircle,
  ArrowRightLeft,
  Check,
  MapPin,
  Lock,
  Compass,
  Phone,
  MessageSquare,
  Clock,
  ShieldCheck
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
  const [locationVisibility, setLocationVisibility] = useState<"hidden" | "approximate" | "exact">(
    currentRole === "seller" ? "exact" : currentRole === "agent" || currentRole === "agency" ? "hidden" : "approximate"
  );
  const [locationRadiusMeters, setLocationRadiusMeters] = useState<number>(300);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    TEHRAN_DISTRICT_CENTERS["سعادت‌آباد"] || { lat: 35.7876, lng: 51.3734 }
  );
  const [meters, setMeters] = useState("");
  const [bedrooms, setBedrooms] = useState("2");
  const [floor, setFloor] = useState("1");
  const [totalFloors, setTotalFloors] = useState("5");
  const [age, setAge] = useState("0");

  // Pricing
  const [totalPrice, setTotalPrice] = useState("");
  const [deposit, setDeposit] = useState("");
  const [rent, setRent] = useState("");

  // Features
  const [hasParking, setHasParking] = useState(true);
  const [hasElevator, setHasElevator] = useState(true);
  const [hasStorage, setHasStorage] = useState(true);
  const [hasBalcony, setHasBalcony] = useState(false);
  const [hasRoofGarden, setHasRoofGarden] = useState(false);
  const [hasPoolSaunaJacuzzi, setHasPoolSaunaJacuzzi] = useState(false);
  const [hasFiberInternet, setHasFiberInternet] = useState(false);
  const [hasCentralAntenna, setHasCentralAntenna] = useState(false);
  const [hasWaterPumpTank, setHasWaterPumpTank] = useState(false);
  const [orientation, setOrientation] = useState("شمالی / جنوبی");
  const [coolingSystem, setCoolingSystem] = useState("داکت اسپلیت اینورتر");
  const [heatingSystem, setHeatingSystem] = useState("پکیج و رادیاتور");
  const [flooring, setFlooring] = useState("سنگ ممتاز");
  const [deedStatus, setDeedStatus] = useState("سند تک‌برگ شخصی");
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

  // Contact & Availability Schedule Preferences
  const [contactPreference, setContactPreference] = useState<ContactPreference>("both");
  const [callHoursAllDay, setCallHoursAllDay] = useState<boolean>(false);
  const [callStartHour, setCallStartHour] = useState<number>(9);
  const [callEndHour, setCallEndHour] = useState<number>(21);
  const [chatHoursAllDay, setChatHoursAllDay] = useState<boolean>(true);
  const [chatStartHour, setChatStartHour] = useState<number>(9);
  const [chatEndHour, setChatEndHour] = useState<number>(22);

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
        age: Math.max(0, Number(age) || 0),
        totalPrice: dealType === "sale" || dealType === "barter" ? totalPrice : null,
        deposit: dealType === "rent" ? deposit : null,
        rent: dealType === "rent" ? rent : null,
        hasParking,
        hasElevator,
        hasStorage,
        hasBalcony,
        hasRoofGarden,
        hasPoolSaunaJacuzzi,
        hasFiberInternet,
        hasCentralAntenna,
        hasWaterPumpTank,
        orientation,
        coolingSystem,
        heatingSystem,
        flooring,
        deedStatus,
        description: description.trim(),
        images,
        videoUrl: videoUrl.trim() || null,
        videoTourUrl: videoUrl.trim() || null,
        hasVirtualTour,
        virtualTourData,
        lat: coords.lat,
        lng: coords.lng,
        locationVisibility: isDemandMode ? "hidden" : locationVisibility,
        locationRadiusMeters,
        contactPreference,
        callHoursAllDay,
        callStartHour,
        callEndHour,
        chatHoursAllDay,
        chatStartHour,
        chatEndHour,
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
            onChange={(selectedNeighborhood) => {
              setDistrict(selectedNeighborhood);
              const center = TEHRAN_DISTRICT_CENTERS[selectedNeighborhood];
              if (center) setCoords(center);
            }}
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

        {/* Optional Map Location Privacy & Picker */}
        {!isDemandMode && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-amber-400" />
                  <span>نمایش موقعیت ملک روی نقشه و مسیریابی (اختیاری)</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  انتخاب موقعیت روی نقشه اجباری نیست؛ اگر فایل خصوصی است می‌توانید آن را مخفی نگه دارید یا فقط محدوده تقریبی را نمایش دهید.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setLocationVisibility("hidden")}
                className={`p-3 rounded-xl border text-right transition-all ${
                  locationVisibility === "hidden"
                    ? "bg-slate-800 border-amber-500/70 text-white shadow-md"
                    : "bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold mb-1">
                  <Lock className={`w-3.5 h-3.5 ${locationVisibility === "hidden" ? "text-amber-400" : "text-slate-500"}`} />
                  <span>عدم نمایش روی نقشه</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  مناسب فایل‌های خصوصی مشاوران و آژانس‌ها
                </p>
              </button>

              <button
                type="button"
                onClick={() => setLocationVisibility("approximate")}
                className={`p-3 rounded-xl border text-right transition-all ${
                  locationVisibility === "approximate"
                    ? "bg-amber-500/15 border-amber-500 text-white shadow-md"
                    : "bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold mb-1">
                  <Compass className={`w-3.5 h-3.5 ${locationVisibility === "approximate" ? "text-amber-400" : "text-slate-500"}`} />
                  <span>محدوده تقریبی محله</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  نمایش دایره محدوده بدون افشای پلاک دقیق
                </p>
              </button>

              <button
                type="button"
                onClick={() => setLocationVisibility("exact")}
                className={`p-3 rounded-xl border text-right transition-all ${
                  locationVisibility === "exact"
                    ? "bg-emerald-500/15 border-emerald-500 text-white shadow-md"
                    : "bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold mb-1">
                  <MapPin className={`w-3.5 h-3.5 ${locationVisibility === "exact" ? "text-emerald-400" : "text-slate-500"}`} />
                  <span>موقعیت دقیق روی نقشه</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  مناسب مالکان شخصی و مسیریابی مستقیم نشان/بلد
                </p>
              </button>
            </div>

            {locationVisibility !== "hidden" && (
              <LocationMapPicker
                lat={coords.lat}
                lng={coords.lng}
                visibility={locationVisibility}
                radiusMeters={locationRadiusMeters}
                onRadiusChange={setLocationRadiusMeters}
                onChange={setCoords}
              />
            )}
          </div>
        )}

        {/* Specs: Meters, Bedrooms, Floor, Total Floors, Building Age */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">سن بنا</label>
            <select
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-amber-500"
            >
              <option value="0">نوساز (کلیدنخورده)</option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((year) => (
                <option key={year} value={String(year)}>
                  {year.toLocaleString("fa-IR")} ساله
                </option>
              ))}
              <option value="35">بالای ۳۰ سال</option>
            </select>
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
            { label: "بالکن / تراس", state: hasBalcony, set: setHasBalcony },
            { label: "روف گاردن", state: hasRoofGarden, set: setHasRoofGarden },
            { label: "استخر، سونا و جکوزی", state: hasPoolSaunaJacuzzi, set: setHasPoolSaunaJacuzzi },
            { label: "اینترنت فیبر نوری", state: hasFiberInternet, set: setHasFiberInternet },
            { label: "آنتن مرکزی", state: hasCentralAntenna, set: setHasCentralAntenna },
            { label: "پمپ و مخزن آب", state: hasWaterPumpTank, set: setHasWaterPumpTank }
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

        {/* Structural & Engineering Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">جهت جغرافیایی</label>
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="شمالی / جنوبی">شمالی / جنوبی</option>
              <option value="شمالی">شمالی</option>
              <option value="جنوبی">جنوبی</option>
              <option value="دو نبش">دو نبش</option>
              <option value="شرقی / غربی">شرقی / غربی</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">سیستم سرمایشی</label>
            <select
              value={coolingSystem}
              onChange={(e) => setCoolingSystem(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="داکت اسپلیت اینورتر">داکت اسپلیت اینورتر</option>
              <option value="کولر گازی">کولر گازی</option>
              <option value="کولر آبی و کولر گازی">کولر آبی و کولر گازی</option>
              <option value="اسپلیت">اسپلیت</option>
              <option value="کولر آبی">کولر آبی</option>
              <option value="چیلر مرکزی">چیلر مرکزی</option>
              <option value="ندارد">ندارد</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">سیستم گرمایشی</label>
            <select
              value={heatingSystem}
              onChange={(e) => setHeatingSystem(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="پکیج و رادیاتور">پکیج و رادیاتور</option>
              <option value="گرمایش از کف">گرمایش از کف</option>
              <option value="موتورخانه مرکزی">موتورخانه مرکزی</option>
              <option value="شوفاژ">شوفاژ</option>
              <option value="بخاری">بخاری</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">نوع کفپوش</label>
            <select
              value={flooring}
              onChange={(e) => setFlooring(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="سنگ ممتاز">سنگ ممتاز</option>
              <option value="سرامیک">سرامیک</option>
              <option value="پارکت چوب">پارکت چوب</option>
              <option value="لمینت">لمینت</option>
              <option value="موزاییک">موزاییک</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-400 mb-1">وضعیت سند</label>
            <select
              value={deedStatus}
              onChange={(e) => setDeedStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-bold"
            >
              <option value="سند تک‌برگ شخصی">سند تک‌برگ شخصی</option>
              <option value="سند منگوله‌دار">سند منگوله‌دار</option>
              <option value="قولنامه‌ای / مبایعه‌نامه">قولنامه‌ای / مبایعه‌نامه</option>
              <option value="در دست اقدام">در دست اقدام</option>
              <option value="اوقافی">اوقافی</option>
            </select>
          </div>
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

      {/* Final Step: Contact Preferences & Call/Chat Availability Schedule */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
              <span>تنظیمات نحوه ارتباط و ساعات پاسخگویی</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              انتخاب کنید کاربران عضو سایت از چه روشی و در چه ساعاتی بتوانند با شما تماس بگیرند یا چت کنند.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold text-emerald-300 self-start sm:self-center shrink-0">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>فقط برای اعضای احرازشده سایت</span>
          </span>
        </div>

        {/* 3 Contact Mode Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: "both" as ContactPreference,
              title: "تماس تلفنی و چت آنلاین",
              desc: "هر دو راه ارتباطی (با رعایت ساعات انتخابی شما) فعال است",
              icon: MessageSquare
            },
            {
              id: "phone_only" as ContactPreference,
              title: "فقط تماس تلفنی",
              desc: "چت بسته می‌شود و شماره تماس فقط در ساعات مجاز نمایش داده می‌شود",
              icon: Phone
            },
            {
              id: "chat_only" as ContactPreference,
              title: "فقط چت آنلاین",
              desc: "شماره تلفن شما کاملاً مخفی می‌ماند و ارتباط فقط در چت انجام می‌شود",
              icon: MessageSquare
            }
          ].map((opt) => {
            const Icon = opt.icon;
            const active = contactPreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setContactPreference(opt.id)}
                className={`p-4 rounded-2xl border text-right transition-all cursor-pointer space-y-1.5 ${
                  active
                    ? "bg-amber-500/15 border-amber-500/60 shadow-lg shadow-amber-500/10 ring-1 ring-amber-400/40"
                    : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {active && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black">
                      انتخاب‌شده
                    </span>
                  )}
                </div>
                <div className={`text-xs sm:text-sm font-black ${active ? "text-amber-300" : "text-white"}`}>
                  {opt.title}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Hours Configuration Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Phone Call Hours (when phone is enabled) */}
          {(contactPreference === "both" || contactPreference === "phone_only") && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-white">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>ساعات پاسخگویی تماس تلفنی</span>
                </div>
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setCallHoursAllDay(true)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      callHoursAllDay
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ۲۴ ساعته
                  </button>
                  <button
                    type="button"
                    onClick={() => setCallHoursAllDay(false)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      !callHoursAllDay
                        ? "bg-amber-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ساعات مشخص
                  </button>
                </div>
              </div>

              {!callHoursAllDay ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">از ساعت</label>
                    <select
                      value={callStartHour}
                      onChange={(e) => setCallStartHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">تا ساعت</label>
                    <select
                      value={callEndHour}
                      onChange={(e) => setCallEndHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-emerald-300/90 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>شماره تماس شما در تمام ساعات شبانه‌روز برای اعضای سایت قابل نمایش است.</span>
                </p>
              )}

              {!callHoursAllDay && (
                <p className="text-[11px] text-amber-300/90 leading-relaxed">
                  شماره تلفن شما <strong>فقط در همین ساعات</strong> نمایش داده می‌شود و در سایر ساعات مخفی خواهد بود.
                </p>
              )}
            </div>
          )}

          {/* Chat Hours (when chat is enabled) */}
          {(contactPreference === "both" || contactPreference === "chat_only") && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-white">
                  <MessageSquare className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>ساعات دریافت پیام و پاسخگویی چت</span>
                </div>
                <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setChatHoursAllDay(true)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      chatHoursAllDay
                        ? "bg-sky-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ۲۴ ساعته
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatHoursAllDay(false)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      !chatHoursAllDay
                        ? "bg-amber-500 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ساعات مشخص
                  </button>
                </div>
              </div>

              {!chatHoursAllDay ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">از ساعت</label>
                    <select
                      value={chatStartHour}
                      onChange={(e) => setChatStartHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 font-bold mb-1">تا ساعت</label>
                    <select
                      value={chatEndHour}
                      onChange={(e) => setChatEndHour(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:border-amber-500 outline-none"
                    >
                      {HOUR_OPTIONS.map((h) => (
                        <option key={h.value} value={h.value}>
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-sky-300/90 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>کاربران عضو سایت در تمام ساعات می‌توانند در چت به شما پیام بدهند.</span>
                </p>
              )}

              {!chatHoursAllDay && (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  ارسال پیام چت برای متقاضیان فقط در این بازه ساعتی باز خواهد بود و ساعات پاسخگویی به آن‌ها نمایش داده می‌شود.
                </p>
              )}
            </div>
          )}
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
