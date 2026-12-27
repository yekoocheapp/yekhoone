import React, { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import {
  Bell,
  BellRing,
  Bookmark,
  Bot,
  Building2,
  Fingerprint,
  LifeBuoy,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  User,
  X,
} from "lucide-react-native";
import { getRoleLabelFa, toPersianDigits } from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient, resolveMediaUrl } from "../../src/services/api";
import { CityPickerModal } from "../../src/components/CityPickerModal";
import { SafeModalWrapper } from "../../src/components/ui/SafeModalWrapper";
import {
  AgencyTeamPanel,
  AgentAffiliationPanel,
  BrandLogoSection,
  MyListingsPanel,
  PasswordSecurityPanel,
  VerifiedBlueTick,
} from "../../src/components/profile/MobileProfilePanels";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    activeProvince,
    activeCity,
    favoriteIds,
    unreadNotificationCount,
    setLocation,
    detectLocationByGps,
    logout,
    refreshUser,
    authenticateBiometric,
  } = useApp();
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [linkingBot, setLinkingBot] = useState(false);

  const linkMessengerBot = async (platform: "telegram" | "bale" | "rubika" | "eitaa") => {
    if (!user) {
      router.push("/auth");
      return;
    }
    try {
      setLinkingBot(true);
      const res = await apiClient.request<{ token?: string; deepLink?: string }>("/api/messengers/link", {
        method: "POST",
        body: JSON.stringify({ platform }),
      });
      Alert.alert(
        `اتصال ربات ${platform}`,
        res.token
          ? `کد اتصال شما: ${res.token}\nاین کد را برای ربات ارسال کنید تا هشدار لحظه‌ای آگهی‌ها فعال شود.`
          : "درخواست اتصال ربات ثبت شد."
      );
    } catch (e: unknown) {
      Alert.alert("اتصال ربات", e instanceof Error ? e.message : "خطا در دریافت کد اتصال ربات.");
    } finally {
      setLinkingBot(false);
    }
  };

  const openNeshasstWithBiometrics = async () => {
    const ok = await authenticateBiometric("احراز هویت بیومتریک برای ورود به اتاق نشست قرارداد");
    if (ok) {
      router.push("/neshasst" as never);
    } else {
      Alert.alert("تأیید نشد", "احراز هویت بیومتریک لغو یا ناموفق بود.");
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={[styles.avatar, { overflow: "hidden" }]}>
            {user?.role === "agency" && user.agency?.logo ? (
              <Image
                source={{ uri: resolveMediaUrl(user.agency.logo) }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
            ) : user?.role === "developer" &&
              typeof (user.developerProfile as Record<string, unknown> | null)?.logo === "string" &&
              (user.developerProfile as Record<string, unknown>).logo ? (
              <Image
                source={{
                  uri: resolveMediaUrl(
                    String((user.developerProfile as Record<string, unknown>).logo)
                  ),
                }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
            ) : (
              <User size={28} color={COLORS.amberLight} />
            )}
          </View>
          {user ? (
            <View style={styles.userInfo}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={styles.name}>{user.fullName}</Text>
                {(user.role === "agency" && user.agency?.isVerified) ||
                (user.role === "developer" &&
                  Boolean((user.developerProfile as Record<string, unknown> | null)?.isVerifiedDeveloper)) ? (
                  <VerifiedBlueTick size={15} />
                ) : null}
              </View>
              <Text style={styles.contact}>{"\u2066"}{user.contact}{"\u2069"}</Text>
              <View style={styles.roleBadge}>
                <ShieldCheck size={13} color={COLORS.emeraldLight} />
                <Text style={styles.roleText}>نقش فعال: {getRoleLabelFa(user.role)}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.userInfo}>
              <Text style={styles.name}>کاربر مهمان</Text>
              <Text style={styles.contact}>برای ثبت ملک، چت و اتاق نشست وارد شوید</Text>
              <Pressable onPress={() => router.push("/auth")} style={styles.loginBtn}>
                <Text style={styles.loginBtnText}>ورود / ثبت‌نام امن</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Bookmark size={18} color={COLORS.amber} />
            <Text style={styles.statVal}>{toPersianDigits(favoriteIds.size)}</Text>
            <Text style={styles.statLabel}>نشان‌شده‌ها</Text>
          </View>
          <Pressable onPress={() => setCityModalOpen(true)} style={styles.statCard}>
            <MapPin size={18} color={COLORS.emeraldLight} />
            <Text style={styles.statVal}>{activeCity}</Text>
            <Text style={styles.statLabel}>استان {activeProvince}</Text>
          </Pressable>
        </View>

        <Pressable onPress={openNeshasstWithBiometrics} style={styles.actionRow}>
          <View style={styles.actionIcon}>
            <Fingerprint size={20} color={COLORS.amberLight} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>اتاق نشست آنلاین قراردادها (قفل بیومتریک)</Text>
            <Text style={styles.actionSub}>ورود امن با اثرانگشت یا Face ID</Text>
          </View>
        </Pressable>

        <Pressable onPress={() => router.push("/notifications" as never)} style={styles.actionRow}>
          <View style={[styles.actionIcon, { backgroundColor: "rgba(14,165,233,0.14)" }]}>
            <Bell size={20} color={COLORS.skyLight} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>
              اعلان‌ها و پیام‌های رسمی یه‌خونه
              {unreadNotificationCount > 0 ? ` (${toPersianDigits(unreadNotificationCount)})` : ""}
            </Text>
            <Text style={styles.actionSub}>دعوت‌نامه‌های نشست، هشدارها و پاسخ پشتیبانی با تیک آبی</Text>
          </View>
        </Pressable>

        <Pressable onPress={() => router.push("/support" as never)} style={styles.actionRow}>
          <View style={[styles.actionIcon, { backgroundColor: "rgba(16,185,129,0.14)" }]}>
            <LifeBuoy size={20} color={COLORS.emeraldLight} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>پشتیبانی، شکایات و اعتراض به تعلیق</Text>
            <Text style={styles.actionSub}>ثبت تیکت، ارسال مدرک و پیگیری تاریخچه گزارش‌ها</Text>
          </View>
        </Pressable>

        {/* Role Command Center Quick Actions */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionCardHead}>
            <Building2 size={17} color={COLORS.amber} />
            <Text style={styles.sectionCardTitle}>مرکز فرمان نقش و آگهی‌های من</Text>
          </View>
          <View style={styles.quickGrid}>
            <Pressable onPress={() => router.push("/(tabs)/submit")} style={styles.quickBtn}>
              <Text style={styles.quickBtnText}>+ ثبت ملک جدید</Text>
            </Pressable>
            <Pressable onPress={() => router.push("/neshasst" as never)} style={styles.quickBtn}>
              <Text style={styles.quickBtnText}>اتاق نشست آنلاین</Text>
            </Pressable>
          </View>
        </View>

        {/* My Listings + Edit + AI Moderation Status */}
        {user ? <MyListingsPanel user={user} /> : null}

        {/* Agency / Developer Logo Uploader & Agent Affiliation / Team Management */}
        {user ? <BrandLogoSection user={user} onUpdated={refreshUser} /> : null}
        {user ? <AgentAffiliationPanel user={user} onUpdated={refreshUser} /> : null}
        {user ? <AgencyTeamPanel user={user} /> : null}

        {/* Omni-Channel Messenger Bot Sync */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionCardHead}>
            <Bot size={17} color={COLORS.skyLight} />
            <Text style={styles.sectionCardTitle}>اتصال مستقیم ربات‌های پیام‌رسان</Text>
          </View>
          <Text style={styles.actionSub}>
            دریافت لحظه‌ای آگهی‌های منطبق با جست‌وجوهای شما در تلگرام، بله، روبیکا و ایتا:
          </Text>
          <View style={styles.botRow}>
            {(
              [
                { id: "telegram", label: "تلگرام" },
                { id: "bale", label: "بله" },
                { id: "rubika", label: "روبیکا" },
                { id: "eitaa", label: "ایتا" },
              ] as const
            ).map((b) => (
              <Pressable
                key={b.id}
                disabled={linkingBot}
                onPress={() => linkMessengerBot(b.id)}
                style={styles.botChip}
              >
                <BellRing size={12} color={COLORS.skyLight} />
                <Text style={styles.botChipText}>{b.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {user ? (
          <Pressable
            onPress={() => setSettingsModalOpen(true)}
            style={styles.actionRow}
          >
            <View style={[styles.actionIcon, { backgroundColor: "rgba(148,163,184,0.14)" }]}>
              <Settings size={20} color={COLORS.textPrimary} />
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>تنظیمات حساب کاربری</Text>
              <Text style={styles.actionSub}>رمز عبور، امنیت و خروج از حساب کاربری</Text>
            </View>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Account Settings Modal (Password + Exclusive Logout Entry) */}
      <Modal
        visible={Boolean(user && settingsModalOpen)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSettingsModalOpen(false)}
      >
        <SafeModalWrapper
          variant="sheet"
          backgroundColor={COLORS.bg}
          style={{
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderTopWidth: 1,
            borderColor: COLORS.border,
            maxHeight: "88%",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: COLORS.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Settings size={18} color={COLORS.amberLight} />
              <Text style={{ fontFamily: FONTS.black, fontSize: 14.5, color: COLORS.textPrimary }}>
                تنظیمات حساب کاربری
              </Text>
            </View>
            <Pressable
              onPress={() => setSettingsModalOpen(false)}
              hitSlop={8}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: "rgba(255,255,255,0.06)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={18} color={COLORS.textMuted} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {user ? <PasswordSecurityPanel user={user} onUpdated={refreshUser} /> : null}

            <Pressable
              onPress={async () => {
                setSettingsModalOpen(false);
                await logout();
                Alert.alert("خروج موفق", "توکن امنیتی این دستگاه با موفقیت باطل شد.");
              }}
              style={styles.logoutBtn}
            >
              <LogOut size={16} color="#fda4af" />
              <Text style={styles.logoutText}>خروج امن از حساب کاربری</Text>
            </Pressable>
          </ScrollView>
        </SafeModalWrapper>
      </Modal>

      <CityPickerModal
        visible={cityModalOpen}
        activeProvince={activeProvince}
        activeCity={activeCity}
        onSelect={(p, c) => setLocation(p, c)}
        onDetectGps={detectLocationByGps}
        onClose={() => setCityModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14 },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  userInfo: { flex: 1, gap: 4 },
  name: { fontFamily: FONTS.black, fontSize: 17, color: COLORS.textPrimary },
  contact: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted },
  roleBadge: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "rgba(6,78,59,0.5)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  roleText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.emeraldLight },
  loginBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: COLORS.amber,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  loginBtnText: { fontFamily: FONTS.black, fontSize: 12, color: "#020617" },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    alignItems: "center",
    gap: 4,
  },
  statVal: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
  statLabel: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.amberGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { flex: 1, gap: 2 },
  actionTitle: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary },
  actionSub: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted },
  logoutBtn: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(244,63,94,0.12)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.35)",
  },
  logoutText: { fontFamily: FONTS.bold, fontSize: 13, color: "#fda4af" },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  sectionCardHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionCardTitle: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  quickGrid: {
    flexDirection: "row",
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
  },
  quickBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amberLight,
  },
  botRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  botChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  botChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.skyLight,
  },
});
