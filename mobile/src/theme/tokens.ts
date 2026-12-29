export const COLORS = {
  // YeKhoone 2100 — Obsidian Night Unified Palette
  bg: "#070b14",
  surface: "#0f1626",
  surfaceElevated: "#141d31",
  surfaceHigh: "#1a2640",
  glass: "rgba(15, 22, 38, 0.86)",
  glassLight: "rgba(255, 255, 255, 0.07)",
  border: "rgba(255, 255, 255, 0.09)",
  borderStrong: "rgba(255, 255, 255, 0.16)",
  borderAmber: "rgba(232, 185, 91, 0.42)",
  textPrimary: "#f8fafc",
  textSecondary: "#cbd5e1",
  textMuted: "#8b9bb4",
  // Strict 3-color semantic accents
  amber: "#e8b95b",
  amberLight: "#fde68a",
  amberGlow: "rgba(232, 185, 91, 0.22)",
  emerald: "#10b981",
  emeraldLight: "#6ee7b7",
  emeraldGlow: "rgba(16, 185, 129, 0.16)",
  sky: "#38bdf8",
  skyLight: "#7dd3fc",
  skyGlow: "rgba(56, 189, 248, 0.16)",
  violet: "#8b5cf6",
  violetLight: "#c4b5fd",
  violetGlow: "rgba(139, 92, 246, 0.18)",
  rose: "#f43f5e",
  roseGlow: "rgba(244, 63, 94, 0.18)",
} as const;

export const FONTS = {
  regular: "Vazirmatn-Regular",
  bold: "Vazirmatn-Bold",
  black: "Vazirmatn-Black",
  nastaliq: "IranNastaliq",
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  full: 9999,
} as const;
