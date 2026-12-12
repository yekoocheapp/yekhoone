import React, { useEffect, useMemo } from "react";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Canvas, Circle, Group } from "@shopify/react-native-skia";
import Animated, {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { Compass, MapPin, Sparkles } from "lucide-react-native";
import { findProvinceShared } from "@yekhoone/shared";
import { apiClient } from "../services/api";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";

const { width: SCREEN_W } = Dimensions.get("window");
const HERO_HEIGHT = 310;

interface SkiaGoldHeaderProps {
  province: string;
  city: string;
  onOpenCityPicker: () => void;
  onOpenMap: () => void;
}

interface SparkSeed {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  color: string;
}

export function SkiaGoldHeader({
  province,
  city,
  onOpenCityPicker,
  onOpenMap,
}: SkiaGoldHeaderProps) {
  const provMeta = useMemo(() => findProvinceShared(province), [province]);
  const heroUri = useMemo(() => apiClient.resolveAssetUrl(provMeta.heroPath), [provMeta.heroPath]);

  const clock = useSharedValue(0);

  useEffect(() => {
    clock.value = withRepeat(
      withTiming(Math.PI * 2, { duration: 6000, easing: Easing.linear }),
      -1,
      false
    );
  }, [clock]);

  const sparks = useMemo<SparkSeed[]>(() => {
    const palette = ["#ffffff", "#fef08a", "#fbbf24", "#f59e0b", "#5eead4"];
    return Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73 + 29) % 100) / 100 * SCREEN_W,
      y: 32 + ((i * 47) % 140),
      r: 1.2 + (i % 3) * 0.75,
      speed: 0.7 + (i % 4) * 0.35,
      phase: i * 0.65,
      color: palette[i % palette.length],
    }));
  }, []);

  return (
    <View style={styles.container}>
      {/* Dynamic 31-Province Night Hero Image */}
      <Image
        source={{ uri: heroUri }}
        placeholder={require("../../assets/tehran-night-hero.jpg")}
        contentFit="cover"
        transition={450}
        style={StyleSheet.absoluteFill}
      />

      {/* Targeted Top & Bottom Vignettes keeping middle landmark bright */}
      <LinearGradient
        colors={["rgba(2,6,23,0.78)", "rgba(2,6,23,0.18)", "transparent"]}
        locations={[0, 0.42, 0.72]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["transparent", "rgba(2,6,23,0.58)", COLORS.bg]}
        locations={[0.52, 0.82, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* 120fps Skia GPU Stardust Overlay */}
      <Canvas style={styles.skiaCanvas} pointerEvents="none">
        <Group>
          {sparks.map((s, idx) => (
            <AnimatedSpark key={idx} seed={s} clock={clock} />
          ))}
        </Group>
      </Canvas>

      {/* Top Glass Header Controls */}
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <Image
            source={require("../../assets/icon.png")}
            style={styles.logo}
            contentFit="cover"
          />
          <View>
            <Text style={styles.brandTitle}>یه خونه</Text>
            <Text style={styles.brandSub}>سامانه هوشمند املاک ایران</Text>
          </View>
        </View>

        <Pressable onPress={onOpenCityPicker} style={styles.cityPill}>
          <MapPin size={14} color={COLORS.amber} />
          <Text style={styles.cityText} numberOfLines={1}>
            {city}
          </Text>
        </Pressable>
      </View>

      {/* Center Calligraphic Hero Headline */}
      <View style={styles.heroBody}>
        <View style={styles.eyebrow}>
          <Sparkles size={12} color={COLORS.amberLight} />
          <Text style={styles.eyebrowText} numberOfLines={1}>
            {provMeta.name} • {provMeta.landmark}
          </Text>
        </View>

        <Animated.Text style={styles.nastaliqLine1}>فراتر از یک جست‌وجو،</Animated.Text>
        <Animated.Text style={styles.nastaliqLine2}>یک نقشه از فرصت‌ها</Animated.Text>

        {/* Direct Native Map CTA Pill */}
        <Pressable onPress={onOpenMap} style={styles.mapCta}>
          <Compass size={16} color="#020617" />
          <Text style={styles.mapCtaText}>اطلس نقشه ۳بعدی {city}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function AnimatedSpark({
  seed,
  clock,
}: {
  seed: SparkSeed;
  clock: { value: number };
}) {
  const cy = useDerivedValue(
    () => seed.y - Math.sin(clock.value * seed.speed + seed.phase) * 14
  );
  const cx = useDerivedValue(
    () => seed.x + Math.cos(clock.value * seed.speed + seed.phase) * 10
  );
  const opacity = useDerivedValue(
    () => 0.25 + 0.65 * Math.abs(Math.sin(clock.value * seed.speed + seed.phase))
  );

  return <Circle cx={cx} cy={cy} r={seed.r} color={seed.color} opacity={opacity} />;
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: HERO_HEIGHT,
    backgroundColor: COLORS.bg,
    justifyContent: "space-between",
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 18,
    overflow: "hidden",
  },
  skiaCanvas: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  brandTitle: {
    fontFamily: FONTS.black,
    fontSize: 18,
    color: COLORS.amberLight,
    lineHeight: 24,
  },
  brandSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  cityPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(2, 6, 23, 0.65)",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    maxWidth: 140,
  },
  cityText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  heroBody: {
    zIndex: 10,
    alignItems: "flex-start",
  },
  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(2, 6, 23, 0.58)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginBottom: 4,
    maxWidth: "95%",
  },
  eyebrowText: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.amberLight,
  },
  nastaliqLine1: {
    fontFamily: FONTS.nastaliq,
    fontSize: 38,
    color: "#fef08a",
    lineHeight: 54,
    textShadowColor: "rgba(2,6,23,0.98)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 10,
  },
  nastaliqLine2: {
    fontFamily: FONTS.nastaliq,
    fontSize: 38,
    color: "#fbbf24",
    lineHeight: 54,
    marginTop: -10,
    textShadowColor: "rgba(2,6,23,0.98)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 10,
  },
  mapCta: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  mapCtaText: {
    fontFamily: FONTS.black,
    fontSize: 12,
    color: "#020617",
  },
});
