import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Calculator, Handshake, Sparkles } from "lucide-react-native";
import {
  formatPriceCommas,
  normalizeDigits,
  numberToPersianWords,
  persianWordsToNumber,
  toPersianDigits,
} from "@yekhoone/shared";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";

interface QuickStepChip {
  label: string;
  delta: number;
}

const DEFAULT_STEPS: QuickStepChip[] = [
  { label: "+۱۰۰ میلیون", delta: 100_000_000 },
  { label: "+۵۰۰ میلیون", delta: 500_000_000 },
  { label: "+۱ میلیارد", delta: 1_000_000_000 },
];

export const RENT_DEPOSIT_STEPS: QuickStepChip[] = [
  { label: "+۵۰ میلیون", delta: 50_000_000 },
  { label: "+۱۰۰ میلیون", delta: 100_000_000 },
  { label: "+۵۰۰ میلیون", delta: 500_000_000 },
];

export const MONTHLY_RENT_STEPS: QuickStepChip[] = [
  { label: "+۵ میلیون", delta: 5_000_000 },
  { label: "+۱۰ میلیون", delta: 10_000_000 },
  { label: "+۲۰ میلیون", delta: 20_000_000 },
];

interface SmartPriceAssistantProps {
  label: string;
  subLabel?: string;
  value: string;
  onChange: (formattedValue: string) => void;
  placeholder?: string;
  meters?: number;
  allowAgreement?: boolean;
  quickSteps?: QuickStepChip[];
  error?: string | null;
  onInputFocus?: () => void;
}

