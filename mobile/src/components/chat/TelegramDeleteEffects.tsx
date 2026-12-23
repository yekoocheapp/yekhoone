import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { RotateCcw } from "lucide-react-native";
import { toPersianDigits } from "@yekhoone/shared";
import { COLORS, FONTS } from "../../theme/tokens";

export interface MobilePendingDeleteItem {
  messageId: string;
  scope: "me" | "both";
  startedAt: number;
  durationMs: number;
}

// Lightweight 16-particle stardust set (100% GPU native-driver, zero stutter on mid-range Android)
const PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const col = i % 8;
  const row = Math.floor(i / 8);
  const s1 = (i * 37 + 19) % 100;
  const s2 = (i * 53 + 29) % 100;
  const isSpark = i % 4 === 0;
  return {
    col,
    leftPct: 6 + col * 12 + ((s1 % 7) - 3),
    topPct: 22 + row * 44 + ((s2 % 15) - 7),
    size: isSpark ? 5 : 3.5 + (s1 % 2),
    dx: 28 + (s1 % 54),
    dy: -(18 + (s2 % 38)),
    jitter: (s1 % 10) * 0.01,
    isSpark,
  };
});

/**
 * Zero-lag GPU-accelerated Thanos Snap wrapper for mobile message bubbles.
 * - Stable view tree (NO unmount/remount flicker when deletion starts)
 * - Scoped strictly to the bubble's own bounding box (placed INSIDE bubbleRow)
 * - Sweeping glowing frontier beam + 16 smooth native-driver stardust particles
 */
export function ThanosDeleteWrapper({
  isDeleting,
  isMine,
  children,
}: {
  isDeleting: boolean;
  isMine: boolean;
  children: React.ReactNode;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(220);
  const [beamRange, setBeamRange] = useState(200);

  useEffect(() => {
    if (!isDeleting) {
      progress.setValue(0);
      return;
    }
    setBeamRange(Math.max(40, widthRef.current - 22));
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 620,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isDeleting, progress]);

  const bubbleOpacity = progress.interpolate({
    inputRange: [0, 0.45, 0.85, 1],
    outputRange: [1, 0.55, 0.08, 0],
  });
  const bubbleScale = progress.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [1, 0.94, 0.86],
  });
  const bubbleTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, isMine ? 18 : -18],
  });
  const bubbleTranslateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -8],
  });

  const beamX = progress.interpolate({
    inputRange: [0, 0.78, 1],
    outputRange: isMine ? [0, beamRange, beamRange] : [beamRange, 0, 0],
    extrapolate: "clamp",
  });
  const beamOpacity = progress.interpolate({
    inputRange: [0, 0.12, 0.65, 0.88, 1],
    outputRange: [0, 0.95, 0.7, 0, 0],
    extrapolate: "clamp",
  });

  return (
    <View
      style={styles.thanosOuter}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 24) widthRef.current = w;
      }}
    >
      <Animated.View
        pointerEvents={isDeleting ? "none" : "auto"}
        style={
          isDeleting
            ? {
                opacity: bubbleOpacity,
                transform: [
                  { translateX: bubbleTranslateX },
                  { translateY: bubbleTranslateY },
                  { scale: bubbleScale },
                ],
              }
            : undefined
        }
      >
        {children}
      </Animated.View>

      {isDeleting ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.frontierBeam,
              {
                opacity: beamOpacity,
                transform: [{ translateX: beamX }],
              },
            ]}
          >
            <LinearGradient
              colors={
                isMine
                  ? ["transparent", "#fef08a", "#f59e0b", "transparent"]
                  : ["transparent", "#e0f2fe", "#38bdf8", "transparent"]
              }
              style={styles.frontierGrad}
            />
          </Animated.View>

          <View style={styles.dustLayer} pointerEvents="none">
            {PARTICLES.map((p, idx) => {
              const wave = isMine ? p.col : 7 - p.col;
              const start = Math.min(0.38, wave * 0.042 + p.jitter);
              const mid = Math.min(0.75, start + 0.18);
              const opacity = progress.interpolate({
                inputRange: [0, start, mid, 1],
                outputRange: [0, 0, 1, 0],
                extrapolate: "clamp",
              });
              const tx = progress.interpolate({
                inputRange: [start, 1],
                outputRange: [0, isMine ? p.dx : -p.dx],
                extrapolate: "clamp",
              });
              const ty = progress.interpolate({
                inputRange: [start, 1],
                outputRange: [0, p.dy],
                extrapolate: "clamp",
              });
              const sc = progress.interpolate({
                inputRange: [start, mid, 1],
                outputRange: [0.4, 1.35, 0.1],
                extrapolate: "clamp",
              });

              const color = isMine
                ? p.isSpark
                  ? "#fffbeb"
                  : idx % 2 === 0
                  ? "#fbbf24"
                  : "#f59e0b"
                : p.isSpark
                ? "#f0f9ff"
                : idx % 2 === 0
                ? "#38bdf8"
                : "#818cf8";

              return (
                <Animated.View
                  key={idx}
                  style={[
                    styles.dustDot,
                    {
                      left: `${p.leftPct}%`,
                      top: `${p.topPct}%`,
                      width: p.size,
                      height: p.size,
                      borderRadius: p.size / 2,
                      backgroundColor: color,
                      opacity,
                      transform: [
                        { translateX: tx },
                        { translateY: ty },
                        { scale: sc },
                      ],
                    },
                  ]}
                />
              );
            })}
          </View>
        </>
      ) : null}
    </View>
  );
}

