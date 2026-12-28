import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { AlertTriangle, ArrowRight, Eye, Lock } from "lucide-react-native";
import { MODULE_BY_ID, type ModuleId } from "@yekhoone/shared";
import { useApp } from "../context/AppContext";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";

interface MobileModuleGateProps {
  moduleId: ModuleId;
  requireWrite?: boolean;
  title?: string;
  backLabel?: string;
  children: React.ReactNode;
}

export function MobileModuleGate({
  moduleId,
  requireWrite = false,
  title,
  backLabel = "بازگشت",
  children,
}: MobileModuleGateProps) {
  const router = useRouter();
  const { getModuleAccess } = useApp();
  const def = MODULE_BY_ID[moduleId];
  const access = getModuleAccess(moduleId, { write: requireWrite });

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  if (!access.allowed) {
    return (
      <View style={styles.disabledContainer}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Lock color={COLORS.amber} size={28} />
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {access.status === "readonly" ? "حالت فقط‌خواندنی" : "ماژول موقتاً غیرفعال"}
            </Text>
          </View>
          <Text style={styles.title}>{title || def.label}</Text>
          <Text style={styles.description}>
            {access.reason || def.defaultDisabledMessage}
          </Text>
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.85 }]}
          >
            <ArrowRight color={COLORS.bg} size={16} />
            <Text style={styles.backBtnText}>{backLabel}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      {access.bypassedByAdmin && (
        <View style={styles.adminBanner}>
          <AlertTriangle color={COLORS.amber} size={15} />
          <Text style={styles.adminBannerText}>
            «{def.label}» برای عموم{" "}
            {access.status === "readonly" ? "فقط‌خواندنی" : "غیرفعال"} است (دسترسی آزمایشی مدیر ارشد)
          </Text>
        </View>
      )}
      {!access.bypassedByAdmin && access.status === "readonly" && (
        <View style={styles.readonlyBanner}>
          <Eye color={COLORS.sky} size={15} />
          <Text style={styles.readonlyBannerText}>
            این بخش موقتاً فقط‌خواندنی است؛ ثبت یا ارسال جدید غیرفعال است.
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  disabledContainer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(148, 163, 184, 0.12)",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  title: {
    fontFamily: FONTS.black,
    fontSize: 16,
    color: COLORS.textPrimary,
    textAlign: "center",
  },
  description: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 21,
  },
  backBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.amber,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.lg,
  },
  backBtnText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.bg,
  },
  adminBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "rgba(120, 53, 15, 0.85)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245, 158, 11, 0.4)",
  },
  adminBannerText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: "#fef3c7",
    textAlign: "center",
    flexShrink: 1,
  },
  readonlyBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "rgba(12, 74, 110, 0.85)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(56, 189, 248, 0.35)",
  },
  readonlyBannerText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: "#e0f2fe",
    textAlign: "center",
    flexShrink: 1,
  },
});
