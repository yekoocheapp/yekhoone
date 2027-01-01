"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import AlgorithmShowcaseSection from "@/components/AlgorithmShowcaseSection";
import HomeEcosystemShowcase from "@/components/HomeEcosystemShowcase";
import NotificationBell from "@/components/NotificationBell";
import PropertyChatModal from "@/components/PropertyChatModal";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import ReportViolationModal from "@/components/ReportViolationModal";
import CityLocationModal from "@/components/CityLocationModal";
import GuestCityOnboardingModal from "@/components/GuestCityOnboardingModal";
import HeroCalligraphyTitle from "@/components/HeroCalligraphyTitle";
import GlobalAnnouncementBar from "@/components/cms/GlobalAnnouncementBar";
import HomeSeoHub from "@/components/seo/HomeSeoHub";
import { buildPropertyUrl } from "@/lib/seo/seoConfig";
import NeighborhoodFilterPicker from "@/components/NeighborhoodFilterPicker";
import SavedFiltersControl from "@/components/SavedFiltersControl";
import PropertyFilterStudioModal from "@/components/PropertyFilterStudioModal";
import ActiveFilterChipsBar from "@/components/ActiveFilterChipsBar";
import {
  EMPTY_UNIVERSAL_FILTER,
  UNIVERSAL_SORT_OPTIONS,
  compactUniversalFilter,
  countActiveUniversalFilters,
  sortUniversalProperties,
  type UniversalPropertyFilter,
} from "@yekhoone/shared";
import { getProvinceHeroImage } from "@/data/iranLocations";
import {
  type SavedFilterCriteria,
  type SavedFilterDealType,
  type SavedFilterRecord,
  type SavedFilterSortBy,
  filterPropertiesByCriteria,
  getDealTypeLabel,
  getLocationHeadingLabel,
  hasActiveFilterCriteria,
  parseCriteriaFromUrlParams,
  toPersianDigits
} from "@/lib/savedFilters";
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
  formatMillionsToPersian,
  getEffectivePricePerMeter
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
  Bookmark,
  Share2,
  MessageSquare,
  Clock,
  Lock,
  Smartphone,
  Bot,
  Link2,
  Mail,
  Ruler,
  SlidersHorizontal,
  MoreVertical,
  Flag,
  LogOut
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import { useModules } from "@/context/ModulesContext";
import { useCmsConfig } from "@/context/CmsConfigContext";
import {
  interpolateCityTemplate,
  type FooterLinkAccent,
  type HeaderNavAccent,
  type HeaderNavIcon,
  type HeaderNavVisibility
} from "@/lib/cms/siteConfigSchema";

function renderHeaderNavIcon(icon: HeaderNavIcon, accent: HeaderNavAccent) {
  const colorClass =
    accent === "emerald"
      ? "text-emerald-400"
      : accent === "sky"
      ? "text-sky-400"
      : accent === "amber"
      ? "text-amber-400"
      : accent === "violet"
      ? "text-violet-400"
      : "text-slate-300";
  const cls = `w-3.5 h-3.5 shrink-0 ${colorClass}`;
  switch (icon) {
    case "smartphone":
      return <Smartphone className={cls} />;
    case "bot":
      return <Bot className={cls} />;
    case "map":
      return <Compass className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    case "building":
      return <Building2 className={cls} />;
    case "shield":
      return <ShieldCheck className={cls} />;
    default:
      return <Link2 className={cls} />;
  }
}

function getHeaderNavVisibilityClass(vis: HeaderNavVisibility): string {
  if (vis === "all") return "inline-flex";
  if (vis === "desktop_lg") return "hidden lg:inline-flex";
  return "hidden md:inline-flex";
}

function getHeaderNavHoverBorder(accent: HeaderNavAccent): string {
  switch (accent) {
    case "emerald":
      return "hover:border-emerald-400/50";
    case "sky":
      return "hover:border-sky-400/50";
    case "amber":
      return "hover:border-amber-400/50";
    case "violet":
      return "hover:border-violet-400/50";
    default:
      return "hover:border-white/30";
  }
}

function getFooterLinkClass(accent: FooterLinkAccent): string {
  switch (accent) {
    case "emerald":
      return "hover:text-emerald-300";
    case "sky":
      return "hover:text-sky-300";
    case "amber":
      return "hover:text-amber-300";
    default:
      return "hover:text-white";
  }
}

