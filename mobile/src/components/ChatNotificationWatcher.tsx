import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import { Bell, MessageSquare, X } from "lucide-react-native";
import { apiClient } from "../services/api";
import { useApp } from "../context/AppContext";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";

// Ensure foreground OS notifications always display banner + sound + badge
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const AVATAR_PALETTE = [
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
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function formatMessagePreview(msg?: { body?: string; messageType?: string } | null): string {
  if (!msg) return "پیام جدید";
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

interface ToastState {
  kind: "chat" | "notification";
  targetRoute: string;
  senderName: string;
  propertyTitle: string;
  preview: string;
  avatarColor: string;
}

export function ChatNotificationWatcher() {
  const { user, setUnreadChatCount, setUnreadNotificationCount } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const pathnameRef = useRef(pathname);
  const lastSeenMapRef = useRef<Map<string, string>>(new Map());
  const seededRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifSeededRef = useRef(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slideAnim = useRef(new Animated.Value(-120)).current;
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const hideToast = () => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    Animated.timing(slideAnim, {
      toValue: -120,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setToast(null));
  };

  const showToast = (next: ToastState) => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
    }
    setToast(next);
    slideAnim.setValue(-120);
    Animated.spring(slideAnim, {
      toValue: 0,
      friction: 7,
      tension: 65,
      useNativeDriver: true,
    }).start();
    dismissTimerRef.current = setTimeout(() => {
      hideToast();
    }, 4500);
  };

  // Setup Android high-priority notification channels + tap deep-linking
  useEffect(() => {
    if (Platform.OS === "android") {
      Notifications.setNotificationChannelAsync("chat-messages", {
        name: "پیام‌های چت یه خونه",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: "#f59e0b",
      }).catch(() => undefined);
      Notifications.setNotificationChannelAsync("system-alerts", {
        name: "اعلان‌ها و هشدارهای رسمی یه خونه",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 220, 100, 220],
        lightColor: "#38bdf8",
      }).catch(() => undefined);
    }

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { conversationId?: string; targetRoute?: string; notifType?: string; propertyId?: number }
        | undefined;
      if (data?.targetRoute) {
        router.push(data.targetRoute as never);
      } else if (data?.conversationId) {
        router.push(`/chat/${data.conversationId}`);
      } else if (data?.notifType?.startsWith("neshasst")) {
        router.push("/neshasst" as never);
      } else if (data?.propertyId) {
        router.push(`/property/${data.propertyId}`);
      }
    });

    return () => {
      sub.remove();
    };
  }, [router]);

  // Reset tracking when user changes or logs out
  useEffect(() => {
    if (!user || user.isRestrictedAsGuest) {
      seededRef.current = false;
      lastSeenMapRef.current.clear();
      notifSeededRef.current = false;
      seenNotifIdsRef.current.clear();
      setUnreadChatCount(0);
      setUnreadNotificationCount(0);
      return;
    }

    let cancelled = false;
    let appActive = AppState.currentState === "active";

    // Request OS notification permission once logged in
    Notifications.getPermissionsAsync()
      .then(({ status }) => {
        if (status === "undetermined") {
          return Notifications.requestPermissionsAsync();
        }
        return undefined;
      })
      .catch(() => undefined);

    const poll = async () => {
      if (cancelled || !appActive) return;
      try {
        const res = await apiClient.getConversations();
        if (cancelled || !res?.conversations) return;

        queryClient.setQueryData(["conversations"], res);

        const totalUnread = res.conversations.reduce(
          (sum, c) => sum + Number(c.unreadCount || 0),
          0
        );
        setUnreadChatCount(totalUnread);
        Notifications.setBadgeCountAsync(totalUnread).catch(() => undefined);

        const map = lastSeenMapRef.current;

        if (!seededRef.current) {
          for (const c of res.conversations) {
            if (c.lastMessage?.id) {
              map.set(c.id, c.lastMessage.id);
            }
          }
          seededRef.current = true;
          return;
        }

        for (const c of res.conversations) {
          const last = c.lastMessage;
          if (!last?.id) continue;
          const prevId = map.get(c.id);
          if (prevId === last.id) continue;

          map.set(c.id, last.id);

          // Only notify on genuine incoming messages from someone else
          if (last.senderId === user.id) continue;

          // Always refresh the active thread immediately
          void queryClient.invalidateQueries({ queryKey: ["chat-messages", c.id] });

          const currentPath = pathnameRef.current || "";
          if (currentPath === `/chat/${c.id}`) {
            continue;
          }

          const senderName = c.otherParty?.fullName || "کاربر یه خونه";
          const propertyTitle = c.property?.title || "گفتگوی ملکی";
          const preview = formatMessagePreview(last);

          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
            () => undefined
          );

          showToast({
            kind: "chat",
            targetRoute: `/chat/${c.id}`,
            senderName,
            propertyTitle,
            preview,
            avatarColor: getAvatarColor(c.otherParty?.id || senderName),
          });

          Notifications.scheduleNotificationAsync({
            content: {
              title: senderName,
              subtitle: propertyTitle,
              body: preview,
              ...(Platform.OS === "ios" ? { sound: true } : {}),
              data: {
                type: "chat",
                conversationId: c.id,
                propertyId: c.propertyId,
                targetRoute: `/chat/${c.id}`,
              },
              ...(Platform.OS === "android" ? { channelId: "chat-messages" } : {}),
            },
            trigger: null,
          }).catch(() => undefined);
        }
      } catch {
        // Silent retry next interval
      }

      // Also poll system / Neshasst / official support notifications
      try {
        const nRes = await apiClient.getNotifications();
        if (cancelled || !nRes?.notifications) return;

        queryClient.setQueryData(["notifications", user.id], nRes);
        setUnreadNotificationCount(Number(nRes.unreadCount || 0));

        const seen = seenNotifIdsRef.current;
        if (!notifSeededRef.current) {
          for (const n of nRes.notifications) {
            seen.add(n.id);
          }
          notifSeededRef.current = true;
          return;
        }

        for (const n of nRes.notifications) {
          if (seen.has(n.id)) continue;
          seen.add(n.id);
          if (n.isRead) continue;

          const targetRoute = n.type.startsWith("neshasst")
            ? "/neshasst"
            : n.type.startsWith("system_") ||
                n.type.startsWith("offender_") ||
                n.type === "report_resolved" ||
                n.type === "ticket_reply" ||
                n.type === "admin_notice" ||
                n.type === "moderation_notice"
              ? "/notifications"
              : n.propertyId
                ? `/property/${n.propertyId}`
                : "/notifications";

          const accentColor = n.type.startsWith("offender_")
            ? "#e11d48"
            : n.type.startsWith("neshasst")
              ? "#f59e0b"
              : "#0ea5e9";

          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
            () => undefined
          );

          showToast({
            kind: "notification",
            targetRoute,
            senderName: n.title,
            propertyTitle: "اعلان سامانه یه‌خونه",
            preview: n.message,
            avatarColor: accentColor,
          });

          Notifications.scheduleNotificationAsync({
            content: {
              title: n.title,
              body: n.message,
              ...(Platform.OS === "ios" ? { sound: true } : {}),
              data: {
                notifType: n.type,
                propertyId: n.propertyId ?? undefined,
                targetRoute,
              },
              ...(Platform.OS === "android" ? { channelId: "system-alerts" } : {}),
            },
            trigger: null,
          }).catch(() => undefined);
        }
      } catch {
        // Silent retry next interval
      }
    };

    void poll();
    const interval = setInterval(() => {
      void poll();
    }, 5000);

    const appSub = AppState.addEventListener("change", (nextState) => {
      appActive = nextState === "active";
      if (appActive) {
        void poll();
      }
    });

    return () => {
      cancelled = true;
      clearInterval(interval);
      appSub.remove();
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.isRestrictedAsGuest]);

  if (!toast) return null;

  return (
    <Animated.View
      style={[
        styles.toastWrap,
        { transform: [{ translateY: slideAnim }] },
      ]}
    >
      <Pressable
        onPress={() => {
          const targetRoute = toast.targetRoute;
          hideToast();
          router.push(targetRoute as never);
        }}
        style={styles.toastCard}
      >
        <View style={[styles.avatar, { backgroundColor: toast.avatarColor }]}>
          <Text style={styles.avatarText}>
            {toast.kind === "notification"
              ? "ی"
              : (toast.senderName || "ک").trim().slice(0, 1)}
          </Text>
        </View>

        <View style={styles.toastBody}>
          <View style={styles.toastTitleRow}>
            {toast.kind === "notification" ? (
              <Bell size={12} color={COLORS.skyLight} />
            ) : (
              <MessageSquare size={12} color={COLORS.amber} />
            )}
            <Text style={styles.senderName} numberOfLines={1}>
              {toast.senderName}
            </Text>
          </View>
          <Text style={styles.propTitle} numberOfLines={1}>
            {toast.propertyTitle}
          </Text>
          <Text style={styles.preview} numberOfLines={1}>
            {toast.preview}
          </Text>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            hideToast();
          }}
          hitSlop={10}
          style={styles.closeBtn}
        >
          <X size={15} color={COLORS.textMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: "absolute",
    top: 8,
    left: 12,
    right: 12,
    zIndex: 9999,
  },
  toastCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(15, 23, 42, 0.96)",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: FONTS.black,
    fontSize: 16,
    color: "#ffffff",
  },
  toastBody: {
    flex: 1,
    gap: 1,
  },
  toastTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  senderName: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: "right",
  },
  propTitle: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  preview: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  closeBtn: {
    padding: 4,
  },
});
