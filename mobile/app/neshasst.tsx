import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { WebView } from "react-native-webview";
import * as ImagePicker from "expo-image-picker";
import { AudioModule } from "expo-audio";
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Video,
  X,
} from "lucide-react-native";
import { useApp } from "../src/context/AppContext";
import { MobileModuleGate } from "../src/components/MobileModuleGate";
import { API_BASE_URL, apiClient, getStoredAccessToken } from "../src/services/api";
import { COLORS, FONTS, RADIUS } from "../src/theme/tokens";

export default function MobileNeshasstScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    session?: string;
    create?: string;
    propertyId?: string;
    buyerUserId?: string;
  }>();
  const { user, authLoading, isModuleEnabled } = useApp();
  const neshasstEnabled = isModuleEnabled("neshasst");
  const webViewRef = useRef<WebView<Record<string, unknown>>>(null);
  const hasLoadedOnceRef = useRef(false);

  const [token, setToken] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(true);
  const [webLoading, setWebLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHttpBanner, setShowHttpBanner] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Normalize 127.0.0.1 -> localhost so Android WebView always gets a guaranteed Secure Context for WebRTC
  const webBaseUrl = useMemo(
    () => API_BASE_URL.replace(/^http:\/\/127\.0\.0\.1(?=:|$)/i, "http://localhost"),
    []
  );

  const isInsecureLanUrl = useMemo(
    () => /^http:\/\/(?!localhost|127\.0\.0\.1)/i.test(webBaseUrl),
    [webBaseUrl]
  );

  const nextPath = useMemo(() => {
    const qs = new URLSearchParams();
    if (params.session) {
      qs.set("session", String(params.session));
    } else if (params.create === "1") {
      qs.set("create", "1");
      if (params.propertyId) qs.set("propertyId", String(params.propertyId));
      if (params.buyerUserId) qs.set("buyerUserId", String(params.buyerUserId));
    }
    const str = qs.toString();
    return str ? `/neshasst?${str}` : "/neshasst";
  }, [params.session, params.create, params.propertyId, params.buyerUserId]);

  const prepareSessionAndPermissions = useCallback(async () => {
    if (!user || !neshasstEnabled) {
      setPreparing(false);
      return;
    }
    setPreparing(true);
    setErrorMsg(null);
    hasLoadedOnceRef.current = false;
    setWebLoading(true);
    try {
      // Request native OS Camera & Microphone permissions so WebView WebRTC can use them cleanly
      await Promise.all([
        ImagePicker.requestCameraPermissionsAsync().catch(() => undefined),
        AudioModule.requestRecordingPermissionsAsync().catch(() => undefined),
      ]);

      // Force token validation & automatic refresh before calling the WebView bridge
      const freshToken =
        (await apiClient.ensureFreshAccessToken()) || (await getStoredAccessToken());
      if (!freshToken) {
        setErrorMsg("نشست کاربری شما منقضی شده است. لطفاً دوباره وارد حساب شوید.");
        setToken(null);
        return;
      }
      setToken(freshToken);
    } catch {
      setErrorMsg("خطا در آماده‌سازی اتصال امن اتاق نشست.");
    } finally {
      setPreparing(false);
    }
  }, [user, neshasstEnabled]);

  useEffect(() => {
    void prepareSessionAndPermissions();
  }, [prepareSessionAndPermissions, reloadNonce]);

  // Safety guard: never allow the fullscreen loading overlay to freeze indefinitely
  useEffect(() => {
    if (!webLoading) return;
    const timer = setTimeout(() => {
      setWebLoading(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, [webLoading, reloadNonce]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/profile");
    }
  };

  if (!neshasstEnabled) {
    return (
      <MobileModuleGate moduleId="neshasst" backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  if (authLoading || preparing) {
    return (
      <View style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={handleGoBack} style={styles.iconBtn}>
            <ArrowRight size={19} color={COLORS.amberLight} />
          </Pressable>
          <Text style={styles.headerTitle}>اتاق نشست آنلاین یه‌خونه</Text>
          <View style={styles.iconBtnPlaceholder} />
        </View>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.amber} />
          <Text style={styles.loadingText}>در حال آماده‌سازی نشست امن و مجوز دوربین...</Text>
        </View>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={handleGoBack} style={styles.iconBtn}>
            <ArrowRight size={19} color={COLORS.amberLight} />
          </Pressable>
          <Text style={styles.headerTitle}>اتاق نشست آنلاین یه‌خونه</Text>
          <View style={styles.iconBtnPlaceholder} />
        </View>
        <View style={styles.center}>
          <View style={styles.authCard}>
            <View style={styles.lockCircle}>
              <Lock size={30} color={COLORS.amber} />
            </View>
            <Text style={styles.authTitle}>ورود به اتاق نشست آنلاین</Text>
            <Text style={styles.authSub}>
              اتاق نشست آنلاین تنها برای طرفین احراز هویت‌شده معامله (متقاضی، مالک، مشاور و مدیر املاک) در دسترس است.
            </Text>
            <Pressable
              onPress={() => router.push("/auth")}
              style={styles.primaryBtn}
            >
              <LogIn size={16} color="#020617" />
              <Text style={styles.primaryBtnText}>ورود به حساب کاربری</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const bridgeUrl = `${webBaseUrl}/api/auth/mobile-web-bridge?next=${encodeURIComponent(nextPath)}`;

  return (
    <View style={styles.root}>
      {/* Native Header */}
      <View style={styles.header}>
        <Pressable onPress={handleGoBack} style={styles.iconBtn}>
          <ArrowRight size={19} color={COLORS.amberLight} />
        </Pressable>

        <View style={styles.headerCenter}>
          <View style={styles.titleRow}>
            <Video size={14} color={COLORS.amber} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              اتاق نشست آنلاین یه‌خونه
            </Text>
          </View>
          <View style={styles.secureRow}>
            <ShieldCheck size={11} color={COLORS.emeraldLight} />
            <Text style={styles.secureText}>ارتباط زنده P2P و محرمانگی طرفین</Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            setWebLoading(true);
            setReloadNonce((n) => n + 1);
          }}
          style={styles.iconBtn}
        >
          <RefreshCw size={17} color={COLORS.textSecondary} />
        </Pressable>
      </View>

      {/* Local LAN HTTP warning banner for WebRTC camera/mic */}
      {isInsecureLanUrl && showHttpBanner ? (
        <View style={styles.warnBanner}>
          <AlertTriangle size={16} color={COLORS.amberLight} />
          <Text style={styles.warnText}>
            {Platform.OS === "ios" ? (
              <>
                برای فعال شدن دوربین و میکروفون روی آیفون، باید از{" "}
                <Text style={styles.warnCode}>localhost (شبیه‌ساز)</Text> یا آدرس امن{" "}
                <Text style={styles.warnCode}>HTTPS (yekhoone.ir)</Text> استفاده شود.
              </>
            ) : (
              <>
                برای فعال شدن دوربین و میکروفون روی گوشی در حالت تست، باید از کابل USB با دستور{" "}
                <Text style={styles.warnCode}>adb reverse tcp:3000 tcp:3000</Text> (آدرس localhost) یا HTTPS استفاده شود.
              </>
            )}
          </Text>
          <Pressable onPress={() => setShowHttpBanner(false)} hitSlop={8}>
            <X size={15} color={COLORS.amberLight} />
          </Pressable>
        </View>
      ) : null}

      {errorMsg || !token ? (
        <View style={styles.center}>
          <View style={styles.authCard}>
            <AlertTriangle size={30} color={COLORS.amber} />
            <Text style={styles.authSub}>
              {errorMsg || "امکان دریافت توکن نشست امن وجود ندارد."}
            </Text>
            <Pressable
              onPress={() => setReloadNonce((n) => n + 1)}
              style={styles.primaryBtn}
            >
              <RefreshCw size={16} color="#020617" />
              <Text style={styles.primaryBtnText}>تلاش مجدد</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/auth")}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: "rgba(255,255,255,0.08)",
                  borderWidth: 1,
                  borderColor: COLORS.border,
                },
              ]}
            >
              <LogIn size={16} color={COLORS.textPrimary} />
              <Text style={[styles.primaryBtnText, { color: COLORS.textPrimary }]}>
                ورود مجدد به حساب
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.webviewWrap}>
          <WebView
            key={`${bridgeUrl}:${reloadNonce}`}
            ref={webViewRef}
            source={{
              uri: bridgeUrl,
              headers: {
                Authorization: `Bearer ${token}`,
                "x-client-platform": Platform.OS === "ios" ? "ios" : "android",
              },
            }}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            allowsFullscreenVideo
            bounces={false}
            allowsBackForwardNavigationGestures={false}
            contentInsetAdjustmentBehavior="never"
            originWhitelist={["*"]}
            onLoadStart={() => {
              if (!hasLoadedOnceRef.current) setWebLoading(true);
            }}
            onLoadProgress={({ nativeEvent }) => {
              if (nativeEvent.progress >= 0.85) {
                hasLoadedOnceRef.current = true;
                setWebLoading(false);
              }
            }}
            onNavigationStateChange={(nav) => {
              if (!nav.loading) {
                hasLoadedOnceRef.current = true;
                setWebLoading(false);
              }
            }}
            onLoadEnd={() => {
              hasLoadedOnceRef.current = true;
              setWebLoading(false);
            }}
            onHttpError={({ nativeEvent }) => {
              hasLoadedOnceRef.current = true;
              setWebLoading(false);
              if (nativeEvent.statusCode === 401) {
                setErrorMsg(
                  "توکن امنیتی این دستگاه منقضی شده است. روی «تلاش مجدد» بزنید یا دوباره وارد حساب شوید."
                );
              } else if (nativeEvent.statusCode >= 500) {
                setErrorMsg(
                  `خطای سرور اتاق نشست (${nativeEvent.statusCode}). لطفاً دوباره تلاش کنید.`
                );
              }
            }}
            onError={() => {
              hasLoadedOnceRef.current = true;
              setWebLoading(false);
              setErrorMsg("اتصال به سرور اتاق نشست برقرار نشد. وضعیت سرور را بررسی کنید.");
            }}
            style={styles.webview}
          />
          {webLoading ? (
            <View style={styles.webLoader}>
              <ActivityIndicator size="large" color={COLORS.amber} />
              <Text style={styles.loadingText}>در حال بارگذاری اتاق نشست...</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    height: 58,
    paddingHorizontal: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerCenter: { flex: 1, alignItems: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerTitle: {
    fontFamily: FONTS.black,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  secureRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
  secureText: { fontFamily: FONTS.regular, fontSize: 10, color: COLORS.emeraldLight },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnPlaceholder: { width: 38, height: 38 },
  warnBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: "rgba(120,53,15,0.35)",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderAmber,
  },
  warnText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    lineHeight: 17,
    color: "#fde68a",
  },
  warnCode: { fontFamily: FONTS.bold, color: "#fef3c7" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 12,
  },
  loadingText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 8,
  },
  authCard: {
    width: "100%",
    maxWidth: 360,
    padding: 24,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 12,
  },
  lockCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  authTitle: {
    fontFamily: FONTS.black,
    fontSize: 17,
    color: COLORS.textPrimary,
    textAlign: "center",
  },
  authSub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 20,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  primaryBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.amber,
  },
  primaryBtnText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: "#020617",
  },
  webviewWrap: { flex: 1, backgroundColor: COLORS.bg },
  webview: { flex: 1, backgroundColor: COLORS.bg },
  webLoader: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
