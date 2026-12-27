import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Camera, Check, Flag, Trash2, X } from "lucide-react-native";
import { apiClient, uploadReportEvidence } from "../services/api";
import { SafeModalWrapper } from "./ui/SafeModalWrapper";
import { COLORS, FONTS, RADIUS } from "../theme/tokens";

export interface ReportViolationModalProps {
  visible: boolean;
  targetType: "property" | "user" | "agency" | "chat_message";
  targetId: string | number;
  targetLabel?: string;
  mode?: "full" | "preview";
  onClose: () => void;
}

interface ReasonOption {
  value: string;
  label: string;
}

const PREVIEW_REASONS: ReasonOption[] = [
  { value: "misleading_cover", label: "تصویر کاور گمراه‌کننده / غیرمرتبط" },
  { value: "clickbait_title", label: "عنوان فریبنده / کلیک‌بیت" },
  { value: "incorrect_price", label: "قیمت غیرواقعی یا صوری" },
  { value: "duplicate", label: "آگهی تکراری / اسپم" },
  { value: "inappropriate", label: "تصویر یا متن نامناسب" },
  { value: "other", label: "سایر موارد" },
];

const CHAT_REASONS: ReasonOption[] = [
  { value: "harassment", label: "توهین یا مزاحمت" },
  { value: "fraud", label: "کلاهبرداری یا درخواست بیعانه مشکوک" },
  { value: "phishing", label: "لینک مخرب یا فیشینگ" },
  { value: "inappropriate", label: "محتوای نامناسب" },
  { value: "other", label: "سایر موارد" },
];

const FULL_REASONS: ReasonOption[] = [
  { value: "fraud", label: "کلاهبرداری یا درخواست بیعانه مشکوک" },
  { value: "incorrect_price", label: "قیمت یا اطلاعات نادرست" },
  { value: "duplicate", label: "آگهی تکراری یا اسپم" },
  { value: "inappropriate", label: "محتوای نامناسب یا غیراخلاقی" },
  { value: "non_responsive", label: "عدم پاسخگویی یا رفتار نامناسب" },
  { value: "other", label: "سایر موارد" },
];

interface EvidenceItem {
  localUri: string;
  fileName: string;
}