export default function HomePageClient({
  initialProperties: ssrInitialProperties = [],
  initialProvince = "تهران",
  initialCity = "تهران",
}: {
  initialProperties?: Property[];
  initialProvince?: string;
  initialCity?: string;
} = {}) {
  const { config: cmsConfig } = useCmsConfig();
  const { confirm } = useDialog();
  const { isModuleEnabled, canWriteModule } = useModules();
  const flags = cmsConfig.featureFlags;
  const favoritesEnabled = isModuleEnabled("favorites");
  const reportsEnabled = isModuleEnabled("reportsAndModeration");
  const submissionWritable = canWriteModule("propertySubmission");
  const savedSearchesEnabled = isModuleEnabled("savedSearches");
  const {
    currentRole,
    baseUser,
    activeProvince,
    activeCity,
    updateActiveLocation,
    buyerProfile,
    sellerProfile,
    agentProfile,
    agencyProfile,
    isFavorite,
    toggleFavorite,
    logout
  } = useUser();
  const [properties, setProperties] = useState<Property[]>(ssrInitialProperties);
  const locationKey = `${activeProvince || ""}:${activeCity || ""}`;
  const [loadedLocationKey, setLoadedLocationKey] = useState<string>(
    ssrInitialProperties.length > 0 ? `${initialProvince}:${initialCity}` : ""
  );
  const loadingProperties = loadedLocationKey !== locationKey;
  const [cityModalOpen, setCityModalOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Sync with live Backend API scoped strictly to activeProvince & activeCity
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (activeProvince) params.set("province", activeProvince);
    if (activeCity) params.set("city", activeCity);
    const reqLocationKey = `${activeProvince || ""}:${activeCity || ""}`;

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
        if (active) setLoadedLocationKey(reqLocationKey);
      });

    return () => {
      active = false;
    };
  }, [activeProvince, activeCity]);

  const [dealType, setDealType] = useState<SavedFilterDealType>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("همه");
  const [selectedDistricts, setSelectedDistricts] = useState<string[]>([]);
  const [selectedMunicipalDistrict, setSelectedMunicipalDistrict] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [onlyVirtualTour, setOnlyVirtualTour] = useState<boolean>(false);
  const [advancedFilters, setAdvancedFilters] = useState<UniversalPropertyFilter>(EMPTY_UNIVERSAL_FILTER);
  const [filterStudioOpen, setFilterStudioOpen] = useState<boolean>(false);
  const [platformStats, setPlatformStats] = useState<{
    activeProperties: number | null;
    totalUsers: number | null;
    totalNeshasst: number | null;
  }>({
    activeProperties: null,
    totalUsers: null,
    totalNeshasst: null
  });
  const [sortBy, setSortBy] = useState<SavedFilterSortBy>("algorithmic");
  const [nowMs, setNowMs] = useState<number>(0);
  const advancedFiltersKey = useMemo(
    () => JSON.stringify(compactUniversalFilter(advancedFilters)),
    [advancedFilters]
  );
  const filterResetKey = `${dealType}|${selectedCategory}|${selectedDistricts.join(",")}|${selectedMunicipalDistrict ?? ""}|${searchQuery}|${onlyVirtualTour}|${sortBy}|${advancedFiltersKey}`;
  const [pageState, setPageState] = useState<{ key: string; page: number }>({ key: "", page: 1 });
  const currentPage = pageState.key === filterResetKey ? pageState.page : 1;
  const setCurrentPage = (page: number) => setPageState({ key: filterResetKey, page });
  const ITEMS_PER_PAGE = 18; // 6 rows × 3 columns
  const [calculatorOpen, setCalculatorOpen] = useState<boolean>(false);
  const [contactModalProperty, setContactModalProperty] = useState<Property | null>(null);
  const [chatModalProperty, setChatModalProperty] = useState<Property | null>(null);
  const [shareModalProperty, setShareModalProperty] = useState<ShareableProperty | null>(null);
  const [openCardMenuId, setOpenCardMenuId] = useState<number | null>(null);
  const [reportPreviewProperty, setReportPreviewProperty] = useState<{
    id: number;
    title: string;
    district: string;
  } | null>(null);

  useEffect(() => {
    if (openCardMenuId === null) return;
    const onDocClick = () => setOpenCardMenuId(null);
    window.addEventListener("click", onDocClick);
    return () => window.removeEventListener("click", onDocClick);
  }, [openCardMenuId]);

  // Saved Filters Command Center states
  const [activeSavedFilterId, setActiveSavedFilterId] = useState<string | null>(null);
  const [savedFiltersModalMode, setSavedFiltersModalMode] = useState<"closed" | "save" | "manage">("closed");

  useEffect(() => {
    // Restore filters from URL search params (supports multi-neighborhood, municipal district, city, sort)
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const parsed = parseCriteriaFromUrlParams(params);
      queueMicrotask(() => {
        if (parsed.dealType && parsed.dealType !== "all") {
          setDealType(parsed.dealType);
        }
        if (parsed.propertyType && parsed.propertyType !== "همه") {
          setSelectedCategory(parsed.propertyType);
        }
        if (parsed.districts && parsed.districts.length > 0) {
          setSelectedDistricts(parsed.districts);
          setSelectedMunicipalDistrict(null);
        } else if (parsed.municipalDistrict) {
          setSelectedMunicipalDistrict(parsed.municipalDistrict);
          setSelectedDistricts([]);
        }
        if (parsed.search) {
          setSearchQuery(parsed.search);
        }
        if (parsed.onlyVirtualTour) {
          setOnlyVirtualTour(true);
        }
        if (parsed.sortBy && parsed.sortBy !== "algorithmic") {
          setSortBy(parsed.sortBy);
        }
        const restoredAdv = { ...compactUniversalFilter(parsed) };
        delete restoredAdv.dealType;
        delete restoredAdv.propertyType;
        delete restoredAdv.districts;
        delete restoredAdv.municipalDistrict;
        delete restoredAdv.search;
        delete restoredAdv.onlyVirtualTour;
        delete restoredAdv.sortBy;
        if (Object.keys(restoredAdv).length > 0) {
          setAdvancedFilters(restoredAdv);
        }
        if (
          parsed.province &&
          parsed.city &&
          (parsed.province !== activeProvince || parsed.city !== activeCity)
        ) {
          updateActiveLocation(parsed.province, parsed.city, "deep_link");
        }
      });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentFilterCriteria = useMemo<SavedFilterCriteria>(
    () => ({
      ...compactUniversalFilter(advancedFilters),
      province: activeProvince,
      city: activeCity,
      municipalDistrict: selectedMunicipalDistrict,
      districts: selectedDistricts,
      dealType:
        advancedFilters.dealTypes && advancedFilters.dealTypes.length > 0
          ? "all"
          : dealType,
      propertyType:
        advancedFilters.propertyTypes && advancedFilters.propertyTypes.length > 0
          ? "همه"
          : selectedCategory,
      search: searchQuery,
      onlyVirtualTour: onlyVirtualTour || Boolean(advancedFilters.onlyVirtualTour),
      sortBy,
    }),
    [
      advancedFilters,
      activeProvince,
      activeCity,
      selectedMunicipalDistrict,
      selectedDistricts,
      dealType,
      selectedCategory,
      searchQuery,
      onlyVirtualTour,
      sortBy
    ]
  );

  const studioFilterValue = useMemo<UniversalPropertyFilter>(
    () => ({
      ...advancedFilters,
      dealType:
        advancedFilters.dealTypes && advancedFilters.dealTypes.length > 0
          ? "all"
          : dealType,
      propertyType:
        advancedFilters.propertyTypes && advancedFilters.propertyTypes.length > 0
          ? "همه"
          : selectedCategory,
      onlyVirtualTour: onlyVirtualTour || advancedFilters.onlyVirtualTour || undefined,
      sortBy,
    }),
    [advancedFilters, dealType, selectedCategory, onlyVirtualTour, sortBy]
  );

  const handleStudioFilterChange = useCallback((next: UniversalPropertyFilter) => {
    const cleaned = { ...next };
    if (cleaned.dealTypes && cleaned.dealTypes.length > 0) {
      setDealType("all");
    } else if (cleaned.dealType !== undefined) {
      setDealType(cleaned.dealType);
      delete cleaned.dealType;
    } else {
      setDealType("all");
    }
    if (cleaned.propertyTypes && cleaned.propertyTypes.length > 0) {
      setSelectedCategory("همه");
    } else if (cleaned.propertyType !== undefined) {
      setSelectedCategory(cleaned.propertyType || "همه");
      delete cleaned.propertyType;
    } else {
      setSelectedCategory("همه");
    }
    setOnlyVirtualTour(Boolean(cleaned.onlyVirtualTour));
    delete cleaned.onlyVirtualTour;
    if (cleaned.sortBy) {
      setSortBy(cleaned.sortBy);
      delete cleaned.sortBy;
    }
    setAdvancedFilters(cleaned);
    setCurrentPage(1);
  }, []);

  const advancedFilterCount = useMemo(
    () =>
      countActiveUniversalFilters(studioFilterValue, {
        ignoreDealType: true,
        ignoreLocation: true,
        ignoreSearch: true,
      }),
    [studioFilterValue]
  );

  const hasActiveFilters = useMemo(
    () => hasActiveFilterCriteria(currentFilterCriteria),
    [currentFilterCriteria]
  );

  const handleResetAllFilters = useCallback(() => {
    setDealType("all");
    setSelectedCategory("همه");
    setSelectedDistricts([]);
    setSelectedMunicipalDistrict(null);
    setSearchQuery("");
    setOnlyVirtualTour(false);
    setAdvancedFilters(EMPTY_UNIVERSAL_FILTER);
    setSortBy("algorithmic");
    setActiveSavedFilterId(null);
    setCurrentPage(1);
  }, []);

  const extractExtraFilters = (f: SavedFilterCriteria): UniversalPropertyFilter => {
    const copy = { ...compactUniversalFilter(f) } as Record<string, unknown>;
    delete copy.province;
    delete copy.city;
    delete copy.district;
    delete copy.districts;
    delete copy.municipalDistrict;
    delete copy.dealType;
    delete copy.propertyType;
    delete copy.search;
    delete copy.onlyVirtualTour;
    delete copy.sortBy;
    return copy as UniversalPropertyFilter;
  };

  const handleApplySavedFilter = useCallback(
    (record: SavedFilterRecord) => {
      const f = record.filters;
      if (f.province && f.city && (f.province !== activeProvince || f.city !== activeCity)) {
        updateActiveLocation(f.province, f.city, "guest_explicit");
      }
      setDealType(f.dealType || "all");
      setSelectedCategory(f.propertyType || "همه");
      setSelectedDistricts(f.districts || []);
      setSelectedMunicipalDistrict(
        (f.districts && f.districts.length > 0) ? null : (f.municipalDistrict ?? null)
      );
      setSearchQuery(f.search || "");
      setOnlyVirtualTour(Boolean(f.onlyVirtualTour));
      setAdvancedFilters(extractExtraFilters(f));
      setSortBy(f.sortBy || "algorithmic");
      setActiveSavedFilterId(record.id);
      setCurrentPage(1);
    },
    [activeProvince, activeCity, updateActiveLocation]
  );

  const handleEditCriteriaInModal = useCallback((next: SavedFilterCriteria) => {
    setDealType(next.dealType || "all");
    setSelectedCategory(next.propertyType || "همه");
    setSelectedDistricts(next.districts || []);
    setSelectedMunicipalDistrict(
      (next.districts && next.districts.length > 0) ? null : (next.municipalDistrict ?? null)
    );
    setSearchQuery(next.search || "");
    setOnlyVirtualTour(Boolean(next.onlyVirtualTour));
    setAdvancedFilters(extractExtraFilters(next));
    setSortBy(next.sortBy || "algorithmic");
    setCurrentPage(1);
  }, []);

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

  const categories = ["همه", "آپارتمان", "ویلایی", "زمین", "باغ", "کلنگی"];

  const filteredProperties = useMemo(
    () => filterPropertiesByCriteria(properties, currentFilterCriteria, activeCity),
    [properties, currentFilterCriteria, activeCity]
  );

  // Live clock for production 30-minute Fair Merit-Rotation refresh
  useEffect(() => {
    const initTimer = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, []);

  const secondsUntilNextRotation =
    nowMs === 0
      ? Math.ceil(ALGORITHMIC_BUMP_INTERVAL_MS / 1000)
      : Math.max(
          1,
          Math.ceil((ALGORITHMIC_BUMP_INTERVAL_MS - (nowMs % ALGORITHMIC_BUMP_INTERVAL_MS)) / 1000)
        );

  const sortedProperties =
    sortBy === "algorithmic"
      ? applyRoundRobinRanking(filteredProperties, nowMs, properties)
      : sortUniversalProperties(filteredProperties, sortBy);

  const totalPages = Math.max(1, Math.ceil(sortedProperties.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProperties = sortedProperties.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const handlePageChange = (page: number) => {
    const next = Math.max(1, Math.min(totalPages, page));
    setPageState({ key: filterResetKey, page: next });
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

  const baseHeroArtwork = getProvinceHeroImage(activeProvince);
  const normalizedProvKey = activeProvince === "فارس" ? "پارس" : activeProvince;
  const provinceOverride =
    cmsConfig.hero.provinceArtworkOverrides[activeProvince] ||
    cmsConfig.hero.provinceArtworkOverrides[normalizedProvKey];
  const heroArtwork = provinceOverride
    ? {
        ...baseHeroArtwork,
        src: provinceOverride.src,
        alt: provinceOverride.alt || baseHeroArtwork.alt,
        landmark: provinceOverride.landmark || baseHeroArtwork.landmark
      }
    : baseHeroArtwork;

  const visibleHeaderNavItems = cmsConfig.header.navItems.filter((item) => {
    if (!item.enabled) return false;
    if (!flags.enableAppDownloadPromo && item.href === "/app") return false;
    if (!flags.enableMessengerBots && item.href.includes("#messenger-bots")) return false;
    return true;
  });

  const visibleFooterLinks = cmsConfig.footer.links.filter((item) => {
    if (!item.enabled) return false;
    if (!flags.enableAppDownloadPromo && (item.href === "/app" || item.href.includes("#mobile-apps"))) {
      return false;
    }
    if (!flags.enableMessengerBots && item.href.includes("#messenger-bots")) return false;
    if (!flags.enableMapAtlas && item.href === "/map") return false;
    return true;
  });

  const socialEntries = (
    [
      { key: "telegram", label: "تلگرام", url: cmsConfig.footer.socialLinks.telegram },
      { key: "instagram", label: "اینستاگرام", url: cmsConfig.footer.socialLinks.instagram },
      { key: "eitaa", label: "ایتا", url: cmsConfig.footer.socialLinks.eitaa },
      { key: "bale", label: "بله", url: cmsConfig.footer.socialLinks.bale },
      { key: "whatsapp", label: "واتساپ", url: cmsConfig.footer.socialLinks.whatsapp }
    ] as const
  ).filter((s) => Boolean(s.url && s.url.trim()));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* ==================== HEADER (FLOATING GLASS OVER HERO SKY) ==================== */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          isScrolled
            ? "bg-slate-950/82 backdrop-blur-xl border-b border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.55)]"
            : "bg-gradient-to-b from-slate-950/70 via-slate-950/25 to-transparent border-b border-white/[0.06] backdrop-blur-[2px]"
        }`}
      >
        <GlobalAnnouncementBar />
        <div className="max-w-7xl mx-auto px-2.5 sm:px-4 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Right Side (RTL Start): Unified Logo + Brand Lockup */}
          <Link href="/" className="group flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0" title={`صفحه اصلی ${cmsConfig.header.brandName}`}>
            <div className="relative w-8 h-8 sm:w-11 sm:h-11 rounded-xl overflow-hidden ring-1 ring-amber-400/40 group-hover:ring-amber-300/80 shadow-lg shadow-amber-500/15 group-hover:scale-105 transition-all shrink-0">
              <Image
                src={cmsConfig.header.logoUrl || "/logo.jpg"}
                alt={`لوگو ${cmsConfig.header.brandName}`}
                fill
                sizes="(max-width: 640px) 32px, 44px"
                className="object-cover"
                priority
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-base sm:text-xl font-black tracking-tight bg-gradient-to-l from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent leading-none whitespace-nowrap">
                {cmsConfig.header.brandName}
              </span>
              <span className="hidden sm:block text-[11px] text-slate-200/85 font-medium mt-1 leading-none truncate group-hover:text-white transition-colors">
                {cmsConfig.header.brandTagline}
              </span>
            </div>
          </Link>

          {/* Left Side (RTL End): Uniform Height-Matched Glass Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
            {/* CMS Dynamic Header Navigation Pills */}
            {visibleHeaderNavItems.map((navItem) => {
              const isExternal = /^https?:\/\//i.test(navItem.href) || navItem.openInNewTab;
              const pillClasses = `${getHeaderNavVisibilityClass(navItem.visibility)} h-10 items-center gap-1.5 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] backdrop-blur-md border border-white/15 ${getHeaderNavHoverBorder(navItem.accent)} text-xs text-slate-100 font-semibold transition-all shadow-sm whitespace-nowrap`;
              if (isExternal) {
                return (
                  <a
                    key={navItem.id}
                    href={navItem.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={navItem.title || navItem.label}
                    className={pillClasses}
                  >
                    {renderHeaderNavIcon(navItem.icon, navItem.accent)}
                    <span>{navItem.label}</span>
                  </a>
                );
              }
              return (
                <Link
                  key={navItem.id}
                  href={navItem.href}
                  title={navItem.title || navItem.label}
                  className={pillClasses}
                >
                  {renderHeaderNavIcon(navItem.icon, navItem.accent)}
                  <span>{navItem.label}</span>
                </Link>
              );
            })}

            {/* Active City Selector Pill (Nationwide 31 Provinces) */}
            <button
              type="button"
              onClick={() => setCityModalOpen(true)}
              title={`شهر فعال: ${activeProvince}، ${activeCity} (برای تغییر کلیک کنید)`}
              className="h-9 sm:h-10 inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] backdrop-blur-md border border-white/15 hover:border-amber-400/50 text-[11px] sm:text-xs text-slate-100 font-semibold transition-all shadow-sm cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="max-w-[58px] sm:max-w-[115px] truncate">{activeCity}</span>
            </button>

            {/* Sign in / Profile Pill */}
            {currentRole === "guest" ? (
              <Link
                href="/auth"
                className="h-9 sm:h-10 inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] backdrop-blur-md border border-white/15 hover:border-white/30 text-[11px] sm:text-xs text-slate-100 hover:text-white transition-all shadow-sm group whitespace-nowrap"
                title="ورود و ثبت‌نام در سامانه"
              >
                <User className="w-3.5 h-3.5 text-amber-300 group-hover:scale-110 transition-transform shrink-0" />
                <span className="font-semibold sm:hidden">ورود</span>
                <span className="font-semibold hidden sm:inline">ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <Link
                  href="/profile"
                  className="h-9 sm:h-10 inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] backdrop-blur-md border border-emerald-400/35 text-[11px] sm:text-xs text-slate-100 hover:text-white transition-all shadow-sm group"
                  title="مشاهده پروفایل کاربری"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="font-bold max-w-[56px] sm:max-w-[115px] truncate text-white">
                    {baseUser?.fullName || "کاربر گرامی"}
                  </span>
                  <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 text-amber-400 font-bold shrink-0">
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
                <NotificationBell align="left" />
                {isModuleEnabled("neshasst") && (
                  <Link
                    href="/neshasst"
                    className="h-9 sm:h-10 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 backdrop-blur-md border border-amber-400/40 text-[11px] sm:text-xs font-bold text-amber-200 transition-all shadow-sm whitespace-nowrap"
                    title="ورود به اتاق نشست آنلاین قرارداد"
                  >
                    <Video className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="hidden md:inline">اتاق نشست</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: "خروج از حساب کاربری",
                      message: "آیا مایل به خروج از حساب کاربری خود هستید؟",
                      confirmLabel: "بله، خروج از حساب",
                      cancelLabel: "انصراف",
                      tone: "danger",
                    });
                    if (!ok) return;
                    await logout();
                  }}
                  title="خروج از حساب کاربری"
                  aria-label="خروج از حساب کاربری"
                  className="h-9 sm:h-10 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 backdrop-blur-md border border-rose-500/30 hover:border-rose-400/50 text-[11px] sm:text-xs font-bold text-rose-300 hover:text-rose-200 transition-all shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">خروج</span>
                </button>
              </div>
            )}

            {/* Primary CTA: Register Property / Buyer Request */}
            {submissionWritable && (
              <Link
                href="/submit-property"
                className={`h-9 sm:h-10 inline-flex items-center gap-1 sm:gap-2 px-2.5 sm:px-4 rounded-xl font-black text-[11px] sm:text-sm shadow-lg transition-all hover:scale-[1.02] whitespace-nowrap ${
                  currentRole === "buyer"
                    ? "bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white shadow-violet-500/25 border border-violet-300/30"
                    : "bg-gradient-to-l from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-amber-500/25"
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  {currentRole === "buyer"
                    ? cmsConfig.header.primaryCtaLabelBuyer
                    : cmsConfig.header.primaryCtaLabelDefault}
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ==================== HERO SECTION (CINEMATIC FULL-BLEED + FLOATING GLASS SEARCH DOCK) ==================== */}
      <section className="relative bg-slate-950 border-b border-slate-800/60">
        {/* Part A: Full-Bleed Cinematic Province Artwork Showcase */}
        <div className="relative min-h-[480px] sm:min-h-[550px] lg:min-h-[610px] flex flex-col justify-between overflow-hidden">
          {/* Dynamic Province Night Hero Background Artwork */}
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
            <Image
              key={heroArtwork.src}
              src={heroArtwork.src}
              alt={heroArtwork.alt}
              fill
              sizes="100vw"
              className="object-cover object-center opacity-100 transition-opacity duration-500"
              priority
            />
            {/* Targeted edge-only fades preserving the entire central landmark artwork */}
            <div className="absolute inset-x-0 top-0 h-[46%] bg-gradient-to-b from-slate-950/75 via-slate-950/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 lg:px-8 pt-24 sm:pt-28 lg:pt-32 pb-28 sm:pb-36 lg:pb-44">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 sm:gap-5">
              {/* Right side: Compact headline & subtitle in upper starry sky */}
              <div className="flex flex-col justify-center">
                {cmsConfig.hero.badgeTemplate && (
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/55 backdrop-blur-md border border-amber-500/35 text-amber-300 text-xs font-semibold mb-3 w-fit shadow-lg">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {interpolateCityTemplate(
                        cmsConfig.hero.badgeTemplate,
                        activeCity,
                        activeProvince
                      )}
                    </span>
                  </div>
                )}

                <HeroCalligraphyTitle
                  line1={cmsConfig.hero.headlineLine1}
                  line2={cmsConfig.hero.headlineLine2}
                />

                {cmsConfig.hero.subtitleTemplate && (
                  <p className="font-sans text-amber-100/95 text-xs sm:text-sm leading-relaxed font-medium max-w-xl px-4 py-2.5 rounded-2xl bg-slate-950/72 backdrop-blur-md border border-amber-400/20 border-r-2 border-r-amber-400/80 shadow-[0_12px_36px_rgba(0,0,0,0.75)] yk-hero-glide-delay">
                    {interpolateCityTemplate(
                      cmsConfig.hero.subtitleTemplate,
                      activeCity,
                      activeProvince
                    )}
                  </p>
                )}
              </div>

              {/* Left side: Compact Glass Map CTA + Subtle Landmark Credit */}
              <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
                {cmsConfig.hero.showMapCta && flags.enableMapAtlas && (
                  <Link
                    href={cmsConfig.hero.mapCtaHref || "/map"}
                    className="group inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-950/55 hover:bg-slate-950/75 backdrop-blur-xl border border-amber-400/40 hover:border-amber-400/70 shadow-2xl shadow-black/50 transition-all hover:scale-[1.02]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/30 shrink-0">
                      <Compass className="w-5 h-5 group-hover:rotate-90 transition-transform duration-500" />
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-white">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span>
                          {interpolateCityTemplate(
                            cmsConfig.hero.mapCtaTitleTemplate,
                            activeCity,
                            activeProvince
                          )}
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-200/90 font-medium">
                        {cmsConfig.hero.mapCtaSubtitle}
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-amber-300 opacity-80 group-hover:opacity-100 shrink-0" />
                  </Link>
                )}

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/45 backdrop-blur-md border border-white/10 text-[11px] text-slate-200/90 max-w-xs">
                  <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">{activeProvince} • {heroArtwork.landmark}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Part B: Floating Horizontal Translucent Glass Search Dock + Stats Strip Below */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 lg:px-8 -mt-20 sm:-mt-24 pb-6">
          <div className="bg-slate-900/70 backdrop-blur-2xl border border-white/15 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85)] ring-1 ring-amber-500/15">
            {/* Row 1: Deal Tabs + Quick Tool Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-white/10 text-xs font-semibold">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setDealType("all")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    dealType === "all"
                      ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  همه فایل‌ها
                </button>
                <button
                  onClick={() => setDealType("sale")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    dealType === "sale"
                      ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  خرید و فروش
                </button>
                <button
                  onClick={() => setDealType("rent")}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    dealType === "rent"
                      ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                  }`}
                >
                  رهن و اجاره
                </button>
                {flags.enableBarter && (
                  <button
                    onClick={() => setDealType("barter")}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                      dealType === "barter"
                        ? "bg-sky-500 text-slate-950 font-extrabold shadow-md shadow-sky-500/20"
                        : "text-sky-400 hover:text-sky-300 hover:bg-sky-950/30 border border-sky-500/30"
                    }`}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>تهاتر و معاوضه</span>
                  </button>
                )}
                {flags.enablePartnership && (
                  <button
                    onClick={() => setDealType("partnership")}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                      dealType === "partnership"
                        ? "bg-emerald-500 text-slate-950 font-extrabold shadow-md shadow-emerald-500/20"
                        : "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/30 border border-emerald-500/30"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>مشارکت در ساخت</span>
                  </button>
                )}
                <button
                  onClick={() => setDealType("demand")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    dealType === "demand"
                      ? "bg-violet-500 text-white font-extrabold shadow-md shadow-violet-500/20"
                      : "text-violet-300 hover:text-violet-200 hover:bg-violet-950/30 border border-violet-500/30"
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>درخواست متقاضیان</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {flags.enableMortgageCalculator && (
                  <button
                    type="button"
                    onClick={() => setCalculatorOpen(true)}
                    title="محاسبه‌گر تبدیل رهن و اجاره"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/55 hover:bg-slate-800/80 text-slate-200 text-xs font-medium border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>تبدیل رهن و اجاره</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOnlyVirtualTour(!onlyVirtualTour)}
                  title="فیلتر فقط فایل‌های دارای تور ۳۶۰ درجه"
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl transition-all text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    onlyVirtualTour
                      ? "bg-indigo-600/40 text-indigo-200 border border-indigo-400/50 shadow-sm"
                      : "bg-slate-950/55 hover:bg-slate-800/80 text-slate-300 border border-white/10"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>فقط تور ۳۶۰°</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterStudioOpen(true)}
                  title="استودیو فیلترهای پیشرفته تمام مشخصات"
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl transition-all text-xs font-bold whitespace-nowrap cursor-pointer border ${
                    advancedFilterCount > 0
                      ? "bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20"
                      : "bg-slate-950/70 hover:bg-slate-800/90 text-amber-300 border-amber-500/35"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>فیلترهای پیشرفته</span>
                  {advancedFilterCount > 0 ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-950 text-amber-300 text-[10px] font-black">
                      {toPersianDigits(advancedFilterCount)}
                    </span>
                  ) : null}
                </button>

                {savedSearchesEnabled && (
                  <button
                    type="button"
                    onClick={() => setSavedFiltersModalMode("save")}
                    title="ذخیره و مدیریت فیلترهای جستجو"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/35 transition-all shadow-sm whitespace-nowrap cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>ذخیره فیلتر</span>
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Complete Neighborhood/District Picker + Keyword Search Input */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
              <div className="sm:w-64 lg:w-72 shrink-0">
                <NeighborhoodFilterPicker
                  province={activeProvince}
                  city={activeCity}
                  selectedDistricts={selectedDistricts}
                  selectedMunicipalDistrict={selectedMunicipalDistrict}
                  properties={properties}
                  onChange={({ districts, municipalDistrict }) => {
                    setSelectedDistricts(districts);
                    setSelectedMunicipalDistrict(municipalDistrict);
                  }}
                />
              </div>

              <div className="relative flex-1 min-w-0">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="نام خیابان، پلاک، محله، شرایط تهاتر یا مشارکت..."
                  className="w-full h-full bg-slate-950/70 border border-white/10 rounded-xl pr-9 pl-3 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-amber-400/70 transition-colors"
                />
              </div>
            </div>

            {/* Row 3: Compact Category Chips Strip */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 mt-2.5 border-t border-white/10 text-xs">
              <span className="text-slate-300 font-semibold pl-1 whitespace-nowrap">نوع ملک:</span>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap text-xs cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-amber-500/25 text-amber-200 border border-amber-400/60 font-bold shadow-sm"
                      : "bg-slate-950/55 text-slate-300 border border-white/10 hover:text-white hover:border-white/25"
                  }`}
                >
                  {cat === "همه" ? "همه دسته‌ها" : cat === "باغ" ? "باغ و باغچه" : cat}
                </button>
              ))}
            </div>

            {/* Active Filters Removable Chips Strip */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2.5 mt-2.5 border-t border-white/10 text-[11px]">
                <span className="text-slate-400 font-semibold pl-1">فیلترهای فعال:</span>

                {dealType !== "all" && (
                  <button
                    type="button"
                    onClick={() => setDealType("all")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold hover:bg-amber-500/25 cursor-pointer"
                  >
                    <span>{getDealTypeLabel(dealType)}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {selectedCategory !== "همه" && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("همه")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800/90 border border-white/15 text-slate-200 font-bold hover:border-rose-400/50 cursor-pointer"
                  >
                    <span>{selectedCategory === "باغ" ? "باغ و باغچه" : selectedCategory}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {selectedMunicipalDistrict !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedMunicipalDistrict(null)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold hover:bg-amber-500/30 cursor-pointer"
                  >
                    <span>کل منطقه {toPersianDigits(selectedMunicipalDistrict)}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {selectedDistricts.map((nb) => (
                  <button
                    key={nb}
                    type="button"
                    onClick={() =>
                      setSelectedDistricts((prev) => prev.filter((item) => item !== nb))
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold hover:bg-amber-500/30 cursor-pointer"
                  >
                    <span>محله {nb}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}

                {searchQuery.trim() !== "" && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-200 font-bold cursor-pointer"
                  >
                    <span>«{searchQuery.trim()}»</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {onlyVirtualTour && (
                  <button
                    type="button"
                    onClick={() => setOnlyVirtualTour(false)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 font-bold cursor-pointer"
                  >
                    <span>فقط تور ۳۶۰°</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                <ActiveFilterChipsBar
                  value={advancedFilters}
                  onChange={(next) => {
                    setAdvancedFilters(next);
                    setCurrentPage(1);
                  }}
                  onResetAll={() => {
                    setAdvancedFilters(EMPTY_UNIVERSAL_FILTER);
                    setCurrentPage(1);
                  }}
                  compact
                />

                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="mr-auto text-[11px] font-bold text-rose-300 hover:text-rose-200 px-2 py-0.5 rounded-lg hover:bg-rose-500/10 cursor-pointer transition-colors"
                >
                  پاک کردن همه فیلترها
                </button>
              </div>
            )}

            {/* Complete User-Controlled Saved Filters Bar & Command Center Modal */}
            <SavedFiltersControl
              currentRole={currentRole}
              activeProvince={activeProvince}
              activeCity={activeCity}
              currentCriteria={currentFilterCriteria}
              activeSavedFilterId={activeSavedFilterId}
              properties={properties}
              modalMode={savedFiltersModalMode}
              onModalModeChange={setSavedFiltersModalMode}
              onApplyFilter={handleApplySavedFilter}
              onActiveFilterIdChange={setActiveSavedFilterId}
              onResetAllFilters={handleResetAllFilters}
              onEditCriteriaInModal={handleEditCriteriaInModal}
            />
          </div>

          {/* Live Database Stats Strip Below Glass Dock */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-3.5 text-center">
            <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/60">
              <div className="text-sm sm:text-base font-extrabold text-white">
                {platformStats.activeProperties !== null
                  ? platformStats.activeProperties.toLocaleString("fa-IR")
                  : properties.length.toLocaleString("fa-IR")}
              </div>
              <div className="text-[10px] sm:text-xs text-slate-400">فایل فعال ثبت‌شده</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/60">
              <div className="text-sm sm:text-base font-extrabold text-amber-400">
                {platformStats.totalUsers !== null
                  ? platformStats.totalUsers.toLocaleString("fa-IR")
                  : "۰"}
              </div>
              <div className="text-[10px] sm:text-xs text-slate-400">کاربر و متقاضی ثبت‌شده</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/60">
              <div className="text-sm sm:text-base font-extrabold text-emerald-400">
                {platformStats.totalNeshasst !== null
                  ? platformStats.totalNeshasst.toLocaleString("fa-IR")
                  : "۰"}
              </div>
              <div className="text-[10px] sm:text-xs text-slate-400">نشست آنلاین ملکی</div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== PROPERTY FEED ==================== */}
      <main id="property-feed" className="max-w-7xl mx-auto px-4 lg:px-8 py-10 flex-1 w-full scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              فایل‌های مسکن در {getLocationHeadingLabel(activeCity, selectedDistricts, selectedMunicipalDistrict)}
            </h2>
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
              onClick={() => setSavedFiltersModalMode("save")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 border border-amber-500/30 font-bold transition-all shadow-sm cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>ذخیره این فیلترها</span>
            </button>
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
              <span className="text-slate-400 text-[11px] font-semibold whitespace-nowrap">مرتب‌سازی:</span>
              <select
                aria-label="مرتب‌سازی آگهی‌ها"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SavedFilterSortBy)}
                className="bg-transparent text-white text-xs font-bold focus:outline-none cursor-pointer"
              >
                {UNIVERSAL_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                    {opt.label}
                  </option>
                ))}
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
            {properties.length === 0 ? (
              <Link
                href="/submit-property"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>ثبت اولین آگهی</span>
              </Link>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-bold text-xs sm:text-sm transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>پاک کردن فیلترها</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSavedFiltersModalMode("save")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                >
                  <Bookmark className="w-4 h-4" />
                  <span>ذخیره گوش‌به‌زنگ برای این فیلتر</span>
                </button>
              </div>
            )}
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
                  <Link href={buildPropertyUrl(prop.id, prop.title, prop.district, prop.city || activeCity)} className="block relative w-full h-full">
                    <Image
                      src={cardCover}
                      alt={`${prop.propertyType} در ${prop.district}، ${prop.city || activeCity} — ${prop.title}`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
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

                    {favoritesEnabled && (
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
                    )}

                    {/* Sleek YouTube-style overflow menu for Preview Card Report */}
                    {reportsEnabled && (
                      <div className="relative">
                      <button
                        type="button"
                        title="گزینه‌های بیشتر"
                        aria-label="گزینه‌های بیشتر"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setOpenCardMenuId((cur) => (cur === prop.id ? null : prop.id));
                        }}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer ${
                          openCardMenuId === prop.id
                            ? "bg-slate-900 text-white border-rose-400/50"
                            : "bg-slate-950/75 text-slate-200 border-white/20 hover:text-white hover:border-white/40 hover:bg-slate-950/90"
                        }`}
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {openCardMenuId === prop.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-10 left-0 w-48 p-1.5 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl z-30 animate-in fade-in zoom-in-95 duration-150"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenCardMenuId(null);
                              setReportPreviewProperty({
                                id: prop.id,
                                title: prop.title,
                                district: prop.district,
                              });
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-rose-500/15 text-slate-200 hover:text-rose-300 text-[11px] font-bold flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span>گزارش پیش‌نمایش آگهی</span>
                          </button>
                        </div>
                      )}
                    </div>
                    )}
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
                  <Link href={buildPropertyUrl(prop.id, prop.title, prop.district, prop.city || activeCity)} className="block">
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
                      <span suppressHydrationWarning>{formatRelativePostedTime(prop.createdAt)}</span>
                    </span>
                  </div>

                  {/* Specs Pill row (Dynamically tailored to Property Category) */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-800/80 text-xs text-slate-300 mb-3">
                    <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                      <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>{formatPersianNumber(prop.meters)} متر</span>
                    </div>

                    {prop.type === "partnership" || prop.isPartnership ? (
                      <>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Ruler className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{prop.frontageMeters ? `بر ${formatPersianNumber(prop.frontageMeters)}م` : (prop.partnershipTerms?.zoningCode || "مشارکت")}</span>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Compass className="w-3.5 h-3.5 text-amber-400" />
                          <span>{prop.streetWidth ? `گذر ${formatPersianNumber(prop.streetWidth)}م` : (prop.partnershipTerms?.isWornTexture ? "بافت فرسوده" : "کلنگی / زمین")}</span>
                        </div>
                      </>
                    ) : prop.propertyType === "زمین" || prop.propertyType === "کلنگی" ? (
                      <>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Compass className="w-3.5 h-3.5 text-amber-400" />
                          <span>{prop.streetWidth ? `گذر ${formatPersianNumber(prop.streetWidth)}م` : "گذر نامشخص"}</span>
                        </div>
                        <div className="flex items-center justify-center gap-1.5 bg-slate-950/40 py-1.5 rounded-lg">
                          <Building2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>{prop.frontageMeters ? `بر ${formatPersianNumber(prop.frontageMeters)}م` : "بر نامشخص"}</span>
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
                          {(() => {
                            const raw = prop.partnershipTerms.belaAvazTomans;
                            if (raw === undefined || raw === null || raw === "") return "بدون بلاعوض";
                            if (typeof raw === "number") return raw > 0 ? `${formatPersianNumber(raw)} تومان` : "بدون بلاعوض";
                            const digits = String(raw).replace(/[^0-9۰-۹]/g, "");
                            return digits ? `${formatPersianNumber(raw)} تومان` : String(raw);
                          })()}
                        </span>
                      </div>
                      {prop.partnershipTerms.builderReputationNotes && (
                        <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">
                          شرط سازنده: {prop.partnershipTerms.builderReputationNotes}
                        </p>
                      )}
                      {(prop.partnershipTerms.isWornTexture || prop.partnershipTerms.zoningCode) && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {prop.partnershipTerms.zoningCode && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px] font-bold">
                              پهنه {prop.partnershipTerms.zoningCode}
                            </span>
                          )}
                          {prop.partnershipTerms.isWornTexture && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                              بافت فرسوده
                            </span>
                          )}
                        </div>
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
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-400 shrink-0">
                          {isBuyerDemand ? "بودجه / ارزش تهاتر:" : "ارزش کارشناسی تهاتر:"}
                        </span>
                        <span className={`font-extrabold text-base ${isBuyerDemand ? "text-violet-300" : "text-sky-400"}`}>
                          {formatPersianNumber(prop.totalPrice || 0)} تومان
                        </span>
                      </div>
                      {!isBuyerDemand && (() => {
                        const ppm = getEffectivePricePerMeter(prop.totalPrice, prop.meters, prop.pricePerMeter);
                        return ppm > 0 ? (
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="text-slate-500 shrink-0">قیمت هر متر:</span>
                            <span className="font-bold text-slate-300">
                              {formatPersianNumber(ppm)} تومان
                            </span>
                          </div>
                        ) : null;
                      })()}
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
                          {(() => {
                            const raw = prop.partnershipTerms?.belaAvazTomans;
                            if (!raw) return "بدون بلاعوض";
                            const digits = String(raw).replace(/[^0-9۰-۹]/g, "");
                            return digits ? `${formatPersianNumber(raw)} تومان` : String(raw);
                          })()}
                        </span>
                      </div>
                    </div>
                  ) : (() => {
                    const ppm = !isBuyerDemand
                      ? getEffectivePricePerMeter(prop.totalPrice, prop.meters, prop.pricePerMeter)
                      : 0;
                    return (
                      <div className="space-y-1.5 mb-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-400 shrink-0">
                            {isBuyerDemand ? "بودجه:" : "قیمت کل:"}
                          </span>
                          <span className={`font-extrabold text-base ${isBuyerDemand ? "text-violet-300" : "text-amber-400"}`}>
                            {formatPersianNumber(prop.totalPrice || 0)} تومان
                          </span>
                        </div>
                        {ppm > 0 && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-slate-500 shrink-0">قیمت هر متر:</span>
                            <span className="font-bold text-slate-300">
                              {formatPersianNumber(ppm)} تومان
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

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
                      <Phone className={`w-3.5 h-3.5 shrink-0 ${isBuyerDemand ? "text-violet-400" : "text-emerald-400"}`} />
                      <span className="truncate">{isBuyerDemand ? "تماس با متقاضی" : "تماس با آگهی‌دهنده"}</span>
                    </button>
                    <Link
                      href={buildPropertyUrl(prop.id, prop.title, prop.district, prop.city || activeCity)}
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

        {/* ==================== 0. MOBILE APPS & MESSENGER BOTS SHOWCASE + TUTORIALS ==================== */}
        <HomeEcosystemShowcase
          activeCity={activeCity}
          isAuthenticated={Boolean(baseUser && currentRole !== "guest")}
          onStartSaveSearch={() => setSavedFiltersModalMode("save")}
          showMobileAppPromo={flags.enableAppDownloadPromo}
          showMessengerBots={flags.enableMessengerBots}
        />

        {/* ==================== 1. HOW THE ALGORITHM WORKS (PHOTO + INFOGRAPHIC + FULL GUIDE) ==================== */}
        <AlgorithmShowcaseSection
          heroImageSrc={heroArtwork.src}
          heroImageAlt={heroArtwork.alt}
        />

        {/* ==================== 2. WEBSITE SMART ATLAS & MAP SHOWCASE ==================== */}
        {flags.enableMapAtlas && (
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
              sizes="(max-width: 1280px) 100vw, 1280px"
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
        )}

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

        <HomeSeoHub />
      </main>

      {/* ==================== FOOTER ==================== */}
      <footer className="border-t border-slate-900 bg-slate-950 px-4 lg:px-8 py-10 mt-16 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-amber-500/30 shrink-0">
                <Image
                  src={cmsConfig.header.logoUrl || "/logo.jpg"}
                  alt={`لوگو ${cmsConfig.footer.brandTitle}`}
                  fill
                  sizes="32px"
                  className="object-cover"
                />
              </div>
              <div>
                <span className="font-bold text-white text-sm">{cmsConfig.footer.brandTitle}</span>
                <p className="text-[11px] text-slate-500">{cmsConfig.footer.brandSubtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 text-slate-400">
              {visibleFooterLinks.map((ftLink) => {
                const isExternal = /^https?:\/\//i.test(ftLink.href) || ftLink.openInNewTab;
                const cls = getFooterLinkClass(ftLink.accent);
                if (isExternal) {
                  return (
                    <a
                      key={ftLink.id}
                      href={ftLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cls}
                    >
                      {ftLink.label}
                    </a>
                  );
                }
                return (
                  <Link key={ftLink.id} href={ftLink.href} className={cls}>
                    {ftLink.label}
                  </Link>
                );
              })}
            </div>

            <div className="text-slate-500 text-center md:text-left">
              {cmsConfig.footer.copyrightText}
            </div>
          </div>

          {(cmsConfig.footer.supportPhone ||
            cmsConfig.footer.supportEmail ||
            cmsConfig.footer.officeAddress ||
            socialEntries.length > 0) && (
            <div className="pt-5 border-t border-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
                {cmsConfig.footer.supportPhone && (
                  <a
                    href={`tel:${cmsConfig.footer.supportPhone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-amber-400" />
                    <span dir="ltr">{cmsConfig.footer.supportPhone}</span>
                  </a>
                )}
                {cmsConfig.footer.supportEmail && (
                  <a
                    href={`mailto:${cmsConfig.footer.supportEmail}`}
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-sky-400" />
                    <span dir="ltr">{cmsConfig.footer.supportEmail}</span>
                  </a>
                )}
                {cmsConfig.footer.officeAddress && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{cmsConfig.footer.officeAddress}</span>
                  </span>
                )}
              </div>

              {socialEntries.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {socialEntries.map((s) => (
                    <a
                      key={s.key}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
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
              ) : baseUser?.isRestrictedAsGuest ? (
                /* Pending / Rejected Agency Agent Guest Gate */
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/35 space-y-3 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-rose-300 text-xs font-black">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>حساب شما در حالت مهمان است</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {baseUser.agencyApprovalState === "rejected"
                      ? "درخواست عضویت شما توسط دپارتمان املاک تأیید نشد. برای مشاهده شماره تماس و استفاده از امکانات سایت، در پروفایل خود به‌عنوان مشاور شخصی مستقل فعال شوید."
                      : "تا زمانی که دپارتمان املاک انتخاب‌شده عضویت شما را تأیید نکند، امکان مشاهده شماره تماس و چت ندارید. می‌توانید منتظر تأیید بمانید یا به‌عنوان مشاور شخصی ادامه دهید."}
                  </p>
                  <Link
                    href="/profile"
                    onClick={() => setContactModalProperty(null)}
                    className="block w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
                  >
                    مدیریت وضعیت حساب در پروفایل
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

      <PropertyShareModal
        property={shareModalProperty}
        onClose={() => setShareModalProperty(null)}
      />

      {reportsEnabled && reportPreviewProperty && (
        <ReportViolationModal
          open={Boolean(reportPreviewProperty)}
          onClose={() => setReportPreviewProperty(null)}
          targetType="property"
          targetId={reportPreviewProperty.id}
          targetTitle={reportPreviewProperty.title}
          targetPreviewText={`${reportPreviewProperty.title} — ${reportPreviewProperty.district}`}
          mode="preview"
        />
      )}

      <CityLocationModal
        isOpen={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        onChanged={() => {
          setSelectedDistricts([]);
          setSelectedMunicipalDistrict(null);
          setActiveSavedFilterId(null);
          setCurrentPage(1);
        }}
      />

      <PropertyFilterStudioModal
        isOpen={filterStudioOpen}
        onClose={() => setFilterStudioOpen(false)}
        value={studioFilterValue}
        onChange={handleStudioFilterChange}
        onReset={handleResetAllFilters}
        matchCount={filteredProperties.length}
        mode="home"
        activeCity={activeCity}
      />

      <GuestCityOnboardingModal
        onCityConfirmed={() => {
          setSelectedDistricts([]);
          setSelectedMunicipalDistrict(null);
          setActiveSavedFilterId(null);
          setCurrentPage(1);
        }}
      />

    </div>
  );
}
