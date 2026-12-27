import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { AlertCircle, Check, X } from "lucide-react-native";
import { apiClient } from "../services/api";
import { SafeModalWrapper } from "./ui/SafeModalWrapper";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";

interface AvailabilityReportModalProps {
  visible: boolean;
  propertyId: number;
  propertyTitle: string;
  onClose: () => void;
}

const OPTIONS: Array<{
  value: "sold_or_rented" | "unavailable" | "wrong_number";
  label: string;
  sub: string;
}> = [
  {
    value: "sold_or_rented",
    label: "فروخته یا اجاره داده شده",
    sub: "این ملک واگذار شده و دیگر در بازار نیست.",
  },
  {
    value: "unavailable",
    label: "موقتاً ناموجود / انصراف مالک",
    sub: "آگهی‌دهنده فعلاً قصد معامله ندارد.",
  },
  {
    value: "wrong_number",
    label: "شماره تماس اشتباه / عدم پاسخ",
    sub: "اطلاعات تماس نیاز به اصلاح دارد.",
  },
];

export function AvailabilityReportModal({
  visible,
  propertyId,
  propertyTitle,
  onClose,
}: AvailabilityReportModalProps) {
  const [reason, setReason] = useState<"sold_or_rented" | "unavailable" | "wrong_number">(
    "sold_or_rented"
  );
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    setNote("");
    onClose();
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await apiClient.submitAvailabilityReport(propertyId, {
        reason,
        note: note.trim() || undefined,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert(
        "یادآوری ثبت شد",
        res.message || "سپاس از همکاری شما! پیام یادآوری به‌روزرسانی وضعیت به آگهی‌دهنده ارسال شد."
      );
      handleClose();
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "ثبت اعلام وضعیت ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <SafeModalWrapper variant="sheet" backgroundColor={COLORS.surface} style={styles.sheet}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.iconBox}>
              <AlertCircle size={17} color={COLORS.amberLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>اعلام واگذاری / ناموجود بودن ملک</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {propertyTitle}
              </Text>
            </View>
          </View>
          <Pressable onPress={handleClose} hitSlop={8} style={styles.closeBtn}>
            <X size={18} color={COLORS.textMuted} />
          </Pressable>
        </View>

        <View style={styles.body}>
          <Text style={styles.desc}>
            این گزارش سبک و خودکار است و به‌جای تخلف، یک پیام یادآوری محترمانه برای به‌روزرسانی آگهی به مالک/مشاور ارسال می‌کند.
          </Text>

          <View style={styles.options}>
            {OPTIONS.map((opt) => {
              const active = reason === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setReason(opt.value)}
                  style={[styles.option, active && styles.optionActive]}
                >
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active ? <Check size={12} color="#020617" strokeWidth={3} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.optTitle, active && { color: COLORS.amberLight }]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.optSub}>{opt.sub}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="توضیح کوتاه (اختیاری)..."
            placeholderTextColor={COLORS.textMuted}
            maxLength={350}
            style={styles.input}
          />

          <Pressable
            disabled={submitting}
            onPress={() => void handleSubmit()}
            style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#020617" />
            ) : (
              <Text style={styles.submitText}>ارسال یادآوری به آگهی‌دهنده</Text>
            )}
          </Pressable>
        </View>
      </SafeModalWrapper>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  titleRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: FONTS.black, fontSize: 13.5, color: COLORS.textPrimary },
  subtitle: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: 16, gap: 12 },
  desc: { fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 18, color: COLORS.textMuted },
  options: { gap: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  optionActive: {
    backgroundColor: "rgba(245,158,11,0.12)",
    borderColor: COLORS.borderAmber,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  optTitle: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textPrimary },
  optSub: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted, marginTop: 2 },
  input: {
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  submitBtn: {
    marginTop: 4,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontFamily: FONTS.black, fontSize: 13.5, color: "#020617" },
});