/**
 * Zero-lag 5-Second Undo Delete Bar ("بازگشت"):
 * - Pure GPU `scaleX` progress bar (`useNativeDriver: true`, ZERO 50ms JS renders!)
 * - Updates the Persian countdown digit ONLY once per second (5 renders total instead of 100!)
 */
export function MobileUndoDeleteBar({
  pendingDelete,
  onUndo,
}: {
  pendingDelete: MobilePendingDeleteItem | null;
  onUndo: () => void;
}) {
  const barScale = useRef(new Animated.Value(1)).current;
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!pendingDelete) return;

    const remaining = Math.max(
      100,
      pendingDelete.durationMs - (Date.now() - pendingDelete.startedAt)
    );

    barScale.setValue(Math.min(1, remaining / pendingDelete.durationMs));
    Animated.timing(barScale, {
      toValue: 0,
      duration: remaining,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();

    const syncDigit = () => {
      const left = Math.max(
        0,
        pendingDelete.durationMs - (Date.now() - pendingDelete.startedAt)
      );
      const sec = Math.max(1, Math.ceil(left / 1000));
      setSecondsLeft((prev) => (prev === sec ? prev : sec));
    };

    syncDigit();
    const interval = setInterval(syncDigit, 250);
    return () => {
      clearInterval(interval);
      barScale.stopAnimation();
    };
  }, [pendingDelete, barScale]);

  if (!pendingDelete) return null;

  return (
    <View style={styles.undoWrap}>
      <View style={styles.undoBar}>
        <View style={styles.undoLeft}>
          <View style={styles.digitBadge}>
            <Text style={styles.digitText}>{toPersianDigits(secondsLeft)}</Text>
          </View>

          <View style={styles.undoTextWrap}>
            <Text style={styles.undoTitle} numberOfLines={1}>
              {pendingDelete.scope === "both"
                ? "پیام برای هر دو طرف حذف شد"
                : "پیام فقط برای شما حذف شد"}
            </Text>
            <Text style={styles.undoSub} numberOfLines={1}>
              برای لغو حذف، دکمه بازگشت را بزنید
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onUndo}
          style={({ pressed }) => [
            styles.undoBtn,
            pressed && { opacity: 0.8 },
          ]}
        >
          <RotateCcw size={13} color="#020617" />
          <Text style={styles.undoBtnText}>بازگشت</Text>
        </Pressable>
      </View>

      {/* Pure GPU 60fps depleting countdown strip */}
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            { transform: [{ scaleX: barScale }] },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  thanosOuter: {
    position: "relative",
    maxWidth: "82%",
    overflow: "visible",
  },
  frontierBeam: {
    position: "absolute",
    top: -2,
    bottom: -2,
    left: 0,
    width: 22,
    zIndex: 20,
  },
  frontierGrad: {
    flex: 1,
    borderRadius: 11,
  },
  dustLayer: {
    position: "absolute",
    top: -8,
    bottom: -8,
    left: -8,
    right: -8,
    overflow: "visible",
    zIndex: 30,
  },
  dustDot: {
    position: "absolute",
  },
  undoWrap: {
    marginHorizontal: 8,
    marginBottom: 6,
    borderRadius: 16,
    backgroundColor: "rgba(15, 23, 42, 0.96)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.45)",
    overflow: "hidden",
  },
  undoBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  undoLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  digitBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    borderWidth: 2,
    borderColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  digitText: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: COLORS.amberLight,
  },
  undoTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  undoTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: "#ffffff",
    textAlign: "right",
  },
  undoSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  undoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: COLORS.amber,
  },
  undoBtnText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: "#020617",
  },
  progressTrack: {
    height: 3,
    width: "100%",
    backgroundColor: "rgba(148, 163, 184, 0.2)",
  },
  progressFill: {
    height: "100%",
    width: "100%",
    backgroundColor: COLORS.amber,
  },
});
