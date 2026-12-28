import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import {
  ArrowRight,
  Bell,
  CheckCheck,
  CheckSquare,
  Edit3,
  Lock,
  LogIn,
  ShieldCheck,
  Square,
  Trash2,
  Video,
  X,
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
  const queryClient = useQueryClient();
  const { user, setUnreadNotificationCount } = useApp();
  const [tab, setTab] = useState<"all" | "official">("all");
  const [markingAll, setMarkingAll] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const res = await apiClient.getNotifications();
      setUnreadNotificationCount(res.unreadCount || 0);
      return res;
    },
    enabled: Boolean(user),
  });

  const notifications = useMemo(() => data?.notifications || [], [data?.notifications]);
  const officialList = useMemo(
    () => notifications.filter((n) => isOfficialNotification(n)),
    [notifications]
  );

  const displayed = tab === "official" ? officialList : notifications;
  const unreadCount = data?.unreadCount || 0;

  const allSelected =
    displayed.length > 0 && displayed.every((item) => selectedIds.includes(item.id));

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const toggleSelectId = (id: string) => {
    setSelectionMode(true);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(displayed.map((item) => item.id));
    }
  };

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

  const runDelete = async (opts: {
    id?: string;
    ids?: string[];
    all?: boolean;
    scope?: "all" | "official";
  }) => {
    setDeleting(true);
    try {
      const res = await apiClient.deleteNotifications(opts);
      setUnreadNotificationCount(res.unreadCount ?? 0);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined
      );
      if (opts.all) {
        exitSelectionMode();
      } else if (opts.ids) {
        exitSelectionMode();
      } else if (opts.id) {
        setSelectedIds((prev) => prev.filter((x) => x !== opts.id));
      }
      await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    } catch (e: unknown) {
      Alert.alert(
        "خطا",
        e instanceof Error ? e.message : "حذف اعلان انجام نشد."
      );
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteSingle = (item: NotificationItem) => {
    Alert.alert(
      "حذف پیام",
      `آیا از حذف «${item.title}» مطمئن هستید؟`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: () => void runDelete({ id: item.id }),
        },
      ]
    );
  };

  const confirmDeleteSelected = () => {
    if (selectedIds.length === 0 || deleting) return;
    Alert.alert(
      "حذف موارد انتخاب‌شده",
      `آیا از حذف ${toPersianDigits(selectedIds.length)} پیام انتخاب‌شده مطمئن هستید؟`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بله، حذف شود",
          style: "destructive",
          onPress: () => void runDelete({ ids: selectedIds }),
        },
      ]
    );
  };

  const confirmDeleteAll = () => {
    if (displayed.length === 0 || deleting) return;
    const isOfficialTab = tab === "official";
    Alert.alert(
      isOfficialTab ? "پاک کردن همه پیام‌های رسمی" : "پاک کردن همه اعلان‌ها",
      isOfficialTab
        ? `آیا از حذف همه ${toPersianDigits(officialList.length)} پیام رسمی پشتیبانی یه‌خونه مطمئن هستید؟`
        : `آیا از حذف همه ${toPersianDigits(notifications.length)} اعلان مطمئن هستید؟`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "پاک کردن همه",
          style: "destructive",
          onPress: () =>
            void runDelete({
              all: true,
              scope: isOfficialTab ? "official" : "all",
            }),
        },
      ]
    );
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  };

  if (!user) {
    return (
      <View style={styles.root}>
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
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        {selectionMode ? (
          <View style={styles.selectionBar}>
            <Pressable
              onPress={exitSelectionMode}
              style={styles.backBtn}
              hitSlop={6}
            >
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
            <Text style={styles.selCountText}>
              {toPersianDigits(selectedIds.length)} انتخاب شده
            </Text>
            <View style={styles.selActions}>
              <Pressable onPress={toggleSelectAll} style={styles.selAllBtn}>
                {allSelected ? (
                  <CheckSquare size={14} color={COLORS.amberLight} />
                ) : (
                  <Square size={14} color={COLORS.textSecondary} />
                )}
                <Text style={styles.selAllText}>
                  {allSelected ? "لغو همه" : "همه"}
                </Text>
              </Pressable>
              <Pressable
                onPress={confirmDeleteSelected}
                disabled={deleting || selectedIds.length === 0}
                style={[
                  styles.selDeleteBtn,
                  (deleting || selectedIds.length === 0) && { opacity: 0.45 },
                ]}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Trash2 size={14} color="#ffffff" />
                    <Text style={styles.selDeleteText}>حذف</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <Pressable onPress={handleBack} style={styles.backBtn}>
              <ArrowRight size={19} color={COLORS.amberLight} />
            </Pressable>
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                اعلان‌ها و پشتیبانی یه‌خونه
              </Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                disabled={displayed.length === 0 || deleting}
                onPress={() => setSelectionMode(true)}
                style={[
                  styles.iconActionBtn,
                  (displayed.length === 0 || deleting) && { opacity: 0.4 },
                ]}
                accessibilityLabel="انتخاب چندتایی"
              >
                <CheckSquare size={15} color={COLORS.textSecondary} />
              </Pressable>
              <Pressable
                disabled={markingAll || unreadCount === 0}
                onPress={() => void handleMarkAllRead()}
                style={[
                  styles.readAllBtn,
                  (markingAll || unreadCount === 0) && { opacity: 0.4 },
                ]}
                accessibilityLabel="خواندن همه"
              >
                <CheckCheck size={15} color={COLORS.skyLight} />
              </Pressable>
              <Pressable
                disabled={displayed.length === 0 || deleting}
                onPress={confirmDeleteAll}
                style={[
                  styles.deleteAllIconBtn,
                  (displayed.length === 0 || deleting) && { opacity: 0.4 },
                ]}
                accessibilityLabel="پاک کردن همه"
              >
                <Trash2 size={15} color="#fda4af" />
              </Pressable>
            </View>
          </>
        )}
      </View>

      {/* Segmented Tabs: All Notifications on Right, Official Messages on Left (RTL) */}
      <View style={styles.tabs}>
        <Pressable
          onPress={() => {
            setTab("all");
            exitSelectionMode();
          }}
          style={[styles.tabBtn, tab === "all" && styles.tabBtnAll]}
        >
          <Bell size={14} color={tab === "all" ? "#020617" : COLORS.amberLight} />
          <Text style={[styles.tabText, tab === "all" && { color: "#020617" }]}>
            همه اعلان‌ها ({toPersianDigits(notifications.length)})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setTab("official");
            exitSelectionMode();
          }}
          style={[styles.tabBtn, tab === "official" && styles.tabBtnOfficial]}
        >
          <ShieldCheck size={14} color={tab === "official" ? "#020617" : COLORS.skyLight} />
          <Text style={[styles.tabText, tab === "official" && { color: "#020617" }]}>
            پیام‌های رسمی یه‌خونه ({toPersianDigits(officialList.length)})
          </Text>
        </Pressable>
      </View>

      {/* Quick Hint / Delete All Strip when items exist */}
      {!selectionMode && displayed.length > 0 ? (
        <View style={styles.utilityStrip}>
          <Text style={styles.utilityHint}>
            برای انتخاب چندتایی، روی پیام نگه دارید
          </Text>
          <Pressable
            onPress={confirmDeleteAll}
            disabled={deleting}
            style={styles.utilityDeleteAllBtn}
          >
            <Trash2 size={12} color="#fda4af" />
            <Text style={styles.utilityDeleteAllText}>
              {tab === "official" ? "پاک کردن همه پیام‌های رسمی" : "پاک کردن همه"}
            </Text>
          </Pressable>
        </View>
      ) : null}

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
          displayed.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  if (selectionMode) toggleSelectId(item.id);
                  else void handleMarkRead(item);
                }}
                onLongPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                    () => undefined
                  );
                  toggleSelectId(item.id);
                }}
                delayLongPress={240}
                style={[
                  styles.officialCard,
                  !item.isRead && styles.officialCardUnread,
                  isSelected && styles.cardSelected,
                ]}
              >
                <View style={styles.officialHead}>
                  {selectionMode ? (
                    <View style={styles.checkBoxWrap}>
                      {isSelected ? (
                        <CheckSquare size={20} color={COLORS.amber} />
                      ) : (
                        <Square size={20} color={COLORS.textMuted} />
                      )}
                    </View>
                  ) : null}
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
                  {!selectionMode ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        confirmDeleteSingle(item);
                      }}
                      hitSlop={8}
                      style={styles.itemDeleteBtn}
                      accessibilityLabel="حذف پیام"
                    >
                      <Trash2 size={15} color="#fda4af" />
                    </Pressable>
                  ) : null}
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
            );
          })
        ) : (
          displayed.map((item) => {
            const isNeshasst = item.type.startsWith("neshasst");
            const isAvailReminder =
              item.type === "availability_reminder" && Boolean(item.propertyId);
            const isSelected = selectedIds.includes(item.id);
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  if (selectionMode) toggleSelectId(item.id);
                  else void handleMarkRead(item);
                }}
                onLongPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                    () => undefined
                  );
                  toggleSelectId(item.id);
                }}
                delayLongPress={240}
                style={[
                  styles.notifCard,
                  !item.isRead && styles.notifCardUnread,
                  isSelected && styles.cardSelected,
                ]}
              >
                <View style={styles.rowBetween}>
                  {selectionMode ? (
                    <View style={styles.checkBoxWrap}>
                      {isSelected ? (
                        <CheckSquare size={20} color={COLORS.amber} />
                      ) : (
                        <Square size={20} color={COLORS.textMuted} />
                      )}
                    </View>
                  ) : null}
                  <View style={styles.rowCenter}>
                    {!item.isRead ? <View style={styles.unreadDot} /> : null}
                    <Text style={styles.notifTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>{formatRelativeTimeFa(item.createdAt)}</Text>
                  {!selectionMode ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        confirmDeleteSingle(item);
                      }}
                      hitSlop={8}
                      style={styles.itemDeleteBtn}
                      accessibilityLabel="حذف اعلان"
                    >
                      <Trash2 size={15} color="#fda4af" />
                    </Pressable>
                  ) : null}
                </View>
                <Text style={styles.notifBody}>{item.message}</Text>

                {!selectionMode ? (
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
                ) : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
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
    gap: 8,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  readAllBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(14,165,233,0.12)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteAllIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(244,63,94,0.12)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.32)",
    alignItems: "center",
    justifyContent: "center",
  },
  selectionBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  selCountText: {
    flex: 1,
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  selActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  selAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selAllText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textPrimary,
  },
  selDeleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.rose,
  },
  selDeleteText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: "#ffffff",
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary },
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
  utilityStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 2,
  },
  utilityHint: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: COLORS.textMuted,
  },
  utilityDeleteAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(244,63,94,0.1)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.28)",
  },
  utilityDeleteAllText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: "#fda4af",
  },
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
  checkBoxWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  itemDeleteBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: "rgba(244,63,94,0.1)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.25)",
    alignItems: "center",
    justifyContent: "center",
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
  cardSelected: {
    borderColor: COLORS.amber,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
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
