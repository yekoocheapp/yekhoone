import React, { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import {
  ArrowRight,
  Bookmark,
  Lock,
  LogIn,
  RefreshCw,
} from "lucide-react-native";
import { toPersianDigits, type PropertyItem } from "@yekhoone/shared";
import { useApp } from "../src/context/AppContext";
import { MobileModuleGate } from "../src/components/MobileModuleGate";
import { apiClient } from "../src/services/api";
import { PropertyCard } from "../src/components/PropertyCard";
import { COLORS, FONTS, RADIUS } from "../src/theme/tokens";

function normalizeFavoriteProperty(raw: PropertyItem): PropertyItem {
  const rawImages: unknown = raw.images;
  let images: string[] = [];
  if (Array.isArray(rawImages)) {
    images = rawImages.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
  } else if (typeof rawImages === "string" && rawImages.trim()) {
    try {
      const parsed: unknown = JSON.parse(rawImages);
      if (Array.isArray(parsed)) {
        images = parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
      }
    } catch {
      images = [];
    }
  }

  const rawTags: unknown = raw.tags;
  let tags: string[] = [];
  if (Array.isArray(rawTags)) {
    tags = rawTags.filter((x): x is string => typeof x === "string");
  } else if (typeof rawTags === "string" && rawTags.trim()) {
    try {
      const parsed: unknown = JSON.parse(rawTags);
      if (Array.isArray(parsed)) {
        tags = parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      tags = [];
    }
  }

  const coverImage =
    raw.coverImage ||
    (images.length > 0 ? images[0] : "/property-default-cover.svg");

  return {
    ...raw,
    images: images.length > 0 ? images : [coverImage],
    coverImage,
    tags,
  };
}

export default function FavoritesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, favoriteIds, isFavorite, toggleFavorite, isModuleEnabled } = useApp();
  const favoritesEnabled = isModuleEnabled("favorites");

  const { data, isLoading, isFetching, isRefetching, isError, refetch } = useQuery({
    queryKey: ["favorites", user?.id],
    queryFn: () => apiClient.getFavorites(),
    enabled: Boolean(user && favoritesEnabled),
  });

  useFocusEffect(
    useCallback(() => {
      if (user) {
        void refetch();
      }
    }, [user, refetch])
  );

  const items = useMemo(() => {
    const rawList = data?.favorites || [];
    return rawList.map(normalizeFavoriteProperty);
  }, [data?.favorites]);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/profile");
    }
  };

  const handleToggleFav = async (propertyId: number) => {
    await toggleFavorite(propertyId);
    if (user) {
      await queryClient.invalidateQueries({ queryKey: ["favorites", user.id] });
    }
  };

  const displayCount = user ? items.length : favoriteIds.size;

  if (!favoritesEnabled) {
    return (
      <MobileModuleGate moduleId="favorites" backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={handleGoBack} style={styles.iconBtn} hitSlop={8}>
          <ArrowRight size={19} color={COLORS.amberLight} />
        </Pressable>

        <View style={styles.headerCenter}>
          <View style={styles.titleRow}>
            <Bookmark size={16} color={COLORS.amber} />
            <Text style={styles.headerTitle}>آگهی‌های نشان‌شده</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{toPersianDigits(displayCount)}</Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => {
            if (!user) return;
            Haptics.selectionAsync().catch(() => undefined);
            void refetch();
          }}
          style={[styles.iconBtn, !user && { opacity: 0.45 }]}
          disabled={!user || isFetching}
          hitSlop={8}
        >
          {isFetching ? (
            <ActivityIndicator size="small" color={COLORS.amber} />
          ) : (
            <RefreshCw size={16} color={COLORS.textSecondary} />
          )}
        </Pressable>
      </View>

      {!user ? (
        <View style={styles.center}>
          <View style={styles.emptyCard}>
            <View style={styles.iconCircle}>
              <Lock size={28} color={COLORS.amber} />
            </View>
            <Text style={styles.emptyTitle}>مشاهده آگهی‌های نشان‌شده</Text>
            <Text style={styles.emptySub}>
              برای ذخیره و دسترسی همگام به آگهی‌های نشان‌شده در موبایل و وب، ابتدا وارد حساب کاربری خود شوید.
            </Text>
            <Pressable onPress={() => router.push("/auth")} style={styles.primaryBtn}>
              <LogIn size={16} color="#020617" />
              <Text style={styles.primaryBtnText}>ورود به حساب کاربری</Text>
            </Pressable>
          </View>
        </View>
      ) : isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.amber} />
          <Text style={styles.loadingText}>در حال دریافت نشان‌شده‌ها...</Text>
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>خطا در دریافت لیست نشان‌شده‌ها</Text>
            <Text style={styles.emptySub}>
              اتصال اینترنت یا سرور را بررسی کرده و دوباره تلاش کنید.
            </Text>
            <Pressable onPress={() => void refetch()} style={styles.primaryBtn}>
              <RefreshCw size={15} color="#020617" />
              <Text style={styles.primaryBtnText}>تلاش مجدد</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={items.length === 0 ? styles.emptyListContent : styles.listContent}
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
            <PropertyCard
              item={item}
              isFavorite={isFavorite(item.id)}
              onPress={() => router.push(`/property/${item.id}`)}
              onToggleFavorite={() => void handleToggleFav(item.id)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.iconCircle}>
                <Bookmark size={28} color={COLORS.amber} />
              </View>
              <Text style={styles.emptyTitle}>هنوز آگهی‌ای نشان نکرده‌اید</Text>
              <Text style={styles.emptySub}>
                روی آیکون نشانک کنار هر آگهی بزنید تا در این بخش ذخیره شود و هر زمان راحت‌تر پیدایش کنید.
              </Text>
              <Pressable onPress={() => router.push("/(tabs)")} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>مشاهده آگهی‌ها</Text>
              </Pressable>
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
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  countBadge: {
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: RADIUS.full,
  },
  countText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: COLORS.amberLight,
  },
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  listContent: {
    padding: 14,
    gap: 12,
  },
  emptyListContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  emptyCard: {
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
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontFamily: FONTS.black,
    fontSize: 15.5,
    color: COLORS.textPrimary,
    textAlign: "center",
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  primaryBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.amber,
  },
  primaryBtnText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: "#020617",
  },
});
