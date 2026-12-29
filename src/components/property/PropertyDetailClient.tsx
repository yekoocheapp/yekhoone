"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import LocationMapPicker from "@/components/LocationMapPicker";
import NavigationAppLinks from "@/components/NavigationAppLinks";
import PropertyShareModal from "@/components/PropertyShareModal";
import PartnershipDetailsSection from "@/components/PartnershipDetailsSection";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import {
  formatPersianNumber,
  formatMillionsToPersian,
  getEffectivePricePerMeter,
  Property
} from "@/data/properties";
import {
  ArrowRight,
  ArrowRightLeft,
  MapPin,
  Building2,
  Calendar,
  Maximize2,
  BedDouble,
  Car,
  Layers,
  ShieldCheck,
  Phone,
  MessageSquare,
  Share2,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Calculator,
  Compass,
  FileCheck2,
  Flame,
  Wind,
  Home,
  Check,
  Clock,
  Send,
  RotateCw,
  Cpu,
  Image as ImageIcon,
  Video,
  Eye,
  AlertTriangle,
  Sparkles,
  Sparkles as SparklesIcon,
  User,
  Lock,
  Flag,
  Edit3,
  Users,
  X,
  TrendingUp
} from "lucide-react";
import VirtualTourViewer from "@/components/VirtualTourViewer";
import VideoTourPlayer from "@/components/VideoTourPlayer";
import NotificationBell from "@/components/NotificationBell";
import UnifiedHeader from "@/components/layout/UnifiedHeader";
import PropertyChatModal from "@/components/PropertyChatModal";
import ReportViolationModal from "@/components/ReportViolationModal";
import AvailabilityReportModal from "@/components/AvailabilityReportModal";
import NeshasstCreateModal from "@/components/neshasst/NeshasstCreateModal";
import {
  formatAllowedHoursLabel,
  isChatAllowedByPreference,
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";
import { TourRoom } from "@/data/properties";
import { useUser } from "@/context/UserContext";
import { useModules } from "@/context/ModulesContext";

export default function PropertyDetailClient({
  initialProperty = null,
}: {
  initialProperty?: Property | null;
} = {}) {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);

  const [property, setProperty] = useState<Property | null>(initialProperty);
  const [similarProperties, setSimilarProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState<boolean>(!initialProperty);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { isFavorite, toggleFavorite, baseUser, currentRole, captureDeepLinkLocation } = useUser();
  const { isModuleEnabled, canWriteModule } = useModules();
  const liveChatModuleEnabled = isModuleEnabled("liveChat");
  const neshasstWritable = canWriteModule("neshasst");
  const favoritesEnabled = isModuleEnabled("favorites");
  const reportsEnabled = isModuleEnabled("reportsAndModeration");
  const submissionWritable = canWriteModule("propertySubmission");
  const mortgageCalcEnabled = isModuleEnabled("mortgageCalculator");

  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [phoneRevealed, setPhoneRevealed] = useState<boolean>(false);
  const [bookingModalOpen, setBookingModalOpen] = useState<boolean>(false);
  const [bookingSuccess, setBookingSuccess] = useState<boolean>(false);
  const [mediaMode, setMediaMode] = useState<"photos" | "video" | "tour360">(
    initialProperty?.hasVirtualTour
      ? "tour360"
      : initialProperty?.videoUrl
      ? "video"
      : "photos"
  );
  const [customDeposit, setCustomDeposit] = useState<number>(
    initialProperty?.deposit
      ? (Number(String(initialProperty.deposit).replace(/[,_\s]/g, "")) || 0) / 1000000
      : 0
  );
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [chatModalOpen, setChatModalOpen] = useState<boolean>(false);
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [availabilityModalOpen, setAvailabilityModalOpen] = useState<boolean>(false);
  const [neshasstCreateOpen, setNeshasstCreateOpen] = useState<boolean>(false);

  const handleShareProperty = () => {
    setShareModalOpen(true);
  };

  useEffect(() => {
    let isMounted = true;
    async function loadProperty() {
      if (!id || isNaN(id)) {
        setLoading(false);
        setLoadError("شناسه فایل نامعتبر است.");
        return;
      }
      try {
        if (!initialProperty || Number(initialProperty.id) !== id) {
          setLoading(true);
        }
        setLoadError(null);
        const res = await fetch(`/api/properties/${id}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.property && isMounted) {
            const p = data.property;
            setProperty(p);
            if (p.hasVirtualTour) {
              setMediaMode("tour360");
            } else if (p.videoUrl) {
              setMediaMode("video");
            } else {
              setMediaMode("photos");
            }
            const depNum = Number(String(p.deposit || 0).replace(/[,_\s]/g, "")) || 0;
            setCustomDeposit(depNum / 1000000);
            if (p.province && p.city) {
              captureDeepLinkLocation(p.province, p.city);
            }
            // Fetch genuine database-backed similar listings in same city/district (BUG-09)
            const simParams = new URLSearchParams();
            if (p.city) simParams.set("city", p.city);
            if (p.district) simParams.set("district", p.district);
            fetch(`/api/properties?${simParams.toString()}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((simData) => {
                if (!isMounted || !simData?.success || !Array.isArray(simData.properties)) return;
                const filtered = (simData.properties as Property[])
                  .filter((item) => Number(item.id) !== Number(p.id))
                  .slice(0, 4);
                setSimilarProperties(filtered);
              })
              .catch(() => {});
            return;
          }
        }
        if (isMounted) {
          setProperty(null);
          setSimilarProperties([]);
          setLoadError("فایل ملکی مورد نظر یافت نشد یا از سامانه حذف شده است.");
        }
      } catch (err) {
        console.error("Error fetching property detail:", err);
        if (isMounted) {
          setProperty(null);
          setLoadError("خطا در ارتباط با سرور هنگام دریافت مشخصات فایل.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProperty();
    return () => { isMounted = false; };
  }, [id]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  if (loading && !property) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center font-sans">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-400">در حال دریافت مشخصات فایل ملکی...</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center font-sans p-4">
        <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <Building2 className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black text-white">فایل ملکی مورد نظر یافت نشد</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {loadError || "ممکن است این فایل حذف شده باشد یا شناسه وارد شده نامعتبر باشد."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-amber-500/20"
          >
            <span>بازگشت به صفحه اصلی املاک</span>
          </Link>
        </div>
      </div>
    );
  }

  const FALLBACK_PROPERTY_IMAGE =
    "/property-default-cover.svg";

  const isBuyerDemand =
    property.agentRole === "متقاضی" ||
    property.agencyName === "درخواست متقاضی" ||
    (Array.isArray(property.tags) && property.tags.includes("درخواست متقاضی"));

  const rawImages: unknown[] = Array.isArray(property.images)
    ? property.images
    : typeof property.images === "string"
    ? (() => {
        try {
          const parsed = JSON.parse(property.images);
          return Array.isArray(parsed) ? parsed : [property.images];
        } catch {
          return [property.images];
        }
      })()
    : [];

  const cleanImages = rawImages
    .map((img) => (typeof img === "string" ? img.trim() : ""))
    .filter((img): img is string => img.length > 0);

  const propertyImages: string[] = isBuyerDemand
    ? ["/buyer-request-search.jpg"]
    : cleanImages.length > 0
    ? cleanImages
    : [FALLBACK_PROPERTY_IMAGE];

  const safeDeposit = Number(String(property.deposit || 0).replace(/[,_\s]/g, "")) || 0;
  const safeRent = Number(String(property.rent || 0).replace(/[,_\s]/g, "")) || 0;
  const baseTotalRahnMillions = safeDeposit / 1000000 + (safeRent / 1000000) / 0.03;
  const calculatedRentMillions = Math.max(0, (baseTotalRahnMillions - customDeposit) * 0.03);

  const displayPricePerMeter = getEffectivePricePerMeter(
    property.totalPrice,
    property.meters,
    property.pricePerMeter
  );

  const tourRooms: TourRoom[] = property.virtualTour?.rooms || [
    {
      id: "living-room",
      name: "سالن پذیرایی و نشیمن",
      panoramaUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2000&q=80",
      description: `${property.title} - سالن نورگیر اصلی`,
      hotspots: [
        {
          id: "h-win",
          title: "پنجره و نورگیر عالی",
          description: "نورگیر مستقیم با پنجره‌های دوجداره استاندارد.",
          type: "info",
          pitch: 5,
          yaw: 40
        },
        {
          id: "h-to-kitchen",
          title: "ورود به آشپزخانه",
          description: "دسترسی به کابینت‌ها و فضای پخت و پز",
          type: "portal",
          targetRoomId: "kitchen",
          pitch: -5,
          yaw: 120
        }
      ]
    },
    {
      id: "kitchen",
      name: "آشپزخانه و مطبخ",
      panoramaUrl: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=2000&q=80",
      description: "آشپزخانه با متریال عالی و اتصالات مدرن",
      hotspots: [
        {
          id: "h-k-to-living",
          title: "بازگشت به پذیرایی",
          description: "ورود به سالن",
          type: "portal",
          targetRoomId: "living-room",
          pitch: -5,
          yaw: -60
        }
      ]
    }
  ];

  // Similar properties are loaded dynamically from /api/properties above (no static mock fallback)

  return (
    <div className="min-h-screen yk-atmosphere-bg flex flex-col font-sans">
      <UnifiedHeader variant="detail" />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-6 flex-1 w-full">
        {/* Enterprise Property Hero Header: Breadcrumb + Title + Save/Share Action Cluster */}
        <div className="mb-7 pb-6 border-b border-slate-800/80 space-y-4">
          {/* Row 1: Breadcrumb & Official Verification Badges */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <Link href="/" className="hover:text-slate-300 transition-colors">
                خانه
              </Link>
              <span>/</span>
              <span>تهران</span>
              <span>/</span>
              <span className="text-slate-300">{property.district}</span>
              <span>/</span>
              <span className="text-amber-400 font-semibold">کد فایل: YK-{property.id + 1040}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-xl text-xs font-black whitespace-nowrap ${
                property.type === "partnership" || property.isPartnership
                  ? "bg-emerald-500 text-slate-950"
                  : property.type === "barter" || property.isBarter
                  ? "bg-sky-500 text-slate-950"
                  : "bg-amber-500 text-slate-950"
              }`}>
                {property.type === "partnership" || property.isPartnership
                  ? "مشارکت در ساخت"
                  : property.type === "barter" || property.isBarter
                  ? "تهاتر ملکی"
                  : property.type === "rent"
                  ? "رهن و اجاره"
                  : "فروش قطعی"}
              </span>
              <span className="px-3 py-1 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 inline-flex items-center gap-1.5 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>تایید شده توسط کارشناس</span>
              </span>
            </div>
          </div>

          {/* Row 2: Title & Meta (Right) + Enterprise Action Pills: Save & Share (Left) */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2.5">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white leading-snug">
                {property.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm text-slate-400">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{property.address}</span>
                </div>

                {property.locationVisibility !== "hidden" && (
                  <Link
                    href={`/map?propertyId=${property.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold transition-all shadow-sm group whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5 text-amber-400 group-hover:rotate-45 transition-transform shrink-0" />
                    <span>مشاهده روی نقشه هوشمند تهران</span>
                  </Link>
                )}

                <span className="text-slate-700 hidden sm:inline">•</span>
                <span className="inline-flex items-center gap-1 text-slate-400 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span suppressHydrationWarning>{formatRelativePostedTime(property.createdAt)}</span>
                </span>

                {property.lastAlgorithmicBump && (
                  <>
                    <span className="text-slate-700 hidden sm:inline">•</span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[11px] font-medium whitespace-nowrap">
                      <RotateCw className="w-3 h-3 text-indigo-400 shrink-0" />
                      <span>چرخش الگوریتمی: {property.lastAlgorithmicBump}</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Enterprise Save & Share Action Cluster (Sotheby's / Compass / Zillow Style) */}
            <div className="flex items-center gap-2.5 shrink-0 pt-1 lg:pt-0">
              <button
                type="button"
                onClick={() => toggleFavorite(id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  isFavorite(id)
                    ? "bg-amber-500/15 border-amber-500/50 text-amber-300 shadow-lg shadow-amber-500/10 hover:bg-amber-500/25"
                    : "bg-slate-900 hover:bg-slate-800 border-slate-700/90 hover:border-amber-500/50 text-slate-200 hover:text-amber-300"
                }`}
              >
                <Bookmark className={`w-4 h-4 shrink-0 ${isFavorite(id) ? "fill-amber-400 text-amber-400" : ""}`} />
                <span>{isFavorite(id) ? "نشان‌شده" : "نشان کردن"}</span>
              </button>

              <button
                type="button"
                onClick={handleShareProperty}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  shareCopied
                    ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-300"
                    : "bg-slate-900 hover:bg-slate-800 border-slate-700/90 hover:border-slate-600 text-slate-200 hover:text-white"
                }`}
              >
                {shareCopied ? (
                  <>
                    <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>لینک کپی شد</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>اشتراک‌گذاری</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Top Grid: Gallery & Sticky Contact Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Column 1 & 2: Gallery & Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Media Mode Switcher (Obsidian 2100 Glass Dock) */}
            <div className="yk-glass-2 p-3 rounded-2xl space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMediaMode("photos")}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    mediaMode === "photos" ? "yk-btn-gold" : "yk-btn-glass"
                  }`}
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>تصاویر ({formatPersianNumber(propertyImages.length)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMediaMode("video")}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    mediaMode === "video" ? "yk-btn-gold" : "yk-btn-glass"
                  }`}
                >
                  <Video className="w-4 h-4 shrink-0" />
                  <span>ویدیو تور ملک</span>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black border border-current/25">
                    4K
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMediaMode("tour360")}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    mediaMode === "tour360"
                      ? "bg-gradient-to-l from-sky-500 to-indigo-500 text-white shadow-lg shadow-sky-500/25"
                      : "yk-btn-glass"
                  }`}
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>تور مجازی ۳۶۰°</span>
                </button>

                {property.locationVisibility !== "hidden" && (
                  <Link
                    href={`/map?propertyId=${property.id}`}
                    className="yk-btn-glass inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap"
                    style={{ color: "var(--yk-sapphire)" }}
                  >
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>نمایش روی نقشه</span>
                  </Link>
                )}
              </div>

              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-[11px] px-1"
                style={{ borderColor: "var(--yk-border)", color: "var(--yk-ink-3)" }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <SparklesIcon className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>بازدید هوشمند بدون نیاز به حضور فیزیکی — روی هر تصویر کلیک کنید</span>
                </span>
                <span className="hidden sm:inline">نمایش تمام‌صفحه سینمایی</span>
              </div>
            </div>

            {/* Media Mode 1: Asymmetrical Bento Architectural Gallery */}
            {mediaMode === "photos" && (
              <div className="yk-glass-1 rounded-3xl overflow-hidden p-2.5 sm:p-3 animate-in fade-in duration-200">
                {propertyImages.length >= 3 ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    {/* Hero Main Photo (7 cols) */}
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="md:col-span-7 relative h-[320px] sm:h-[420px] rounded-2xl overflow-hidden bg-slate-950 group cursor-zoom-in block w-full text-right"
                    >
                      <Image
                        src={propertyImages[activeImageIndex] || propertyImages[0]}
                        alt={property.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 55vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        priority
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent pointer-events-none" />
                      <div className="yk-media-overlay absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-md text-[11px] font-bold border border-white/15 yk-tabular-nums">
                          {formatPersianNumber(activeImageIndex + 1)} از {formatPersianNumber(propertyImages.length)} تصویر
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-md text-[11px] font-bold border border-[var(--yk-border-gold)] text-[var(--yk-gold)]">
                          <Maximize2 className="w-3 h-3" />
                          <span>تمام‌صفحه</span>
                        </span>
                      </div>
                    </button>

                    {/* 2×2 Architectural Detail Bento Tiles (5 cols) */}
                    <div className="md:col-span-5 grid grid-cols-2 grid-rows-2 gap-2.5 h-[220px] sm:h-[260px] md:h-[420px]">
                      {propertyImages.slice(1, 5).map((img, offset) => {
                        const targetIdx = offset + 1;
                        const isLastOverflow = offset === 3 && propertyImages.length > 5;
                        const extraCount = propertyImages.length - 5;
                        return (
                          <button
                            key={targetIdx}
                            type="button"
                            onClick={() => {
                              setActiveImageIndex(targetIdx);
                              setLightboxOpen(true);
                            }}
                            className={`relative rounded-2xl overflow-hidden bg-slate-950 group cursor-zoom-in border transition-all ${
                              activeImageIndex === targetIdx
                                ? "border-[var(--yk-gold)]"
                                : "border-white/5 hover:border-white/25"
                            }`}
                          >
                            <Image
                              src={img}
                              alt={`نمای ${targetIdx + 1} — ${property.title}`}
                              fill
                              sizes="(max-width: 768px) 50vw, 22vw"
                              className="object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            {isLastOverflow && (
                              <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center">
                                <span className="text-sm sm:text-base font-black text-white yk-tabular-nums">
                                  +{formatPersianNumber(extraCount)} تصویر بیشتر
                                </span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="relative h-72 sm:h-96 md:h-[420px] w-full rounded-2xl overflow-hidden bg-slate-950 group">
                    <Image
                      src={propertyImages[activeImageIndex] || propertyImages[0]}
                      alt={property.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 66vw"
                      className="object-cover cursor-zoom-in"
                      onClick={() => setLightboxOpen(true)}
                      priority
                    />
                    {propertyImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImageIndex((prev) =>
                              prev === 0 ? propertyImages.length - 1 : prev - 1
                            )
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white backdrop-blur-md transition-all shadow-lg cursor-pointer"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImageIndex((prev) =>
                              prev === propertyImages.length - 1 ? 0 : prev + 1
                            )
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white backdrop-blur-md transition-all shadow-lg cursor-pointer"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/80 backdrop-blur-md text-white text-xs font-bold border border-white/15 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-[var(--yk-gold)]" />
                      <span>{formatPersianNumber(activeImageIndex + 1)} از {formatPersianNumber(propertyImages.length)}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Market Value Intelligence Gauge (Real Comparison Against District Peers) */}
            {!isBuyerDemand &&
              property.type !== "rent" &&
              property.type !== "partnership" &&
              !property.isPartnership &&
              displayPricePerMeter > 0 &&
              (() => {
                const comparablePpms = similarProperties
                  .filter((item) => item.type !== "rent" && !item.isPartnership)
                  .map((item) =>
                    getEffectivePricePerMeter(item.totalPrice, item.meters, item.pricePerMeter)
                  )
                  .filter((v) => v > 0);
                if (comparablePpms.length === 0) return null;
                const avgPpm =
                  comparablePpms.reduce((sum, val) => sum + val, 0) / comparablePpms.length;
                const deltaPct = Math.round(((displayPricePerMeter - avgPpm) / avgPpm) * 100);
                const positionPct = Math.min(Math.max(50 + deltaPct * 1.4, 8), 92);
                const tone =
                  deltaPct <= -3
                    ? {
                        label: `${formatPersianNumber(Math.abs(deltaPct))}٪ زیر میانگین محله — فرصت مناسب`,
                        color: "var(--yk-emerald)",
                        soft: "var(--yk-emerald-soft)",
                      }
                    : deltaPct >= 5
                    ? {
                        label: `${formatPersianNumber(deltaPct)}٪ بالاتر از میانگین محله`,
                        color: "var(--yk-sapphire)",
                        soft: "var(--yk-sapphire-soft)",
                      }
                    : {
                        label: "هم‌سطح و منطبق با میانگین محله",
                        color: "var(--yk-gold)",
                        soft: "var(--yk-gold-soft)",
                      };

                return (
                  <div className="yk-glass-1 rounded-2xl p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center border"
                          style={{
                            background: tone.soft,
                            borderColor: "var(--yk-border)",
                            color: tone.color,
                          }}
                        >
                          <TrendingUp className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs sm:text-sm font-black" style={{ color: "var(--yk-ink-1)" }}>
                            قطب‌نمای ارزش بازار {property.district}
                          </h3>
                          <p className="text-[11px]" style={{ color: "var(--yk-ink-3)" }}>
                            مقایسه واقعی با {formatPersianNumber(comparablePpms.length)} فایل مشابه فعال
                          </p>
                        </div>
                      </div>
                      <span
                        className="px-3 py-1 rounded-full text-[11px] font-black yk-tabular-nums"
                        style={{ background: tone.soft, color: tone.color }}
                      >
                        {tone.label}
                      </span>
                    </div>

                    <div className="relative pt-2 pb-1">
                      <div
                        className="h-2 rounded-full w-full"
                        style={{
                          background:
                            "linear-gradient(to left, #38bdf8 0%, #e8b95b 50%, #10b981 100%)",
                          opacity: 0.78,
                        }}
                      />
                      <span
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full border-2 border-white shadow-lg transition-all duration-500"
                        style={{
                          left: `${positionPct}%`,
                          background: tone.color,
                          boxShadow: `0 0 14px ${tone.color}`,
                        }}
                      />
                    </div>

                    <div
                      className="flex items-center justify-between text-[11px] yk-tabular-nums"
                      style={{ color: "var(--yk-ink-2)" }}
                    >
                      <span>
                        متری این ملک:{" "}
                        <strong style={{ color: "var(--yk-gold)" }}>
                          {formatPersianNumber(displayPricePerMeter)} تومان
                        </strong>
                      </span>
                      <span>
                        میانگین مشابه:{" "}
                        <strong>{formatPersianNumber(Math.round(avgPpm))} تومان</strong>
                      </span>
                    </div>
                  </div>
                );
              })()}

            {/* Media Mode 2: Video Walkthrough */}
            {mediaMode === "video" && (
              <div className="animate-in fade-in duration-200">
                <VideoTourPlayer
                  videoUrl={property.videoUrl}
                  posterImage={propertyImages[0]}
                  galleryImages={propertyImages}
                  propertyTitle={property.title}
                  agentName={property.agentName || "مشاور فایل"}
                  agentPhone={property.agentPhone || ""}
                  onBookVisit={() => setBookingModalOpen(true)}
                />
              </div>
            )}

            {/* Media Mode 3: 360° Interactive Virtual Tour */}
            {mediaMode === "tour360" && (
              <div className="animate-in fade-in duration-200">
                <VirtualTourViewer
                  rooms={tourRooms}
                  initialRoomId={property.virtualTour?.startingRoomId}
                  propertyTitle={property.title}
                />
              </div>
            )}

            {/* Quick Specs Cards (Partnership JV shows dedicated technical dossier instead of apartment fields) */}
            {property.type === "partnership" || property.isPartnership ? (
              <PartnershipDetailsSection
                property={property}
                canViewDocuments={Boolean(baseUser && currentRole !== "guest" && !baseUser.isRestrictedAsGuest)}
                isRestrictedGuest={Boolean(baseUser?.isRestrictedAsGuest)}
              />
            ) : (
            <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                <Maximize2 className="w-6 h-6 text-amber-400 mx-auto mb-1.5" />
                <span className="text-xs text-slate-400 block mb-0.5">متراژ</span>
                <span className="font-extrabold text-white text-base">
                  {formatPersianNumber(property.meters)} متر
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                <BedDouble className="w-6 h-6 text-amber-400 mx-auto mb-1.5" />
                <span className="text-xs text-slate-400 block mb-0.5">اتاق خواب</span>
                <span className="font-extrabold text-white text-base">
                  {formatPersianNumber(property.bedrooms)} خواب
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                <Layers className="w-6 h-6 text-amber-400 mx-auto mb-1.5" />
                <span className="text-xs text-slate-400 block mb-0.5">طبقه</span>
                <span className="font-extrabold text-white text-base">
                  {property.floor} از {property.totalFloors}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                <Calendar className="w-6 h-6 text-amber-400 mx-auto mb-1.5" />
                <span className="text-xs text-slate-400 block mb-0.5">سن بنا</span>
                <span className="font-extrabold text-white text-base">
                  {property.age === 0 ? "نوساز" : `${formatPersianNumber(property.age)} سال ساخت`}
                </span>
              </div>
            </div>

            {/* Description */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6">
              <h2 className="text-lg font-bold text-white mb-3">توضیحات و مشخصات تکمیلی</h2>
              <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line mb-6">
                {property.description}
              </p>

              {/* Tags */}
              <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-800">
                {property.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 text-xs font-medium"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Architectural & Engineering Details */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6">
              <h2 className="text-lg font-bold text-white mb-4">امکانات و جزئیات سازه</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Car className="w-4 h-4 text-amber-400" />
                    پارکینگ اختصاصی:
                  </span>
                  <span className="font-bold text-white">
                    {property.hasParking ? "دارد (سندی بدون مزاحم)" : "ندارد"}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-400" />
                    آسانسور:
                  </span>
                  <span className="font-bold text-white">
                    {property.hasElevator ? "دارد (اتوماتیک تمام‌استیل)" : "ندارد"}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Home className="w-4 h-4 text-amber-400" />
                    انباری اختصاصی:
                  </span>
                  <span className="font-bold text-white">
                    {property.hasStorage ? "دارد (سندی)" : "ندارد"}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Compass className="w-4 h-4 text-amber-400" />
                    جهت جغرافیایی:
                  </span>
                  <span className="font-bold text-white">{property.orientation || "شمالی / جنوبی"}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Wind className="w-4 h-4 text-cyan-400" />
                    سیستم سرمایشی:
                  </span>
                  <span className="font-bold text-white">{property.coolingSystem || "داکت اسپلیت اینورتر"}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-orange-400" />
                    سیستم گرمایشی:
                  </span>
                  <span className="font-bold text-white">{property.heatingSystem || "پکیج و رادیاتور"}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-400" />
                    نوع کفپوش:
                  </span>
                  <span className="font-bold text-white">{property.flooring || "سنگ ممتاز"}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-emerald-400" />
                    وضعیت سند:
                  </span>
                  <span className="font-bold text-emerald-400">{property.deedStatus || "سند تک‌برگ شخصی"}</span>
                </div>

                {property.hasRoofGarden && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-emerald-500/30">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      روف گاردن:
                    </span>
                    <span className="font-bold text-emerald-400">دارد</span>
                  </div>
                )}

                {property.hasPoolSaunaJacuzzi && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-cyan-500/30">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-cyan-400" />
                      استخر، سونا و جکوزی:
                    </span>
                    <span className="font-bold text-cyan-400">دارد</span>
                  </div>
                )}

                {property.hasFiberInternet && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-amber-500/30">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      اینترنت فیبر نوری:
                    </span>
                    <span className="font-bold text-amber-400">دارد</span>
                  </div>
                )}

                {property.hasCentralAntenna && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-slate-300" />
                      آنتن مرکزی:
                    </span>
                    <span className="font-bold text-white">دارد</span>
                  </div>
                )}

                {property.hasWaterPumpTank && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-sky-500/30">
                    <span className="text-slate-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-sky-400" />
                      پمپ و مخزن آب:
                    </span>
                    <span className="font-bold text-sky-400">دارد</span>
                  </div>
                )}
              </div>
            </div>
            </>
            )}

            {/* Location Map & Navigation Apps (Neshan, Balad, Google Maps, Waze) */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-amber-400" />
                  <span>موقعیت مکانی و مسیریابی برای بازدید</span>
                </h2>
                <span className="text-xs text-slate-400">{property.district}</span>
              </div>

              {property.locationVisibility !== "hidden" && property.coordinates && (
                <LocationMapPicker
                  lat={property.coordinates.lat}
                  lng={property.coordinates.lng}
                  visibility={property.locationVisibility === "approximate" ? "approximate" : "exact"}
                  radiusMeters={property.locationRadiusMeters || 300}
                  readOnly
                  heightClass="h-60 sm:h-72"
                />
              )}

              <NavigationAppLinks
                lat={property.coordinates?.lat || 35.79}
                lng={property.coordinates?.lng || 51.37}
                locationVisibility={property.locationVisibility || "exact"}
                district={property.district}
              />
            </div>

            {/* Fair Merit-Rotation Transparency Card */}
            {typeof property.meritScore === "number" && property.meritBreakdown && (
              <div className="bg-slate-900/80 border border-indigo-500/25 rounded-3xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-white">
                        شفافیت امتیاز شایستگی و انصاف این آگهی
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        محاسبه‌شده بدون رانت پولی بر اساس انصاف قیمت محله، کیفیت فایل و واکنش واقعی کاربران
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                        property.meritScore >= 85
                          ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                          : property.meritScore >= 65
                          ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                          : property.meritScore >= 45
                          ? "bg-sky-500/15 border-sky-500/35 text-sky-300"
                          : "bg-rose-500/15 border-rose-500/35 text-rose-300"
                      }`}
                    >
                      امتیاز {property.meritScore.toLocaleString("fa-IR")} از ۱۰۰
                    </span>
                    {property.meritTierLabel && (
                      <span className="text-[11px] font-bold text-slate-300">
                        {property.meritTierLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* 4 Sub-Scores Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                    <div className="text-sm font-black text-amber-400">
                      {property.meritBreakdown.priceFairness.toLocaleString("fa-IR")} / ۳۵
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">انصاف قیمت محله</div>
                    {typeof property.priceDiffPercent === "number" && (
                      <div className="text-[10px] mt-1 font-bold text-slate-500">
                        {property.priceDiffPercent <= 0
                          ? `${Math.abs(property.priceDiffPercent).toLocaleString("fa-IR")}٪ زیر میانه محله`
                          : `${property.priceDiffPercent.toLocaleString("fa-IR")}٪ بالای میانه محله`}
                      </div>
                    )}
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                    <div className="text-sm font-black text-sky-400">
                      {property.meritBreakdown.completeness.toLocaleString("fa-IR")} / ۳۰
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">کیفیت و کامل بودن</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                    <div className="text-sm font-black text-emerald-400">
                      {property.meritBreakdown.engagement.toLocaleString("fa-IR")} / ۲۵
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">واکنش واقعی مردم</div>
                    <div className="text-[10px] mt-1 text-slate-500">
                      {(property.viewsCount || 0).toLocaleString("fa-IR")} بازدید • {(property.favoritesCount || 0).toLocaleString("fa-IR")} نشان
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                    <div className="text-sm font-black text-indigo-300">
                      {property.meritBreakdown.trust.toLocaleString("fa-IR")} / ۱۰
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">اعتبار و سلامت فایل</div>
                  </div>
                </div>

                {/* Actionable Improvement Tips for Owner / Agent */}
                {Array.isArray(property.meritTips) && property.meritTips.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-1.5">
                    <div className="text-xs font-black text-amber-300">
                      پیشنهاد الگوریتم برای افزایش سرعت چرخش و دیده‌شدن این فایل:
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-300 list-disc list-inside">
                      {property.meritTips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Rahn/Ejareh Custom Converter for this unit */}
            {mortgageCalcEnabled && property.type === "rent" && (
              <div className="bg-gradient-to-l from-indigo-950/40 via-slate-900 to-slate-900 border border-amber-500/30 rounded-3xl p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <Calculator className="w-5 h-5 text-amber-400" />
                  <h3 className="font-bold text-base text-white">
                    محاسبه‌گر پیشنهاد تبدیل رهن برای این واحد
                  </h3>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed mb-6">
                  می‌توانید میزان ودیعه را مطابق با بودجه خود تغییر دهید تا ببینید بر اساس فرمول عرف بازار (۳ درصد)، اجاره ماهانه چقدر تغییر می‌کند:
                </p>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs mb-2">
                      <span className="text-slate-400">ودیعه پیشنهادی شما:</span>
                      <span className="font-bold text-amber-400 text-sm">
                        {formatMillionsToPersian(customDeposit)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={Math.max(100, Math.round(baseTotalRahnMillions))}
                      step={baseTotalRahnMillions >= 10000 ? 100 : baseTotalRahnMillions >= 2000 ? 50 : 10}
                      value={Math.min(customDeposit, Math.max(100, Math.round(baseTotalRahnMillions)))}
                      onChange={(e) => setCustomDeposit(Number(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                      <span>۰ تومان</span>
                      <span>{formatMillionsToPersian(baseTotalRahnMillions)}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-slate-400 block mb-0.5">اجاره ماهانه تخمینی:</span>
                      <span className="text-lg sm:text-xl font-extrabold text-white">
                        {calculatedRentMillions <= 0
                          ? "رهن کامل (بدون اجاره)"
                          : formatMillionsToPersian(calculatedRentMillions)}
                      </span>
                    </div>
                    <div className="text-right sm:text-left text-[11px] text-slate-400">
                      <span className="text-slate-500 block">معادل رهن کامل:</span>
                      <span className="font-bold text-slate-300">
                        {formatMillionsToPersian(baseTotalRahnMillions)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Column 3: Sticky Glass Private Concierge Dock */}
          <div className="space-y-6">
            {/* Price Box */}
            <div className="yk-glass-2 rounded-3xl p-6 shadow-2xl sticky top-20 border-[var(--yk-border-gold)]/30">
              <div className="mb-6 pb-6 border-b border-slate-800">
                <span className="text-xs text-slate-400 block mb-1">شرایط مالی و حقوقی قرارداد</span>
                {property.type === "partnership" || property.isPartnership ? (
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs text-slate-400 block">نسبت سهم‌الشرکه:</span>
                      <span className="text-2xl font-black text-emerald-400">
                        {formatPersianNumber(property.partnershipTerms?.ownerSharePercent || 60)}٪ مالک / {formatPersianNumber(property.partnershipTerms?.builderSharePercent || 40)}٪ سازنده
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 block">مبلغ بلاعوض اسکان مالک:</span>
                      <span className="text-2xl font-black text-amber-400">
                        {property.partnershipTerms?.belaAvazTomans
                          ? `${formatPersianNumber(property.partnershipTerms.belaAvazTomans)} تومان`
                          : "بدون بلاعوض"}
                      </span>
                    </div>
                    {property.partnershipTerms && (
                      <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 space-y-2 text-xs">
                        {property.partnershipTerms.housingDepositTomans && (
                          <div className="flex justify-between text-slate-300">
                            <span>قرض‌الحسنه اسکان:</span>
                            <span className="text-white font-bold">{formatPersianNumber(property.partnershipTerms.housingDepositTomans)} تومان</span>
                          </div>
                        )}
                        {property.partnershipTerms.housingRentTomans && (
                          <div className="flex justify-between text-slate-300">
                            <span>اجاره ماهانه اسکان:</span>
                            <span className="text-white font-bold">{formatPersianNumber(property.partnershipTerms.housingRentTomans)} تومان</span>
                          </div>
                        )}
                        {property.partnershipTerms.projectDurationMonths && (
                          <div className="flex justify-between text-slate-300">
                            <span>مدت زمان اجرا:</span>
                            <span className="text-white font-bold">{formatPersianNumber(property.partnershipTerms.projectDurationMonths)} ماه</span>
                          </div>
                        )}
                        {property.partnershipTerms.permitStatus && (
                          <div className="text-[11px] text-slate-300 pt-1.5 border-t border-emerald-500/20">
                            <span className="text-emerald-400 font-semibold block mb-0.5">وضعیت پروانه و مجوز:</span>
                            <span>{property.partnershipTerms.permitStatus}</span>
                          </div>
                        )}
                        {property.partnershipTerms.builderReputationNotes && (
                          <div className="text-[11px] text-slate-300 pt-1.5 border-t border-emerald-500/20">
                            <span className="text-amber-300 font-semibold block mb-0.5">شرط رزومه سازنده:</span>
                            <span>{property.partnershipTerms.builderReputationNotes}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : property.type === "rent" ? (
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs text-slate-400 block">مبلغ ودیعه (رهن):</span>
                      <span className="text-2xl font-black text-white">
                        {formatPersianNumber(property.deposit)}
                        <span className="text-xs font-normal text-slate-400 mr-1.5">تومان</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 block">اجاره ماهانه:</span>
                      <span className="text-2xl font-black text-amber-400">
                        {property.rent === 0 ? "رهن کامل" : `${formatPersianNumber(property.rent)} تومان`}
                      </span>
                    </div>
                  </div>
                ) : property.type === "barter" || property.isBarter ? (
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs text-slate-400 block">ارزش کارشناسی ملک جهت تهاتر:</span>
                      <span className="text-2xl font-black text-sky-400">
                        {formatPersianNumber(property.totalPrice || 0)}
                        <span className="text-xs font-normal text-slate-400 mr-1.5">تومان</span>
                      </span>
                      {displayPricePerMeter > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-400">قیمت هر متر:</span>
                          <span className="font-bold text-slate-200">
                            {formatPersianNumber(displayPricePerMeter)} تومان
                          </span>
                        </div>
                      )}
                    </div>

                    {property.barterTerms && (
                      <div className="p-3 rounded-2xl bg-sky-950/40 border border-sky-500/40 space-y-1.5 text-xs">
                        <div className="flex items-center gap-1.5 text-sky-400 font-bold">
                          <ArrowRightLeft className="w-4 h-4" />
                          <span>شروط مشخص معاوضه:</span>
                        </div>
                        <p className="text-slate-200 leading-relaxed text-xs">
                          {property.barterTerms.targetAssetLabel}
                        </p>
                        {property.barterTerms.cashDeltaTomans ? (
                          <div className="text-[11px] text-amber-300 pt-1 border-t border-sky-500/20">
                            سقف سرک نقدی: {formatPersianNumber(property.barterTerms.cashDeltaTomans)} تومان
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <span className="text-xs text-slate-400 block">قیمت کل معامله:</span>
                    <span className="text-2xl font-black text-amber-400">
                      {formatPersianNumber(property.totalPrice || 0)}
                      <span className="text-xs font-normal text-slate-400 mr-1.5">تومان</span>
                    </span>
                    {displayPricePerMeter > 0 && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">قیمت هر متر:</span>
                        <span className="font-bold text-slate-200">
                          {formatPersianNumber(displayPricePerMeter)} تومان
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Agent Profile & Contact */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold text-base shrink-0">
                    {property.agentName?.charAt(0) || "م"}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white text-sm">{property.agentName || "مشاور فایل"}</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <p className="text-[11px] text-slate-400">{property.agentRole || "کارشناس تخصصی منطقه"}</p>
                    <p className="text-[11px] text-amber-400 font-semibold">{property.agencyName || "دپارتمان املاک یه خونه"}</p>
                  </div>
                </div>

                {/* Contact Schedule & Auth-Gated Call + Chat Controls */}
                {(() => {
                  const isAuthenticated = Boolean(baseUser && currentRole !== "guest");
                  const pref = normalizeContactPreference(property.contactPreference);
                  const phoneEnabled = isPhoneAllowedByPreference(pref);
                  const chatEnabled = isChatAllowedByPreference(pref);
                  const callHoursLabel = formatAllowedHoursLabel(
                    property.callHoursAllDay,
                    property.callStartHour,
                    property.callEndHour
                  );
                  const chatHoursLabel = formatAllowedHoursLabel(
                    property.chatHoursAllDay,
                    property.chatStartHour,
                    property.chatEndHour
                  );
                  const isOwnPost = Boolean(
                    baseUser?.id && property.userId && baseUser.id === property.userId
                  );
                  const callAllowedNow =
                    isOwnPost ||
                    isWithinAllowedHours(
                      property.callHoursAllDay,
                      property.callStartHour,
                      property.callEndHour
                    );
                  const chatAllowedNow =
                    isOwnPost ||
                    isWithinAllowedHours(
                      property.chatHoursAllDay,
                      property.chatStartHour,
                      property.chatEndHour
                    );

                  return (
                    <div className="space-y-3">
                      {/* Availability Hours Banner */}
                      <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2 text-[11px]">
                        {phoneEnabled && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span>ساعات تماس تلفنی:</span>
                            </span>
                            <span className="font-bold text-slate-200">{callHoursLabel}</span>
                          </div>
                        )}
                        {chatEnabled && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400 flex items-center gap-1.5">
                              <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span>ساعات چت آنلاین:</span>
                            </span>
                            <span className="font-bold text-slate-200">{chatHoursLabel}</span>
                          </div>
                        )}
                        {!phoneEnabled && (
                          <p className="text-sky-300/90 font-semibold">
                            ارتباط با این آگهی‌دهنده فقط از طریق چت آنلاین است (شماره مخفی).
                          </p>
                        )}
                      </div>

                      {!isAuthenticated ? (
                        /* Guest Lock Gate */
                        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3 text-center">
                          <div className="flex items-center justify-center gap-1.5 text-amber-300 text-xs font-black">
                            <Lock className="w-4 h-4 shrink-0" />
                            <span>ویژه اعضای سامانه یه خونه</span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            برای مشاهده شماره تماس و شروع چت آنلاین با آگهی‌دهنده، ابتدا وارد حساب کاربری خود شوید.
                          </p>
                          <Link
                            href={`/auth?next=${encodeURIComponent(`/property/${property.id}`)}`}
                            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
                          >
                            <span>ورود یا ثبت‌نام برای تماس و چت</span>
                          </Link>
                        </div>
                      ) : baseUser?.isRestrictedAsGuest ? (
                        /* Pending / Rejected Agency Agent Guest Gate */
                        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/35 space-y-3 text-center">
                          <div className="flex items-center justify-center gap-1.5 text-rose-300 text-xs font-black">
                            <Lock className="w-4 h-4 shrink-0" />
                            <span>حساب شما در حالت مهمان است</span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            {baseUser.agencyApprovalState === "rejected"
                              ? "درخواست عضویت شما توسط دپارتمان املاک تأیید نشد. برای مشاهده شماره تماس و چت، در پروفایل خود به‌عنوان مشاور شخصی مستقل فعال شوید."
                              : "تا زمانی که دپارتمان املاک انتخاب‌شده عضویت شما را تأیید نکند، امکان مشاهده شماره تماس و چت ندارید. می‌توانید منتظر تأیید بمانید یا به‌عنوان مشاور شخصی ادامه دهید."}
                          </p>
                          <Link
                            href="/profile"
                            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
                          >
                            <span>مدیریت وضعیت در پروفایل</span>
                          </Link>
                        </div>
                      ) : (
                        /* Authenticated Actions */
                        <div className="space-y-2.5">
                          {/* Phone Reveal (Only if enabled AND within allowed call hours) */}
                          {phoneEnabled && (
                            callAllowedNow && property.agentPhone ? (
                              phoneRevealed ? (
                                <a
                                  href={`tel:${property.agentPhone}`}
                                  className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-xl shadow-emerald-500/20 transition-all"
                                >
                                  <Phone className="w-5 h-5" />
                                  <span dir="ltr">{property.agentPhone}</span>
                                  <span className="text-xs font-medium mr-1">(تماس تلفنی)</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPhoneRevealed(true)}
                                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/20 transition-all hover:scale-[1.01] cursor-pointer"
                                >
                                  <Phone className="w-5 h-5" />
                                  <span>نمایش شماره مستقیم</span>
                                </button>
                              )
                            ) : (
                              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-1">
                                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                                  <Clock className="w-4 h-4 shrink-0" />
                                  <span>خارج از ساعت پاسخگویی تلفنی</span>
                                </div>
                                <p className="text-[11px] text-slate-300 leading-relaxed">
                                  شماره تماس فقط <strong>{callHoursLabel}</strong> نمایش داده می‌شود.
                                </p>
                              </div>
                            )
                          )}

                          {/* Live Online Chat Button (Only if enabled) */}
                          {chatEnabled && liveChatModuleEnabled && (
                            <button
                              type="button"
                              onClick={() => setChatModalOpen(true)}
                              className="w-full py-3 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-bold text-xs sm:text-sm border border-sky-500/40 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <MessageSquare className="w-4 h-4 shrink-0" />
                              <span>
                                {chatAllowedNow ? "شروع چت آنلاین با آگهی‌دهنده" : "ارسال پیام در چت"}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Schedule Viewing CTA */}
                <button
                  onClick={() => setBookingModalOpen(true)}
                  className="w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-amber-400" />
                  <span>درخواست هماهنگی بازدید حضوری</span>
                </button>

                {/* Secondary Quick Actions inside Sticky Card: Save & Share */}
                {(property as Property & { canEdit?: boolean }).canEdit && (
                  <div className="space-y-2">
                    {submissionWritable && (
                      <Link
                        href={`/property/${property.id}/edit`}
                        className="w-full py-2.5 px-3 rounded-xl text-xs font-black bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 transition-all flex items-center justify-center gap-2"
                      >
                        <Edit3 className="w-4 h-4 shrink-0" />
                        <span>ویرایش کامل آگهی</span>
                      </Link>
                    )}
                    {neshasstWritable && currentRole !== "buyer" && currentRole !== "guest" && (
                      <button
                        type="button"
                        onClick={() => setNeshasstCreateOpen(true)}
                        className="w-full py-2.5 px-3 rounded-xl text-xs font-black bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Users className="w-4 h-4 shrink-0" />
                        <span>تنظیم اتاق نشست آنلاین</span>
                      </button>
                    )}
                  </div>
                )}

                <div className={favoritesEnabled ? "grid grid-cols-2 gap-2 pt-1" : "grid grid-cols-1 gap-2 pt-1"}>
                  {favoritesEnabled && (
                    <button
                      type="button"
                      onClick={() => toggleFavorite(id)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        isFavorite(id)
                          ? "bg-amber-500/15 border-amber-500/45 text-amber-300"
                          : "bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-amber-300"
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 shrink-0 ${isFavorite(id) ? "fill-amber-400 text-amber-400" : ""}`} />
                      <span>{isFavorite(id) ? "نشان‌شده" : "نشان کردن"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleShareProperty}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      shareCopied
                        ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-300"
                        : "bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white"
                    }`}
                  >
                    {shareCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                        <span>اشتراک‌گذاری</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Trust & Market Freshness Actions (hidden for listing owner/editor) */}
                {reportsEnabled && !(property as Property & { canEdit?: boolean }).canEdit && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setAvailabilityModalOpen(true)}
                      className="py-2 px-3 rounded-xl text-[11px] font-bold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 hover:border-amber-500/45 text-amber-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>ملک واگذار شده؟</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportModalOpen(true)}
                      className="py-2 px-3 rounded-xl text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 hover:border-rose-500/45 text-rose-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5 shrink-0" />
                      <span>گزارش تخلف</span>
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  🛡️ تمامی اطلاعات این آگهی توسط تیم بازرسی «یه خونه» بررسی شده است. بدون پرداخت کمیسیون به پلتفرم.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Similar Properties */}
        {similarProperties.length > 0 && (
          <section className="mt-16 pt-10 border-t border-slate-900">
            <h2 className="text-xl font-bold text-white mb-6">
              فایل‌های ملکی مشابه در {property.district}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {similarProperties.map((sim) => {
                const simCover =
                  (Array.isArray(sim.images) &&
                    sim.images.find(
                      (img) => typeof img === "string" && img.trim().length > 0
                    )) ||
                  FALLBACK_PROPERTY_IMAGE;

                return (
                  <Link
                    key={sim.id}
                    href={`/property/${sim.id}`}
                    className="bg-slate-900 border border-slate-800 hover:border-amber-500/40 rounded-2xl overflow-hidden transition-all group block"
                  >
                    <div className="relative h-48 w-full bg-slate-950">
                      <Image
                        src={simCover}
                        alt={sim.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                  <div className="p-4">
                    <h3 className="font-bold text-sm text-white group-hover:text-amber-400 transition-colors line-clamp-1 mb-2">
                      {sim.title}
                    </h3>
                    <div className="flex justify-between text-xs text-slate-400 mb-2">
                      <span>{sim.meters} متر • {sim.bedrooms} خواب</span>
                      <span className="text-amber-400 font-bold">
                        {sim.rent === 0 ? "رهن کامل" : `${formatPersianNumber(sim.deposit)} ودیعه`}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
            </div>
          </section>
        )}
      </main>

      {/* ==================== LIVE PROPERTY CHAT MODAL ==================== */}
      <PropertyChatModal
        isOpen={chatModalOpen}
        onClose={() => setChatModalOpen(false)}
        propertyId={property.id}
        propertyTitle={property.title}
        propertyDistrict={property.district}
        ownerName={property.agentName}
        chatHoursAllDay={property.chatHoursAllDay}
        chatStartHour={property.chatStartHour}
        chatEndHour={property.chatEndHour}
      />

      {/* ==================== REPORT & AVAILABILITY MODALS ==================== */}
      <ReportViolationModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        targetType="property"
        targetId={property.id}
        targetTitle={property.title}
        targetPreviewText={`${property.title} — ${property.district}`}
      />
      <AvailabilityReportModal
        open={availabilityModalOpen}
        onClose={() => setAvailabilityModalOpen(false)}
        propertyId={property.id}
        propertyTitle={property.title}
      />
      {neshasstWritable && (
        <NeshasstCreateModal
          open={neshasstCreateOpen}
          onClose={() => setNeshasstCreateOpen(false)}
          defaultPropertyId={property.id}
          defaultPropertyTitle={property.title}
        />
      )}

      {/* ==================== BOOKING MODAL ==================== */}
      {bookingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full relative shadow-2xl animate-in fade-in zoom-in-95">
            <button
              onClick={() => {
                setBookingModalOpen(false);
                setBookingSuccess(false);
              }}
              className="absolute top-5 left-5 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
            >
              ✕
            </button>

            {bookingSuccess ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 mx-auto flex items-center justify-center text-emerald-400">
                  <Check className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-white">درخواست شما ثبت شد!</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  مشاور مربوطه ({property.agentName || "مشاور فایل"}) طی ۱ ساعت آینده جهت هماهنگی نهایی ساعت بازدید با شما تماس خواهد گرفت.
                </p>
                <button
                  onClick={() => {
                    setBookingModalOpen(false);
                    setBookingSuccess(false);
                  }}
                  className="w-full mt-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                >
                  متشکرم، بازگشت
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">هماهنگی بازدید حضوری ملک</h3>
                    <p className="text-xs text-slate-400">مشاور: {property.agentName || "مشاور فایل"}</p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setBookingSuccess(true);
                  }}
                  className="space-y-4 text-xs"
                >
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">نام و نام خانوادگی شما</label>
                    <input
                      required
                      type="text"
                      placeholder="مثال: علی رضایی"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">شماره تلفن همراه</label>
                    <input
                      required
                      type="tel"
                      placeholder="۰۹۱۲..."
                      dir="ltr"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">زمان پیشنهادی شما برای بازدید</label>
                    <select className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-amber-500">
                      <option>امروز عصر (ساعت ۱۷ الی ۲۰)</option>
                      <option>فردا صبح (ساعت ۱۰ الی ۱۳)</option>
                      <option>فردا عصر (ساعت ۱۷ الی ۲۰)</option>
                      <option>پایان هفته / پنج‌شنبه</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full mt-2 py-3 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20"
                  >
                    ارسال درخواست بازدید
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Full-Screen Cinema Photo Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/95 backdrop-blur-2xl flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-150"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="گالری تمام‌صفحه ملک"
        >
          <div className="flex items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="text-xs sm:text-sm font-bold text-slate-200 truncate">
              {property.title} •{" "}
              <span className="yk-tabular-nums" style={{ color: "var(--yk-gold)" }}>
                {formatPersianNumber(activeImageIndex + 1)} از {formatPersianNumber(propertyImages.length)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="بستن نمایش تمام‌صفحه"
              className="w-10 h-10 rounded-full yk-btn-glass flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 my-4 flex items-center justify-center min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full h-full max-w-6xl max-h-[72vh] rounded-3xl overflow-hidden">
              <Image
                src={propertyImages[activeImageIndex] || propertyImages[0]}
                alt={property.title}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>

            {propertyImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((prev) =>
                      prev === 0 ? propertyImages.length - 1 : prev - 1
                    )
                  }
                  aria-label="تصویر قبلی"
                  className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full yk-glass-3 flex items-center justify-center text-white cursor-pointer hover:border-[var(--yk-gold)]"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((prev) =>
                      prev === propertyImages.length - 1 ? 0 : prev + 1
                    )
                  }
                  aria-label="تصویر بعدی"
                  className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full yk-glass-3 flex items-center justify-center text-white cursor-pointer hover:border-[var(--yk-gold)]"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {propertyImages.length > 1 && (
            <div
              className="flex items-center justify-center gap-2 overflow-x-auto pb-1"
              onClick={(e) => e.stopPropagation()}
            >
              {propertyImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative w-16 h-12 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                    activeImageIndex === idx
                      ? "border-[var(--yk-gold)] scale-105"
                      : "border-transparent opacity-55 hover:opacity-100"
                  }`}
                >
                  <Image src={img} alt="پیش‌نمایش" fill sizes="64px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <PropertyShareModal
        property={
          shareModalOpen && property
            ? {
                id: property.id,
                title: property.title,
                district: property.district,
                priceLabel:
                  property.type === "rent"
                    ? `رهن: ${property.deposit || "توافقی"} / اجاره: ${property.rent || "توافقی"}`
                    : property.totalPrice
                    ? `${formatPersianNumber(property.totalPrice)} تومان`
                    : "توافقی"
              }
            : null
        }
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
