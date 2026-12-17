import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { COLORS, RADIUS, SPACING } from "../../theme/tokens";

export function SkeletonCard() {
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 750 }),
        withTiming(0.35, { duration: 750 })
      ),
      -1,
      false
    );
  }, [opacity]);

  const pulse = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={styles.card}>
      <Animated.View style={[styles.imageBox, pulse]} />
      <View style={styles.body}>
        <Animated.View style={[styles.lineLg, pulse]} />
        <Animated.View style={[styles.lineMd, pulse]} />
        <View style={styles.row}>
          <Animated.View style={[styles.pill, pulse]} />
          <Animated.View style={[styles.pill, pulse]} />
          <Animated.View style={[styles.pill, pulse]} />
        </View>
      </View>
    </View>
  );
}

export function SkeletonFeed({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.feed}>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  feed: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
    paddingTop: SPACING.sm,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  imageBox: {
    height: 176,
    backgroundColor: COLORS.surfaceElevated,
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  lineLg: {
    height: 16,
    width: "78%",
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceHigh,
  },
  lineMd: {
    height: 13,
    width: "52%",
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
  },
  row: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  pill: {
    height: 24,
    width: 68,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
  },
});
