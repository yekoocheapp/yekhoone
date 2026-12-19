import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  ArrowRight,
  CheckCircle2,
  Edit3,
  MessageSquareCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react-native";
import {
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  extractOtpDigits,
  formatIranMobileSubscriber,
  sanitizeIranMobileSubscriber,
  toPersianDigits,
  validateDisplayName,
  validateIranMobileSubscriber,
} from "@yekhoone/shared";
import { useApp } from "../src/context/AppContext";
import { useKeyboardInset } from "../src/hooks/useKeyboardInset";
import { useSmsAutoRead } from "../src/hooks/useSmsAutoRead";
import { COLORS, FONTS, RADIUS, SPACING } from "../src/theme/tokens";

type AuthStep = "phone" | "otp" | "onboarding";

const ROLES = [
  { id: "buyer", label: "متقاضی", desc: "جستجو، نشان‌کردن املاک و ثبت درخواست خرید یا اجاره" },
  { id: "seller", label: "مالک", desc: "ثبت مستقیم آگهی ملک شخصی بدون واسطه" },
  { id: "developer", label: "سازنده", desc: "معرفی پروژه‌های نوساز و مشارکت در ساخت" },
  { id: "agent", label: "مشاور", desc: "فایلینگ حرفه‌ای املاک و مدیریت متقاضیان" },
  { id: "agency", label: "آژانس", desc: "مدیریت دپارتمان املاک و تیم مشاوران" },
] as const;

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `\u2066${toPersianDigits(String(mins).padStart(2, "0"))}:${toPersianDigits(String(secs).padStart(2, "0"))}\u2069`;
}

function formatLtrPhone(subscriberDigits: string): string {
  const grouped = formatIranMobileSubscriber(subscriberDigits);
  // LRI + LRM + PDI guarantees Android ICU BiDi never reverses +98 or digit groups inside RTL Persian text
  return `\u2066\u200E+98 ${grouped}\u2069`;
}

