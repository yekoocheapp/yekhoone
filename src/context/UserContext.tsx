"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, X } from "lucide-react";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";
import { useModules } from "@/context/ModulesContext";
import {
  UserRole,
  BaseUserProfile,
  BuyerProfile,
  SellerProfile,
  AgentProfile,
  AgencyProfile,
  NeshasstSession,
  INITIAL_BUYER_PROFILE,
  INITIAL_SELLER_PROFILE,
  INITIAL_AGENT_PROFILE,
  INITIAL_AGENCY_PROFILE,
  INITIAL_NESHASST
} from "@/data/users";

export type LocationSource = "account" | "guest_explicit" | "gps" | "deep_link" | "default";

function persistLocationCookie(province: string, city: string, source: LocationSource) {
  if (typeof document === "undefined") return;
  try {
    const val = encodeURIComponent(JSON.stringify({ province, city, source }));
    document.cookie = `yekhoone_loc=${val}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}
}

function readLocationCookie(): { province?: string; city?: string; source?: LocationSource } | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(/(?:^|;\s*)yekhoone_loc=([^;]+)/);
    if (!match) return null;
    return JSON.parse(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

interface UserContextType {
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  baseUser: BaseUserProfile | null;
  activeProvince: string;
  activeCity: string;
  hasExplicitLocation: boolean;
  locationReady: boolean;
  locationSource: LocationSource;
  updateActiveLocation: (province: string, city: string, source?: LocationSource) => Promise<{ success: boolean; error?: string; message?: string }>;
  captureDeepLinkLocation: (province?: string, city?: string) => void;
  buyerProfile: BuyerProfile;
  sellerProfile: SellerProfile;
  agentProfile: AgentProfile;
  agencyProfile: AgencyProfile;
  currentNeshasst: NeshasstSession;
  toggleFavorite: (propertyId: number) => void;
  isFavorite: (propertyId: number) => boolean;

  // Classic sign-up & sign-in for everyone
  signUpClassic: (data: { firstName: string; lastName: string; contact: string; password?: string; role?: UserRole; province?: string; city?: string; captchaToken?: string; captchaAnswer?: string; extraFields?: Record<string, unknown> }) => Promise<{ success: boolean; error?: string; fieldErrors?: Record<string, string>; userName?: string }>;
  signInClassic: (data: { contact: string; password?: string; captchaToken?: string; captchaAnswer?: string }) => Promise<{
    success: boolean;
    error?: string;
    userName?: string;
    role?: UserRole;
    requiresTwoFactor?: boolean;
    twoFactorToken?: string;
    requiresTotpSetup?: boolean;
  }>;
  verifyAdminTwoFactor: (data: { twoFactorToken: string; code: string }) => Promise<{
    success: boolean;
    error?: string;
    userName?: string;
    usedBackupCode?: boolean;
    remainingBackupCodes?: number;
  }>;

  // Category completion in Profile
  completeBuyerCategory: (data: { demandType?: "buy" | "rent" | "barter"; budgetLabel?: string; desiredDistricts?: string[] }) => void;
  completeSellerCategory: (data: { nationalId?: string; propertyType?: string; district?: string; isBarterAccepted?: boolean; barterTargetDescription?: string }) => void;
  completeAgentCategory: (data: { licenseCode?: string; agencyName?: string; specialtyDistrict?: string }) => void;
  completeAgencyCategory: (data: { name: string; managerName: string; supervisorName: string; phone?: string; officePhone?: string; licenseNumber?: string; address?: string }) => void;
  resetCategory: () => void;

  // Direct quick sign-ups (backwards-compatible)
  signUpBuyer: (data: { name: string; phone: string; demandType?: "buy" | "rent" | "barter"; budgetLabel?: string; desiredDistricts?: string[] }) => void;
  signUpSeller: (data: { name: string; phone: string; nationalId?: string; propertyType?: string; district?: string }) => void;
  signUpAgent: (data: { name: string; phone: string; licenseCode?: string; agencyName?: string; specialtyDistrict?: string }) => void;
  signUpAgency: (data: { name: string; managerName: string; supervisorName: string; phone: string; officePhone?: string; licenseNumber?: string; address?: string }) => void;
  updateBaseUser: (updates: Partial<BaseUserProfile>) => void;
  refreshSession: () => Promise<BaseUserProfile | null>;
  logout: () => Promise<void>;
}

export interface RegisteredAccountRecord {
  baseUser: BaseUserProfile;
  password?: string;
  buyerProfile?: BuyerProfile;
  sellerProfile?: SellerProfile;
  agentProfile?: AgentProfile;
  agencyProfile?: AgencyProfile;
}

export function normalizeContactString(contact: string): string {
  if (!contact) return "";
  const persianDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  let res = contact.trim().toLowerCase();
  for (let i = 0; i < persianDigits.length; i++) {
    res = res.replace(new RegExp(persianDigits[i], "g"), i.toString());
  }
  return res.replace(/\s+/g, "");
}

export function loadRegisteredUsers(): RegisteredAccountRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("yekhoone_registered_users");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveRegisteredUserRecord(record: Partial<RegisteredAccountRecord> & { baseUser: BaseUserProfile }) {
  if (typeof window === "undefined") return;
  try {
    const all = loadRegisteredUsers();
    const targetContact = normalizeContactString(record.baseUser.contact);
    const existingIndex = all.findIndex(
      (u) => normalizeContactString(u.baseUser.contact) === targetContact
    );
    if (existingIndex >= 0) {
      all[existingIndex] = {
        ...all[existingIndex],
        ...record,
        baseUser: {
          ...all[existingIndex].baseUser,
          ...record.baseUser
        }
      };
    } else {
      all.push(record as RegisteredAccountRecord);
    }
    localStorage.setItem("yekhoone_registered_users", JSON.stringify(all));
  } catch (e) {}
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const { isModuleEnabled } = useModules();
  const favoritesEnabledRef = useRef<boolean>(true);
  useEffect(() => {
    favoritesEnabledRef.current = isModuleEnabled("favorites");
  }, [isModuleEnabled]);
  const [currentRole, setCurrentRole] = useState<UserRole>("guest");
  const [baseUser, setBaseUser] = useState<BaseUserProfile | null>(null);
  const [activeProvince, setActiveProvince] = useState<string>(DEFAULT_PROVINCE);
  const [activeCity, setActiveCity] = useState<string>(DEFAULT_CITY);
  const [hasExplicitLocation, setHasExplicitLocation] = useState<boolean>(false);
  const [locationReady, setLocationReady] = useState<boolean>(false);
  const [locationSource, setLocationSource] = useState<LocationSource>("default");
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfile>(INITIAL_BUYER_PROFILE);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile>(INITIAL_SELLER_PROFILE);
  const [agentProfile, setAgentProfile] = useState<AgentProfile>(INITIAL_AGENT_PROFILE);
  const [agencyProfile, setAgencyProfile] = useState<AgencyProfile>(INITIAL_AGENCY_PROFILE);
  const [currentNeshasst, setCurrentNeshasst] = useState<NeshasstSession>(INITIAL_NESHASST);
  const [bookmarkToast, setBookmarkToast] = useState<{
    visible: boolean;
    action: "added" | "removed";
  }>({ visible: false, action: "added" });
  const bookmarkToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBookmarkToast = (action: "added" | "removed") => {
    if (bookmarkToastTimerRef.current) {
      clearTimeout(bookmarkToastTimerRef.current);
    }
    setBookmarkToast({ visible: true, action });
    bookmarkToastTimerRef.current = setTimeout(() => {
      setBookmarkToast((prev) => ({ ...prev, visible: false }));
    }, 3500);
  };

  // Sync session with SQLite backend database & local cache (pure async continuation, no sync setState in effect)
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    const restoreGuestCache = () => {
      if (!active) return;
      setBaseUser(null);
      setCurrentRole("guest");
      try {
        localStorage.removeItem("yekhoone_base_user");
        localStorage.setItem("yekhoone_user_role", "guest");
        const savedGuestLoc = localStorage.getItem("yekhoone_active_location");
        const cookieLoc = readLocationCookie();
        const loc = savedGuestLoc ? JSON.parse(savedGuestLoc) : cookieLoc;
        if (loc?.province && loc?.city) {
          setActiveProvince(loc.province);
          setActiveCity(loc.city);
          if (loc?.confirmed || loc?.source === "guest_explicit" || loc?.source === "gps" || loc?.source === "deep_link") {
            setHasExplicitLocation(true);
            setLocationSource((loc.source as LocationSource) || "guest_explicit");
          }
        }
        const savedBuyer = localStorage.getItem("yekhoone_buyer_profile");
        if (savedBuyer) {
          const parsedBuyer = JSON.parse(savedBuyer);
          if (Array.isArray(parsedBuyer?.favoritePropertyIds)) {
            setBuyerProfile((prev) => ({
              ...prev,
              favoritePropertyIds: parsedBuyer.favoritePropertyIds
            }));
          }
        }
      } catch {}
      setLocationReady(true);
    };

    // Authoritative check with SQLite Backend via /api/auth/me
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) throw new Error("Unauthenticated");
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data.authenticated && data.user) {
          const dbUser = data.user;
          const uRole = (dbUser.role as UserRole) || "buyer";
          const names = (dbUser.fullName || "").trim().split(" ");
          let formattedDate = "عضو پایگاه داده";
          if (dbUser.createdAt) {
            try {
              formattedDate = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(dbUser.createdAt));
            } catch {
              formattedDate = "عضو پایگاه داده";
            }
          }
          const updatedBase: BaseUserProfile = {
            id: dbUser.id,
            firstName: dbUser.firstName || names[0] || "",
            lastName: dbUser.lastName || names.slice(1).join(" ") || "",
            fullName: dbUser.fullName,
            contact: dbUser.contact,
            email: dbUser.email || (dbUser.contact.includes("@") ? dbUser.contact : undefined),
            phone: dbUser.phone || (!dbUser.contact.includes("@") ? dbUser.contact : undefined),
            province: dbUser.province || DEFAULT_PROVINCE,
            city: dbUser.city || DEFAULT_CITY,
            registeredAt: formattedDate,
            isVerified: Boolean(dbUser.isVerified),
            hasPassword: typeof dbUser.hasPassword === "boolean" ? dbUser.hasPassword : true,
            agencyApprovalState: dbUser.agencyApprovalState || "none",
            isRestrictedAsGuest: Boolean(dbUser.isRestrictedAsGuest),
            pendingAgencyName: dbUser.agentProfile?.agencyName || null,
            createdAt: dbUser.createdAt,
            isCategoryCompleted: true,
            selectedCategory: (uRole === "buyer" || uRole === "seller" || uRole === "developer" || uRole === "agent" || uRole === "agency" || uRole === "admin") ? uRole : undefined,
            adminRole: dbUser.adminRole ?? null,
            adminPermissions: Array.isArray(dbUser.adminPermissions) ? dbUser.adminPermissions : []
          };
          setBaseUser(updatedBase);
          setCurrentRole(uRole);
          const accProv = updatedBase.province || DEFAULT_PROVINCE;
          const accCity = updatedBase.city || DEFAULT_CITY;
          setActiveProvince(accProv);
          setActiveCity(accCity);
          setHasExplicitLocation(true);
          setLocationSource("account");
          setLocationReady(true);
          try {
            localStorage.setItem("yekhoone_base_user", JSON.stringify(updatedBase));
            localStorage.setItem("yekhoone_user_role", uRole);
            localStorage.setItem("yekhoone_active_location", JSON.stringify({
              province: accProv,
              city: accCity,
              confirmed: true,
              source: "account"
            }));
          } catch {}
          persistLocationCookie(accProv, accCity, "account");

          // Fetch live database favorites (only when favorites module is enabled)
          if (favoritesEnabledRef.current) {
            fetch("/api/favorites")
              .then((r) => (r.ok ? r.json() : null))
              .then((favData) => {
                if (active && favData?.success && Array.isArray(favData.propertyIds)) {
                  setBuyerProfile((prev) => ({
                    ...prev,
                    favoritePropertyIds: favData.propertyIds
                  }));
                }
              })
              .catch(() => {});
          }
        } else {
          restoreGuestCache();
        }
      })
      .catch(() => {
        restoreGuestCache();
      });

    return () => {
      active = false;
    };
  }, []);

  // Online presence heartbeat while user is signed in
  useEffect(() => {
    if (!baseUser || currentRole === "guest") return;
    const ping = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetch("/api/auth/heartbeat", { method: "POST" }).catch(() => {});
    };
    ping();
    const interval = setInterval(ping, 30000);
    const onFocus = () => ping();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [baseUser, currentRole]);

  const handleSetRole = (role: UserRole) => {
    setCurrentRole(role);
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_user_role", role);
    }
  };

  const updateBaseUser = (updates: Partial<BaseUserProfile>) => {
    setBaseUser((prev) => {
      if (!prev) return null;
      const next: BaseUserProfile = { ...prev, ...updates };
      if (typeof window !== "undefined") {
        localStorage.setItem("yekhoone_base_user", JSON.stringify(next));
      }
      return next;
    });
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setBaseUser(null);
    handleSetRole("guest");
    if (typeof window !== "undefined") {
      localStorage.removeItem("yekhoone_base_user");
      localStorage.setItem("yekhoone_user_role", "guest");
      localStorage.removeItem("yekhoone_buyer_profile");
      localStorage.removeItem("yekhoone_seller_profile");
      localStorage.removeItem("yekhoone_agent_profile");
      localStorage.removeItem("yekhoone_agency_profile");
      if (window.location.pathname.startsWith("/profile")) {
        window.location.replace("/");
      }
    }
  };

  const captureDeepLinkLocation = (province?: string, city?: string) => {
    if (!province || !city) return;
    // Only apply contextual deep-link location if user is a guest who hasn't explicitly chosen yet
    if (baseUser && currentRole !== "guest") return;
    if (hasExplicitLocation) return;
    setActiveProvince(province);
    setActiveCity(city);
    setHasExplicitLocation(true);
    setLocationSource("deep_link");
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "yekhoone_active_location",
        JSON.stringify({ province, city, confirmed: true, source: "deep_link" })
      );
      persistLocationCookie(province, city, "deep_link");
    }
  };

  const updateActiveLocation = async (
    province: string,
    city: string,
    source: LocationSource = "guest_explicit"
  ): Promise<{ success: boolean; error?: string; message?: string }> => {
    const cleanProv = province.trim();
    const cleanCity = city.trim();
    if (!cleanProv || !cleanCity) {
      return { success: false, error: "لطفاً استان و شهر معتبر انتخاب کنید." };
    }

    if (baseUser && currentRole !== "guest") {
      try {
        const res = await fetch("/api/profile/location", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ province: cleanProv, city: cleanCity })
        });
        const data = await res.json();
        if (!res.ok) {
          return { success: false, error: data.error || "خطا در تغییر استان و شهر." };
        }
        setActiveProvince(cleanProv);
        setActiveCity(cleanCity);
        setHasExplicitLocation(true);
        setLocationSource("account");
        updateBaseUser({ province: cleanProv, city: cleanCity });
        if (typeof window !== "undefined") {
          localStorage.setItem(
            "yekhoone_active_location",
            JSON.stringify({ province: cleanProv, city: cleanCity, confirmed: true, source: "account" })
          );
          persistLocationCookie(cleanProv, cleanCity, "account");
        }
        return { success: true, message: data.message };
      } catch {
        return { success: false, error: "خطا در برقراری ارتباط با سرور." };
      }
    }

    setActiveProvince(cleanProv);
    setActiveCity(cleanCity);
    setHasExplicitLocation(true);
    setLocationSource(source);
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "yekhoone_active_location",
        JSON.stringify({ province: cleanProv, city: cleanCity, confirmed: true, source })
      );
      persistLocationCookie(cleanProv, cleanCity, source);
    }
    return { success: true, message: `منطقه نمایش به «${cleanProv}، ${cleanCity}» تغییر یافت.` };
  };

  // Step 1: Real Database Sign-Up via Backend API
  const signUpClassic = async (data: { firstName: string; lastName: string; contact: string; password?: string; role?: UserRole; province?: string; city?: string; captchaToken?: string; captchaAnswer?: string; extraFields?: Record<string, unknown> }): Promise<{ success: boolean; error?: string; fieldErrors?: Record<string, string>; userName?: string }> => {
    const chosenRole: UserRole = data.role && data.role !== "guest" ? data.role : "buyer";
    const chosenProvince = data.province || activeProvince || DEFAULT_PROVINCE;
    const chosenCity = data.city || activeCity || DEFAULT_CITY;
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          contact: data.contact.trim(),
          password: data.password || "",
          role: chosenRole,
          province: chosenProvince,
          city: chosenCity,
          captchaToken: data.captchaToken,
          captchaAnswer: data.captchaAnswer,
          ...(data.extraFields || {})
        })
      });

      const json = await res.json();
      if (!res.ok) {
        return {
          success: false,
          error: json.error || "خطا در ثبت‌نام در پایگاه داده.",
          fieldErrors: json.fieldErrors && typeof json.fieldErrors === "object" ? json.fieldErrors : undefined
        };
      }

      const u = json.user;
      const resolvedProv = u.province || chosenProvince;
      const resolvedCity = u.city || chosenCity;
      const newBase: BaseUserProfile = {
        id: u.id,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        fullName: u.fullName,
        contact: u.contact,
        email: u.contact.includes("@") ? u.contact : undefined,
        phone: !u.contact.includes("@") ? u.contact : undefined,
        province: resolvedProv,
        city: resolvedCity,
        registeredAt: "پایگاه داده",
        isVerified: Boolean(u.isVerified),
        hasPassword: typeof u.hasPassword === "boolean" ? u.hasPassword : true,
        agencyApprovalState: u.agencyApprovalState || "none",
        isRestrictedAsGuest: Boolean(u.isRestrictedAsGuest),
        pendingAgencyName: u.agentProfile?.agencyName || null,
        isCategoryCompleted: true,
        selectedCategory: (chosenRole === "buyer" || chosenRole === "seller" || chosenRole === "developer" || chosenRole === "agent" || chosenRole === "agency") ? chosenRole : undefined
      };

      setBaseUser(newBase);
      setActiveProvince(resolvedProv);
      setActiveCity(resolvedCity);
      setHasExplicitLocation(true);
      setLocationSource("account");
      handleSetRole(chosenRole);
      if (typeof window !== "undefined") {
        localStorage.setItem("yekhoone_base_user", JSON.stringify(newBase));
        localStorage.setItem("yekhoone_user_role", chosenRole);
        localStorage.setItem(
          "yekhoone_active_location",
          JSON.stringify({ province: resolvedProv, city: resolvedCity, confirmed: true, source: "account" })
        );
        persistLocationCookie(resolvedProv, resolvedCity, "account");
      }

      // Sync bookmarked properties from DB immediately upon sign-in (only when favorites module is enabled)
      if (favoritesEnabledRef.current) {
        fetch("/api/favorites")
          .then((r) => (r.ok ? r.json() : null))
          .then((favData) => {
            if (favData?.success && Array.isArray(favData.propertyIds)) {
              setBuyerProfile((prev) => {
                const updated = { ...prev, favoritePropertyIds: favData.propertyIds };
                if (typeof window !== "undefined") {
                  localStorage.setItem("yekhoone_buyer_profile", JSON.stringify(updated));
                }
                return updated;
              });
            }
          })
          .catch(() => {});
      }

      return { success: true, userName: u.fullName };
    } catch {
      return { success: false, error: "خطا در برقراری ارتباط با پایگاه داده." };
    }
  };

  const applyAuthenticatedUserFromApi = (u: {
    id: string;
    fullName: string;
    contact: string;
    role?: string;
    isVerified?: boolean;
    hasPassword?: boolean;
    agencyApprovalState?: BaseUserProfile["agencyApprovalState"];
    isRestrictedAsGuest?: boolean;
    agentProfile?: { agencyName?: string | null } | null;
    adminRole?: BaseUserProfile["adminRole"];
    adminPermissions?: BaseUserProfile["adminPermissions"];
    province?: string;
    city?: string;
  }) => {
    const chosenRole: UserRole = (u.role as UserRole) || "buyer";
    const names = (u.fullName || "").trim().split(" ");
    const resolvedProv = u.province || DEFAULT_PROVINCE;
    const resolvedCity = u.city || DEFAULT_CITY;
    const newBase: BaseUserProfile = {
      id: u.id,
      firstName: names[0] || "",
      lastName: names.slice(1).join(" ") || "",
      fullName: u.fullName,
      contact: u.contact,
      email: u.contact.includes("@") ? u.contact : undefined,
      phone: !u.contact.includes("@") ? u.contact : undefined,
      province: resolvedProv,
      city: resolvedCity,
      registeredAt: "پایگاه داده",
      isVerified: Boolean(u.isVerified),
      hasPassword: typeof u.hasPassword === "boolean" ? u.hasPassword : true,
      agencyApprovalState: u.agencyApprovalState || "none",
      isRestrictedAsGuest: Boolean(u.isRestrictedAsGuest),
      pendingAgencyName: u.agentProfile?.agencyName || null,
      isCategoryCompleted: true,
      selectedCategory: (chosenRole === "buyer" || chosenRole === "seller" || chosenRole === "developer" || chosenRole === "agent" || chosenRole === "agency" || chosenRole === "admin") ? chosenRole : undefined,
      adminRole: u.adminRole ?? null,
      adminPermissions: Array.isArray(u.adminPermissions) ? u.adminPermissions : []
    };

    setBaseUser(newBase);
    setActiveProvince(resolvedProv);
    setActiveCity(resolvedCity);
    setHasExplicitLocation(true);
    setLocationSource("account");
    handleSetRole(chosenRole);
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_base_user", JSON.stringify(newBase));
      localStorage.setItem("yekhoone_user_role", chosenRole);
      localStorage.setItem(
        "yekhoone_active_location",
        JSON.stringify({ province: resolvedProv, city: resolvedCity, confirmed: true, source: "account" })
      );
      persistLocationCookie(resolvedProv, resolvedCity, "account");
    }

    if (favoritesEnabledRef.current) {
      fetch("/api/favorites")
        .then((r) => (r.ok ? r.json() : null))
        .then((favData) => {
          if (favData?.success && Array.isArray(favData.propertyIds)) {
            setBuyerProfile((prev) => {
              const updated = { ...prev, favoritePropertyIds: favData.propertyIds };
              if (typeof window !== "undefined") {
                localStorage.setItem("yekhoone_buyer_profile", JSON.stringify(updated));
              }
              return updated;
            });
          }
        })
        .catch(() => {});
    }

    return chosenRole;
  };

  // Step 1 Alternative: Real Database Sign-In via Backend API (with Admin TOTP 2FA support)
  const signInClassic = async (data: { contact: string; password?: string; captchaToken?: string; captchaAnswer?: string }) => {
    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: data.contact.trim(),
          password: data.password || "",
          captchaToken: data.captchaToken,
          captchaAnswer: data.captchaAnswer
        })
      });

      const json = await res.json();
      if (!res.ok) {
        return { success: false, error: json.error || "ورود ناموفق بود." };
      }

      if (json.requiresTwoFactor && typeof json.twoFactorToken === "string") {
        return {
          success: true,
          requiresTwoFactor: true,
          twoFactorToken: json.twoFactorToken as string
        };
      }

      const u = json.user;
      const chosenRole = applyAuthenticatedUserFromApi(u);

      return {
        success: true,
        userName: u.fullName,
        role: chosenRole,
        requiresTotpSetup: Boolean(json.requiresTotpSetup)
      };
    } catch {
      return { success: false, error: "خطا در برقراری ارتباط با پایگاه داده." };
    }
  };

  const verifyAdminTwoFactor = async (data: { twoFactorToken: string; code: string }) => {
    try {
      const res = await fetch("/api/auth/signin/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          twoFactorToken: data.twoFactorToken,
          code: data.code.trim()
        })
      });

      const json = await res.json();
      if (!res.ok) {
        return { success: false, error: json.error || "کد تأیید دومرحله‌ای معتبر نیست." };
      }

      const u = json.user;
      applyAuthenticatedUserFromApi(u);

      return {
        success: true,
        userName: u.fullName,
        usedBackupCode: Boolean(json.usedBackupCode),
        remainingBackupCodes: typeof json.remainingBackupCodes === "number" ? json.remainingBackupCodes : undefined
      };
    } catch {
      return { success: false, error: "خطا در ارتباط با سرور احراز هویت." };
    }
  };

  // Step 2: In Profile, fill category: متقاضی مسکن
  const completeBuyerCategory = (data: { demandType?: "buy" | "rent" | "barter"; budgetLabel?: string; desiredDistricts?: string[] }) => {
    const currentName = baseUser ? baseUser.fullName : "متقاضی مسکن";
    const currentPhone = baseUser ? (baseUser.phone || baseUser.contact) : "۰۹۱۲۰۰۰۰۰۰۰";

    const updatedBase: BaseUserProfile = baseUser ? {
      ...baseUser,
      isCategoryCompleted: true,
      selectedCategory: "buyer"
    } : {
      id: `buyer-${Date.now()}`,
      firstName: "متقاضی",
      lastName: "مسکن",
      fullName: currentName,
      contact: currentPhone,
      phone: currentPhone,
      registeredAt: "امروز",
      isCategoryCompleted: true,
      selectedCategory: "buyer"
    };

    setBaseUser(updatedBase);
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_base_user", JSON.stringify(updatedBase));
    }

    const newProfile: BuyerProfile = {
      id: updatedBase.id,
      role: "buyer",
      name: currentName,
      phone: currentPhone,
      avatar: "",
      demandType: data.demandType || "buy",
      budgetLabel: data.budgetLabel || "تعیین نشده",
      desiredDistricts: data.desiredDistricts || [],
      favoritePropertyIds: buyerProfile.favoritePropertyIds || [],
      upcomingNeshasstId: undefined
    };
    setBuyerProfile(newProfile);
    handleSetRole("buyer");
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_buyer_profile", JSON.stringify(newProfile));
    }

    // Save to permanent registry
    saveRegisteredUserRecord({
      baseUser: updatedBase,
      buyerProfile: newProfile
    });
  };

  // Step 2: In Profile, fill category: مالک مسکن
  const completeSellerCategory = (data: { nationalId?: string; propertyType?: string; district?: string; isBarterAccepted?: boolean; barterTargetDescription?: string }) => {
    const currentName = baseUser ? baseUser.fullName : "مالک مسکن";
    const currentPhone = baseUser ? (baseUser.phone || baseUser.contact) : "۰۹۱۲۰۰۰۰۰۰۰";

    const updatedBase: BaseUserProfile = baseUser ? {
      ...baseUser,
      isCategoryCompleted: true,
      selectedCategory: "seller"
    } : {
      id: `seller-${Date.now()}`,
      firstName: "مالک",
      lastName: "مسکن",
      fullName: currentName,
      contact: currentPhone,
      phone: currentPhone,
      registeredAt: "امروز",
      isCategoryCompleted: true,
      selectedCategory: "seller"
    };

    setBaseUser(updatedBase);
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_base_user", JSON.stringify(updatedBase));
    }

    const newProfile: SellerProfile = {
      id: updatedBase.id,
      role: "seller",
      name: currentName,
      phone: currentPhone,
      avatar: "",
      nationalId: data.nationalId,
      nationalIdVerified: Boolean(data.nationalId),
      propertyType: data.propertyType || "آپارتمان مسکونی",
      district: data.district || "تهران",
      isBarterAccepted: data.isBarterAccepted,
      barterTargetDescription: data.barterTargetDescription,
      ownedPropertyIds: sellerProfile.ownedPropertyIds || [],
      upcomingNeshasstId: undefined
    };
    setSellerProfile(newProfile);
    handleSetRole("seller");
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_seller_profile", JSON.stringify(newProfile));
    }

    // Save to permanent registry
    saveRegisteredUserRecord({
      baseUser: updatedBase,
      sellerProfile: newProfile
    });
  };

  // Step 2: In Profile, fill category: مشاور املاک
  const completeAgentCategory = (data: { licenseCode?: string; agencyName?: string; specialtyDistrict?: string }) => {
    const currentName = baseUser ? baseUser.fullName : "مشاور املاک";
    const currentPhone = baseUser ? (baseUser.phone || baseUser.contact) : "۰۹۱۲۰۰۰۰۰۰۰";

    const updatedBase: BaseUserProfile = baseUser ? {
      ...baseUser,
      isCategoryCompleted: true,
      selectedCategory: "agent"
    } : {
      id: `agent-${Date.now()}`,
      firstName: "مشاور",
      lastName: "املاک",
      fullName: currentName,
      contact: currentPhone,
      phone: currentPhone,
      registeredAt: "امروز",
      isCategoryCompleted: true,
      selectedCategory: "agent"
    };

    setBaseUser(updatedBase);
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_base_user", JSON.stringify(updatedBase));
    }

    const newProfile: AgentProfile = {
      id: updatedBase.id,
      role: "agent",
      name: currentName,
      phone: currentPhone,
      avatar: "",
      licenseCode: data.licenseCode || "در دست استعلام",
      specialtyDistrict: data.specialtyDistrict || "منطقه ۲ تهران",
      rating: 5.0,
      dealsCount: 0,
      agencyId: "agency-user",
      agencyName: data.agencyName || "دفتر معاملات مسکن",
      managedPropertyIds: agentProfile.managedPropertyIds || [],
      upcomingNeshasstId: undefined
    };
    setAgentProfile(newProfile);
    handleSetRole("agent");
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_agent_profile", JSON.stringify(newProfile));
    }

    // Save to permanent registry
    saveRegisteredUserRecord({
      baseUser: updatedBase,
      agentProfile: newProfile
    });
  };

  // Step 2: In Profile, fill category: آژانس املاک
  const completeAgencyCategory = (data: { name: string; managerName: string; supervisorName: string; phone?: string; officePhone?: string; licenseNumber?: string; address?: string }) => {
    const currentName = data.name || (baseUser ? `دفتر املاک ${baseUser.lastName}` : "آژانس املاک رسمی");
    const currentPhone = data.phone || (baseUser ? (baseUser.phone || baseUser.contact) : "۰۲۱۲۲۰۰۰۰۰۰");

    const updatedBase: BaseUserProfile = baseUser ? {
      ...baseUser,
      isCategoryCompleted: true,
      selectedCategory: "agency"
    } : {
      id: `agency-${Date.now()}`,
      firstName: "مدیر",
      lastName: "آژانس",
      fullName: currentName,
      contact: currentPhone,
      phone: currentPhone,
      registeredAt: "امروز",
      isCategoryCompleted: true,
      selectedCategory: "agency"
    };

    setBaseUser(updatedBase);
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_base_user", JSON.stringify(updatedBase));
    }

    const newProfile: AgencyProfile = {
      id: updatedBase.id,
      role: "agency",
      name: currentName,
      licenseNumber: data.licenseNumber || "در دست ثبت",
      managerName: data.managerName || (baseUser ? baseUser.fullName : "مدیریت آژانس"),
      supervisorName: data.supervisorName || data.managerName || "سرپرست حقوقی",
      phone: currentPhone,
      officePhone: data.officePhone || "",
      address: data.address || "تهران",
      logo: "/logo.jpg",
      totalManagedProperties: 0,
      activeNeshasstRooms: 0,
      upcomingNeshasstId: undefined,
      members: []
    };
    setAgencyProfile(newProfile);
    handleSetRole("agency");
    if (typeof window !== "undefined") {
      localStorage.setItem("yekhoone_agency_profile", JSON.stringify(newProfile));
    }

    // Save to permanent registry
    saveRegisteredUserRecord({
      baseUser: updatedBase,
      agencyProfile: newProfile
    });
  };

  const resetCategory = () => {
    if (baseUser) {
      const updated = { ...baseUser, isCategoryCompleted: false, selectedCategory: undefined };
      setBaseUser(updated);
      if (typeof window !== "undefined") {
        localStorage.setItem("yekhoone_base_user", JSON.stringify(updated));
      }
      saveRegisteredUserRecord({ baseUser: updated });
    }
    handleSetRole("member");
  };

  // Backwards-compatible profile completion helpers (require active authenticated session — BUG-12)
  const signUpBuyer = (data: { name: string; phone: string; demandType?: "buy" | "rent" | "barter"; budgetLabel?: string; desiredDistricts?: string[] }) => {
    if (!baseUser) return;
    completeBuyerCategory(data);
  };

  const signUpSeller = (data: { name: string; phone: string; nationalId?: string; propertyType?: string; district?: string }) => {
    if (!baseUser) return;
    completeSellerCategory(data);
  };

  const signUpAgent = (data: { name: string; phone: string; licenseCode?: string; agencyName?: string; specialtyDistrict?: string }) => {
    if (!baseUser) return;
    completeAgentCategory(data);
  };

  const signUpAgency = (data: { name: string; managerName: string; supervisorName: string; phone: string; officePhone?: string; licenseNumber?: string; address?: string }) => {
    if (!baseUser) return;
    completeAgencyCategory(data);
  };

  const toggleFavorite = (propertyId: number) => {
    const isCurrentlyFav = buyerProfile.favoritePropertyIds.includes(propertyId);
    const nextFavorites = isCurrentlyFav
      ? buyerProfile.favoritePropertyIds.filter((id) => id !== propertyId)
      : [...buyerProfile.favoritePropertyIds, propertyId];

    // Optimistic state update
    setBuyerProfile((prev) => {
      const updated = { ...prev, favoritePropertyIds: nextFavorites };
      if (typeof window !== "undefined") {
        localStorage.setItem("yekhoone_buyer_profile", JSON.stringify(updated));
      }
      return updated;
    });

    // Show clear global toast notification
    showBookmarkToast(isCurrentlyFav ? "removed" : "added");

    // If authenticated and favorites module is enabled, sync with DB
    if (baseUser && favoritesEnabledRef.current) {
      const method = isCurrentlyFav ? "DELETE" : "POST";
      fetch("/api/favorites", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId })
      })
        .then(async (res) => {
          if (res.ok) return;
          // Static/demo properties not present in DB (404) stay safely bookmarked locally
          if (res.status === 404) return;
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody?.error || `Favorite sync failed (${res.status})`);
        })
        .catch((err) => {
          console.warn("Favorite sync warning, rolling back:", err?.message || err);
          // Rollback on server/network error
          setBuyerProfile((prev) => {
            const rollback = isCurrentlyFav
              ? [...prev.favoritePropertyIds, propertyId]
              : prev.favoritePropertyIds.filter((id) => id !== propertyId);
            const reverted = { ...prev, favoritePropertyIds: rollback };
            if (typeof window !== "undefined") {
              localStorage.setItem("yekhoone_buyer_profile", JSON.stringify(reverted));
            }
            return reverted;
          });
        });
    }
  };

  const isFavorite = (propertyId: number) => {
    return buyerProfile.favoritePropertyIds.includes(propertyId);
  };

  const refreshSession = async (): Promise<BaseUserProfile | null> => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.authenticated || !data?.user) return null;
      const dbUser = data.user;
      const uRole = (dbUser.role as UserRole) || "buyer";
      const names = (dbUser.fullName || "").trim().split(" ");
      let formattedDate = "عضو پایگاه داده";
      if (dbUser.createdAt) {
        try {
          formattedDate = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(
            new Date(dbUser.createdAt)
          );
        } catch {
          formattedDate = "عضو پایگاه داده";
        }
      }
      const updatedBase: BaseUserProfile = {
        id: dbUser.id,
        firstName: dbUser.firstName || names[0] || "",
        lastName: dbUser.lastName || names.slice(1).join(" ") || "",
        fullName: dbUser.fullName,
        contact: dbUser.contact,
        email: dbUser.email || (dbUser.contact.includes("@") ? dbUser.contact : undefined),
        phone: dbUser.phone || (!dbUser.contact.includes("@") ? dbUser.contact : undefined),
        province: dbUser.province || DEFAULT_PROVINCE,
        city: dbUser.city || DEFAULT_CITY,
        registeredAt: formattedDate,
        isVerified: Boolean(dbUser.isVerified),
        hasPassword: typeof dbUser.hasPassword === "boolean" ? dbUser.hasPassword : true,
        agencyApprovalState: dbUser.agencyApprovalState || "none",
        isRestrictedAsGuest: Boolean(dbUser.isRestrictedAsGuest),
        pendingAgencyName: dbUser.agentProfile?.agencyName || null,
        createdAt: dbUser.createdAt,
        isCategoryCompleted: true,
        selectedCategory:
          uRole === "buyer" ||
          uRole === "seller" ||
          uRole === "developer" ||
          uRole === "agent" ||
          uRole === "agency" ||
          uRole === "admin"
            ? uRole
            : undefined,
        adminRole: dbUser.adminRole ?? null,
        adminPermissions: Array.isArray(dbUser.adminPermissions) ? dbUser.adminPermissions : []
      };
      setBaseUser(updatedBase);
      setCurrentRole(uRole);
      const accProv = updatedBase.province || DEFAULT_PROVINCE;
      const accCity = updatedBase.city || DEFAULT_CITY;
      setActiveProvince(accProv);
      setActiveCity(accCity);
      setHasExplicitLocation(true);
      setLocationSource("account");
      if (typeof window !== "undefined") {
        localStorage.setItem("yekhoone_base_user", JSON.stringify(updatedBase));
        localStorage.setItem("yekhoone_user_role", uRole);
        localStorage.setItem(
          "yekhoone_active_location",
          JSON.stringify({ province: accProv, city: accCity, confirmed: true, source: "account" })
        );
        persistLocationCookie(accProv, accCity, "account");
      }
      if (favoritesEnabledRef.current) {
        fetch("/api/favorites")
          .then((r) => (r.ok ? r.json() : null))
          .then((favData) => {
            if (favData?.success && Array.isArray(favData.propertyIds)) {
              setBuyerProfile((prev) => ({
                ...prev,
                favoritePropertyIds: favData.propertyIds
              }));
            }
          })
          .catch(() => {});
      }
      return updatedBase;
    } catch {
      return null;
    }
  };

  return (
    <UserContext.Provider
      value={{
        currentRole,
        setCurrentRole: handleSetRole,
        baseUser,
        activeProvince,
        activeCity,
        hasExplicitLocation,
        locationReady,
        locationSource,
        updateActiveLocation,
        captureDeepLinkLocation,
        buyerProfile,
        sellerProfile,
        agentProfile,
        agencyProfile,
        currentNeshasst,
        toggleFavorite,
        isFavorite,
        signUpClassic,
        signInClassic,
        verifyAdminTwoFactor,
        completeBuyerCategory,
        completeSellerCategory,
        completeAgentCategory,
        completeAgencyCategory,
        resetCategory,
        signUpBuyer,
        signUpSeller,
        signUpAgent,
        signUpAgency,
        updateBaseUser,
        refreshSession,
        logout
      }}
    >
      {children}

      {/* Global Bookmark Toast Notification */}
      {bookmarkToast.visible && (
        <div
          dir="rtl"
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl ${
              bookmarkToast.action === "added"
                ? "bg-slate-900/95 border-amber-500/50 shadow-amber-500/15"
                : "bg-slate-900/95 border-slate-700 shadow-black/40"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  bookmarkToast.action === "added"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                {bookmarkToast.action === "added" ? (
                  <BookmarkCheck className="w-5 h-5" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-white leading-tight">
                  {bookmarkToast.action === "added"
                    ? "آگهی نشان شد"
                    : "از لیست نشان‌شده‌ها حذف شد"}
                </p>
                {bookmarkToast.action === "added" && (
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {baseUser
                      ? "در بخش «نشان‌شده‌ها» در پروفایل شما ذخیره شد"
                      : "برای ذخیره دائمی در پروفایل وارد حساب شوید"}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {bookmarkToast.action === "added" && (
                <Link
                  href={baseUser ? "/profile/favorites" : "/auth?next=/profile/favorites"}
                  onClick={() => setBookmarkToast((prev) => ({ ...prev, visible: false }))}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold transition-colors whitespace-nowrap"
                >
                  {baseUser ? "مشاهده نشان‌شده‌ها" : "ورود به پروفایل"}
                </Link>
              )}
              <button
                type="button"
                aria-label="بستن پیام"
                onClick={() => setBookmarkToast((prev) => ({ ...prev, visible: false }))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
