import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { ArrowRight, MapPin, Send } from "lucide-react-native";
import { formatRelativeTimeFa, type ChatMessageItem } from "@yekhoone/shared";
import { apiClient } from "../../src/services/api";
import { useApp } from "../../src/context/AppContext";
import { useKeyboardInset } from "../../src/hooks/useKeyboardInset";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useApp();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList<ChatMessageItem>>(null);
  const { keyboardInset, isKeyboardVisible } = useKeyboardInset({ includesSafeAreaBottom: true });

  const { data } = useQuery({
    queryKey: ["chat-messages", id],
    queryFn: () => apiClient.getMessages(id || ""),
    enabled: Boolean(id),
    refetchInterval: 4000,
  });

  const messages = data?.messages || [];

  useEffect(() => {
    if (messages.length === 0) return;
    const t = setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
    return () => clearTimeout(t);
  }, [isKeyboardVisible, messages.length]);

  const handleSend = async () => {
    if (!text.trim() || !id || sending) return;
    const body = text.trim();
    setText("");
    setSending(true);
    try {
      await apiClient.sendMessage(id, { body, messageType: "text" });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      queryClient.invalidateQueries({ queryKey: ["chat-messages", id] });
    } catch (e: unknown) {
      Alert.alert("خطا", e instanceof Error ? e.message : "ارسال پیام ناموفق بود.");
    } finally {
      setSending(false);
    }
  };

  const handleSendLocation = async () => {
    if (!id) return;
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    await apiClient.sendMessage(id, {
      body: "موقعیت مکانی ارسال شد",
      messageType: "location",
      locationLat: pos.coords.latitude,
      locationLng: pos.coords.longitude,
      locationLabel: "موقعیت فعلی ارسال‌شده از اپلیکیشن یه خونه",
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    queryClient.invalidateQueries({ queryKey: ["chat-messages", id] });
  };

  return (
    <View style={[styles.root, { paddingBottom: keyboardInset }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)");
            }
          }}
          style={styles.backBtn}
        >
          <ArrowRight size={18} color={COLORS.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>گفتگوی زنده یه خونه</Text>
      </View>

      <View style={styles.flex}>
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() => {
            if (messages.length > 0) {
              flatListRef.current?.scrollToEnd({ animated: true });
            }
          }}
          renderItem={({ item }) => {
            const mine = item.senderId === user?.id;
            return (
              <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                {item.messageType === "location" && (
                  <View style={styles.locTag}>
                    <MapPin size={13} color={mine ? "#020617" : COLORS.amber} />
                    <Text style={[styles.locTagText, mine && { color: "#020617" }]}>
                      موقعیت مکانی روی نقشه
                    </Text>
                  </View>
                )}
                <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                  {item.body}
                </Text>
                <Text style={[styles.bubbleTime, mine && { color: "rgba(2,6,23,0.7)" }]}>
                  {formatRelativeTimeFa(item.createdAt)}
                </Text>
              </View>
            );
          }}
        />

        <View style={styles.composer}>
          <Pressable onPress={handleSendLocation} style={styles.locBtn}>
            <MapPin size={18} color={COLORS.amberLight} />
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            onFocus={() => {
              setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
              }, 120);
            }}
            placeholder="پیام خود را بنویسید..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            style={styles.input}
          />
          <Pressable onPress={handleSend} disabled={sending} style={styles.sendBtn}>
            <Send size={17} color="#020617" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary },
  list: { padding: 14, gap: 10 },
  bubble: {
    maxWidth: "82%",
    padding: 12,
    borderRadius: 16,
    gap: 4,
  },
  bubbleMine: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.amber,
  },
  bubbleOther: {
    alignSelf: "flex-end",
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  locTag: { flexDirection: "row", alignItems: "center", gap: 4 },
  locTagText: { fontFamily: FONTS.black, fontSize: 11, color: COLORS.amberLight },
  bubbleText: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textPrimary, lineHeight: 22 },
  bubbleTextMine: { color: "#020617", fontFamily: FONTS.bold },
  bubbleTime: { fontFamily: FONTS.regular, fontSize: 9, color: COLORS.textMuted },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  locBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
    textAlignVertical: "center",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
});
