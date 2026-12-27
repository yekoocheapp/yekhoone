import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import {
  ArrowRight,
  Bell,
  CheckCheck,
  Edit3,
  Lock,
  LogIn,
  ShieldCheck,
  Video,
} from "lucide-react-native";
import { formatRelativeTimeFa, toPersianDigits, type NotificationItem } from "@yekhoone/shared";
import { useApp } from "../src/context/AppContext";
import { apiClient } from "../src/services/api";
import { VerifiedBlueTick } from "../src/components/profile/MobileProfilePanels";
import { COLORS, FONTS, RADIUS } from "../src/theme/tokens";

const OFFICIAL_TYPES = new Set([
  "system_message",
  "system_support",
  "offender_network_alert",
  "report_resolved",
  "ticket_reply",
  "admin_notice",
  "moderation_notice",
]);

function isOfficialNotification(item: NotificationItem): boolean {
  return (
    OFFICIAL_TYPES.has(item.type) ||
    item.type.startsWith("system_") ||
    item.type.startsWith("offender_")
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { user, setUnreadNotificationCount } = useApp();
  const [tab, setTab] = useState<"official" | "all">("official");
  const [markingAll, setMarkingAll] = useState(false);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const res = await apiClient.getNotifications();
      setUnreadNotificationCount(res.unreadCount || 0);
      return res;
    },
    enabled: Boolean(user),
  });

  const notifications = data?.notifications || [];
  const officialList = useMemo(
    () => notifications.filter((n) => isOfficialNotification(n)),
    [notifications]
  );

  const handleMarkRead = async (item: NotificationItem) => {
    if (item.isRead) return;
    try {
      const res = await apiClient.markNotificationRead({ id: item.id });
      setUnreadNotificationCount(res.unreadCount);
      void refetch();
    } catch {
      // ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await apiClient.markNotificationRead({ markAll: true });
      setUnreadNotificationCount(res.unreadCount);
      void refetch();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backBtn}>
            <ArrowRight size={19} color={COLORS.amberLight} />
          </Pressable>
          <Text style={styles.headerTitle}>اعلان‌ها و پیام‌های رسمی</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.center}>
          <Lock size={34} color={COLORS.amber} />
          <Text style={styles.emptyText}>برای مشاهده اعلان‌ها و پیام‌های رسمی ابتدا وارد حساب شوید.</Text>
          <Pressable onPress={() => router.push("/auth")} style={styles.ctaBtn}>
            <LogIn size={16} color="#020617" />
            <Text style={styles.ctaText}>ورود به حساب کاربری</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const displayed = tab === "official" ? officialList : notifications;
  const unreadCount = data?.unreadCount || 0;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={handleBack} style={styles.backBtn}>
          <ArrowRight size={19} color={COLORS.amberLight} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.headerTitle}>اعلان‌ها و پشتیبانی یه‌خونه</Text>
        </View>
        <Pressable
          disabled={markingAll || unreadCount === 0}
          onPress={() => void handleMarkAllRead()}
          style={[styles.readAllBtn, (markingAll || unreadCount === 0) && { opacity: 0.45 }]}
        >
          <CheckCheck size={16} color={COLORS.skyLight} />
        </Pressable>
      </View>

      {/* Segmented Tabs */}
      <View style={styles.tabs}>
        <Pressable
          onPress={() => setTab("official")}
          style={[styles.tabBtn, tab === "official" && styles.tabBtnOfficial]}
        >
          <ShieldCheck size={14} color={tab === "official" ? "#020617" : COLORS.skyLight} />
          <Text style={[styles.tabText, tab === "official" && { color: "#020617" }]}>
            پیام‌های رسمی یه‌خونه ({toPersianDigits(officialList.length)})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("all")}
          style={[styles.tabBtn, tab === "all" && styles.tabBtnAll]}
        >
          <Bell size={14} color={tab === "all" ? "#020617" : COLORS.amberLight} />
          <Text style={[styles.tabText, tab === "all" && { color: "#020617" }]}>
            همه اعلان‌ها ({toPersianDigits(notifications.length)})
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={COLORS.amber}
          />
        }
      >
        {isLoading ? (
          <ActivityIndicator color={COLORS.amber} style={{ marginVertical: 40 }} />
        ) : displayed.length === 0 ? (
          <View style={styles.emptyBox}>
            <Bell size={28} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>
              {tab === "official"
                ? "هنوز پیام رسمی از طرف پشتیبانی یه‌خونه دریافت نکرده‌اید."
                : "اعلانی برای نمایش وجود ندارد."}
            </Text>
          </View>
        ) : tab === "official" ? (
          displayed.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => void handleMarkRead(item)}
              style={[styles.officialCard, !item.isRead && styles.officialCardUnread]}
            >
              <View style={styles.officialHead}>
                <Image
                  source={require("../assets/icon.png")}
                  style={styles.officialLogo}
                  contentFit="cover"
                />
                <View style={{ flex: 1 }}>
                  <View style={styles.brandRow}>
                    <Text style={styles.brandName}>پشتیبانی یه‌خونه</Text>
                    <VerifiedBlueTick size={14} />
                    {!item.isRead ? <View style={styles.unreadDot} /> : null}
                  </View>
                  <Text style={styles.timeText}>{formatRelativeTimeFa(item.createdAt)}</Text>
                </View>
              </View>

              <Text style={styles.officialTitle}>{item.title}</Text>
              <Text style={styles.officialBody}>{item.message}</Text>

              <View style={styles.oneWayFooter}>
                <Lock size={11} color={COLORS.skyLight} />
                <Text style={styles.oneWayText}>
                  پیام رسمی سامانه یه‌خونه (یک‌طرفه — بدون امکان پاسخ مستقیم)
                </Text>
              </View>
            </Pressable>
          ))
        ) : (
          displayed.map((item) => {
            const isNeshasst = item.type.startsWith("neshasst");
            const isAvailReminder = item.type === "availability_reminder" && Boolean(item.propertyId);
            return (
              <Pressable
                key={item.id}
                onPress={() => void handleMarkRead(item)}
                style={[styles.notifCard, !item.isRead && styles.notifCardUnread]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowCenter}>
                    {!item.isRead ? <View style={styles.unreadDot} /> : null}
                    <Text style={styles.notifTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>{formatRelativeTimeFa(item.createdAt)}</Text>
                </View>
                <Text style={styles.notifBody}>{item.message}</Text>

                <View style={styles.actionRow}>
                  {isNeshasst ? (
                    <Pressable
                      onPress={() => {
                        void handleMarkRead(item);
                        router.push("/neshasst" as never);
                      }}
                      style={styles.inlineActionAmber}
                    >
                      <Video size={13} color="#020617" />
                      <Text style={styles.inlineActionDarkText}>ورود به اتاق نشست</Text>
                    </Pressable>
                  ) : isAvailReminder && item.propertyId ? (
                    <Pressable
                      onPress={() => {
                        void handleMarkRead(item);
                        router.push({
                          pathname: "/(tabs)/submit",
                          params: { editId: String(item.propertyId) },
                        });
                      }}
                      style={styles.inlineActionSky}
                    >
                      <Edit3 size={13} color={COLORS.skyLight} />
                      <Text style={styles.inlineActionSkyText}>مدیریت / ویرایش آگهی</Text>
                    </Pressable>
                  ) : item.propertyId ? (
                    <Pressable
                      onPress={() => {
                        void handleMarkRead(item);
                        router.push(`/property/${item.propertyId}`);
                      }}
                      style={styles.inlineActionSky}
                    >
                      <Text style={styles.inlineActionSkyText}>مشاهده آگهی</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    height: 58,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  readAllBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(14,165,233,0.12)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  tabs: { flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnOfficial: { backgroundColor: COLORS.skyLight, borderColor: COLORS.skyLight },
  tabBtnAll: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  tabText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  content: { padding: 14, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  ctaBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
  },
  ctaText: { fontFamily: FONTS.black, fontSize: 13, color: "#020617" },
  emptyBox: { alignItems: "center", justifyContent: "center", paddingVertical: 50, gap: 10 },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  officialCard: {
    backgroundColor: "#0c1428",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.28)",
    borderRadius: RADIUS.lg,
    padding: 15,
    gap: 9,
  },
  officialCardUnread: {
    borderColor: "#38bdf8",
    shadowColor: "#0ea5e9",
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  officialHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  officialLogo: { width: 38, height: 38, borderRadius: 12 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  brandName: { fontFamily: FONTS.black, fontSize: 13, color: "#7dd3fc" },
  officialTitle: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary },
  officialBody: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 20, color: COLORS.textSecondary },
  oneWayFooter: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.2)",
  },
  oneWayText: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.skyLight },
  notifCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 6,
  },
  notifCardUnread: {
    borderColor: COLORS.borderAmber,
    backgroundColor: "rgba(30,41,59,0.65)",
  },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  rowCenter: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.amber },
  notifTitle: { flex: 1, fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary },
  timeText: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted },
  notifBody: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19, color: COLORS.textSecondary },
  actionRow: { flexDirection: "row", marginTop: 4 },
  inlineActionAmber: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.amber,
  },
  inlineActionDarkText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
  inlineActionSky: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(14,165,233,0.14)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.35)",
  },
  inlineActionSkyText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.skyLight },
});
