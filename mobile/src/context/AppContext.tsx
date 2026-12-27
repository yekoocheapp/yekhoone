import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import * as LocalAuthentication from "expo-local-authentication";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import {
  DEFAULT_CITY,
  DEFAULT_PROVINCE,
  findProvinceShared,
  type UserSessionProfile,
} from "@yekhoone/shared";
import { apiClient, setOnSessionExpired } from "../services/api";

const STORAGE_LOCATION_KEY = "yekhoone_active_location_v1";
const STORAGE_FAVS_KEY = "yekhoone_fav_ids_v1";

interface AppContextValue {
  user: UserSessionProfile | null;
  authLoading: boolean;
  activeProvince: string;
  activeCity: string;
  favoriteIds: Set<number>;
  unreadChatCount: number;
  setUnreadChatCount: (count: number) => void;
  unreadNotificationCount: number;
  setUnreadNotificationCount: (count: number) => void;
  setLocation: (province: string, city: string) => Promise<void>;
  detectLocationByGps: () => Promise<{ ok: boolean; province?: string; city?: string; error?: string }>;
  refreshUser: () => Promise<void>;
  signIn: (contact: string, password: string) => Promise<UserSessionProfile>;
  signUp: (payload: Record<string, unknown>) => Promise<UserSessionProfile>;
  requestOtp: (phone: string) => Promise<{
    success: boolean;
    phone: string;
    e164: string;
    operator: string | null;
    isExistingUser?: boolean;
    expiresInSeconds: number;
    resendCooldownSeconds: number;
    devCode?: string;
  }>;
  verifyOtp: (
    phone: string,
    code: string
  ) => Promise<
    | { mode: "signin"; user: UserSessionProfile }
    | { mode: "needs_onboarding"; onboardingToken: string; phone: string; e164: string }
  >;
  completeOtpSignup: (payload: {
    onboardingToken: string;
    displayName: string;
    role: string;
    province: string;
    city: string;
    companyName?: string;
  }) => Promise<UserSessionProfile>;
  logout: () => Promise<void>;
  toggleFavorite: (propertyId: number) => Promise<boolean>;
  isFavorite: (propertyId: number) => boolean;
  authenticateBiometric: (reason?: string) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSessionProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeProvince, setActiveProvince] = useState(DEFAULT_PROVINCE);
  const [activeCity, setActiveCity] = useState(DEFAULT_CITY);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [pushToken, setPushToken] = useState<string | undefined>(undefined);

  // Hydrate offline location & favorites immediately (<50ms startup)
  useEffect(() => {
    (async () => {
      try {
        const [locRaw, favRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_LOCATION_KEY),
          AsyncStorage.getItem(STORAGE_FAVS_KEY),
        ]);
        if (locRaw) {
          const parsed = JSON.parse(locRaw);
          if (parsed?.province && parsed?.city) {
            setActiveProvince(parsed.province);
            setActiveCity(parsed.city);
          }
        }
        if (favRaw) {
          const arr = JSON.parse(favRaw);
          if (Array.isArray(arr)) {
            setFavoriteIds(new Set(arr.map(Number).filter(Number.isFinite)));
          }
        }
      } catch {
        // ignore storage errors
      }
    })();
  }, []);

  const registerDevicePush = useCallback(async () => {
    if (!Device.isDevice || Platform.OS === "web") return;
    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;
      if (existing !== "granted") {
        const req = await Notifications.requestPermissionsAsync();
        finalStatus = req.status;
      }
      if (finalStatus !== "granted") return;

      const tokenResp = await Notifications.getExpoPushTokenAsync();
      if (tokenResp?.data) {
        setPushToken(tokenResp.data);
        await apiClient.registerPushToken(tokenResp.data, "expo").catch(() => undefined);
      }
    } catch {
      // Push token optional in dev without EAS projectId
    }
  }, []);

  const refreshUser = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await apiClient.getMe();
      if (res.authenticated && res.user) {
        setUser(res.user);
        if (res.user.province && res.user.city) {
          setActiveProvince(res.user.province);
          setActiveCity(res.user.city);
        }
        registerDevicePush();
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [registerDevicePush]);

  useEffect(() => {
    setOnSessionExpired(() => setUser(null));
    refreshUser();
    return () => setOnSessionExpired(null);
  }, [refreshUser]);

  const setLocation = useCallback(
    async (province: string, city: string) => {
      const normalizedProv = province === "فارس" ? "پارس" : province;
      setActiveProvince(normalizedProv);
      setActiveCity(city);
      Haptics.selectionAsync().catch(() => undefined);
      await AsyncStorage.setItem(
        STORAGE_LOCATION_KEY,
        JSON.stringify({ province: normalizedProv, city })
      ).catch(() => undefined);

      if (user) {
        apiClient.updateProfileLocation(normalizedProv, city).catch(() => undefined);
      }
    },
    [user]
  );

  const detectLocationByGps = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        return { ok: false, error: "دسترسی موقعیت مکانی داده نشد." };
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const res = await apiClient.request<{
        success?: boolean;
        province?: string;
        city?: string;
      }>(`/api/geocode/reverse?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
      const prov = findProvinceShared(res.province).name;
      const city = res.city || findProvinceShared(prov).capital;
      await setLocation(prov, city);
      return { ok: true, province: prov, city };
    } catch {
      return { ok: false, error: "تشخیص خودکار شهر ممکن نشد." };
    }
  }, [setLocation]);

  const signIn = useCallback(
    async (contact: string, password: string) => {
      const res = await apiClient.signIn(contact, password);
      setUser(res.user);
      if (res.user.province && res.user.city) {
        await setLocation(res.user.province, res.user.city);
      }
      registerDevicePush();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      return res.user;
    },
    [registerDevicePush, setLocation]
  );

  const signUp = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await apiClient.signUp(payload);
      setUser(res.user);
      if (res.user.province && res.user.city) {
        await setLocation(res.user.province, res.user.city);
      }
      registerDevicePush();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      return res.user;
    },
    [registerDevicePush, setLocation]
  );

  const requestOtp = useCallback(async (phone: string) => {
    return apiClient.requestOtp(phone);
  }, []);

  const verifyOtp = useCallback(
    async (phone: string, code: string) => {
      const res = await apiClient.verifyOtp(phone, code);
      if (res.mode === "signin") {
        setUser(res.user);
        if (res.user.province && res.user.city) {
          await setLocation(res.user.province, res.user.city);
        }
        registerDevicePush();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        return { mode: "signin" as const, user: res.user };
      }
      Haptics.selectionAsync().catch(() => undefined);
      return {
        mode: "needs_onboarding" as const,
        onboardingToken: res.onboardingToken,
        phone: res.phone,
        e164: res.e164,
      };
    },
    [registerDevicePush, setLocation]
  );

  const completeOtpSignup = useCallback(
    async (payload: {
      onboardingToken: string;
      displayName: string;
      role: string;
      province: string;
      city: string;
      companyName?: string;
    }) => {
      const res = await apiClient.completeOtpSignup(payload);
      setUser(res.user);
      if (res.user.province && res.user.city) {
        await setLocation(res.user.province, res.user.city);
      }
      registerDevicePush();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      return res.user;
    },
    [registerDevicePush, setLocation]
  );

  const logout = useCallback(async () => {
    await apiClient.logout(pushToken);
    setUser(null);
    setUnreadChatCount(0);
    setUnreadNotificationCount(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  }, [pushToken]);

  const toggleFavorite = useCallback(
    async (propertyId: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      let nextVal = false;
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (next.has(propertyId)) {
          next.delete(propertyId);
          nextVal = false;
        } else {
          next.add(propertyId);
          nextVal = true;
        }
        AsyncStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify([...next])).catch(() => undefined);
        return next;
      });

      if (user) {
        try {
          const res = await apiClient.toggleFavorite(propertyId);
          return res.isFavorite;
        } catch {
          return nextVal;
        }
      }
      return nextVal;
    },
    [user]
  );

  const isFavorite = useCallback((propertyId: number) => favoriteIds.has(propertyId), [favoriteIds]);

  const authenticateBiometric = useCallback(async (reason = "احراز هویت بیومتریک یه خونه") => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) return true; // gracefully pass if device has no biometrics set
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: reason,
        cancelLabel: "انصراف",
        fallbackLabel: "ورود با رمز دستگاه",
      });
      return result.success;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authLoading,
      activeProvince,
      activeCity,
      favoriteIds,
      unreadChatCount,
      setUnreadChatCount,
      unreadNotificationCount,
      setUnreadNotificationCount,
      setLocation,
      detectLocationByGps,
      refreshUser,
      signIn,
      signUp,
      requestOtp,
      verifyOtp,
      completeOtpSignup,
      logout,
      toggleFavorite,
      isFavorite,
      authenticateBiometric,
    }),
    [
      user,
      authLoading,
      activeProvince,
      activeCity,
      favoriteIds,
      unreadChatCount,
      unreadNotificationCount,
      setLocation,
      detectLocationByGps,
      refreshUser,
      signIn,
      signUp,
      requestOtp,
      verifyOtp,
      completeOtpSignup,
      logout,
      toggleFavorite,
      isFavorite,
      authenticateBiometric,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
