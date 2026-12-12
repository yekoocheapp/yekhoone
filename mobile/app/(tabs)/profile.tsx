import React, { useState } from "react";
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  Bookmark,
  Fingerprint,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react-native";
import { getRoleLabelFa, toPersianDigits } from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { CityPickerModal } from "../../src/components/CityPickerModal";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    activeProvince,
    activeCity,
    favoriteIds,
    setLocation,
    detectLocationByGps,
    logout,
    authenticateBiometric,
  } = useApp();
  const [cityModalOpen, setCityModalOpen] = useState(false);

  const openNeshasstWithBiometrics = async () => {
    const ok = await authenticateBiometric("احراز هویت بیومتریک برای ورود به اتاق نشست قرارداد");
    if (ok) {
      Alert.alert(
        "اتاق نشست تایید شد",
        "هویت شما با FaceID / اثرانگشت تأیید شد. نشست‌های فعال و پیش‌نویس قراردادها آماده دسترسی امن هستند."
      );
    } else {
      Alert.alert("تأیید نشد", "احراز هویت بیومتریک لغو یا ناموفق بود.");
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <User size={28} color={COLORS.amberLight} />
          </View>
          {user ? (
            <View style={styles.userInfo}>
              <Text style={styles.name}>{user.fullName}</Text>
              <Text style={styles.contact}>{user.contact}</Text>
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

        {user && (
          <Pressable
            onPress={async () => {
              await logout();
              Alert.alert("خروج موفق", "توکن امنیتی این دستگاه با موفقیت باطل شد.");
            }}
            style={styles.logoutBtn}
          >
            <LogOut size={16} color="#fda4af" />
            <Text style={styles.logoutText}>خروج امن از حساب کاربری</Text>
          </Pressable>
        )}
      </ScrollView>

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
});
