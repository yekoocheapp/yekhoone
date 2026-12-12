"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AlgorithmShowcaseSection from "@/components/AlgorithmShowcaseSection";
import NotificationBell from "@/components/NotificationBell";
import PropertyChatModal from "@/components/PropertyChatModal";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import CityLocationModal from "@/components/CityLocationModal";
import GuestCityOnboardingModal from "@/components/GuestCityOnboardingModal";
import { MAJOR_CITY_NEIGHBORHOODS, getProvinceHeroImage } from "@/data/iranLocations";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import {
  formatAllowedHoursLabel,
  isChatAllowedByPreference,
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";
import {
  ALGORITHMIC_BUMP_INTERVAL_MS,
  IS_EXPERIMENTAL_BUMP_MODE,
  applyRoundRobinRanking
} from "@/lib/roundRobinBump";
import {
  initialProperties,
  Property,
  formatPersianNumber,
  formatMillionsToPersian
} from "@/data/properties";
import {
  Search,
  MapPin,
  Building2,
  Home,
  ShieldCheck,
  Phone,
  Calculator,
  PlusCircle,
  Sparkles,
  BedDouble,
  Maximize2,
  Car,
  CheckCircle2,
  X,
  Compass,
  ArrowRightLeft,
  Building,
  ExternalLink,
  RotateCw,
  Cpu,
  Eye,
  Video,
  Layers,
  User,
  LogOut,
  Bookmark,
  BookmarkCheck,
  Share2,
  MessageSquare,
  Clock,
  Lock
} from "lucide-react";
import { useUser } from "@/context/UserContext";

export default function HomePage() {
  const router = useRouter();
  const {
    currentRole,
    baseUser,
    activeProvince,
    activeCity,
    buyerProfile,
    sellerProfile,
    agentProfile,
    agencyProfile,
    isFavorite,
    toggleFavorite,
    logout
  } = useUser();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loadingProperties, setLoadingProperties] = useState<boolean>(true);
  const [cityModalOpen, setCityModalOpen] = useState<boolean>(false);

  // Sync with live Backend API scoped strictly to activeProvince & activeCity
  useEffect(() => {
    let active = true;
    setLoadingProperties(true);
    const params = new URLSearchParams();
    if (activeProvince) params.set("province", activeProvince);
    if (activeCity) params.set("city", activeCity);

    fetch(`/api/properties?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success && Array.isArray(data.properties)) {
          setProperties(data.properties);
        } else {
          setProperties([]);
        }
      })
      .catch((err) => {
        console.error("Properties API sync error:", err);
        if (active) setProperties([]);
      })
      .finally(() => {
        if (active) setLoadingProperties(false);
      });

    return () => {
      active = false;
    };
  }, [activeProvince, activeCity]);

  useEffect(() => {
    // Restore filters from URL search params (e.g. from Saved Searches)
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlDealType = params.get("dealType") as any;
      if (urlDealType && ["all", "rent", "sale", "barter", "partnership"].includes(urlDealType)) {
        setDealType(urlDealType);
      }
      const urlCategory = params.get("category") || params.get("propertyType");
      if (urlCategory) {
        setSelectedCategory(urlCategory);
      }
      const urlDistrict = params.get("district");
      if (urlDistrict) {
        setSelectedDistrict(urlDistrict);
      }
      const urlSearch = params.get("search") || params.get("q");
      if (urlSearch) {
        setSearchQuery(urlSearch);
      }
      if (params.get("virtualTour") === "true") {
        setOnlyVirtualTour(true);
      }
    }

    fetch("/api/stats")
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.stats) {
          setPlatformStats({
            activeProperties: Number(data.stats.activeProperties) || 0,
            totalUsers: Number(data.stats.totalUsers) || 0,
            totalNeshasst: Number(data.stats.totalNeshasst) || 0
          });
        }
      })
      .catch(() => {});
  }, []);
  const [dealType, setDealType] = useState<"all" | "rent" | "sale" | "barter" | "partnership" | "demand">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("همه");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("همه");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [onlyVirtualTour, setOnlyVirtualTour] = useState<boolean>(false);
  const [platformStats, setPlatformStats] = useState<{
    activeProperties: number | null;
    totalUsers: number | null;
    totalNeshasst: number | null;
  }>({
    activeProperties: null,
    totalUsers: null,
    totalNeshasst: null
  });
  const [sortBy, setSortBy] = useState<"algorithmic" | "newest" | "price_asc" | "price_desc" | "meters_desc" | "meters_asc" | "age_asc">("algorithmic");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 18; // 6 rows × 3 columns
  const [calculatorOpen, setCalculatorOpen] = useState<boolean>(false);
  const [contactModalProperty, setContactModalProperty] = useState<Property | null>(null);
  const [chatModalProperty, setChatModalProperty] = useState<Property | null>(null);
  const [shareModalProperty, setShareModalProperty] = useState<ShareableProperty | null>(null);

  // Saved Search Modal states
  const [saveSearchModalOpen, setSaveSearchModalOpen] = useState<boolean>(false);
  const [saveSearchTitle, setSaveSearchTitle] = useState<string>("");
  const [saveSearchLoading, setSaveSearchLoading] = useState<boolean>(false);
  const [saveSearchSuccess, setSaveSearchSuccess] = useState<boolean>(false);
  const [saveSearchError, setSaveSearchError] = useState<string | null>(null);

  const handleOpenSaveSearch = () => {
    if (currentRole === "guest") {
      router.push("/auth?notice=" + encodeURIComponent("برای ذخیره و پیگیری جستجو، لطفاً ابتدا وارد حساب کاربری خود شوید.") + "&next=/");
      return;
    }
    const parts: string[] = [];
    if (selectedDistrict !== "همه") parts.push(selectedDistrict);
    if (selectedCategory !== "همه") parts.push(selectedCategory);
    if (dealType !== "all") {
      const dealNames: Record<string, string> = {
        buy: "خرید",
        sale: "فروش",
        rent: "رهن و اجاره",
        barter: "تهاتر",
        partnership: "مشارکت"
      };
      parts.push(dealNames[dealType] || dealType);
    }
    if (searchQuery.trim()) parts.push(`«${searchQuery.trim()}»`);
    setSaveSearchTitle(parts.length > 0 ? parts.join(" - ") : "جستجوی املاک تهران");
    setSaveSearchSuccess(false);
    setSaveSearchError(null);
    setSaveSearchModalOpen(true);
  };

  const handleSaveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSearchLoading(true);
    setSaveSearchError(null);
    try {
      const res = await fetch("/api/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: saveSearchTitle,
          filters: {
            dealType,
            propertyType: selectedCategory,
            district: selectedDistrict,
            search: searchQuery.trim(),
            virtualTour: onlyVirtualTour
          }
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "خطا در ذخیره جستجو");
      }
      setSaveSearchSuccess(true);
      setTimeout(() => {
        setSaveSearchModalOpen(false);
        setSaveSearchSuccess(false);
      }, 2000);
    } catch (err: any) {
      setSaveSearchError(err.message || "خطا در برقراری ارتباط با سرور");
    } finally {
      setSaveSearchLoading(false);
    }
  };

  // Rahn-Ejareh Calculator states (values stored in million Tomans)
  const [calcDeposit, setCalcDeposit] = useState<number>(500); // 500 million
  const [calcDepositUnit, setCalcDepositUnit] = useState<"million" | "billion">("million");
  const [calcRent, setCalcRent] = useState<number>(15);       // 15 million
  const [calcRentUnit, setCalcRentUnit] = useState<"million" | "billion">("million");
  const [calcRate, setCalcRate] = useState<number>(3);        // 3% standard rate

  // Convert Rahn to full Rahn
  const fullRahnEquivalent = calcDeposit + (calcRent / (calcRate / 100));
  // Convert Rahn to full Rent (assuming 100M deposit minimum)
  const fullRentEquivalent = Math.max(0, (fullRahnEquivalent - 100) * (calcRate / 100));

  const liveDistrictNames = Array.from(
    new Set(properties.map((p) => p.district).filter(Boolean))
  );
  const curatedCityDistricts =
    activeCity === "تهران"
      ? ["سعادت‌آباد", "شهرک غرب", "پونک", "مرزداران", "نیاوران", "صادقیه", "تهرانپارس", "پاسداران", "یوسف‌آباد", "لواسانات"]
      : MAJOR_CITY_NEIGHBORHOODS[activeCity] || [];
  const districts = [
    "همه",
    ...Array.from(new Set([...curatedCityDistricts, ...liveDistrictNames]))
  ];
  const categories = ["همه", "آپارتمان", "ویلایی", "زمین", "باغ", "کلنگی"];

  const filteredProperties = properties.filter((item) => {
    const isBuyerDemand =
      item.agentRole === "متقاضی" ||
      item.agencyName === "درخواست متقاضی" ||
      (Array.isArray(item.tags) && item.tags.includes("درخواست متقاضی"));

    if (dealType === "demand") {
      if (!isBuyerDemand) return false;
    } else if (dealType === "barter") {
      if (!item.isBarter && item.type !== "barter") return false;
    } else if (dealType === "partnership") {
      if (!item.isPartnership && item.type !== "partnership") return false;
    } else if (dealType !== "all" && item.type !== dealType) {
      return false;
    }
    if (selectedCategory !== "همه" && !item.propertyType.includes(selectedCategory)) return false;
    if (selectedDistrict !== "همه" && item.district !== selectedDistrict) return false;
    if (onlyVirtualTour && !item.hasVirtualTour) return false;
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        (item.barterTerms?.targetAssetLabel && item.barterTerms.targetAssetLabel.toLowerCase().includes(q)) ||
        (item.partnershipTerms?.builderReputationNotes && item.partnershipTerms.builderReputationNotes.toLowerCase().includes(q)) ||
        (item.partnershipTerms?.permitStatus && item.partnershipTerms.permitStatus.toLowerCase().includes(q))
      );
    }
    return true;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [dealType, selectedCategory, selectedDistrict, searchQuery, onlyVirtualTour, sortBy]);

  // Live clock for production 30-minute Fair Merit-Rotation refresh
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const secondsUntilNextRotation = Math.max(
    1,
    Math.ceil((ALGORITHMIC_BUMP_INTERVAL_MS - (nowMs % ALGORITHMIC_BUMP_INTERVAL_MS)) / 1000)
  );

  const getComparablePrice = (item: Property): number => {
    const raw: unknown = item.type === "rent" ? item.deposit : item.totalPrice ?? item.deposit;
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (typeof raw === "string") {
      const digits = raw.replace(/[^\d.]/g, "");
      const parsed = Number(digits);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  };

  const sortedProperties =
    sortBy === "algorithmic"
      ? applyRoundRobinRanking(filteredProperties, nowMs, properties)
      : [...filteredProperties].sort((a, b) => {
          if (sortBy === "price_asc") {
            const pa = getComparablePrice(a) || Number.MAX_SAFE_INTEGER;
            const pb = getComparablePrice(b) || Number.MAX_SAFE_INTEGER;
            return pa - pb;
          }
          if (sortBy === "price_desc") {
            return getComparablePrice(b) - getComparablePrice(a);
          }
          if (sortBy === "meters_desc") {
            return (Number(b.meters) || 0) - (Number(a.meters) || 0);
          }
          if (sortBy === "meters_asc") {
            return (Number(a.meters) || 0) - (Number(b.meters) || 0);
          }
          if (sortBy === "age_asc") {
            return (Number(a.age) || 0) - (Number(b.age) || 0);
          }
          // newest
          const ta = a.createdAt && a.createdAt.includes("T") ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt && b.createdAt.includes("T") ? new Date(b.createdAt).getTime() : 0;
          if (ta !== tb) return tb - ta;
          return Number(b.id) - Number(a.id);
        });

  const totalPages = Math.max(1, Math.ceil(sortedProperties.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProperties = sortedProperties.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const handlePageChange = (page: number) => {
    const next = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(next);
    if (typeof window !== "undefined") {
      const feedEl = document.getElementById("property-feed");
      if (feedEl) {
        feedEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const getGooglePaginationItems = (): Array<number | "ellipsis"> => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const items: Array<number | "ellipsis"> = [1];
    if (safePage > 3) items.push("ellipsis");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let p = start; p <= end; p++) items.push(p);
    if (safePage < totalPages - 2) items.push("ellipsis");
    items.push(totalPages);
    return items;
  };

  const heroArtwork = getProvinceHeroImage(activeProvince);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* ==================== HEADER ==================== */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-8 py-3 transition-all">
        <div className="max-w-7xl mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 sm:gap-4 min-h-[52px]">
          {/* User Sign-in / Profile Pill & Action CTA (Right side in RTL) */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Sign in / Profile Pill */}
            {currentRole === "guest" ? (
              <Link
                href="/auth"
                className="flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-all shadow-sm group whitespace-nowrap"
                title="ورود و ثبت‌نام در سامانه"
              >
                <User className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform shrink-0" />
                <span className="font-semibold">ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/profile"
                  className="flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/40 text-xs text-slate-200 hover:text-white transition-all shadow-sm group"
                  title="مشاهده پروفایل کاربری"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="font-bold max-w-[90px] sm:max-w-[115px] truncate text-white">
                    {baseUser?.fullName || "کاربر گرامی"}
                  </span>
                  <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 font-bold shrink-0">
                    {currentRole === "buyer"
                      ? "متقاضی"
                      : currentRole === "seller"
                      ? "مالک"
                      : currentRole === "developer"
                      ? "سازنده"
                      : currentRole === "agent"
                      ? "مشاور"
                      : currentRole === "admin"
                      ? "مدیریت"
                      : "آژانس"}
                  </span>
                </Link>
                <NotificationBell align="right" />
                <button
                  type="button"
                  onClick={() => logout()}
                  className="p-2 rounded-xl bg-slate-900/80 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-800/60 text-slate-400 hover:text-rose-400 transition-all shadow-sm cursor-pointer"
                  title="خروج از حساب کاربری"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Active City Selector Pill (Nationwide 31 Provinces) */}
            <button
              type="button"
              onClick={() => setCityModalOpen(true)}
              title={`شهر فعال: ${activeProvince}، ${activeCity} (برای تغییر کلیک کنید)`}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/35 hover:border-amber-400 text-xs text-amber-300 font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="max-w-[75px] sm:max-w-[110px] truncate">{activeCity}</span>
            </button>

            {/* Register Property / Buyer Request Button */}
            <Link
              href="/submit-property"
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all hover:scale-[1.02] whitespace-nowrap ${
                currentRole === "buyer"
                  ? "bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white shadow-violet-500/25 border border-violet-400/30"
                  : "bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 shadow-amber-500/20"
              }`}
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>{currentRole === "buyer" ? "ثبت درخواست" : "ثبت ملک"}</span>
            </Link>
          </div>

          {/* Middle: Non-overlapping Centered Brand Name & Tagline */}
          <div className="min-w-0 flex items-center justify-center overflow-hidden px-1">
            <Link href="/" className="group inline-flex items-center gap-2 sm:gap-3 text-base sm:text-xl lg:text-2xl font-bold text-slate-100 select-none min-w-0">
              <span className="text-amber-400 font-black whitespace-nowrap drop-shadow-sm shrink-0">
                یه خونه
              </span>
              <span className="hidden xl:inline-block text-slate-600 font-light shrink-0">
                |
              </span>
              <span className="hidden xl:inline-block text-slate-100 group-hover:text-amber-300 transition-colors truncate">
                سامانه هوشمند معاملات مسکن ایران
              </span>
            </Link>
          </div>

          {/* Left side in RTL: Standalone Logo Only */}
          <Link href="/" className="group shrink-0" title="صفحه اصلی یه خونه">
            <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl overflow-hidden shadow-lg shadow-amber-500/10 border border-amber-500/30 group-hover:scale-105 transition-transform">
              <Image
                src="/logo.jpg"
                alt="لوگو یه خونه"
                fill
                className="object-cover"
                priority
              />
            </div>
          </Link>
        </div>
      </header>

      {/* ==================== HERO SECTION (DUAL-COLUMN ARCHITECTURAL CONCEPT 01 & 02) ==================== */}
      <section className="relative pt-8 pb-10 px-4 lg:px-8 overflow-hidden bg-slate-950 border-b border-slate-800/60">
        {/* Dynamic Province Night Hero Background Artwork */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <Image
            key={heroArtwork.src}
            src={heroArtwork.src}
            alt={heroArtwork.alt}
            fill
            className="object-cover object-top md:object-center opacity-80 scale-100 transition-opacity duration-500"
            priority
          />
          {/* Subtle atmospheric vignette that keeps the artwork vivid and clearly visible */}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/20 to-slate-950" />
          <div className="absolute inset-0 bg-slate-950/30" />
        </div>

        <div className="absolute top-1/4 left-10 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* RIGHT COLUMN (7 cols on lg): Hero Headline, Unified Search Capsule & Trust Proof */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              {/* Eyebrow Pill */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-3.5 w-fit shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>پلتفرم یکپارچه معاملات مسکن، تهاتر و مشارکت در سراسر ایران ({activeCity})</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight mb-3 drop-shadow-md">
                فراتر از یک جست‌وجو،
                <span className="block mt-1 bg-gradient-to-l from-amber-400 via-amber-200 to-orange-400 bg-clip-text text-transparent">
                  یک نقشه از فرصت‌ها
                </span>
              </h1>

              {/* Subtitle */}
              <p className="text-slate-200 text-xs sm:text-sm leading-relaxed mb-5 max-w-2xl drop-shadow-sm font-medium">
                دسترسی بی‌واسطه به فایل‌های کارشناسی‌شده تهران با قابلیت کاوش پلاک‌به‌پلاک روی نقشه هوشمند، تور ویدیویی ۳۶۰ درجه، بازار تهاتر و قراردادهای مشارکت در ساخت.
              </p>

              {/* Unified Search Capsule */}
              <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xl shadow-black/80 backdrop-blur-xl">
                {/* Deal Tabs: All, Sale, Rent, Barter, Partnership */}
                <div className="flex flex-wrap items-center gap-1.5 mb-3 pb-3 border-b border-slate-800/80 text-xs font-semibold">
                  <button
                    onClick={() => setDealType("all")}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      dealType === "all"
                        ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    همه فایل‌ها
                  </button>
                  <button
                    onClick={() => setDealType("sale")}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      dealType === "sale"
                        ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    خرید و فروش
                  </button>
                  <button
                    onClick={() => setDealType("rent")}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      dealType === "rent"
                        ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                        : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    }`}
                  >
                    رهن و اجاره
                  </button>
                  <button
                    onClick={() => setDealType("barter")}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      dealType === "barter"
                        ? "bg-sky-500 text-slate-950 font-extrabold shadow-md shadow-sky-500/20"
                        : "text-sky-400 hover:text-sky-300 hover:bg-sky-950/30 border border-sky-500/30"
                    }`}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>تهاتر و معاوضه</span>
                  </button>
                  <button
                    onClick={() => setDealType("partnership")}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      dealType === "partnership"
                        ? "bg-emerald-500 text-slate-950 font-extrabold shadow-md shadow-emerald-500/20"
                        : "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/30 border border-emerald-500/30"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>مشارکت در ساخت</span>
                  </button>
                  <button
                    onClick={() => setDealType("demand")}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      dealType === "demand"
                        ? "bg-violet-500 text-white font-extrabold shadow-md shadow-violet-500/20"
                        : "text-violet-300 hover:text-violet-200 hover:bg-violet-950/30 border border-violet-500/30"
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>درخواست متقاضیان</span>
                  </button>
                </div>

                {/* Category Chips */}
                <div className="flex flex-wrap items-center gap-1.5 pb-2.5 mb-3 border-b border-slate-800/60 text-xs">
                  <span className="text-slate-400 font-semibold pl-1 whitespace-nowrap">نوع ملک:</span>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap text-xs cursor-pointer ${
                        selectedCategory === cat
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/50 font-bold shadow-sm"
                          : "bg-slate-950/50 text-slate-400 border border-slate-800 hover:text-white hover:border-slate-700"
                      }`}
                    >
                      {cat === "همه" ? "همه دسته‌ها" : cat === "باغ" ? "باغ و باغچه" : cat}
                    </button>
                  ))}
                </div>

                {/* Inputs Row: District select + Keyword search + Action buttons (Spacious & Non-crowded) */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row items-stretch gap-2">
                    <div className="sm:w-44 shrink-0">
                      <select
                        value={selectedDistrict}
                        onChange={(e) => setSelectedDistrict(e.target.value)}
                        className="w-full h-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-amber-500 transition-colors"
                      >
                        <option value="همه">همه محله‌های {activeCity}</option>
                        {districts.filter(d => d !== "همه").map((d) => (
                          <option key={d} value={d}>محله {d}</option>
                        ))}
                      </select>
                    </div>

                    <div className="relative flex-1 min-w-0">
                      <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="نام خیابان، پلاک، محله، شرایط تهاتر یا مشارکت..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-9 pl-3 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCalculatorOpen(true)}
                      title="محاسبه‌گر تبدیل رهن و اجاره"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>تبدیل رهن و اجاره</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOnlyVirtualTour(!onlyVirtualTour)}
                      title="فیلتر فقط فایل‌های دارای تور ۳۶۰ درجه"
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl transition-all text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        onlyVirtualTour
                          ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/50 shadow-sm"
                          : "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>فقط تور ۳۶۰°</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenSaveSearch}
                      title="ذخیره این ترکیب جستجو در پروفایل"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold border border-amber-500/30 transition-all shadow-sm whitespace-nowrap cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>ذخیره جستجو</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Database Stats Row Under Search Capsule */}
              <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-slate-800/50 text-center">
                <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/40">
                  <div className="text-sm sm:text-base font-extrabold text-white">
                    {platformStats.activeProperties !== null
                      ? platformStats.activeProperties.toLocaleString("fa-IR")
                      : properties.length.toLocaleString("fa-IR")}
                  </div>
                  <div className="text-[10px] sm:text-xs text-slate-400">فایل فعال ثبت‌شده</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/40">
                  <div className="text-sm sm:text-base font-extrabold text-amber-400">
                    {platformStats.totalUsers !== null
                      ? platformStats.totalUsers.toLocaleString("fa-IR")
                      : "۰"}
                  </div>
                  <div className="text-[10px] sm:text-xs text-slate-400">کاربر و متقاضی ثبت‌شده</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/40">
                  <div className="text-sm sm:text-base font-extrabold text-emerald-400">
                    {platformStats.totalNeshasst !== null
                      ? platformStats.totalNeshasst.toLocaleString("fa-IR")
                      : "۰"}
                  </div>
                  <div className="text-[10px] sm:text-xs text-slate-400">نشست آنلاین ملکی</div>
                </div>
              </div>
            </div>

            {/* LEFT COLUMN (5 cols on lg): Interactive 2D Atlas Map Widget */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-amber-500/30 p-4 sm:p-5 shadow-2xl backdrop-blur-xl overflow-hidden group">
                {/* Subtle Ambient Glow */}
                <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

                {/* Card Header */}
                <div className="flex items-center justify-between mb-3 relative z-10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-bold text-white">اطلس زنده املاک {activeCity}</span>
                  </div>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-extrabold border border-amber-500/30">
                    کاوش پلاک‌به‌پلاک
                  </span>
                </div>

                {/* Simulated Map Viewport */}
                <div className="relative h-64 sm:h-72 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950/90 flex flex-col justify-between p-3">
                  {/* Grid Lines Pattern */}
                  <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(#f59e0b_1px,transparent_1px)] [background-size:16px_16px]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent pointer-events-none" />

                  {/* Top Badges in Viewport */}
                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700/80 text-[10px] text-slate-300 backdrop-blur-md">
                      <Compass className="w-3 h-3 text-amber-400" />
                      <span>موقعیت جغرافیایی زنده {activeCity}</span>
                    </div>
                    <div className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                      پوشش ۲۲ منطقه
                    </div>
                  </div>

                  {/* Interactive-looking Hotspot Pins */}
                  <div className="relative z-10 space-y-2">
                    {/* Pin 1: Saadat Abad Partnership highlight */}
                    <div className="flex items-center gap-2 bg-slate-900/95 border border-emerald-500/40 p-2 rounded-xl shadow-lg backdrop-blur-md">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 font-bold text-xs">
                        🏗️
                      </div>
                      <div className="flex-1 min-w-0 text-right">
                        <div className="text-[11px] font-bold text-white truncate">سعادت‌آباد • کلنگی ۶۰۰ متری آماده مشارکت</div>
                        <div className="text-[10px] text-emerald-400 font-semibold">سهم ۶۰٪ مالک / ۱۵ میلیارد بلاعوض</div>
                      </div>
                    </div>

                    {/* Pin 2: Niavaran Luxury Villa */}
                    <div className="flex items-center gap-2 bg-slate-900/90 border border-amber-500/30 p-2 rounded-xl shadow-lg backdrop-blur-md">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 font-bold text-xs">
                        🏡
                      </div>
                      <div className="flex-1 min-w-0 text-right">
                        <div className="text-[11px] font-bold text-white truncate">نیاوران • ویلای تریپلکس ۸۵۰ متری</div>
                        <div className="text-[10px] text-amber-300">قیمت کارشناسی: ۱۷۰ میلیارد تومان</div>
                      </div>
                    </div>

                    {/* Pin 3: Shahrak Gharb Barter */}
                    <div className="flex items-center gap-2 bg-slate-900/80 border border-sky-500/30 p-2 rounded-xl shadow-lg backdrop-blur-md">
                      <div className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0 font-bold text-xs">
                        🔄
                      </div>
                      <div className="flex-1 min-w-0 text-right">
                        <div className="text-[11px] font-bold text-white truncate">شهرک غرب • آپارتمان ۱۶۵ متری</div>
                        <div className="text-[10px] text-sky-300">آماده معاوضه با ویلایی یا کلنگی</div>
                      </div>
                    </div>
                  </div>

                  {/* Viewport Footer */}
                  <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
                    <span>دید هوایی و لایه‌های نقشه</span>
                    <span className="text-amber-400 font-semibold">پلاک‌های آماده معامله</span>
                  </div>
                </div>

                {/* Direct CTA into /map */}
                <Link
                  href="/map"
                  className="mt-3.5 w-full py-3 rounded-2xl bg-gradient-to-l from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-xl shadow-amber-500/25 transition-all hover:scale-[1.02] flex items-center justify-center gap-2 group"
                >
                  <Compass className="w-4 h-4 group-hover:rotate-90 transition-transform duration-500" />
                  <span>ورود به اطلس نقشه هوشمند تهران</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== PROPERTY FEED ==================== */}
      <main id="property-feed" className="max-w-7xl mx-auto px-4 lg:px-8 py-10 flex-1 w-full scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              فایل‌های مسکن در {selectedDistrict === "همه" ? "کل تهران" : selectedDistrict}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              نمایش {sortedProperties.length} فایل تایید شده با قیمت کارشناسی (روی هر کارت کلیک کنید تا وارد صفحه کامل ملک شوید)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
            {IS_EXPERIMENTAL_BUMP_MODE && sortBy === "algorithmic" && (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-200 font-bold text-[11px] shadow-sm">
                <RotateCw className="w-3.5 h-3.5 text-amber-400 animate-spin [animation-duration:6s]" />
                <span>چرخش آزمایشی نردبان (هر ۱ دقیقه):</span>
                <span className="text-amber-300 font-black min-w-[54px] text-center">
                  {secondsUntilNextRotation.toLocaleString("fa-IR")} ثانیه
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={handleOpenSaveSearch}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 border border-amber-500/30 font-bold transition-all shadow-sm"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>ذخیره این فیلترها</span>
            </button>
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
              <span className="text-slate-400 text-[11px] font-semibold whitespace-nowrap">مرتب‌سازی:</span>
              <select
                aria-label="مرتب‌سازی آگهی‌ها"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as "algorithmic" | "newest" | "price_asc" | "price_desc" | "meters_desc" | "meters_asc" | "age_asc"
                  )
                }
                className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer"
              >
                <option value="algorithmic" className="bg-slate-900 text-white">عدالت شایسته‌محور (پیش‌فرض)</option>
                <option value="newest" className="bg-slate-900 text-white">جدیدترین‌ها</option>
                <option value="price_asc" className="bg-slate-900 text-white">ارزان‌ترین (کمترین قیمت)</option>
                <option value="price_desc" className="bg-slate-900 text-white">گران‌ترین (بیشترین قیمت)</option>
                <option value="meters_desc" className="bg-slate-900 text-white">بیشترین متراژ</option>
                <option value="meters_asc" className="bg-slate-900 text-white">کمترین متراژ</option>
                <option value="age_asc" className="bg-slate-900 text-white">نوسازترین (کمترین سن بنا)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Grid of Cards (6 rows = 18 items per page) */}
        {!loadingProperties && paginatedProperties.length === 0 ? (
          <div className="py-16 px-6 rounded-3xl bg-slate-900/60 border border-dashed border-slate-800 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
              <Building2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-base sm:text-lg font-black text-white">
                {properties.length === 0
                  ? "هنوز هیچ آگهی‌ای در سامانه ثبت نشده است"
                  : "آگهی‌ای مطابق با فیلترهای انتخابی یافت نشد"}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {properties.length === 0
                  ? "دیتابیس کاملاً پاک و آماده است. اولین آگهی یا درخواست ملک خود را ثبت کنید تا بلافاصله در اینجا و روی نقشه نمایش داده شود."
                  : "فیلترهای جستجو را تغییر دهید یا جستجو را پاک کنید تا همه فایل‌ها نمایش داده شوند."}
              </p>
            </div>
            <Link
              href="/submit-property"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>ثبت اولین آگهی</span>
            </Link>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedProperties.map((prop) => {
            const isBuyerDemand =
              prop.agentRole === "متقاضی" ||
              prop.agencyName === "درخواست متقاضی" ||
              (Array.isArray(prop.tags) && prop.tags.includes("درخواست متقاضی"));

            const cardCover = isBuyerDemand
              ? "/buyer-request-search.jpg"
              : (Array.isArray(prop.images) &&
                  prop.images.find(
                    (img) => typeof img === "string" && img.trim().length > 0
                  )) ||
                "/property-default-cover.svg";

            return (
              <div
                key={prop.id}
                className={`rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-2xl flex flex-col group relative border ${
                  isBuyerDemand
                    ? "bg-gradient-to-b from-violet-950/35 via-slate-900/85 to-slate-950 border-violet-500/40 hover:border-violet-400/75 shadow-lg shadow-violet-950/20"
                    : "bg-slate-900/70 border-slate-800/80 hover:border-amber-500/50 hover:shadow-slate-950/90"
                }`}
              >
                {/* Photo Box & Link to Detail */}
                <div className="relative h-56 w-full overflow-hidden bg-slate-950">
                  <Link href={`/property/${prop.id}`} className="block relative w-full h-full">
                    <Image
                      src={cardCover}
                      alt={prop.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/30" />
                  </Link>

                {/* Top Overlay Bar: Badges (Right) + Bookmark Button (Left) - Non-overlapping Flex Layout */}
                <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
                  {/* Deal Tag, Type, District & Status Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
                    {prop.isPartnership || prop.type === "partnership" ? (
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500 text-slate-950 shadow flex items-center gap-1 whitespace-nowrap">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span>مشارکت در ساخت</span>
                      </span>
                    ) : prop.isBarter || prop.type === "barter" ? (
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-sky-500 text-slate-950 shadow flex items-center gap-1 whitespace-nowrap">
                        <ArrowRightLeft className="w-3 h-3 shrink-0" />
                        <span>تهاتر</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500 text-slate-950 shadow whitespace-nowrap">
                        {prop.type === "rent" ? "رهن و اجاره" : "فروش"}
                      </span>
                    )}

                    <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-950/75 backdrop-blur-md text-white border border-white/10 whitespace-nowrap">
                      {prop.propertyType}
                    </span>
                    <span
                      title={prop.district}
                      className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-950/75 backdrop-blur-md text-slate-200 border border-white/10 max-w-[130px] truncate"
                    >
                      {prop.district}
                    </span>
                    {(prop.agentRole === "متقاضی" ||
                      prop.agencyName === "درخواست متقاضی" ||
                      (Array.isArray(prop.tags) && prop.tags.includes("درخواست متقاضی"))) && (
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-violet-600/95 text-white shadow-lg border border-violet-400/40 whitespace-nowrap">
                        درخواست متقاضی
                      </span>
                    )}
                    {prop.hasVirtualTour && (
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-gradient-to-l from-indigo-500 to-purple-600 text-white shadow-lg flex items-center gap-1 border border-indigo-400/40 whitespace-nowrap">
                        <Eye className="w-3 h-3 text-amber-300 shrink-0" />
                        <span>تور ۳۶۰°</span>
                      </span>
                    )}
                  </div>

                  {/* Bookmark & Share Action Buttons */}
                  <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      title="اشتراک‌گذاری آگهی"
                      aria-label="اشتراک‌گذاری آگهی"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setShareModalProperty({
                          id: prop.id,
                          title: prop.title,
                          district: prop.district,
                          priceLabel:
                            prop.type === "rent"
                              ? `رهن: ${formatPersianNumber(prop.deposit)} / اجاره: ${prop.rent === 0 ? "رهن کامل" : formatPersianNumber(prop.rent)}`
                              : `${formatPersianNumber(prop.totalPrice || 0)} تومان`
                        });
                      }}
                      className="w-8 h-8 rounded-xl flex items-center justify-center backdrop-blur-md border bg-slate-950/75 text-slate-200 border-white/20 hover:text-sky-300 hover:border-sky-400/50 hover:bg-slate-950/90 transition-all cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      title={isFavorite(prop.id) ? "حذف از نشان‌شده‌ها" : "نشان کردن آگهی"}
                      aria-label={isFavorite(prop.id) ? "حذف از نشان‌شده‌ها" : "نشان کردن آگهی"}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleFavorite(prop.id);
                      }}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer ${
                        isFavorite(prop.id)
                          ? "bg-amber-500 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/30 scale-105"
                          : "bg-slate-950/75 text-slate-200 border-white/20 hover:text-amber-300 hover:border-amber-400/50 hover:bg-slate-950/90"
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isFavorite(prop.id) ? "fill-current" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Verified Agency / Buyer Demand Badge & Algorithmic Bump indicator (Non-overlapping) */}
                <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between gap-2 text-xs text-white pointer-events-none">
                  <div
                    title={prop.agencyName}
                    className={`flex items-center gap-1.5 bg-slate-950/85 backdrop-blur-md px-2.5 py-1 rounded-lg border min-w-0 max-w-[60%] ${
                      isBuyerDemand ? "border-violet-500/40" : "border-emerald-500/30"
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${isBuyerDemand ? "text-violet-400" : "text-emerald-400"}`} />
                    <span className={`text-[11px] font-medium truncate ${isBuyerDemand ? "text-violet-300" : "text-emerald-300"}`}>
                      {prop.agencyName}
                    </span>
                  </div>

                  {prop.isFreshShield ? (
                    <div className="flex items-center gap-1 bg-emerald-950/90 backdrop-blur-md px-2 py-1 rounded-lg border border-emerald-400/45 text-[10px] text-emerald-300 font-bold shrink-0 whitespace-nowrap">
                      <Sparkles className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                      <span>تازه ثبت‌شده</span>
                    </div>
                  ) : prop.lastAlgorithmicBump ? (
                    <div className="flex items-center gap-1 bg-slate-950/85 backdrop-blur-md px-2 py-1 rounded-lg border border-indigo-500/30 text-[10px] text-indigo-300 shrink-0 whitespace-nowrap">
                      <RotateCw className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                      <span>چرخش: {prop.lastAlgorithmicBump}</span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Card Details */}
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <Link href={`/property/${prop.id}`} className="block">
                    <h3 className="font-bold text-sm sm:text-base text-white group-hover:text-amber-400 transition-colors line-clamp-1 mb-2">
                      {prop.title}
                    </h3>
                  </Link>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-3">
                    <p className="flex items-center gap-1 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="line-clamp-1">{prop.address}</span>
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 shrink-0 whitespace-nowrap">
                      <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                      <span>{formatRelativePostedTime(prop.createdAt)}</span>
                    </span>
                  </div>

                  {/* Specs Pill row (Dynamically tailored to Property Category) */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-800/80 text-xs text-slate-300 mb-3">
                    <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                      <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>{formatPersianNumber(prop.meters)} متر</span>
                    </div>

                    {prop.propertyType === "زمین" || prop.propertyType === "کلنگی" ? (
                      <>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Compass className="w-3.5 h-3.5 text-amber-400" />
                          <span>گذر {formatPersianNumber(prop.streetWidth || 12)}م</span>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Building2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>بر {formatPersianNumber(prop.frontageMeters || 15)}م</span>
                        </div>
                      </>
                    ) : prop.propertyType === "باغ" ? (
                      <>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Home className="w-3.5 h-3.5 text-amber-400" />
                          <span>بنا {formatPersianNumber(prop.buildingArea || 0)}م</span>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="text-[10px]">حق‌آبه ثبتی</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <BedDouble className="w-3.5 h-3.5 text-amber-400" />
                          <span>{formatPersianNumber(prop.bedrooms)} خواب</span>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Car className="w-3.5 h-3.5 text-amber-400" />
                          <span>{prop.hasParking ? "پارکینگ" : "بی‌پارکینگ"}</span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Structured Partnership Terms Box */}
                  {(prop.isPartnership || prop.type === "partnership") && prop.partnershipTerms && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 mb-3 text-xs">
                      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400 mb-1">
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          <span>شرایط مشارکت در ساخت:</span>
                        </span>
                        <span className="text-amber-300 font-extrabold">
                          {formatPersianNumber(prop.partnershipTerms.ownerSharePercent)}٪ مالک / {formatPersianNumber(prop.partnershipTerms.builderSharePercent)}٪ سازنده
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span>مبلغ بلاعوض پیشنهادی:</span>
                        <span className="text-white font-bold">
                          {prop.partnershipTerms.belaAvazTomans && prop.partnershipTerms.belaAvazTomans > 0
                            ? `${formatPersianNumber(prop.partnershipTerms.belaAvazTomans)} تومان`
                            : "بدون بلاعوض"}
                        </span>
                      </div>
                      {prop.partnershipTerms.builderReputationNotes && (
                        <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">
                          شرط سازنده: {prop.partnershipTerms.builderReputationNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Structured Barter Terms Box */}
                  {prop.isBarter && prop.barterTerms && (
                    <div className="p-2.5 rounded-xl bg-sky-950/30 border border-sky-500/30 mb-3 text-xs">
                      <div className="flex items-center justify-between text-[11px] font-bold text-sky-400 mb-1">
                        <span className="flex items-center gap-1">
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>شرایط تهاتر:</span>
                        </span>
                        <span className="text-amber-400">{prop.propertyType}</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed line-clamp-2">
                        {prop.barterTerms.targetAssetLabel}
                      </p>
                    </div>
                  )}
                </div>

                {/* Price & Action */}
                <div>
                  {prop.type === "rent" ? (
                    <div className="space-y-1 mb-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">
                          {isBuyerDemand ? "حداکثر ودیعه (رهن):" : "ودیعه (رهن):"}
                        </span>
                        <span className="font-bold text-white text-sm">
                          {formatPersianNumber(prop.deposit)} تومان
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">
                          {isBuyerDemand ? "حداکثر اجاره ماهانه:" : "اجاره ماهانه:"}
                        </span>
                        <span className={`font-extrabold text-sm ${isBuyerDemand ? "text-violet-300" : "text-amber-400"}`}>
                          {prop.rent === 0 ? "رهن کامل" : `${formatPersianNumber(prop.rent)} تومان`}
                        </span>
                      </div>
                    </div>
                  ) : prop.type === "barter" ? (
                    <div className="space-y-1 mb-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">
                          {isBuyerDemand ? "بودجه / ارزش تهاتر:" : "ارزش کارشناسی تهاتر:"}
                        </span>
                        <span className={`font-extrabold text-base ${isBuyerDemand ? "text-violet-300" : "text-sky-400"}`}>
                          {formatPersianNumber(prop.totalPrice || 0)} تومان
                        </span>
                      </div>
                      {prop.barterTerms?.cashDeltaTomans ? (
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>سقف سرک نقدی:</span>
                          <span className="text-amber-300 font-semibold">تا {formatPersianNumber(prop.barterTerms.cashDeltaTomans)} تومان</span>
                        </div>
                      ) : null}
                    </div>
                  ) : prop.type === "partnership" || prop.isPartnership ? (
                    <div className="space-y-1 mb-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">سهم طرفین مشارکت:</span>
                        <span className="font-extrabold text-emerald-400 text-sm">
                          {formatPersianNumber(prop.partnershipTerms?.ownerSharePercent || 60)}٪ مالک / {formatPersianNumber(prop.partnershipTerms?.builderSharePercent || 40)}٪ سازنده
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">بلاعوض پیشنهادی:</span>
                        <span className="font-bold text-amber-400 text-sm">
                          {prop.partnershipTerms?.belaAvazTomans
                            ? `${formatPersianNumber(prop.partnershipTerms.belaAvazTomans)} تومان`
                            : "بدون بلاعوض"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs text-slate-400">
                        {isBuyerDemand ? "بودجه:" : "قیمت کل:"}
                      </span>
                      <span className={`font-extrabold text-base ${isBuyerDemand ? "text-violet-300" : "text-amber-400"}`}>
                        {formatPersianNumber(prop.totalPrice || 0)} تومان
                      </span>
                    </div>
                  )}

                  {/* Map Shortcut (Only if location is set & visible on map, not hidden or buyer request) */}
                  {!isBuyerDemand && prop.locationVisibility !== "hidden" && (
                    <Link
                      href={`/map?propertyId=${prop.id}`}
                      className="flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-amber-400 font-bold text-[11px] border border-amber-500/20 mb-2.5 transition-all hover:border-amber-500/50"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>نمایش این ملک روی نقشه هوشمند</span>
                    </Link>
                  )}

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setContactModalProperty(prop)}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-xs transition-colors border ${
                        isBuyerDemand
                          ? "bg-violet-950/50 hover:bg-violet-900/60 text-violet-100 border-violet-500/30"
                          : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                      }`}
                    >
                      <Phone className={`w-3.5 h-3.5 ${isBuyerDemand ? "text-violet-400" : "text-emerald-400"}`} />
                      <span>{isBuyerDemand ? "تماس با متقاضی" : "تماس مشاور"}</span>
                    </button>
                    <Link
                      href={`/property/${prop.id}`}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all ${
                        isBuyerDemand
                          ? "bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 text-white shadow-violet-500/20"
                          : "bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 shadow-amber-500/20"
                      }`}
                    >
                      <span>مشاهده کامل</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        </div>
        )}

        {/* Google-Style Pagination Bar (after 6 rows / 18 cards) */}
        {totalPages > 1 && (
          <nav
            aria-label="صفحه‌بندی آگهی‌ها"
            className="mt-10 flex flex-col items-center justify-center gap-3"
          >
            <div className="flex items-center flex-wrap justify-center gap-1.5 sm:gap-2 p-2 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg">
              <button
                type="button"
                onClick={() => handlePageChange(safePage - 1)}
                disabled={safePage === 1}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-950 border border-slate-800 text-slate-300 hover:text-white hover:border-amber-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                قبلی
              </button>

              {getGooglePaginationItems().map((item, idx) =>
                item === "ellipsis" ? (
                  <span key={`el-${idx}`} className="px-2 text-slate-500 text-xs select-none">
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handlePageChange(item)}
                    className={`min-w-[36px] h-9 px-2.5 rounded-xl text-xs font-black transition-all ${
                      item === safePage
                        ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30 ring-2 ring-amber-300/60"
                        : "bg-slate-950/80 text-slate-300 border border-slate-800 hover:border-amber-500/40 hover:text-amber-300"
                    }`}
                  >
                    {item.toLocaleString("fa-IR")}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => handlePageChange(safePage + 1)}
                disabled={safePage === totalPages}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-950 border border-slate-800 text-slate-300 hover:text-white hover:border-amber-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                بعدی
              </button>
            </div>

            <span className="text-[11px] text-slate-400">
              صفحه {safePage.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")} ({filteredProperties.length.toLocaleString("fa-IR")} آگهی)
            </span>
          </nav>
        )}

        {/* ==================== 1. HOW THE ALGORITHM WORKS (PHOTO + INFOGRAPHIC + FULL GUIDE) ==================== */}
        <AlgorithmShowcaseSection
          heroImageSrc={heroArtwork.src}
          heroImageAlt={heroArtwork.alt}
        />

        {/* ==================== 2. WEBSITE SMART ATLAS & MAP SHOWCASE ==================== */}
        <section
          id="atlas"
          className="mt-12 rounded-[2rem] bg-gradient-to-br from-slate-900 via-slate-950 to-slate-950 border border-amber-500/30 overflow-hidden shadow-2xl relative"
        >
          <div className="absolute inset-0 pointer-events-none">
            <Image
              key={heroArtwork.src}
              src={heroArtwork.src}
              alt={`اطلس نقشه هوشمند املاک ${activeCity}`}
              fill
              className="object-cover opacity-20"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-slate-950 via-slate-950/85 to-slate-950/60" />
          </div>

          <div className="relative z-10 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-black">
                <Compass className="w-4 h-4 text-amber-400" />
                <span>اطلس نقشه هوشمند وب‌سایت «یه خونه»</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                کاوش زنده و پلاک‌به‌پلاک املاک {activeCity} روی نقشه هوشمند
              </h2>

              <p className="text-slate-300 text-sm leading-relaxed">
                با اطلس جغرافیایی «یه خونه»، پیش از هر تماس یا بازدید حضوری، موقعیت دقیق فایل‌های خرید و فروش، رهن و اجاره، معاوضه تهاتری و مشارکت در ساخت را روی نقشه تعاملی {activeCity} مشاهده کنید، محله‌ها را مقایسه نمایید و تنها املاک منطبق با معیار خود را انتخاب کنید.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                  <div className="text-sm font-black text-amber-400">۲۲ منطقه</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">پوشش کامل تهران</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                  <div className="text-sm font-black text-emerald-400">پلاک‌به‌پلاک</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">مختصات دقیق محله</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                  <div className="text-sm font-black text-sky-400">فیلتر زنده</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">فروش، رهن، تهاتر، مشارکت</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-center">
                  <div className="text-sm font-black text-indigo-300">دید هوایی</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">لایه‌های نقشه هوشمند</div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  href="/map"
                  className="px-6 py-3.5 rounded-2xl bg-gradient-to-l from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/25 transition-all hover:scale-[1.02] flex items-center gap-2 group"
                >
                  <Compass className="w-4 h-4 group-hover:rotate-90 transition-transform duration-500" />
                  <span>ورود به اطلس نقشه هوشمند تهران</span>
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Interactive Preview Card of the Atlas */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-slate-950/90 border border-slate-800 p-4 sm:p-5 space-y-3 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-black text-white">نمای زنده لایه‌های اطلس</span>
                  </div>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                    به‌روزرسانی لحظه‌ای
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900/90 border border-amber-500/25">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">محدوده شمال و شمال‌غرب تهران</div>
                      <div className="text-[11px] text-amber-300/90">نیاوران، فرمانیه، زعفرانیه، سعادت‌آباد، شهرک غرب</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900/90 border border-sky-500/25">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                      <ArrowRightLeft className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">فایل‌های آماده تهاتر و معاوضه</div>
                      <div className="text-[11px] text-sky-300/90">تطبیق مستقیم ملک با ملک روی نقشه</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900/90 border border-emerald-500/25">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">کلنگی‌ها و فرصت‌های مشارکت در ساخت</div>
                      <div className="text-[11px] text-emerald-300/90">نمایش بر ملک، عرض گذر و سهم مالک/سازنده</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 3. CLOSING PLATFORM OVERVIEW (MOVED TO BOTTOM AFTER ATLAS) ==================== */}
        <section className="mt-12 p-6 sm:p-10 rounded-3xl bg-gradient-to-l from-indigo-950/50 via-slate-900/90 to-slate-950 border border-slate-800 relative overflow-hidden shadow-xl">
          <div className="absolute top-0 left-0 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold">
              <Building className="w-4 h-4" />
              <span>زیرساخت اختصاصی دفاتر و آژانس‌های املاک تهران</span>
            </div>

            <h3 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white">
              مدیریت حرفه‌ای فایلینگ، نقشه هوشمند تهران و اتاق نشست آنلاین
            </h3>

            <p className="text-slate-300 text-sm leading-relaxed max-w-4xl">
              سامانه «یه خونه» بستر یکپارچه و مدرنی را برای دفاتر معاملات ملکی فراهم ساخته است. انتشار نامحدود فایل‌ها، نمایش موقعیت دقیق ملک بر روی نقشه هوشمند تهران، الگوریتم توزیع عادلانه نتایج، و امکان برگزاری نشست‌های ۴ نفره مجازی قرارداد میان متقاضی مسکن، مالک، مشاور و سرپرست آژانس بدون نیاز به تردد شهری.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200">انتشار نامحدود فایل‌های ملکی</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200">نمایش دقیق روی نقشه هوشمند</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200">الگوریتم توزیع عادلانه نتایج</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-xs font-bold text-slate-200">اتاق نشست آنلاین ۴ نفره قرارداد</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ==================== FOOTER ==================== */}
      <footer className="border-t border-slate-900 bg-slate-950 px-4 lg:px-8 py-10 mt-16 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-amber-500/30">
              <Image src="/logo.jpg" alt="لوگو" fill className="object-cover" />
            </div>
            <div>
              <span className="font-bold text-white text-sm">یه خونه (YeKhoone)</span>
              <p className="text-[11px] text-slate-500">سامانه معاملات مسکن و نقشه هوشمند تهران</p>
            </div>
          </div>

          <div className="flex items-center gap-6 text-slate-400">
            <Link href="/" className="hover:text-white">صفحه اصلی</Link>
            <Link href="/map" className="hover:text-white">اطلس نقشه</Link>
            <Link href="/#algorithm" className="hover:text-white">الگوریتم عادلانه</Link>
            <span>شرایط و قوانین</span>
            <span>پشتیبانی</span>
          </div>

          <div className="text-slate-500">
            © ۱۴۰۵ کلیه حقوق برای پلتفرم «یه خونه» (yekhoone.ir) محفوظ است.
          </div>
        </div>
      </footer>

      {/* ==================== MODAL 1: RAHN & EJAREH CALCULATOR ==================== */}
      {calculatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full relative shadow-2xl animate-in fade-in zoom-in-95">
            <button
              onClick={() => setCalculatorOpen(false)}
              className="absolute top-5 left-5 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">محاسبه‌گر هوشمند تبدیل رهن و اجاره</h3>
                <p className="text-xs text-slate-400">بر مبنای فرمول عرف بازار مسکن ایران (۳ درصد)</p>
              </div>
            </div>

            <div className="space-y-6">
              {/* Deposit Input + Slider (supports Million & Billion Tomans) */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center gap-2 text-xs">
                  <span className="text-slate-400">ودیعه نقدی (رهن فعلی):</span>
                  <span className="font-bold text-white text-sm">
                    {formatMillionsToPersian(calcDeposit)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step={calcDepositUnit === "billion" ? "0.1" : "10"}
                    dir="ltr"
                    value={
                      calcDepositUnit === "billion"
                        ? Number((calcDeposit / 1000).toFixed(3))
                        : calcDeposit
                    }
                    onChange={(e) => {
                      const raw = parseFloat(e.target.value);
                      if (isNaN(raw) || raw < 0) {
                        setCalcDeposit(0);
                        return;
                      }
                      setCalcDeposit(
                        calcDepositUnit === "billion" ? Math.round(raw * 1000) : raw
                      );
                    }}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700/80 focus:border-amber-500 text-sm font-bold text-white outline-none text-left font-mono"
                    placeholder={calcDepositUnit === "billion" ? "مثلاً 2.5" : "مثلاً 500"}
                  />
                  <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCalcDepositUnit("million")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        calcDepositUnit === "million"
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      میلیون
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcDepositUnit("billion")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        calcDepositUnit === "billion"
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      میلیارد
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min="0"
                  max="30000"
                  step="50"
                  value={Math.min(calcDeposit, 30000)}
                  onChange={(e) => setCalcDeposit(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>۰ تومان</span>
                  <span>۱۵ میلیارد</span>
                  <span>۳۰ میلیارد تومان+</span>
                </div>
              </div>

              {/* Rent Input + Slider (supports Million & Billion Tomans) */}
              <div className="space-y-2.5">
                <div className="flex justify-between items-center gap-2 text-xs">
                  <span className="text-slate-400">اجاره ماهانه فعلی:</span>
                  <span className="font-bold text-amber-400 text-sm">
                    {calcRent <= 0 ? "۰ تومان (رهن کامل)" : formatMillionsToPersian(calcRent)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step={calcRentUnit === "billion" ? "0.1" : "1"}
                    dir="ltr"
                    value={
                      calcRentUnit === "billion"
                        ? Number((calcRent / 1000).toFixed(3))
                        : calcRent
                    }
                    onChange={(e) => {
                      const raw = parseFloat(e.target.value);
                      if (isNaN(raw) || raw < 0) {
                        setCalcRent(0);
                        return;
                      }
                      setCalcRent(
                        calcRentUnit === "billion" ? Math.round(raw * 1000) : raw
                      );
                    }}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700/80 focus:border-amber-500 text-sm font-bold text-amber-400 outline-none text-left font-mono"
                    placeholder={calcRentUnit === "billion" ? "مثلاً 1.2" : "مثلاً 15"}
                  />
                  <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCalcRentUnit("million")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        calcRentUnit === "million"
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      میلیون
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcRentUnit("billion")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        calcRentUnit === "billion"
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      میلیارد
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min="0"
                  max="1000"
                  step="1"
                  value={Math.min(calcRent, 1000)}
                  onChange={(e) => setCalcRent(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>۰ تومان</span>
                  <span>۵۰۰ میلیون</span>
                  <span>۱ میلیارد تومان+</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-right">
                  <span className="text-xs text-amber-400 font-semibold block mb-1">معادل رهن کامل:</span>
                  <span className="text-base sm:text-lg font-extrabold text-white leading-snug block">
                    {formatMillionsToPersian(fullRahnEquivalent)}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-right">
                  <span className="text-xs text-slate-300 font-semibold block mb-1">معادل اجاره (با ۱۰۰م ودیعه):</span>
                  <span className="text-base sm:text-lg font-extrabold text-amber-400 leading-snug block">
                    {formatMillionsToPersian(fullRentEquivalent)}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setCalculatorOpen(false)}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                بستن و ادامه جستجو
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: AUTH-GATED CONTACT & CHAT MODAL ==================== */}
      {contactModalProperty && (() => {
        const isAuthenticated = Boolean(baseUser && currentRole !== "guest");
        const isDemand =
          contactModalProperty.agentRole === "متقاضی" ||
          contactModalProperty.agencyName === "درخواست متقاضی";
        const pref = normalizeContactPreference(contactModalProperty.contactPreference);
        const phoneEnabled = isPhoneAllowedByPreference(pref);
        const chatEnabled = isChatAllowedByPreference(pref);
        const callHoursLabel = formatAllowedHoursLabel(
          contactModalProperty.callHoursAllDay,
          contactModalProperty.callStartHour,
          contactModalProperty.callEndHour
        );
        const chatHoursLabel = formatAllowedHoursLabel(
          contactModalProperty.chatHoursAllDay,
          contactModalProperty.chatStartHour,
          contactModalProperty.chatEndHour
        );
        const isOwnPost = Boolean(
          baseUser?.id && contactModalProperty.userId && baseUser.id === contactModalProperty.userId
        );
        const callAllowedNow =
          isOwnPost ||
          isWithinAllowedHours(
            contactModalProperty.callHoursAllDay,
            contactModalProperty.callStartHour,
            contactModalProperty.callEndHour
          );
        const chatAllowedNow =
          isOwnPost ||
          isWithinAllowedHours(
            contactModalProperty.chatHoursAllDay,
            contactModalProperty.chatStartHour,
            contactModalProperty.chatEndHour
          );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="fixed inset-0" onClick={() => setContactModalProperty(null)} />
            <div className="relative z-10 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl animate-in fade-in zoom-in-95 text-center space-y-4">
              <button
                type="button"
                onClick={() => setContactModalProperty(null)}
                className="absolute top-5 left-5 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 mx-auto flex items-center justify-center text-emerald-400">
                {isAuthenticated ? <Phone className="w-7 h-7" /> : <Lock className="w-7 h-7 text-amber-400" />}
              </div>

              <div>
                <h3 className="text-lg font-black text-white">
                  {isDemand ? "راه‌های ارتباط با متقاضی" : "راه‌های ارتباط با آگهی‌دهنده"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {contactModalProperty.agentName} • {contactModalProperty.agencyName}
                </p>
              </div>

              {/* Property & Schedule Info Box */}
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 text-right space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">آگهی:</span>
                  <span className="font-bold text-amber-400 truncate">{contactModalProperty.title}</span>
                </div>

                {phoneEnabled && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      <span>ساعات تماس تلفنی:</span>
                    </span>
                    <span className="font-bold text-slate-200">{callHoursLabel}</span>
                  </div>
                )}

                {chatEnabled && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                      <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                      <span>ساعات چت آنلاین:</span>
                    </span>
                    <span className="font-bold text-slate-200">{chatHoursLabel}</span>
                  </div>
                )}

                {!phoneEnabled && (
                  <p className="text-[11px] text-sky-300 pt-2 border-t border-slate-800/80">
                    آگهی‌دهنده ارتباط از طریق چت آنلاین را انتخاب کرده و شماره تماس را مخفی گذاشته است.
                  </p>
                )}
              </div>

              {!isAuthenticated ? (
                /* Guest Auth Gate */
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3 text-center">
                  <p className="text-xs text-amber-200 leading-relaxed font-semibold">
                    برای مشاهده شماره تماس یا شروع چت آنلاین با آگهی‌دهنده، باید ابتدا عضو سایت شده و وارد حساب کاربری خود شوید.
                  </p>
                  <Link
                    href={`/auth?next=${encodeURIComponent(`/property/${contactModalProperty.id}`)}`}
                    className="block w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
                  >
                    ورود یا ثبت‌نام برای تماس و چت
                  </Link>
                </div>
              ) : (
                /* Authenticated User Contact Actions */
                <div className="space-y-2.5">
                  {phoneEnabled && (
                    callAllowedNow && contactModalProperty.agentPhone ? (
                      <div className="space-y-2">
                        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                          <span className="text-xs text-emerald-300 font-bold">شماره مستقیم:</span>
                          <span className="font-black text-base text-emerald-400 tracking-wider" dir="ltr">
                            {contactModalProperty.agentPhone}
                          </span>
                        </div>
                        <a
                          href={`tel:${contactModalProperty.agentPhone}`}
                          className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/20 transition-all"
                        >
                          <Phone className="w-4 h-4" />
                          <span>برقراری تماس مستقیم</span>
                        </a>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-right space-y-1">
                        <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>خارج از ساعت پاسخگویی تلفنی</span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          شماره تماس آگهی‌دهنده فقط <strong>{callHoursLabel}</strong> نمایش داده می‌شود.
                        </p>
                      </div>
                    )
                  )}

                  {chatEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = contactModalProperty;
                        setContactModalProperty(null);
                        setChatModalProperty(target);
                      }}
                      className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 font-black text-sm transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>
                        {chatAllowedNow ? "شروع چت آنلاین با آگهی‌دهنده" : "ارسال پیام در چت (پاسخ پس از آنلاین شدن)"}
                      </span>
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setContactModalProperty(null)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
              >
                بستن
              </button>
            </div>
          </div>
        );
      })()}

      {/* ==================== MODAL 4: LIVE PROPERTY CHAT ==================== */}
      {chatModalProperty && (
        <PropertyChatModal
          isOpen={Boolean(chatModalProperty)}
          onClose={() => setChatModalProperty(null)}
          propertyId={chatModalProperty.id}
          propertyTitle={chatModalProperty.title}
          propertyDistrict={chatModalProperty.district}
          ownerName={chatModalProperty.agentName}
          chatHoursAllDay={chatModalProperty.chatHoursAllDay}
          chatStartHour={chatModalProperty.chatStartHour}
          chatEndHour={chatModalProperty.chatEndHour}
        />
      )}

      {/* ==================== SAVE SEARCH MODAL ==================== */}
      {saveSearchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="fixed inset-0" onClick={() => !saveSearchLoading && setSaveSearchModalOpen(false)} />
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl z-10 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">ذخیره این جستجو</h3>
                  <p className="text-[11px] text-slate-400">ذخیره فیلترها برای دسترسی سریع در پروفایل</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveSearchModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveSearchSuccess ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-white">جستجوی شما با موفقیت ذخیره شد!</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  می‌توانید در هر زمان از طریق میز کار کاربری خود این فیلترها را دوباره مشاهده یا اجرا نمایید.
                </p>
                <div className="pt-2 flex items-center gap-2 justify-center">
                  <Link
                    href="/profile"
                    className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-all"
                  >
                    مشاهده در میز کار
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSaveSearchModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs hover:bg-slate-700 transition-all"
                  >
                    بستن
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveSearch} className="space-y-4">
                {saveSearchError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                    {saveSearchError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">عنوان جستجو</label>
                  <input
                    type="text"
                    required
                    value={saveSearchTitle}
                    onChange={(e) => setSaveSearchTitle(e.target.value)}
                    placeholder="مثلاً: خرید آپارتمان در سعادت‌آباد"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500 font-semibold"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                  <span className="block text-[11px] font-bold text-slate-400">معیارهای ذخیره‌شده این جستجو:</span>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
                      نوع معامله: {dealType === "all" ? "همه انواع" : dealType === "rent" ? "رهن و اجاره" : dealType === "barter" ? "تهاتر" : dealType === "partnership" ? "مشارکت" : "فروش"}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
                      محله: {selectedDistrict === "همه" ? "کل تهران" : selectedDistrict}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
                      دسته ملک: {selectedCategory}
                    </span>
                    {searchQuery.trim() && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-amber-300 text-[11px]">
                        متن: «{searchQuery.trim()}»
                      </span>
                    )}
                    {onlyVirtualTour && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-950 border border-indigo-800 text-indigo-300 text-[11px]">
                        تور ۳۶۰° فعال
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setSaveSearchModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-all"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={saveSearchLoading}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all disabled:opacity-50"
                  >
                    <BookmarkCheck className="w-4 h-4" />
                    <span>{saveSearchLoading ? "در حال ذخیره..." : "ذخیره در پروفایل"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <PropertyShareModal
        property={shareModalProperty}
        onClose={() => setShareModalProperty(null)}
      />

      <CityLocationModal
        isOpen={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        onChanged={() => {
          setSelectedDistrict("همه");
          setCurrentPage(1);
        }}
      />

      <GuestCityOnboardingModal
        onCityConfirmed={() => {
          setSelectedDistrict("همه");
          setCurrentPage(1);
        }}
      />

    </div>
  );
}
