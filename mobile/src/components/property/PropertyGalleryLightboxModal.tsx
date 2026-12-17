import React, { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";
import { toPersianDigits } from "@yekhoone/shared";
import { resolveMediaUrl } from "../../services/api";
import { COLORS, FONTS, RADIUS, SPACING } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

const { width: SCREEN_W } = Dimensions.get("window");

interface PropertyGalleryLightboxModalProps {
  visible: boolean;
  images: string[];
  initialIndex: number;
  title: string;
  onClose: () => void;
}

export function PropertyGalleryLightboxModal({
  visible,
  images,
  initialIndex,
  title,
  onClose,
}: PropertyGalleryLightboxModalProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  useEffect(() => {
    if (!visible) return;
    const clamped = Math.max(0, Math.min(images.length - 1, initialIndex));
    setActiveIndex(clamped);
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ x: clamped * SCREEN_W, animated: false });
    }, 40);
    return () => clearTimeout(timer);
  }, [images.length, initialIndex, visible]);

  const jumpToIndex = (idx: number) => {
    void Haptics.selectionAsync().catch(() => undefined);
    setActiveIndex(idx);
    scrollRef.current?.scrollTo({ x: idx * SCREEN_W, animated: true });
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeModalWrapper variant="fullscreen" backgroundColor="#020617">
        {/* Top Bar */}
        <View style={styles.header}>
          <View style={styles.counterPill}>
            <Text style={styles.counterText}>
              {toPersianDigits(activeIndex + 1)} / {toPersianDigits(Math.max(1, images.length))}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X size={19} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        {/* Paging Gallery */}
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const nextIdx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
            setActiveIndex(Math.max(0, Math.min(images.length - 1, nextIdx)));
          }}
          style={styles.pager}
        >
          {images.map((img, i) => (
            <View key={`${img}-${i}`} style={styles.slide}>
              <Image
                source={{ uri: resolveMediaUrl(img) }}
                style={styles.fullImage}
                contentFit="contain"
              />
            </View>
          ))}
        </ScrollView>

        {/* Thumbnail Rail */}
        {images.length > 1 ? (
          <View style={styles.thumbBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbScroll}
            >
              {images.map((img, i) => {
                const active = i === activeIndex;
                return (
                  <Pressable
                    key={`thumb-${img}-${i}`}
                    onPress={() => jumpToIndex(i)}
                    style={[styles.thumbWrap, active && styles.thumbWrapActive]}
                  >
                    <Image
                      source={{ uri: resolveMediaUrl(img) }}
                      style={styles.thumbImg}
                      contentFit="cover"
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  counterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  counterText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amberLight,
  },
  title: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  pager: {
    flex: 1,
  },
  slide: {
    width: SCREEN_W,
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  fullImage: {
    width: SCREEN_W - 16,
    height: "100%",
  },
  thumbBar: {
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  thumbScroll: {
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  thumbWrap: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.md,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
    opacity: 0.65,
  },
  thumbWrapActive: {
    borderColor: COLORS.amber,
    opacity: 1,
  },
  thumbImg: {
    width: "100%",
    height: "100%",
  },
});
