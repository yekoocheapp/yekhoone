import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ShieldCheck, X } from "lucide-react-native";
import { useApp } from "../src/context/AppContext";
import { COLORS, FONTS, RADIUS } from "../src/theme/tokens";

const ROLES = [
  { id: "buyer", label: "متقاضی" },
  { id: "seller", label: "مالک" },
  { id: "developer", label: "سازنده" },
  { id: "agent", label: "مشاور" },
  { id: "agency", label: "آژانس" },
];

export default function AuthModalScreen() {
  const router = useRouter();
  const { signIn, signUp, activeProvince, activeCity } = useApp();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("buyer");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!contact.trim() || !password.trim()) {
      Alert.alert("ورود اطلاعات", "شماره موبایل و رمز عبور الزامی هستند.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signin") {
        await signIn(contact.trim(), password);
      } else {
        if (!firstName.trim() || !lastName.trim()) {
          Alert.alert("تکمیل ثبت‌نام", "نام و نام خانوادگی الزامی است.");
          setLoading(false);
          return;
        }
        await signUp({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          contact: contact.trim(),
          password,
          role,
          province: activeProvince,
          city: activeCity,
          ...(role === "developer" ? { developerCompanyName: companyName.trim() } : {}),
          ...(role === "agency" ? { agencyLegalName: companyName.trim() } : {}),
        });
      }
      router.back();
    } catch (e: unknown) {
      Alert.alert("خطا", e instanceof Error ? e.message : "احراز هویت انجام نشد.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <ShieldCheck size={20} color={COLORS.amber} />
          <Text style={styles.headerTitle}>
            {mode === "signin" ? "ورود به یه خونه" : "ثبت‌نام سریع در یه خونه"}
          </Text>
        </View>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <X size={18} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => setMode("signin")}
            style={[styles.toggleBtn, mode === "signin" && styles.toggleBtnActive]}
          >
            <Text style={[styles.toggleText, mode === "signin" && styles.toggleTextActive]}>
              ورود
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode("signup")}
            style={[styles.toggleBtn, mode === "signup" && styles.toggleBtnActive]}
          >
            <Text style={[styles.toggleText, mode === "signup" && styles.toggleTextActive]}>
              ثبت‌نام جدید
            </Text>
          </Pressable>
        </View>

        {mode === "signup" && (
          <>
            <Text style={styles.label}>نقش شما در سامانه</Text>
            <View style={styles.roleRow}>
              {ROLES.map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => setRole(r.id)}
                  style={[styles.roleChip, role === r.id && styles.roleChipActive]}
                >
                  <Text style={[styles.roleText, role === r.id && styles.roleTextActive]}>
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.twoCol}>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="نام *"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                placeholder="نام خانوادگی *"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>

            {(role === "developer" || role === "agency") && (
              <TextInput
                value={companyName}
                onChangeText={setCompanyName}
                placeholder={role === "developer" ? "نام شرکت / گروه ساختمانی *" : "نام رسمی آژانس املاک *"}
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            )}
          </>
        )}

        <TextInput
          value={contact}
          onChangeText={setContact}
          placeholder="شماره موبایل (مثلاً 09123456789) یا ایمیل"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          keyboardType="phone-pad"
          style={styles.input}
        />

        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="کلمه عبور (حداقل ۶ کاراکتر)"
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry
          style={styles.input}
        />

        <Pressable onPress={handleSubmit} disabled={loading} style={styles.submitBtn}>
          {loading ? (
            <ActivityIndicator size="small" color="#020617" />
          ) : (
            <Text style={styles.submitText}>
              {mode === "signin" ? "ورود امن (JWT Keychain)" : "ایجاد حساب و ورود"}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: 16, gap: 12 },
  toggleRow: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleBtnActive: { backgroundColor: COLORS.amber },
  toggleText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.textSecondary },
  toggleTextActive: { color: "#020617", fontFamily: FONTS.black },
  label: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  roleRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roleChipActive: { backgroundColor: COLORS.amberGlow, borderColor: COLORS.amber },
  roleText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  roleTextActive: { color: COLORS.amberLight },
  twoCol: { flexDirection: "row", gap: 10 },
  input: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  submitBtn: {
    marginTop: 8,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontFamily: FONTS.black, fontSize: 14, color: "#020617" },
});
