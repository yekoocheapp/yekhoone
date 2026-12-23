import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Lock } from "lucide-react-native";
import { formatRelativeTimeFa, toPersianDigits } from "@yekhoone/shared";
import { useApp } from "../../src/context/AppContext";
import { apiClient } from "../../src/services/api";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

export default function ChatListScreen() {
  const router = useRouter();
  const { user } = useApp();

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiClient.getConversations(),
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Lock size={34} color={COLORS.amber} />
        <Text style={styles.emptyTitle}>برای دسترسی به چت امن وارد حساب شوید</Text>
        <Pressable onPress={() => router.push("/auth")} style={styles.cta}>
          <Text style={styles.ctaText}>ورود / ثبت‌نام</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (user.isRestrictedAsGuest) {
    return (
      <SafeAreaView style={styles.center}>
        <Lock size={34} color={COLORS.amberLight} />
        <Text style={styles.emptyTitle}>حساب شما در انتظار تأیید دپارتمان املاک است</Text>
        <Text style={styles.emptySub}>
          تا زمان تأیید مدیریت دپارتمان یا تغییر وضعیت به مشاور شخصی مستقل، امکان استفاده از چت وجود ندارد.
        </Text>
        <Pressable onPress={() => router.push("/(tabs)/profile")} style={styles.cta}>
          <Text style={styles.ctaText}>مدیریت عضویت در پروفایل</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const conversations = data?.conversations || [];

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <MessageSquare size={20} color={COLORS.amber} />
        <Text style={styles.headerTitle}>گفتگوهای ملکی</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.amber} />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={COLORS.amber}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/chat/${item.id}`)}
              style={styles.row}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(item.otherParty?.fullName || "ک").slice(0, 1)}
                </Text>
                {item.otherParty?.isOnline && <View style={styles.onlineDot} />}
              </View>

              <View style={styles.info}>
                <View style={styles.topLine}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.otherParty?.fullName || "کاربر یه خونه"}
                  </Text>
                  <Text style={styles.time}>
                    {formatRelativeTimeFa(item.lastMessage?.createdAt || item.updatedAt)}
                  </Text>
                </View>

                <Text style={styles.propTitle} numberOfLines={1}>
                  {item.property?.title || `آگهی شماره ${toPersianDigits(item.propertyId)}`}
                </Text>

                <View style={styles.bottomLine}>
                  <Text style={styles.preview} numberOfLines={1}>
                    {item.lastMessage?.body || "گفتگو را شروع کنید..."}
                  </Text>
                  {Boolean(item.unreadCount && item.unreadCount > 0) && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>{toPersianDigits(item.unreadCount)}</Text>
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>هنوز گفتگویی ثبت نشده است</Text>
              <Text style={styles.emptySub}>
                از صفحه هر آگهی می‌توانید چت مستقیم با مالک یا مشاور را شروع کنید.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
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
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: FONTS.black, fontSize: 18, color: COLORS.amberLight },
  onlineDot: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.emerald,
    borderWidth: 2,
    borderColor: COLORS.bg,
  },
  info: { flex: 1, gap: 3 },
  topLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary, flex: 1 },
  time: { fontFamily: FONTS.regular, fontSize: 10, color: COLORS.textMuted },
  propTitle: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amber },
  bottomLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  preview: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, flex: 1 },
  unreadBadge: {
    backgroundColor: COLORS.amber,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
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
