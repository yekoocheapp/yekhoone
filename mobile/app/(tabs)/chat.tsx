import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import {
  Ban,
  CheckSquare,
  Lock,
  MessageSquare,
  Search,
  Square,
  Trash2,
  Video,
  X,
} from "lucide-react-native";
import {
  formatRelativeTimeFa,
  getRoleLabelFa,
  toPersianDigits,
} from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { MobileModuleGate } from "../../src/components/MobileModuleGate";
import { apiClient } from "../../src/services/api";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

const AVATAR_COLORS = [
  "#0ea5e9",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#14b8a6",
  "#6366f1",
  "#ef4444",
];

function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getMessagePreview(msg?: { body?: string; messageType?: string } | null): string {
  if (!msg) return "گفتگو را شروع کنید...";
  if (msg.body && msg.body.trim()) return msg.body.trim();
  switch (msg.messageType) {
    case "image":
      return "📷 تصویر";
    case "voice":
      return "🎤 پیام صوتی";
    case "document":
      return "📎 فایل پیوست";
    case "location":
      return "📍 موقعیت مکانی";
    default:
      return "پیام جدید";
  }
}

export default function ChatListScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, unreadChatCount, authenticateBiometric, isModuleEnabled } = useApp();
  const liveChatEnabled = isModuleEnabled("liveChat");
  const neshasstEnabled = isModuleEnabled("neshasst");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  const selectionMode = selectedIds.length > 0;

  const { data: neshasstData } = useQuery({
    queryKey: ["neshasst-sessions-badge", user?.id],
    queryFn: () => apiClient.getNeshasstSessions(),
    enabled: Boolean(user && !user.isRestrictedAsGuest && neshasstEnabled),
    refetchInterval: 30_000,
    retry: 0,
  });

  const activeNeshasstCount = useMemo(() => {
    const list = neshasstData?.sessions || [];
    return list.filter((s) => s.status === "live" || s.status === "scheduled").length;
  }, [neshasstData?.sessions]);

  const openNeshasstWithBiometrics = async () => {
    const ok = await authenticateBiometric(
      "احراز هویت بیومتریک برای ورود به اتاق نشست قرارداد"
    );
    if (ok) {
      router.push("/neshasst" as never);
    } else {
      Alert.alert("تأیید نشد", "احراز هویت بیومتریک لغو یا ناموفق بود.");
    }
  };

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiClient.getConversations(),
    enabled: Boolean(user && !user.isRestrictedAsGuest && liveChatEnabled),
    refetchInterval: 8_000,
  });

  const filteredConversations = useMemo(() => {
    const raw = data?.conversations || [];
    const q = search.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter((c) => {
      const hay = `${c.otherParty?.fullName || ""} ${c.property?.title || ""} ${c.lastMessage?.body || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [data?.conversations, search]);

  const allSelected =
    filteredConversations.length > 0 &&
    filteredConversations.every((c) => selectedIds.includes(c.id));

  const toggleSelectId = (convId: string) => {
    setSelectedIds((prev) =>
      prev.includes(convId) ? prev.filter((x) => x !== convId) : [...prev, convId]
    );
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredConversations.map((c) => c.id));
    }
  };

  const confirmDeleteSelected = () => {
    if (selectedIds.length === 0 || deleting) return;
    const countLabel = toPersianDigits(selectedIds.length);
    Alert.alert(
      "حذف گفتگوها",
      `آیا از حذف ${countLabel} گفتگوی انتخاب‌شده مطمئن هستید؟`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "بله، حذف شود",
          style: "destructive",
          onPress: () => {
            setDeleting(true);
            apiClient
              .deleteConversations({ ids: selectedIds })
              .then(() => {
                setSelectedIds([]);
                void queryClient.invalidateQueries({ queryKey: ["conversations"] });
              })
              .catch((e: unknown) => {
                Alert.alert(
                  "خطا",
                  e instanceof Error ? e.message : "حذف گفتگوها ناموفق بود."
                );
              })
              .finally(() => setDeleting(false));
          },
        },
      ]
    );
  };

  if (!liveChatEnabled) {
    return (
      <MobileModuleGate moduleId="liveChat" backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <Lock size={34} color={COLORS.amber} />
        <Text style={styles.emptyTitle}>برای دسترسی به چت امن وارد حساب شوید</Text>
        <Pressable onPress={() => router.push("/auth")} style={styles.cta}>
          <Text style={styles.ctaText}>ورود / ثبت‌نام</Text>
        </Pressable>
      </View>
    );
  }

  if (user.isRestrictedAsGuest) {
    return (
      <View style={styles.center}>
        <Lock size={34} color={COLORS.amberLight} />
        <Text style={styles.emptyTitle}>حساب شما در انتظار تأیید دپارتمان املاک است</Text>
        <Text style={styles.emptySub}>
          تا زمان تأیید مدیریت دپارتمان یا تغییر وضعیت به مشاور شخصی مستقل، امکان استفاده از چت وجود ندارد.
        </Text>
        <Pressable onPress={() => router.push("/(tabs)/profile")} style={styles.cta}>
          <Text style={styles.ctaText}>مدیریت عضویت در پروفایل</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        {selectionMode ? (
          <View style={styles.selectionBar}>
            <Pressable
              onPress={() => setSelectedIds([])}
              style={styles.selIconBtn}
              hitSlop={8}
            >
              <X size={19} color={COLORS.textPrimary} />
            </Pressable>

            <Text style={styles.selCountText}>
              {toPersianDigits(selectedIds.length)} انتخاب شده
            </Text>

            <View style={styles.selActions}>
              <Pressable onPress={toggleSelectAll} style={styles.selAllBtn}>
                {allSelected ? (
                  <CheckSquare size={15} color={COLORS.amberLight} />
                ) : (
                  <Square size={15} color={COLORS.textSecondary} />
                )}
                <Text style={styles.selAllText}>
                  {allSelected ? "لغو همه" : "انتخاب همه"}
                </Text>
              </Pressable>

              <Pressable
                onPress={confirmDeleteSelected}
                disabled={deleting}
                style={styles.selDeleteBtn}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Trash2 size={15} color="#ffffff" />
                    <Text style={styles.selDeleteText}>حذف</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.headerTop}>
            <View style={styles.titleRow}>
              <MessageSquare size={20} color={COLORS.amber} />
              <Text style={styles.headerTitle}>گفتگوهای یه خونه</Text>
              {unreadChatCount > 0 ? (
                <View style={styles.headerUnreadPill}>
                  <Text style={styles.headerUnreadText}>
                    {toPersianDigits(unreadChatCount)} پیام جدید
                  </Text>
                </View>
              ) : null}
            </View>
            {neshasstEnabled ? (
              <Pressable
                onPress={() => void openNeshasstWithBiometrics()}
                style={styles.neshasstBtn}
                hitSlop={6}
              >
                <Video size={14} color={COLORS.amberLight} />
                <Text style={styles.neshasstBtnText}>اتاق نشست</Text>
                {activeNeshasstCount > 0 ? (
                  <View style={styles.neshasstCountBadge}>
                    <Text style={styles.neshasstCountText}>
                      {toPersianDigits(activeNeshasstCount)}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        )}

        <View style={styles.searchBar}>
          <Search size={15} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="جستجو در نام کاربر یا عنوان آگهی..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <X size={15} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.amber} />
        </View>
      ) : (
        <FlatList
          data={filteredConversations}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={COLORS.amber}
            />
          }
          renderItem={({ item }) => {
            const name = item.otherParty?.fullName || "کاربر یه خونه";
            const avatarBg = getAvatarColor(item.otherParty?.id || name);
            const roleLabel = item.otherParty?.role ? getRoleLabelFa(item.otherParty.role) : "";
            const isMineLast = item.lastMessage?.senderId === user.id;
            const preview = getMessagePreview(item.lastMessage);
            const hasUnread = Boolean(item.unreadCount && item.unreadCount > 0);
            const isSelected = selectedIds.includes(item.id);

            return (
              <Pressable
                onPress={() => {
                  if (selectionMode) {
                    toggleSelectId(item.id);
                  } else {
                    router.push(`/chat/${item.id}`);
                  }
                }}
                onLongPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                    () => undefined
                  );
                  toggleSelectId(item.id);
                }}
                delayLongPress={260}
                style={({ pressed }) => [
                  styles.row,
                  isSelected && styles.rowSelected,
                  pressed && styles.rowPressed,
                ]}
              >
                {selectionMode ? (
                  <View style={styles.rowCheckWrap}>
                    {isSelected ? (
                      <CheckSquare size={20} color={COLORS.amber} />
                    ) : (
                      <Square size={20} color={COLORS.textMuted} />
                    )}
                  </View>
                ) : null}
                <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
                  <Text style={styles.avatarText}>{name.trim().slice(0, 1) || "ک"}</Text>
                  {item.otherParty?.isOnline ? <View style={styles.onlineDot} /> : null}
                </View>

                <View style={styles.info}>
                  <View style={styles.topLine}>
                    <View style={styles.nameGroup}>
                      <Text style={styles.name} numberOfLines={1}>
                        {name}
                      </Text>
                      {item.isBlockedByMe ? (
                        <View style={styles.blockedTag}>
                          <Ban size={9} color="#fda4af" />
                          <Text style={styles.blockedTagText}>مسدودشده</Text>
                        </View>
                      ) : roleLabel ? (
                        <View style={styles.roleTag}>
                          <Text style={styles.roleTagText}>{roleLabel}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.time, hasUnread && styles.timeUnread]}>
                      {formatRelativeTimeFa(item.lastMessage?.createdAt || item.updatedAt)}
                    </Text>
                  </View>

                  <Text style={styles.propTitle} numberOfLines={1}>
                    {item.property?.title || `آگهی شماره ${toPersianDigits(item.propertyId)}`}
                  </Text>

                  <View style={styles.bottomLine}>
                    <Text
                      style={[
                        styles.preview,
                        hasUnread && styles.previewUnread,
                      ]}
                      numberOfLines={1}
                    >
                      {isMineLast ? `شما: ${preview}` : preview}
                    </Text>
                    {hasUnread ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>
                          {toPersianDigits(item.unreadCount || 0)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {search.trim() ? "گفتگویی با این عبارت پیدا نشد" : "هنوز گفتگویی ثبت نشده است"}
              </Text>
              <Text style={styles.emptySub}>
                از صفحه هر آگهی می‌توانید چت مستقیم با مالک یا مشاور را شروع کنید.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
  headerUnreadPill: {
    backgroundColor: "rgba(244, 63, 94, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.45)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  headerUnreadText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.rose,
  },
  neshasstBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  neshasstBtnText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  neshasstCountBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  neshasstCountText: {
    fontFamily: FONTS.black,
    fontSize: 9.5,
    color: "#020617",
  },
  blockedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(244, 63, 94, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.35)",
  },
  blockedTagText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: "#fda4af",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    height: 38,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.08)",
  },
  rowPressed: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  rowSelected: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
  },
  rowCheckWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  selectionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  selIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceElevated,
  },
  selCountText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: "right",
  },
  selActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  selAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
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
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.rose,
  },
  selDeleteText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: "#ffffff",
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: FONTS.black, fontSize: 19, color: "#ffffff" },
  onlineDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: COLORS.emerald,
    borderWidth: 2,
    borderColor: COLORS.bg,
  },
  info: { flex: 1, gap: 2 },
  topLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  nameGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
  },
  name: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary, flexShrink: 1 },
  roleTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roleTagText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: COLORS.textMuted,
  },
  time: { fontFamily: FONTS.regular, fontSize: 10, color: COLORS.textMuted },
  timeUnread: { color: COLORS.amber, fontFamily: FONTS.bold },
  propTitle: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight, textAlign: "right" },
  bottomLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  preview: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    flex: 1,
    textAlign: "right",
  },
  previewUnread: {
    color: COLORS.textPrimary,
    fontFamily: FONTS.bold,
  },
  unreadBadge: {
    backgroundColor: COLORS.emerald,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadText: { fontFamily: FONTS.black, fontSize: 10, color: "#020617" },
  emptyBox: { padding: 36, alignItems: "center", gap: 8 },
  emptyTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary, textAlign: "center" },
  emptySub: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted, textAlign: "center" },
  cta: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  ctaText: { fontFamily: FONTS.black, fontSize: 13, color: "#020617" },
});