export function ReportViolationModal({
  visible,
  targetType,
  targetId,
  targetLabel,
  mode = "full",
  onClose,
}: ReportViolationModalProps) {
  const reasons = useMemo<ReasonOption[]>(() => {
    if (targetType === "chat_message") return CHAT_REASONS;
    if (mode === "preview") return PREVIEW_REASONS;
    return FULL_REASONS;
  }, [targetType, mode]);

  const [selectedReason, setSelectedReason] = useState<string>(reasons[0].value);
  const [description, setDescription] = useState("");
  const [evidences, setEvidences] = useState<EvidenceItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const effectiveReason = reasons.some((r) => r.value === selectedReason)
    ? selectedReason
    : reasons[0].value;

  const resetAndClose = () => {
    setDescription("");
    setEvidences([]);
    setSelectedReason(reasons[0].value);
    onClose();
  };

  const handlePickEvidence = async () => {
    if (evidences.length >= 3) {
      Alert.alert("سقف مجاز", "حداکثر ۳ تصویر مدرک قابل پیوست است.");
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("مجوز دسترسی", "برای انتخاب اسکرین‌شات مدرک، دسترسی به گالری لازم است.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;

      const localUri = res.assets[0].uri;
      setUploading(true);
      const fileName = await uploadReportEvidence(localUri);
      setEvidences((prev) => [...prev, { localUri, fileName }]);
      Haptics.selectionAsync().catch(() => undefined);
    } catch (err: unknown) {
      Alert.alert("خطا در آپلود مدرک", err instanceof Error ? err.message : "آپلود تصویر انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await apiClient.submitReport({
        targetType,
        targetId,
        reason: effectiveReason,
        description: description.trim() || undefined,
        attachmentFiles: evidences.map((e) => e.fileName),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert(
        "گزارش ثبت شد",
        res.message || "گزارش شما با موفقیت ثبت شد و توسط تیم بررسی و امنیت پیگیری می‌شود."
      );
      resetAndClose();
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "ثبت گزارش انجام نشد.");
    } finally {
      setSubmitting(false);
    }
  };

  const headerTitle =
    targetType === "chat_message"
      ? "گزارش تخلف پیام"
      : mode === "preview"
      ? "گزارش پیش‌نمایش آگهی"
      : "گزارش تخلف";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={resetAndClose}
    >
      <SafeModalWrapper variant="sheet" backgroundColor={COLORS.surface} style={styles.sheet}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.flagIcon}>
              <Flag size={16} color={COLORS.rose} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{headerTitle}</Text>
              {targetLabel ? (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {targetLabel}
                </Text>
              ) : null}
            </View>
          </View>
          <Pressable onPress={resetAndClose} hitSlop={8} style={styles.closeBtn}>
            <X size={18} color={COLORS.textMuted} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.sectionLabel}>علت گزارش را انتخاب کنید:</Text>
          <View style={styles.reasonList}>
            {reasons.map((item) => {
              const active = effectiveReason === item.value;
              return (
                <Pressable
                  key={item.value}
                  onPress={() => setSelectedReason(item.value)}
                  style={[styles.reasonItem, active && styles.reasonItemActive]}
                >
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active ? <Check size={12} color="#020617" strokeWidth={3} /> : null}
                  </View>
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>توضیحات تکمیلی (اختیاری):</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="اگر جزئیات بیشتری دارید بنویسید..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={3}
            maxLength={1000}
            textAlignVertical="top"
            style={styles.textArea}
          />

          <View style={styles.evidenceHead}>
            <Text style={styles.sectionLabel}>پیوست اسکرین‌شات / مدرک ({evidences.length}/۳)</Text>
            <Pressable
              disabled={uploading || evidences.length >= 3}
              onPress={handlePickEvidence}
              style={[styles.uploadBtn, (uploading || evidences.length >= 3) && { opacity: 0.5 }]}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={COLORS.amberLight} />
              ) : (
                <Camera size={14} color={COLORS.amberLight} />
              )}
              <Text style={styles.uploadBtnText}>افزودن تصویر</Text>
            </Pressable>
          </View>

          {evidences.length > 0 ? (
            <View style={styles.thumbRow}>
              {evidences.map((ev) => (
                <View key={ev.fileName} style={styles.thumbWrap}>
                  <Image source={{ uri: ev.localUri }} style={styles.thumb} contentFit="cover" />
                  <Pressable
                    onPress={() =>
                      setEvidences((prev) => prev.filter((item) => item.fileName !== ev.fileName))
                    }
                    style={styles.thumbRemove}
                  >
                    <Trash2 size={12} color="#ffffff" />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          <Pressable
            disabled={submitting || uploading}
            onPress={() => void handleSubmit()}
            style={[styles.submitBtn, (submitting || uploading) && { opacity: 0.65 }]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Flag size={16} color="#ffffff" />
            )}
            <Text style={styles.submitBtnText}>ثبت نهایی گزارش تخلف</Text>
          </Pressable>
        </ScrollView>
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
    maxHeight: "88%",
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
  flagIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(244,63,94,0.14)",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: FONTS.black, fontSize: 14.5, color: COLORS.textPrimary },
  subtitle: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { maxHeight: 540 },
  bodyContent: { padding: 16, gap: 12 },
  sectionLabel: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.textSecondary },
  reasonList: { gap: 8 },
  reasonItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reasonItemActive: {
    backgroundColor: "rgba(244,63,94,0.12)",
    borderColor: "rgba(244,63,94,0.5)",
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
  radioActive: {
    backgroundColor: COLORS.rose,
    borderColor: COLORS.rose,
  },
  reasonText: { flex: 1, fontFamily: FONTS.regular, fontSize: 12.5, color: COLORS.textSecondary },
  reasonTextActive: { fontFamily: FONTS.bold, color: COLORS.textPrimary },
  textArea: {
    minHeight: 86,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  evidenceHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  uploadBtnText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight },
  thumbRow: { flexDirection: "row", gap: 10 },
  thumbWrap: { width: 74, height: 74, borderRadius: 12, overflow: "hidden", position: "relative" },
  thumb: { width: "100%", height: "100%" },
  thumbRemove: {
    position: "absolute",
    top: 4,
    left: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(225,29,72,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.rose,
  },
  submitBtnText: { fontFamily: FONTS.black, fontSize: 13.5, color: "#ffffff" },
});