export default function AuthModalScreen() {
  const router = useRouter();
  const { requestOtp, verifyOtp, completeOtpSignup, activeProvince, activeCity } = useApp();

  const [step, setStep] = useState<AuthStep>("phone");
  const [subscriberDigits, setSubscriberDigits] = useState("");
  const [strippedZeroHint, setStrippedZeroHint] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);

  const [otpCode, setOtpCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [expiryLeft, setExpiryLeft] = useState(120);
  const [resendLeft, setResendLeft] = useState(60);
  const [isExistingUserHint, setIsExistingUserHint] = useState<boolean | null>(null);

  const [onboardingToken, setOnboardingToken] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [role, setRole] = useState<string>("buyer");
  const [companyName, setCompanyName] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const phoneInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const otpInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const authScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittingOtpRef = useRef(false);
  const lastAutoSubmittedRef = useRef("");
  const { keyboardInset } = useKeyboardInset({ includesSafeAreaBottom: true });

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const scrollOnboardingToBottom = () => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      authScrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
  };

  const phoneCheck = useMemo(() => validateIranMobileSubscriber(subscriberDigits), [subscriberDigits]);
  const ltrPhoneDisplay = useMemo(
    () => formatLtrPhone(subscriberDigits),
    [subscriberDigits]
  );
  const nameCheck = useMemo(() => validateDisplayName(displayName), [displayName]);
  const selectedRoleMeta = useMemo(
    () => ROLES.find((r) => r.id === role) || ROLES[0],
    [role]
  );

  const safeGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [router]);

  // Countdown timers in OTP step
  useEffect(() => {
    if (step !== "otp") return;
    const timer = setInterval(() => {
      setExpiryLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  // Clear auto-zero hint after 3 seconds
  useEffect(() => {
    if (!strippedZeroHint) return;
    const t = setTimeout(() => setStrippedZeroHint(false), 3000);
    return () => clearTimeout(t);
  }, [strippedZeroHint]);

  const handlePhoneTextChange = useCallback((raw: string) => {
    setErrorMsg(null);
    const cleaned = sanitizeIranMobileSubscriber(raw);
    if (cleaned.strippedLeadingZero || cleaned.strippedCountryPrefix) {
      setStrippedZeroHint(true);
    }
    setSubscriberDigits(cleaned.digits);
    if (cleaned.digits.length >= 3) {
      setPhoneTouched(true);
    }
  }, []);

  const handleRequestOtp = useCallback(async () => {
    setPhoneTouched(true);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error || "شماره موبایل معتبر نیست.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await requestOtp(phoneCheck.canonical09);
      setOtpCode("");
      lastAutoSubmittedRef.current = "";
      setDevCode(res.devCode || null);
      setExpiryLeft(res.expiresInSeconds || 120);
      setResendLeft(res.resendCooldownSeconds || 60);
      setIsExistingUserHint(typeof res.isExistingUser === "boolean" ? res.isExistingUser : null);
      setStep("otp");
      Haptics.selectionAsync().catch(() => undefined);
      setTimeout(() => otpInputRef.current?.focus(), 180);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "ارسال کد تأیید انجام نشد.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    } finally {
      setLoading(false);
    }
  }, [phoneCheck, requestOtp]);

  const submitOtpVerification = useCallback(
    async (codeToVerify: string) => {
      if (submittingOtpRef.current || codeToVerify.length !== 5) return;
      submittingOtpRef.current = true;
      lastAutoSubmittedRef.current = codeToVerify;
      setLoading(true);
      setErrorMsg(null);

      try {
        const res = await verifyOtp(phoneCheck.canonical09, codeToVerify);
        if (res.mode === "signin") {
          safeGoBack();
          return;
        }
        setOnboardingToken(res.onboardingToken);
        setStep("onboarding");
      } catch (e: unknown) {
        setErrorMsg(e instanceof Error ? e.message : "کد تأیید نامعتبر است.");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      } finally {
        submittingOtpRef.current = false;
        setLoading(false);
      }
    },
    [phoneCheck.canonical09, safeGoBack, verifyOtp]
  );

  const handleOtpTextChange = useCallback((raw: string) => {
    setErrorMsg(null);
    const digits = extractOtpDigits(raw, 5);
    setOtpCode(digits);
    if (digits.length < 5) {
      lastAutoSubmittedRef.current = "";
    }
  }, []);

  const handleAutoSmsCode = useCallback((code: string) => {
    setErrorMsg(null);
    setOtpCode(code);
    Haptics.selectionAsync().catch(() => undefined);
  }, []);

  const { nativeRetrieverActive } = useSmsAutoRead(step === "otp", handleAutoSmsCode);

  // Auto-submit once 5 digits are filled (via typing, paste, OS sms-otp autofill, or SMS Retriever)
  useEffect(() => {
    if (
      step === "otp" &&
      otpCode.length === 5 &&
      !loading &&
      lastAutoSubmittedRef.current !== otpCode
    ) {
      submitOtpVerification(otpCode);
    }
  }, [loading, otpCode, step, submitOtpVerification]);

  const handleCompleteOnboarding = useCallback(async () => {
    setNameTouched(true);
    if (!nameCheck.valid) {
      setErrorMsg(nameCheck.error || "نام کاربری معتبر نیست.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      return;
    }

    const trimmedCompany = companyName.trim();
    if ((role === "developer" || role === "agency") && trimmedCompany.length < 2) {
      setErrorMsg(
        role === "developer"
          ? "وارد کردن نام شرکت یا گروه ساختمانی الزامی است."
          : "وارد کردن نام رسمی آژانس املاک الزامی است."
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      await completeOtpSignup({
        onboardingToken,
        displayName: nameCheck.normalized,
        role,
        province: activeProvince,
        city: activeCity,
        ...(role === "developer" || role === "agency" ? { companyName: trimmedCompany } : {}),
      });
      safeGoBack();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "تکمیل ثبت‌نام انجام نشد.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    } finally {
      setLoading(false);
    }
  }, [activeCity, activeProvince, companyName, completeOtpSignup, nameCheck, onboardingToken, role, safeGoBack]);

  const stepIndex = step === "phone" ? 0 : step === "otp" ? 1 : 2;
  const headerTitle =
    step === "phone"
      ? "ورود یا عضویت سریع"
      : step === "otp"
        ? "تأیید شماره موبایل"
        : "تکمیل حساب کاربری";

  const showPhoneInlineError =
    (phoneTouched || errorMsg !== null) && subscriberDigits.length > 0 && !phoneCheck.valid;

  const needsCompanyName = role === "developer" || role === "agency";
  const canSubmitOnboarding =
    nameCheck.valid && (!needsCompanyName || companyName.trim().length >= 2) && !loading;

  return (
    <View style={[styles.root, { paddingBottom: keyboardInset }]}>
      {/* Header & Step Progress */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerRight}>
            {step === "otp" ? (
              <Pressable
                onPress={() => {
                  setStep("phone");
                  setErrorMsg(null);
                }}
                style={styles.iconBtn}
              >
                <ArrowRight size={18} color={COLORS.textPrimary} />
              </Pressable>
            ) : (
              <View style={styles.shieldBadge}>
                <ShieldCheck size={18} color={COLORS.amber} />
              </View>
            )}
            <Text style={styles.headerTitle}>{headerTitle}</Text>
          </View>
          <Pressable onPress={safeGoBack} style={styles.iconBtn}>
            <X size={18} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.progressTrack}>
          {[0, 1, 2].map((idx) => (
            <View
              key={idx}
              style={[
                styles.progressSegment,
                idx <= stepIndex && styles.progressSegmentActive,
              ]}
            />
          ))}
        </View>
      </View>

      <ScrollView
        ref={authScrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
          {step === "phone" ? (
            <View style={styles.stepCard}>
              <Text style={styles.stepHeading}>شماره موبایل خود را وارد کنید</Text>
              <Text style={styles.stepSub}>
                بدون نیاز به رمز عبور و ایمیل؛ شماره با پیش‌شماره ۹ و بدون صفر اول وارد می‌شود.
              </Text>

              <Pressable
                onPress={() => phoneInputRef.current?.focus()}
                style={[
                  styles.phoneBox,
                  phoneCheck.valid && styles.phoneBoxValid,
                  showPhoneInlineError && styles.phoneBoxError,
                ]}
              >
                <View style={styles.countryPrefix}>
                  <Text style={styles.prefixText}>{"\u2066+98\u2069"}</Text>
                </View>

                <View style={styles.prefixDivider} />

                <TextInput
                  ref={phoneInputRef}
                  value={subscriberDigits}
                  onChangeText={handlePhoneTextChange}
                  onBlur={() => setPhoneTouched(true)}
                  placeholder="9123456789"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel-national"
                  maxLength={14}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={handleRequestOtp}
                  style={styles.phoneInput}
                />

                <View style={styles.phoneStatusRight}>
                  {phoneCheck.valid ? (
                    <View style={styles.operatorBadge}>
                      <CheckCircle2 size={13} color={COLORS.emerald} />
                      <Text style={styles.operatorText}>
                        {phoneCheck.operator || "معتبر"}
                      </Text>
                    </View>
                  ) : phoneCheck.operator && subscriberDigits.length >= 3 ? (
                    <View style={styles.operatorBadgeNeutral}>
                      <Text style={styles.operatorTextNeutral}>{phoneCheck.operator}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>

              {strippedZeroHint ? (
                <Text style={styles.infoHint}>
                  صفر اول یا پیشوند کشور به‌صورت خودکار حذف شد (فرمت استاندارد +98).
                </Text>
              ) : null}

              {showPhoneInlineError ? (
                <Text style={styles.errorText}>{phoneCheck.error}</Text>
              ) : errorMsg ? (
                <Text style={styles.errorText}>{errorMsg}</Text>
              ) : (
                <Text style={styles.helperText}>
                  دقیقاً ۱۰ رقم بدون صفر اول · نمونه: {"\u20669123456789\u2069"}
                </Text>
              )}

              <Pressable
                onPress={handleRequestOtp}
                disabled={!phoneCheck.valid || loading}
                style={[
                  styles.submitBtn,
                  (!phoneCheck.valid || loading) && styles.submitBtnDisabled,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#020617" />
                ) : (
                  <Text style={styles.submitText}>دریافت کد تأیید پیامکی</Text>
                )}
              </Pressable>
            </View>
          ) : null}

          {step === "otp" ? (
            <View style={styles.stepCard}>
              <Text style={styles.stepHeading}>کد ۵ رقمی را وارد کنید</Text>
              <View style={styles.sentToRow}>
                <Text style={styles.sentToLabel}>
                  {isExistingUserHint === true
                    ? "ورود به حساب"
                    : isExistingUserHint === false
                    ? "ثبت‌نام با شماره"
                    : "کد تأیید برای شماره"}:
                </Text>
                <Text style={styles.sentToNumber}>{ltrPhoneDisplay}</Text>
                <Pressable
                  onPress={() => {
                    setStep("phone");
                    setErrorMsg(null);
                  }}
                  style={styles.editPhoneBtn}
                >
                  <Edit3 size={12} color={COLORS.amberLight} />
                  <Text style={styles.editPhoneText}>ویرایش</Text>
                </Pressable>
              </View>

              {/* Single transparent TextInput over 5 visual cells enables OS SMS Auto-Fill & Paste */}
              <Pressable
                onPress={() => otpInputRef.current?.focus()}
                style={styles.otpContainer}
              >
                <View style={styles.otpCellsRow} pointerEvents="none">
                  {[0, 1, 2, 3, 4].map((idx) => {
                    const digit = otpCode[idx] || "";
                    const isActive = otpCode.length === idx || (idx === 4 && otpCode.length === 5);
                    return (
                      <View
                        key={idx}
                        style={[
                          styles.otpCell,
                          Boolean(digit) && styles.otpCellFilled,
                          isActive && styles.otpCellActive,
                          Boolean(errorMsg) && styles.otpCellError,
                        ]}
                      >
                        <Text style={styles.otpCellText}>
                          {digit ? toPersianDigits(digit) : ""}
                        </Text>
                      </View>
                    );
                  })}
                </View>

                <TextInput
                  ref={otpInputRef}
                  value={otpCode}
                  onChangeText={handleOtpTextChange}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  importantForAutofill="yes"
                  maxLength={12}
                  caretHidden
                  autoFocus
                  style={styles.otpHiddenInput}
                />
              </Pressable>

              <View style={styles.autoReadPill}>
                <MessageSquareCode size={14} color={COLORS.skyLight} />
                <Text style={styles.autoReadText}>
                  {nativeRetrieverActive
                    ? "خوانش خودکار پیامک فعال است — به محض دریافت پیامک وارد می‌شوید"
                    : "پشتیبانی از تکمیل خودکار پیامک و ثبت آنی پس از رقم پنجم"}
                </Text>
              </View>

              {devCode ? (
                <Pressable
                  onPress={() => handleOtpTextChange(devCode)}
                  style={styles.devCodeBanner}
                >
                  <Sparkles size={14} color={COLORS.amberLight} />
                  <Text style={styles.devCodeText}>
                    کد تست لوکال: {toPersianDigits(devCode)} (لمس کنید تا خودکار وارد شود)
                  </Text>
                </Pressable>
              ) : null}

              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

              <View style={styles.timerRow}>
                <Text style={styles.timerText}>
                  اعتبار کد: {formatClock(expiryLeft)}
                </Text>
                {resendLeft > 0 ? (
                  <Text style={styles.resendWaitText}>
                    ارسال مجدد تا {toPersianDigits(resendLeft)} ثانیه دیگر
                  </Text>
                ) : (
                  <Pressable onPress={handleRequestOtp} disabled={loading} style={styles.resendBtn}>
                    <RefreshCw size={13} color={COLORS.amberLight} />
                    <Text style={styles.resendBtnText}>ارسال مجدد کد</Text>
                  </Pressable>
                )}
              </View>

              <Pressable
                onPress={() => submitOtpVerification(otpCode)}
                disabled={otpCode.length !== 5 || loading}
                style={[
                  styles.submitBtn,
                  (otpCode.length !== 5 || loading) && styles.submitBtnDisabled,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#020617" />
                ) : (
                  <Text style={styles.submitText}>تأیید و ادامه</Text>
                )}
              </Pressable>
            </View>
          ) : null}

          {step === "onboarding" ? (
            <View style={styles.stepCard}>
              <View style={styles.verifiedChip}>
                <UserCheck size={14} color={COLORS.emerald} />
                <Text style={styles.verifiedChipText}>
                  شماره {ltrPhoneDisplay} تأیید شد
                </Text>
              </View>

              <Text style={styles.stepHeading}>نام کاربری و نقش خود را انتخاب کنید</Text>
              <Text style={styles.stepSub}>
                نیازی به نام خانوادگی یا رمز عبور نیست؛ فقط یک نام کاربری دلخواه بنویسید.
              </Text>

              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>نام کاربری (نام نمایشی) *</Text>
                <Text
                  style={[
                    styles.charCounter,
                    nameCheck.length > DISPLAY_NAME_MAX && styles.charCounterError,
                    nameCheck.valid && styles.charCounterValid,
                  ]}
                >
                  {toPersianDigits(nameCheck.length)} / {toPersianDigits(DISPLAY_NAME_MAX)} کاراکتر
                </Text>
              </View>

              <View
                style={[
                  styles.nameBox,
                  nameCheck.valid && styles.phoneBoxValid,
                  (nameTouched || nameCheck.length > 0) && !nameCheck.valid && styles.phoneBoxError,
                ]}
              >
                <TextInput
                  value={displayName}
                  onChangeText={(txt) => {
                    setErrorMsg(null);
                    setDisplayName(txt);
                  }}
                  onFocus={scrollOnboardingToBottom}
                  onBlur={() => setNameTouched(true)}
                  placeholder="مثلاً: مهران یا املاک پارس"
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={DISPLAY_NAME_MAX}
                  autoFocus
                  style={styles.nameInput}
                />
                {nameCheck.valid ? <CheckCircle2 size={18} color={COLORS.emerald} /> : null}
              </View>

              {(nameTouched || nameCheck.length > 0) && !nameCheck.valid ? (
                <Text style={styles.errorText}>{nameCheck.error}</Text>
              ) : (
                <Text style={styles.helperText}>
                  بین {toPersianDigits(DISPLAY_NAME_MIN)} تا {toPersianDigits(DISPLAY_NAME_MAX)} کاراکتر · حروف فارسی یا انگلیسی، بدون ایموجی، لینک و شماره تماس
                </Text>
              )}

              <Text style={[styles.fieldLabel, { marginTop: 6 }]}>نقش شما در «یه خونه»</Text>
              <View style={styles.roleRow}>
                {ROLES.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setRole(r.id);
                    }}
                    style={[styles.roleChip, role === r.id && styles.roleChipActive]}
                  >
                    <Text style={[styles.roleText, role === r.id && styles.roleTextActive]}>
                      {r.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.roleDesc}>{selectedRoleMeta.desc}</Text>

              {needsCompanyName ? (
                <TextInput
                  value={companyName}
                  onChangeText={(txt) => {
                    setErrorMsg(null);
                    setCompanyName(txt);
                  }}
                  onFocus={scrollOnboardingToBottom}
                  placeholder={
                    role === "developer"
                      ? "نام شرکت یا گروه ساختمانی *"
                      : "نام رسمی آژانس / دپارتمان املاک *"
                  }
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={60}
                  style={styles.companyInput}
                />
              ) : null}

              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

              <Pressable
                onPress={handleCompleteOnboarding}
                disabled={!canSubmitOnboarding}
                style={[styles.submitBtn, !canSubmitOnboarding && styles.submitBtnDisabled]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#020617" />
                ) : (
                  <Text style={styles.submitText}>تکمیل ثبت‌نام و ورود</Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  shieldBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.textPrimary },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTrack: {
    flexDirection: "row",
    gap: 6,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
  },
  progressSegmentActive: {
    backgroundColor: COLORS.amber,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  stepCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xl,
    gap: 12,
  },
  stepHeading: {
    fontFamily: FONTS.black,
    fontSize: 17,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  stepSub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 20,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  phoneBox: {
    marginTop: 6,
    height: 56,
    flexDirection: I18nManager.isRTL ? "row-reverse" : "row",
    alignItems: "center",
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
  },
  phoneBoxValid: {
    borderColor: COLORS.emerald,
  },
  phoneBoxError: {
    borderColor: COLORS.rose,
  },
  countryPrefix: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 10,
    paddingLeft: 4,
  },
  prefixText: {
    fontFamily: FONTS.black,
    fontSize: 15,
    color: COLORS.amberLight,
    letterSpacing: 0.4,
  },
  prefixDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.borderStrong,
    marginRight: 10,
  },
  phoneInput: {
    flex: 1,
    height: "100%",
    fontFamily: FONTS.black,
    fontSize: 16,
    color: COLORS.textPrimary,
    letterSpacing: 1.8,
    textAlign: "left",
  },
  phoneStatusRight: {
    marginLeft: 6,
  },
  operatorBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  operatorText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.emeraldLight,
  },
  operatorBadgeNeutral: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  operatorTextNeutral: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.textMuted,
  },
  infoHint: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  helperText: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 18,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  errorText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.rose,
    textAlign: "right",
  },
  sentToRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  sentToLabel: { fontFamily: FONTS.regular, fontSize: 12.5, color: COLORS.textMuted },
  sentToNumber: {
    fontFamily: FONTS.black,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    writingDirection: "ltr",
  },
  editPhoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.amberGlow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  editPhoneText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.amberLight },
  otpContainer: {
    marginTop: 8,
    height: 60,
    position: "relative",
    justifyContent: "center",
  },
  otpCellsRow: {
    flexDirection: I18nManager.isRTL ? "row-reverse" : "row",
    justifyContent: "space-between",
    gap: 8,
  },
  otpCell: {
    flex: 1,
    height: 58,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  otpCellFilled: {
    borderColor: COLORS.amber,
    backgroundColor: COLORS.surfaceElevated,
  },
  otpCellActive: {
    borderColor: COLORS.amberLight,
    backgroundColor: "rgba(245, 158, 11, 0.08)",
  },
  otpCellError: {
    borderColor: COLORS.rose,
  },
  otpCellText: {
    fontFamily: FONTS.black,
    fontSize: 22,
    color: COLORS.textPrimary,
  },
  otpHiddenInput: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.02,
    color: "transparent",
    fontSize: 22,
  },
  autoReadPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(14, 165, 233, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(14, 165, 233, 0.25)",
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  autoReadText: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.skyLight,
    textAlign: "right",
  },
  devCodeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  devCodeText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  timerText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  resendWaitText: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  resendBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  resendBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.amberLight,
  },
  verifiedChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  verifiedChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.emeraldLight,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  charCounter: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  charCounterValid: { color: COLORS.emeraldLight },
  charCounterError: { color: COLORS.rose },
  nameBox: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    gap: 8,
  },
  nameInput: {
    flex: 1,
    height: "100%",
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  roleRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roleChipActive: {
    backgroundColor: COLORS.amberGlow,
    borderColor: COLORS.amber,
  },
  roleText: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textSecondary },
  roleTextActive: { fontFamily: FONTS.black, color: COLORS.amberLight },
  roleDesc: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  companyInput: {
    height: 50,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  submitBtn: {
    marginTop: 6,
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitText: {
    fontFamily: FONTS.black,
    fontSize: 14.5,
    color: "#020617",
  },
});
