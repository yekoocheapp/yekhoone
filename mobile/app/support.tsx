import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import {
  ArrowRight,
  Camera,
  Flag,
  LifeBuoy,
  Lock,
  LogIn,
  Send,
  Trash2,
} from "lucide-react-native";
import { formatRelativeTimeFa, toPersianDigits } from "@yekhoone/shared";
import { useApp } from "../src/context/AppContext";
import { MobileModuleGate } from "../src/components/MobileModuleGate";
import { apiClient, uploadReportEvidence } from "../src/services/api";
import { COLORS, FONTS, RADIUS } from "../src/theme/tokens";

const CATEGORIES = [
  { value: "appeal_property", label: "اعتراض به رد/تعلیق آگهی" },
  { value: "appeal_account", label: "اعتراض به مسدودی حساب" },
  { value: "payment_issue", label: "مشکل پرداخت و مالی" },
  { value: "bug", label: "گزارش خطای فنی" },
  { value: "general_complaint", label: "شکایت یا پیشنهاد عمومی" },
] as const;

function statusMeta(status: string): { label: string; color: string; bg: string } {
  switch (status) {
    case "resolved":
    case "approved":
    case "closed":
      return { label: "رسیدگی‌شده", color: COLORS.emeraldLight, bg: "rgba(16,185,129,0.16)" };
    case "rejected":
    case "dismissed":
      return { label: "ردشده / بسته‌شده", color: COLORS.rose, bg: "rgba(244,63,94,0.14)" };
    case "reviewing":
    case "in_progress":
      return { label: "در حال بررسی", color: COLORS.skyLight, bg: "rgba(14,165,233,0.16)" };
    default:
      return { label: "در صف بررسی", color: COLORS.amberLight, bg: "rgba(245,158,11,0.15)" };
  }
}

