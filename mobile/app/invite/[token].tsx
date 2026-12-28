import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { ArrowRight, Building2, CheckCircle2, XCircle } from "lucide-react-native";
import { apiClient, resolveMediaUrl } from "../../src/services/api";
import { useApp } from "../../src/context/AppContext";
import { MobileModuleGate } from "../../src/components/MobileModuleGate";
import { VerifiedBlueTick } from "../../src/components/profile/MobileProfilePanels";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

interface InvitePreview {
  status: string;
  expiresAt: string;
  maskedPhone: string;
  agency: {
    id: string;
    name: string;
    logo?: string | null;
    city?: string | null;
    isVerified?: boolean;
  };
  isAuthenticated: boolean;
  currentUserRole: string | null;
  matchesCurrentUserPhone: boolean;
  alreadyInThisAgency: boolean;
  inAnotherAgency: boolean;
}

export default function InviteAcceptScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const { refreshUser, isModuleEnabled } = useApp();
  const agenciesEnabled = isModuleEnabled("agencies");

  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<InvitePreview | null>(null);

  useEffect(() => {
    if (!token) {
      setError("لینک دعوت‌نامه نامعتبر است.");
      setLoading(false);
      return;
    }
    let active = true;
    apiClient
      .getInvitationByToken(token)
      .then((res) => {
        if (active) setInvite(res.invitation);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "خطا در بررسی لینک دعوت‌نامه");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async () => {
    if (!token) return;
    try {
      setAccepting(true);
      const res = await apiClient.acceptAgencyInvitation(token);
      await refreshUser();
      Alert.alert("عضویت انجام شد", res.message || "شما با موفقیت به دپارتمان پیوستید.");
      router.replace("/(tabs)/profile");
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "پذیرش دعوت‌نامه ناموفق بود.");
    } finally {
      setAccepting(false);
    }
  };

  return (
    <MobileModuleGate moduleId="agencies" backLabel="بازگشت">
      <View style={styles.root}>
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          style={styles.backBtn}
        >
          <ArrowRight size={18} color={COLORS.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>دعوت‌نامه همکاری دپارتمان</Text>
      </View>

      <View style={styles.body}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.amber} />
        ) : error || !invite ? (
          <View style={styles.card}>
            <XCircle size={34} color={COLORS.rose} />
            <Text style={styles.title}>{error || "دعوت‌نامه یافت نشد"}</Text>
            <Pressable onPress={() => router.replace("/(tabs)")} style={styles.cta}>
              <Text style={styles.ctaText}>بازگشت به صفحه اصلی</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.logoWrap}>
              {invite.agency.logo ? (
                <Image
                  source={{ uri: resolveMediaUrl(invite.agency.logo) }}
                  style={styles.logo}
                  contentFit="cover"
                />
              ) : (
                <Building2 size={28} color="#020617" />
              )}
            </View>
            <View style={styles.nameRow}>
              <Text style={styles.title}>{invite.agency.name}</Text>
              {invite.agency.isVerified ? <VerifiedBlueTick size={16} /> : null}
            </View>
            <Text style={styles.sub}>
              شماره دعوت‌شده: {"\u2066"}{invite.maskedPhone}{"\u2069"}
            </Text>

            {invite.status !== "pending" ? (
              <Text style={styles.warn}>
                این دعوت‌نامه در وضعیت «{invite.status === "accepted" ? "پذیرفته‌شده" : invite.status === "expired" ? "منقضی‌شده" : "لغوشده"}» است.
              </Text>
            ) : invite.alreadyInThisAgency ? (
              <View style={styles.okRow}>
                <CheckCircle2 size={16} color={COLORS.emeraldLight} />
                <Text style={styles.okText}>شما هم‌اکنون عضو فعال این دپارتمان هستید.</Text>
              </View>
            ) : !invite.isAuthenticated ? (
              <Pressable onPress={() => router.push("/auth")} style={styles.cta}>
                <Text style={styles.ctaText}>ورود / ثبت‌نام با شماره دعوت‌شده</Text>
              </Pressable>
            ) : invite.matchesCurrentUserPhone ? (
              <Pressable disabled={accepting} onPress={() => void handleAccept()} style={styles.acceptBtn}>
                {accepting ? (
                  <ActivityIndicator size="small" color="#020617" />
                ) : (
                  <Text style={styles.ctaText}>قبول دعوت و پیوستن به دپارتمان</Text>
                )}
              </Pressable>
            ) : (
              <Text style={styles.warn}>
                لطفاً با همان شماره موبایل دعوت‌شده وارد حساب کاربری شوید.
              </Text>
            )}
          </View>
        )}
      </View>
      </View>
    </MobileModuleGate>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary },
  body: { flex: 1, justifyContent: "center", padding: 20 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: "100%", height: "100%" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { fontFamily: FONTS.black, fontSize: 17, color: COLORS.textPrimary, textAlign: "center" },
  sub: { fontFamily: FONTS.regular, fontSize: 12.5, color: COLORS.textMuted },
  warn: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.amberLight, textAlign: "center" },
  okRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  okText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.emeraldLight },
  cta: {
    marginTop: 6,
    backgroundColor: COLORS.amber,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  acceptBtn: {
    marginTop: 6,
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  ctaText: { fontFamily: FONTS.black, fontSize: 13, color: "#020617" },
});