export function SmartPriceAssistant({
  label,
  subLabel,
  value,
  onChange,
  placeholder = "15,000,000,000",
  meters = 0,
  allowAgreement = true,
  quickSteps = DEFAULT_STEPS,
  error,
  onInputFocus,
}: SmartPriceAssistantProps) {
  const [wordsMode, setWordsMode] = useState(false);
  const [wordsInput, setWordsInput] = useState("");

  const isAgreement = value.trim() === "توافقی";
  const cleanDigits = isAgreement ? "" : normalizeDigits(value).replace(/[^0-9]/g, "");
  const formattedDigits = cleanDigits ? formatPriceCommas(cleanDigits) : "";
  const numericAmount = cleanDigits ? Number(cleanDigits) : 0;
  const wordsHint = isAgreement
    ? "قیمت توافقی (مذاکره حضوری)"
    : cleanDigits
      ? numberToPersianWords(cleanDigits)
      : "";

  const perMeterPrice =
    meters > 0 && numericAmount > 0 ? Math.round(numericAmount / meters) : 0;

  useEffect(() => {
    if (!wordsMode && cleanDigits) {
      setWordsInput(numberToPersianWords(cleanDigits));
    } else if (!cleanDigits && !isAgreement && !wordsMode) {
      setWordsInput("");
    }
  }, [cleanDigits, isAgreement, wordsMode]);

  const handleNumericChange = (raw: string) => {
    const asciiDigits = normalizeDigits(raw).replace(/[^0-9]/g, "");
    if (!asciiDigits) {
      onChange("");
      return;
    }
    onChange(formatPriceCommas(asciiDigits.slice(0, 15)));
  };

  const handleWordsChange = (raw: string) => {
    setWordsInput(raw);
    if (!raw.trim()) {
      onChange("");
      return;
    }
    if (raw.includes("توافقی")) {
      onChange("توافقی");
      return;
    }
    const parsed = persianWordsToNumber(raw);
    if (parsed !== null && parsed > 0) {
      onChange(formatPriceCommas(parsed));
    }
  };

  const handleAddStep = (delta: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    const next = Math.max(0, numericAmount + delta);
    onChange(formatPriceCommas(next));
  };

  const toggleAgreement = () => {
    Haptics.selectionAsync().catch(() => undefined);
    onChange(isAgreement ? "" : "توافقی");
  };

  return (
    <View style={[styles.card, Boolean(error) && styles.cardError]}>
      <View style={styles.topRow}>
        <View style={styles.labelGroup}>
          <Text style={styles.label}>{label}</Text>
          {subLabel ? <Text style={styles.subLabel}>{subLabel}</Text> : null}
        </View>

        <View style={styles.actionPills}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              setWordsMode((v) => !v);
            }}
            style={[styles.miniPill, wordsMode && styles.miniPillActive]}
          >
            <Sparkles size={11} color={wordsMode ? "#020617" : COLORS.amberLight} />
            <Text style={[styles.miniPillText, wordsMode && styles.miniPillTextActive]}>
              تایپ حروفی
            </Text>
          </Pressable>

          {allowAgreement ? (
            <Pressable
              onPress={toggleAgreement}
              style={[styles.miniPill, isAgreement && styles.agreePillActive]}
            >
              <Handshake size={11} color={isAgreement ? "#020617" : COLORS.emeraldLight} />
              <Text style={[styles.miniPillText, isAgreement && styles.miniPillTextActive]}>
                توافقی
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {isAgreement ? (
        <View style={styles.agreedBanner}>
          <Text style={styles.agreedText}>قیمت به‌صورت «توافقی» ثبت خواهد شد</Text>
        </View>
      ) : wordsMode ? (
        <TextInput
          value={wordsInput}
          onChangeText={handleWordsChange}
          onFocus={onInputFocus}
          placeholder="مثلاً: دوازده میلیارد و پانصد میلیون"
          placeholderTextColor={COLORS.textMuted}
          style={styles.wordsField}
        />
      ) : (
        <View style={styles.numericBox}>
          <TextInput
            value={formattedDigits}
            onChangeText={handleNumericChange}
            onFocus={onInputFocus}
            placeholder={placeholder}
            placeholderTextColor={COLORS.textMuted}
            keyboardType="number-pad"
            maxLength={22}
            style={styles.numericField}
          />
          <Text style={styles.currencyTag}>تومان</Text>
        </View>
      )}

      {/* Live Words Assistant Preview */}
      {wordsHint ? (
        <View style={styles.wordsPreviewRow}>
          <Text style={styles.wordsPreviewText}>{wordsHint}</Text>
        </View>
      ) : null}

      {/* Per-Meter Live Calculator */}
      {perMeterPrice > 0 ? (
        <View style={styles.perMeterChip}>
          <Calculator size={13} color={COLORS.skyLight} />
          <Text style={styles.perMeterText}>
            متری {`\u2066${formatPriceCommas(perMeterPrice)}\u2069`} تومان (
            {numberToPersianWords(perMeterPrice)})
          </Text>
        </View>
      ) : null}

      {/* Quick Increment Chips */}
      {!isAgreement ? (
        <View style={styles.quickRow}>
          {quickSteps.map((s) => (
            <Pressable
              key={s.label}
              onPress={() => handleAddStep(s.delta)}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    gap: 10,
  },
  cardError: { borderColor: COLORS.rose },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  labelGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { fontFamily: FONTS.black, fontSize: 12.5, color: COLORS.textPrimary },
  subLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textMuted,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  actionPills: { flexDirection: "row", alignItems: "center", gap: 6 },
  miniPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  miniPillActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  agreePillActive: { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
  miniPillText: { fontFamily: FONTS.bold, fontSize: 10.5, color: COLORS.textSecondary },
  miniPillTextActive: { color: "#020617", fontFamily: FONTS.black },
  numericBox: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    gap: 8,
  },
  numericField: {
    flex: 1,
    height: "100%",
    fontFamily: FONTS.black,
    fontSize: 15,
    color: COLORS.amberLight,
    textAlign: "left",
  },
  currencyTag: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  wordsField: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  agreedBanner: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  agreedText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.emeraldLight,
    textAlign: "center",
  },
  wordsPreviewRow: {
    backgroundColor: COLORS.amberGlow,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  wordsPreviewText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  perMeterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  perMeterText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.skyLight,
    textAlign: "right",
  },
  quickRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  quickChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickChipText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.textSecondary,
  },
  errorText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.rose,
    textAlign: "right",
  },
});