export default function SupportScreen() {
  const router = useRouter();
  const { user, isModuleEnabled, canWriteModule } = useApp();
  const ticketsEnabled = isModuleEnabled("supportTickets");
  const ticketsWritable = canWriteModule("supportTickets");

  const [category, setCategory] = useState<string>("appeal_property");
  const [targetPropertyId, setTargetPropertyId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [evidences, setEvidences] = useState<Array<{ localUri: string; fileName: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [historyTab, setHistoryTab] = useState<"tickets" | "reports">("tickets");

  const {
    data: ticketsData,
    isLoading: loadingTickets,
    refetch: refetchTickets,
  } = useQuery({
    queryKey: ["my-tickets", user?.id],
    queryFn: () => apiClient.getSupportTickets(),
    enabled: Boolean(user && ticketsEnabled),
  });

  const {
    data: reportsData,
    isLoading: loadingReports,
    refetch: refetchReports,
  } = useQuery({
    queryKey: ["my-reports", user?.id],
    queryFn: () => apiClient.getMyReports(),
    enabled: Boolean(user && isModuleEnabled("reportsAndModeration")),
  });

  const handlePickEvidence = async () => {
    if (evidences.length >= 3) {
      Alert.alert("سقف مجاز", "حداکثر ۳ تصویر مدرک قابل پیوست است.");
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("مجوز دسترسی", "برای پیوست تصویر دسترسی به گالری لازم است.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      setUploading(true);
      const fileName = await uploadReportEvidence(res.assets[0].uri);
      setEvidences((prev) => [...prev, { localUri: res.assets[0].uri, fileName }]);
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "آپلود تصویر ناموفق بود.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (subject.trim().length < 3) {
      Alert.alert("عنوان کوتاه", "عنوان درخواست باید حداقل ۳ کاراکتر باشد.");
      return;
    }
    if (description.trim().length < 10) {
      Alert.alert("توضیحات کوتاه", "توضیحات درخواست باید حداقل ۱۰ کاراکتر باشد.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.createSupportTicket({
        category,
        targetType: category === "appeal_property" ? "property" : undefined,
        targetId:
          category === "appeal_property" && targetPropertyId.trim()
            ? targetPropertyId.trim()
            : undefined,
        subject: subject.trim(),
        description: description.trim(),
        attachmentFiles: evidences.map((e) => e.fileName),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert("ثبت شد", "تیکت/اعتراض شما با موفقیت ثبت شد و پاسخ در همین صفحه نمایش داده می‌شود.");
      setSubject("");
      setDescription("");
      setTargetPropertyId("");
      setEvidences([]);
      void refetchTickets();
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "ثبت درخواست ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/profile");
  };

  if (!ticketsEnabled) {
    return (
      <MobileModuleGate moduleId="supportTickets" backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  if (!user) {
    return (
      <View style={styles.root}>
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backBtn}>
            <ArrowRight size={19} color={COLORS.amberLight} />
          </Pressable>
          <Text style={styles.headerTitle}>پشتیبانی و اعتراضات</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.center}>
          <Lock size={34} color={COLORS.amber} />
          <Text style={styles.emptyText}>برای ثبت درخواست پشتیبانی یا اعتراض ابتدا وارد حساب شوید.</Text>
          <Pressable onPress={() => router.push("/auth")} style={styles.submitBtn}>
            <LogIn size={16} color="#020617" />
            <Text style={styles.submitText}>ورود به حساب کاربری</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const tickets = ticketsData?.tickets || [];
  const reports = reportsData?.reports || [];

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={handleBack} style={styles.backBtn}>
          <ArrowRight size={19} color={COLORS.amberLight} />
        </Pressable>
        <Text style={styles.headerTitle}>پشتیبانی، شکایات و اعتراض</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* New Ticket Form */}
        {ticketsWritable ? (
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <LifeBuoy size={17} color={COLORS.skyLight} />
            <Text style={styles.cardTitle}>ثبت درخواست یا اعتراض جدید</Text>
          </View>

          <View style={styles.catGrid}>
            {CATEGORIES.map((cat) => {
              const active = category === cat.value;
              return (
                <Pressable
                  key={cat.value}
                  onPress={() => setCategory(cat.value)}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catText, active && styles.catTextActive]}>{cat.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {category === "appeal_property" ? (
            <TextInput
              value={targetPropertyId}
              onChangeText={setTargetPropertyId}
              placeholder="شناسه عددی آگهی (اختیاری)"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              style={styles.input}
            />
          ) : null}

          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="عنوان درخواست (مثال: اعتراض به تعلیق آگهی)"
            placeholderTextColor={COLORS.textMuted}
            maxLength={160}
            style={styles.input}
          />

          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="شرح کامل موضوع یا دلیل اعتراض..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={4}
            maxLength={2000}
            textAlignVertical="top"
            style={[styles.input, styles.textArea]}
          />

          <View style={styles.rowBetween}>
            <Text style={styles.subLabel}>پیوست مدرک ({toPersianDigits(evidences.length)}/۳)</Text>
            <Pressable
              disabled={uploading || evidences.length >= 3}
              onPress={handlePickEvidence}
              style={styles.uploadBtn}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={COLORS.amberLight} />
              ) : (
                <Camera size={14} color={COLORS.amberLight} />
              )}
              <Text style={styles.uploadText}>افزودن تصویر</Text>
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
                    style={styles.thumbDel}
                  >
                    <Trash2 size={11} color="#ffffff" />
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
              <ActivityIndicator size="small" color="#020617" />
            ) : (
              <Send size={15} color="#020617" />
            )}
            <Text style={styles.submitText}>ثبت و ارسال به پشتیبانی</Text>
          </Pressable>
        </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.emptyText}>
              سامانه تیکت پشتیبانی موقتاً در حالت فقط‌خواندنی است؛ مشاهده تیکت‌های قبلی باز است اما ثبت تیکت جدید متوقف شده است.
            </Text>
          </View>
        )}

        {/* History Tabs */}
        <View style={styles.tabs}>
          <Pressable
            onPress={() => {
              setHistoryTab("tickets");
              void refetchTickets();
            }}
            style={[styles.tabBtn, historyTab === "tickets" && styles.tabBtnActive]}
          >
            <LifeBuoy size={14} color={historyTab === "tickets" ? "#020617" : COLORS.textMuted} />
            <Text style={[styles.tabText, historyTab === "tickets" && styles.tabTextActive]}>
              تیکت‌ها و اعتراضات ({toPersianDigits(tickets.length)})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setHistoryTab("reports");
              void refetchReports();
            }}
            style={[styles.tabBtn, historyTab === "reports" && styles.tabBtnActive]}
          >
            <Flag size={14} color={historyTab === "reports" ? "#020617" : COLORS.textMuted} />
            <Text style={[styles.tabText, historyTab === "reports" && styles.tabTextActive]}>
              گزارش‌های ارسالی ({toPersianDigits(reports.length)})
            </Text>
          </Pressable>
        </View>

        {historyTab === "tickets" ? (
          loadingTickets ? (
            <ActivityIndicator color={COLORS.amber} style={{ marginVertical: 24 }} />
          ) : tickets.length === 0 ? (
            <Text style={styles.emptyText}>هنوز تیکت یا اعتراضی ثبت نکرده‌اید.</Text>
          ) : (
            tickets.map((t) => {
              const st = statusMeta(t.status);
              return (
                <View key={t.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                      <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
                    </View>
                    <Text style={styles.timeText}>{formatRelativeTimeFa(t.createdAt)}</Text>
                  </View>
                  <Text style={styles.itemTitle}>{t.subject}</Text>
                  <Text style={styles.itemBody}>{t.description}</Text>
                  {t.adminResponse ? (
                    <View style={styles.replyBox}>
                      <Text style={styles.replyLabel}>پاسخ رسمی پشتیبانی یه‌خونه:</Text>
                      <Text style={styles.replyText}>{t.adminResponse}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })
          )
        ) : loadingReports ? (
          <ActivityIndicator color={COLORS.amber} style={{ marginVertical: 24 }} />
        ) : reports.length === 0 ? (
          <Text style={styles.emptyText}>هنوز گزارش تخلفی ثبت نکرده‌اید.</Text>
        ) : (
          reports.map((r) => {
            const st = statusMeta(r.status);
            return (
              <View key={r.id} style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
                  </View>
                  <Text style={styles.timeText}>{formatRelativeTimeFa(r.createdAt)}</Text>
                </View>
                <Text style={styles.itemTitle}>
                  گزارش {r.targetType === "chat_message" ? "پیام چت" : "آگهی / حساب"} (#{r.targetId})
                </Text>
                {r.description ? <Text style={styles.itemBody}>{r.description}</Text> : null}
                {r.resolutionNote ? (
                  <View style={styles.replyBox}>
                    <Text style={styles.replyLabel}>نتیجه بررسی تیم امنیت:</Text>
                    <Text style={styles.replyText}>{r.resolutionNote}</Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    height: 58,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 14.5, color: COLORS.textPrimary },
  content: { padding: 16, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 15,
    gap: 11,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { fontFamily: FONTS.black, fontSize: 14, color: COLORS.textPrimary },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: {
    backgroundColor: "rgba(14,165,233,0.18)",
    borderColor: "rgba(56,189,248,0.5)",
  },
  catText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textMuted },
  catTextActive: { color: COLORS.skyLight },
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
  textArea: { minHeight: 96 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  subLabel: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.textSecondary },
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
  uploadText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight },
  thumbRow: { flexDirection: "row", gap: 8 },
  thumbWrap: { width: 66, height: 66, borderRadius: 10, overflow: "hidden", position: "relative" },
  thumb: { width: "100%", height: "100%" },
  thumbDel: {
    position: "absolute",
    top: 3,
    left: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(225,29,72,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amber,
  },
  submitText: { fontFamily: FONTS.black, fontSize: 13, color: "#020617" },
  tabs: { flexDirection: "row", gap: 8 },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  tabText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textMuted },
  tabTextActive: { color: "#020617" },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 7,
  },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  statusText: { fontFamily: FONTS.bold, fontSize: 10.5 },
  timeText: { fontFamily: FONTS.regular, fontSize: 10.5, color: COLORS.textMuted },
  itemTitle: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary },
  itemBody: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19, color: COLORS.textSecondary },
  replyBox: {
    marginTop: 4,
    padding: 11,
    borderRadius: 12,
    backgroundColor: "rgba(14,165,233,0.1)",
    borderWidth: 1,
    borderColor: "rgba(56,189,248,0.3)",
    gap: 4,
  },
  replyLabel: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.skyLight },
  replyText: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 19, color: COLORS.textPrimary },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 18,
  },
});
