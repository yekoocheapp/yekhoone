import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Delete } from "lucide-react-native";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";

interface EmojiPickerTrayProps {
  onSelect: (emoji: string) => void;
  onBackspace: () => void;
}

const EMOJI_CATEGORIES: ReadonlyArray<{
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}> = [
  {
    id: "popular",
    label: "پرکاربرد",
    icon: "🔥",
    emojis: [
      "😊", "😂", "❤️", "👍", "🙏", "🔥", "😍", "🤝",
      "👋", "✅", "👌", "🎉", "💯", "🏠", "🏢", "📍",
      "📞", "⏰", "💰", "🔑", "👏", "🥰", "😉", "🤔",
      "😎", "🤩", "🙌", "💪", "✨", "⭐", "📌", "📎",
    ],
  },
  {
    id: "smileys",
    label: "شکلک‌ها",
    icon: "😀",
    emojis: [
      "😀", "😃", "😄", "😁", "😅", "🤣", "🙂", "🙃",
      "😇", "😍", "😘", "😗", "😋", "😛", "😜", "🤪",
      "🤨", "🧐", "🤓", "😏", "😌", "😔", "😪", "😴",
      "😷", "🤒", "🤕", "🤢", "🥳", "🥺", "😢", "😭",
      "😤", "😠", "🤯", "😳", "😱", "🤗", "🤭", "🤫",
    ],
  },
  {
    id: "hands",
    label: "دست و اشاره",
    icon: "👍",
    emojis: [
      "👍", "👎", "👏", "🙌", "👐", "🤲", "🤝", "🙏",
      "✌️", "🤞", "🤟", "🤘", "👌", "🤌", "🤏", "👈",
      "👉", "👆", "👇", "☝️", "✋", "🤚", "🖐️", "🖖",
      "👋", "🤙", "💪", "✍️", "🤳", "💅", "👂", "👀",
    ],
  },
  {
    id: "realestate",
    label: "خانه و ملک",
    icon: "🏠",
    emojis: [
      "🏠", "🏡", "🏘️", "🏚️", "🏗️", "🏢", "🏬", "🏦",
      "🏨", "🏩", "🏪", "🏫", "🏛️", "🌆", "🌇", "🏙️",
      "🔑", "🗝️", "🚪", "🛋️", "🛏️", "🛁", "🚿", "🌳",
      "🚗", "🅿️", "🗺️", "📍", "📐", "📏", "📝", "💼",
    ],
  },
  {
    id: "hearts",
    label: "قلب و نمادها",
    icon: "❤️",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🤍", "🖤",
      "💕", "💞", "💓", "💗", "💖", "💘", "💝", "💯",
      "✅", "❌", "⚠️", "❗", "❓", "ℹ️", "🔔", "🔕",
      "🕒", "📅", "📱", "💬", "🎤", "📷", "📄", "📎",
    ],
  },
];

export function EmojiPickerTray({ onSelect, onBackspace }: EmojiPickerTrayProps) {
  const [activeId, setActiveId] = useState(EMOJI_CATEGORIES[0].id);
  const current =
    EMOJI_CATEGORIES.find((c) => c.id === activeId) || EMOJI_CATEGORIES[0];

  return (
    <View style={styles.container}>
      <View style={styles.tabBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScroll}
          keyboardShouldPersistTaps="handled"
        >
          {EMOJI_CATEGORIES.map((cat) => {
            const active = cat.id === activeId;
            return (
              <Pressable
                key={cat.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setActiveId(cat.id);
                }}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text style={styles.tabIcon}>{cat.icon}</Text>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            onBackspace();
          }}
          style={styles.backspaceBtn}
          accessibilityLabel="حذف آخرین کاراکتر"
        >
          <Delete size={18} color={COLORS.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.gridScroll}
        contentContainerStyle={styles.grid}
        keyboardShouldPersistTaps="handled"
      >
        {current.emojis.map((emoji) => (
          <Pressable
            key={`${current.id}-${emoji}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              onSelect(emoji);
            }}
            style={({ pressed }) => [
              styles.emojiCell,
              pressed && styles.emojiCellPressed,
            ]}
          >
            <Text style={styles.emojiText}>{emoji}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 255,
    backgroundColor: "#0c1322",
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
  },
  tabBar: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
  },
  tabScroll: {
    alignItems: "center",
    gap: 4,
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: "transparent",
  },
  tabBtnActive: {
    backgroundColor: "rgba(245, 158, 11, 0.18)",
  },
  tabIcon: {
    fontSize: 13,
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.amberLight,
  },
  backspaceBtn: {
    width: 34,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  gridScroll: {
    flex: 1,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  emojiCell: {
    width: "12.5%",
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  emojiCellPressed: {
    backgroundColor: COLORS.surfaceElevated,
    transform: [{ scale: 1.18 }],
  },
  emojiText: {
    fontSize: 24,
  },
});
