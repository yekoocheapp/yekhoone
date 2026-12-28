import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Ban,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  LogOut,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react-native";
import {
  formatPropertyPriceLabel,
  formatRelativeTimeFa,
  getRoleLabelFa,
  isValidIranMobile,
  normalizeIranMobile,
  toPersianDigits,
  type ActiveAgentSearchResult,
  type PendingAgencyJoinRequest,
  type PublicAgencySummary,
  type UserSessionProfile,
} from "@yekhoone/shared";
import {
  apiClient,
  resolveMediaUrl,
  uploadCompressedBrandLogo,
} from "../../services/api";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";
import { SafeModalWrapper } from "../ui/SafeModalWrapper";

export function VerifiedBlueTick({ size = 15 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#38bdf8",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Check size={Math.max(9, size - 6)} color="#ffffff" strokeWidth={3.5} />
    </View>
  );
}

export function BrandLogoSection({
  user,
  onUpdated,
}: {
  user: UserSessionProfile;
  onUpdated: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const isAgency = user.role === "agency";
  const isDeveloper = user.role === "developer";
  if (!isAgency && !isDeveloper) return null;

  const devProfile = (user.developerProfile || {}) as Record<string, unknown>;
  const currentLogo = isAgency
    ? user.agency?.logo || null
    : typeof devProfile.logo === "string"
      ? devProfile.logo
      : null;
  const brandName = isAgency
    ? user.agency?.name || "دپارتمان املاک"
    : typeof devProfile.companyName === "string"
      ? devProfile.companyName
      : "شرکت ساختمانی";
  const isVerified = isAgency
    ? Boolean(user.agency?.isVerified)
    : Boolean(devProfile.isVerifiedDeveloper);

  const saveLogo = async (nextLogo: string | null) => {
    if (isAgency) {
      await apiClient.updateAgencyProfile({ logo: nextLogo });
    } else {
      await apiClient.updateDeveloperProfile({
        companyName: brandName,
        logo: nextLogo,
      });
    }
    await onUpdated();
  };

  const handlePickAndUpload = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("مجوز دسترسی", "برای انتخاب تصویر لوگو دسترسی به گالری لازم است.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (res.canceled || !res.assets?.[0]) return;
      setBusy(true);
      const uploadedUrl = await uploadCompressedBrandLogo(res.assets[0].uri);
      await saveLogo(uploadedUrl);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert("لوگو ذخیره شد", "لوگوی برند با موفقیت فشرده‌سازی و ذخیره شد.");
    } catch (err: unknown) {
      Alert.alert("خطا در آپلود لوگو", err instanceof Error ? err.message : "ذخیره لوگو انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveLogo = () => {
    Alert.alert("حذف لوگو", "آیا از حذف تصویر لوگوی برند مطمئن هستید؟", [
      { text: "انصراف", style: "cancel" },
      {
        text: "حذف لوگو",
        style: "destructive",
        onPress: async () => {
          try {
            setBusy(true);
            await saveLogo(null);
            Haptics.selectionAsync().catch(() => undefined);
          } catch (err: unknown) {
            Alert.alert("خطا", err instanceof Error ? err.message : "حذف لوگو ناموفق بود.");
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <Camera size={16} color={COLORS.amber} />
          <Text style={styles.cardTitle}>
            {isAgency ? "لوگو و نشان رسمی دپارتمان" : "لوگوی رسمی شرکت سازنده"}
          </Text>
        </View>
        {isVerified ? <VerifiedBlueTick size={16} /> : null}
      </View>

      <View style={styles.logoRow}>
        <View style={styles.logoBox}>
          {currentLogo ? (
            <Image
              source={{ uri: resolveMediaUrl(currentLogo) }}
              style={styles.logoImg}
              contentFit="cover"
            />
          ) : (
            <Text style={styles.logoLetter}>{brandName.slice(0, 1)}</Text>
          )}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.rowCenter}>
            <Text style={styles.brandName} numberOfLines={1}>{brandName}</Text>
            {isVerified ? <VerifiedBlueTick size={14} /> : null}
          </View>
          <Text style={styles.muted}>
            برش مربعی و فشرده‌سازی خودکار قبل از آپلود (سقف ۵ مگابایت پس از فشرده‌سازی).
          </Text>
          <View style={styles.logoBtns}>
            <Pressable
              disabled={busy}
              onPress={handlePickAndUpload}
              style={styles.primaryMiniBtn}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#020617" />
              ) : (
                <Text style={styles.primaryMiniText}>
                  {currentLogo ? "تغییر و برش لوگو" : "آپلود لوگو"}
                </Text>
              )}
            </Pressable>
            {currentLogo ? (
              <Pressable
                disabled={busy}
                onPress={handleRemoveLogo}
                style={styles.dangerMiniBtn}
              >
                <Trash2 size={14} color={COLORS.rose} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

export function AgentAffiliationPanel({
  user,
  onUpdated,
}: {
  user: UserSessionProfile;
  onUpdated: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [agencyModalOpen, setAgencyModalOpen] = useState(false);
  const [agencies, setAgencies] = useState<PublicAgencySummary[]>([]);
  const [requestedAgency, setRequestedAgency] = useState<PublicAgencySummary | null>(null);
  const [query, setQuery] = useState("");
  const [loadingAgencies, setLoadingAgencies] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .getAgentProfile()
      .then((res) => {
        if (active) setRequestedAgency(res.requestedAgency || null);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user.agencyApprovalState, user.agency?.id]);

  const loadAgencies = async () => {
    setLoadingAgencies(true);
    try {
      const res = await apiClient.getPublicAgencies();
      setAgencies(res.agencies || []);
    } catch {
      Alert.alert("خطا", "دریافت فهرست دپارتمان‌های املاک انجام نشد.");
    } finally {
      setLoadingAgencies(false);
    }
  };

  const filteredAgencies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agencies;
    return agencies.filter((a) =>
      `${a.name} ${a.city || ""}`.toLowerCase().includes(q)
    );
  }, [agencies, query]);

  if (user.role !== "agent") return null;

  const isRestricted = Boolean(user.isRestrictedAsGuest);
  const isApprovedInAgency = Boolean(user.agency?.id && !isRestricted);

  const handleSwitchIndependent = async () => {
    try {
      setBusy(true);
      await apiClient.updateAgentAffiliation({ action: "switch_to_independent" });
      await onUpdated();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert("حساب فعال شد", "اکنون به‌عنوان مشاور شخصی مستقل به همه امکانات دسترسی دارید.");
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "تغییر وضعیت انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRequest = async () => {
    try {
      setBusy(true);
      await apiClient.updateAgentAffiliation({ action: "cancel_agency_request" });
      setRequestedAgency(null);
      await onUpdated();
      Alert.alert("لغو شد", "درخواست عضویت در دپارتمان لغو شد.");
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "لغو درخواست ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveAgency = () => {
    Alert.alert(
      "خروج از دپارتمان",
      "آیا می‌خواهید از این دپارتمان خارج شده و به‌عنوان مشاور شخصی مستقل فعالیت کنید؟",
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "خروج و مستقل شدن",
          style: "destructive",
          onPress: async () => {
            try {
              setBusy(true);
              await apiClient.leaveAgency();
              await onUpdated();
              Alert.alert("انجام شد", "اکنون به‌عنوان مشاور شخصی مستقل فعالیت می‌کنید.");
            } catch (err: unknown) {
              Alert.alert("خطا", err instanceof Error ? err.message : "خروج از دپارتمان ناموفق بود.");
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleRequestJoin = async (agency: PublicAgencySummary) => {
    try {
      setBusy(true);
      const res = await apiClient.updateAgentAffiliation({
        action: "request_agency_join",
        agencyId: agency.id,
      });
      setRequestedAgency(agency);
      setAgencyModalOpen(false);
      await onUpdated();
      Alert.alert("درخواست ارسال شد", res.message || `درخواست پیوستن به «${agency.name}» ارسال شد.`);
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "ارسال درخواست ناموفق بود.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, isRestricted && styles.restrictedBorder]}>
      <View style={styles.rowCenter}>
        {isRestricted ? (
          <AlertTriangle size={17} color={COLORS.amberLight} />
        ) : (
          <Building2 size={17} color={COLORS.skyLight} />
        )}
        <Text style={styles.cardTitle}>
          {isRestricted
            ? "در انتظار تأیید دپارتمان (حالت مهمان)"
            : isApprovedInAgency
              ? `عضو فعال ${user.agency?.name}`
              : "وضعیت همکاری: مشاور شخصی مستقل"}
        </Text>
      </View>

      {isRestricted ? (
        <>
          <Text style={styles.warningBody}>
            {user.agencyApprovalState === "rejected"
              ? "دپارتمان املاک انتخاب‌شده درخواست عضویت شما را تأیید نکرد. تا زمان تغییر وضعیت، دسترسی شما محدود به کاربر مهمان است."
              : "تا زمانی که مدیریت دپارتمان املاک درخواست عضویت شما را تأیید نکند، فقط امکان مشاهده آگهی‌ها را دارید."}
          </Text>
          <Pressable
            disabled={busy}
            onPress={handleSwitchIndependent}
            style={styles.amberCtaBtn}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#020617" />
            ) : (
              <Text style={styles.amberCtaText}>تغییر به مشاور شخصی مستقل</Text>
            )}
          </Pressable>
        </>
      ) : isApprovedInAgency ? (
        <>
          <View style={styles.rowCenter}>
            <Text style={styles.muted}>دپارتمان: {user.agency?.name}</Text>
            {user.agency?.isVerified ? <VerifiedBlueTick size={13} /> : null}
          </View>
          <Pressable
            disabled={busy}
            onPress={handleLeaveAgency}
            style={styles.outlineDangerBtn}
          >
            <LogOut size={14} color={COLORS.rose} />
            <Text style={styles.outlineDangerText}>خروج از دپارتمان و تبدیل به مشاور مستقل</Text>
          </Pressable>
        </>
      ) : requestedAgency ? (
        <>
          <Text style={styles.muted}>
            درخواست عضویت شما برای «{requestedAgency.name}» ارسال شده و در انتظار تأیید مدیریت است. تا زمان تأیید، دسترسی مستقل شما فعال است.
          </Text>
          <Pressable
            disabled={busy}
            onPress={handleCancelRequest}
            style={styles.outlineDangerBtn}
          >
            <X size={14} color={COLORS.rose} />
            <Text style={styles.outlineDangerText}>لغو درخواست عضویت</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.muted}>
            شما به‌صورت مستقل فعالیت می‌کنید و می‌توانید در هر زمان درخواست پیوستن به یک دپارتمان املاک ثبت‌شده را ارسال کنید.
          </Text>
          <Pressable
            disabled={busy}
            onPress={() => {
              setAgencyModalOpen(true);
              void loadAgencies();
            }}
            style={styles.skyCtaBtn}
          >
            <UserPlus size={15} color="#020617" />
            <Text style={styles.amberCtaText}>درخواست پیوستن به دپارتمان املاک</Text>
          </Pressable>
        </>
      )}

      <Modal
        visible={agencyModalOpen}
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setAgencyModalOpen(false)}
      >
        <SafeModalWrapper variant="fullscreen" avoidKeyboard backgroundColor={COLORS.bg}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>انتخاب دپارتمان املاک</Text>
            <Pressable onPress={() => setAgencyModalOpen(false)} style={styles.closeBtn}>
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>
          <View style={styles.modalSearchWrap}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="جستجوی نام دپارتمان یا شهر..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.modalSearchInput}
            />
          </View>
          <ScrollView
            contentContainerStyle={styles.modalList}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {loadingAgencies ? (
              <ActivityIndicator size="large" color={COLORS.amber} style={{ marginTop: 24 }} />
            ) : filteredAgencies.length === 0 ? (
              <Text style={styles.mutedCenter}>دپارتمانی یافت نشد.</Text>
            ) : (
              filteredAgencies.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => void handleRequestJoin(a)}
                  style={styles.agencyItem}
                >
                  <View style={styles.logoBoxSmall}>
                    {a.logo ? (
                      <Image source={{ uri: resolveMediaUrl(a.logo) }} style={styles.logoImg} contentFit="cover" />
                    ) : (
                      <Text style={styles.logoLetterSmall}>{a.name.slice(0, 1)}</Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowCenter}>
                      <Text style={styles.brandName}>{a.name}</Text>
                      {a.isVerified ? <VerifiedBlueTick size={13} /> : null}
                    </View>
                    {a.city ? <Text style={styles.muted}>{a.city}</Text> : null}
                  </View>
                  <Text style={styles.joinLink}>ارسال درخواست</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeModalWrapper>
      </Modal>
    </View>
  );
}

export function AgencyTeamPanel({ user }: { user: UserSessionProfile }) {
  const [requests, setRequests] = useState<PendingAgencyJoinRequest[]>([]);
  const [loadingReq, setLoadingReq] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<ActiveAgentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [issuedUrl, setIssuedUrl] = useState<string | null>(null);
  const [issuedMsg, setIssuedMsg] = useState<string | null>(null);

  const fetchDashboard = async () => {
    setLoadingReq(true);
    try {
      const res = await apiClient.getAgencyDashboard();
      setRequests(res.pendingJoinRequests || []);
    } catch {
      // silent
    } finally {
      setLoadingReq(false);
    }
  };

  useEffect(() => {
    if (user.role === "agency") {
      void fetchDashboard();
    }
  }, [user.role]);

  useEffect(() => {
    if (!inviteModalOpen) return;
    const q = searchText.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      apiClient
        .searchActiveAgents(q)
        .then((res) => setResults(res.agents || []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, inviteModalOpen]);

  if (user.role !== "agency") return null;

  const handleDecision = async (agentUserId: string, action: "approve" | "reject") => {
    try {
      await apiClient.respondAgencyRequest(agentUserId, action);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setRequests((prev) => prev.filter((r) => r.userId !== agentUserId));
      Alert.alert("ثبت شد", action === "approve" ? "مشاور به دپارتمان اضافه شد." : "درخواست رد شد.");
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "عملیات ناموفق بود.");
    }
  };

  const handleInviteAgent = async (agent: ActiveAgentSearchResult) => {
    try {
      setInviting(true);
      const res = await apiClient.inviteExistingAgent({ agentUserId: agent.id });
      setIssuedUrl(res.inviteUrl || res.invitation?.inviteUrl || null);
      setIssuedMsg(res.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "صدور دعوت‌نامه ناموفق بود.");
    } finally {
      setInviting(false);
    }
  };

  const handleInviteByPhone = async () => {
    const clean = normalizeIranMobile(searchText);
    if (!isValidIranMobile(clean)) {
      Alert.alert("شماره نامعتبر", "لطفاً یک مشاور را از نتایج انتخاب کنید یا شماره موبایل معتبر ایرانی (۰۹...) وارد نمایید.");
      return;
    }
    try {
      setInviting(true);
      const res = await apiClient.issueAgencyInvitation({ inviteePhone: clean });
      setIssuedUrl(res.inviteUrl || res.invitation?.inviteUrl || null);
      setIssuedMsg(res.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "صدور دعوت‌نامه ناموفق بود.");
    } finally {
      setInviting(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <Users size={17} color={COLORS.emeraldLight} />
          <Text style={styles.cardTitle}>مدیریت مشاوران دپارتمان</Text>
        </View>
        <Pressable
          onPress={() => {
            setIssuedUrl(null);
            setIssuedMsg(null);
            setSearchText("");
            setInviteModalOpen(true);
          }}
          style={styles.primaryMiniBtn}
        >
          <Text style={styles.primaryMiniText}>دعوت مشاور</Text>
        </Pressable>
      </View>

      {loadingReq ? (
        <ActivityIndicator size="small" color={COLORS.amber} />
      ) : requests.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.muted}>درخواست‌های عضویت در انتظار تأیید:</Text>
          {requests.map((req) => (
            <View key={req.id} style={styles.reqRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandName}>{req.user.fullName}</Text>
                <Text style={styles.muted}>{"\u2066"}{req.user.phone || req.user.contact}{"\u2069"}</Text>
              </View>
              <Pressable
                onPress={() => void handleDecision(req.userId, "approve")}
                style={styles.approveBtn}
              >
                <Text style={styles.approveBtnText}>تأیید</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleDecision(req.userId, "reject")}
                style={styles.rejectBtn}
              >
                <Text style={styles.rejectBtnText}>رد</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.muted}>
          درخواست عضویت جدیدی در انتظار بررسی نیست. از دکمه «دعوت مشاور» می‌توانید مشاور فعال در یه خونه یا شماره موبایل جدید دعوت کنید.
        </Text>
      )}

      <Modal
        visible={inviteModalOpen}
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setInviteModalOpen(false)}
      >
        <SafeModalWrapper variant="fullscreen" avoidKeyboard backgroundColor={COLORS.bg}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>دعوت مشاور (جستجو یا شماره)</Text>
            <Pressable onPress={() => setInviteModalOpen(false)} style={styles.closeBtn}>
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalList}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <Text style={styles.muted}>
              نام یا شماره موبایل مشاور فعال در یه خونه را بنویسید، یا شماره موبایل جدید (۰۹...) وارد کنید تا پیامک دارای لینک مستقیم ارسال شود.
            </Text>
            <View style={styles.modalSearchWrapInline}>
              <Search size={16} color={COLORS.textMuted} />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="نام مشاور یا شماره ۰۹۱۲..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.modalSearchInput}
              />
            </View>

            {searching ? <ActivityIndicator size="small" color={COLORS.amber} /> : null}

            {results.map((ag) => (
              <View key={ag.id} style={styles.agencyItem}>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowCenter}>
                    <Text style={styles.brandName}>{ag.fullName}</Text>
                    {ag.isVerified ? <CheckCircle2 size={13} color={COLORS.emeraldLight} /> : null}
                  </View>
                  <Text style={styles.muted}>
                    {ag.city} · {"\u2066"}{ag.maskedPhone}{"\u2069"}
                  </Text>
                </View>
                <Pressable
                  disabled={inviting || ag.isSameAgency || ag.hasPendingInvite}
                  onPress={() => void handleInviteAgent(ag)}
                  style={[
                    styles.primaryMiniBtn,
                    (ag.isSameAgency || ag.hasPendingInvite) && { opacity: 0.45 },
                  ]}
                >
                  <Text style={styles.primaryMiniText}>
                    {ag.isSameAgency ? "عضو فعلی" : ag.hasPendingInvite ? "دعوت‌شده" : "دعوت"}
                  </Text>
                </Pressable>
              </View>
            ))}

            {isValidIranMobile(searchText) ? (
              <Pressable
                disabled={inviting}
                onPress={() => void handleInviteByPhone()}
                style={styles.amberCtaBtn}
              >
                {inviting ? (
                  <ActivityIndicator size="small" color="#020617" />
                ) : (
                  <Text style={styles.amberCtaText}>
                    ارسال پیامک دعوت به {"\u2066"}{normalizeIranMobile(searchText)}{"\u2069"}
                  </Text>
                )}
              </Pressable>
            ) : null}

            {issuedMsg ? (
              <View style={styles.issuedBox}>
                <Text style={styles.issuedText}>{issuedMsg}</Text>
                {issuedUrl ? (
                  <Pressable
                    onPress={() => void Share.share({ message: `دعوت‌نامه همکاری در یه خونه:\n${issuedUrl}` })}
                    style={styles.skyCtaBtn}
                  >
                    <Share2 size={14} color="#020617" />
                    <Text style={styles.amberCtaText}>اشتراک‌گذاری لینک مستقیم</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        </SafeModalWrapper>
      </Modal>
    </View>
  );
}

export function PasswordSecurityPanel({
  user,
  onUpdated,
}: {
  user: UserSessionProfile;
  onUpdated: () => Promise<void>;
}) {
  const hasPassword = user.hasPassword !== false;
  const isAdmin = user.role === "admin";
  const [modalOpen, setModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (hasPassword && !currentPassword) {
      Alert.alert("رمز فعلی", "لطفاً رمز عبور فعلی خود را وارد کنید.");
      return;
    }
    if (newPassword.length < (isAdmin ? 14 : 8)) {
      Alert.alert(
        "رمز عبور ضعیف",
        isAdmin
          ? "رمز عبور مدیریت باید حداقل ۱۴ کاراکتر باشد."
          : "رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف انگلیسی و عدد باشد."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("عدم تطابق", "رمز عبور جدید و تکرار آن یکسان نیستند.");
      return;
    }
    try {
      setBusy(true);
      const res = await apiClient.setOrChangePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      });
      await onUpdated();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setModalOpen(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      Alert.alert("انجام شد", res.message || "رمز عبور با موفقیت ذخیره شد.");
    } catch (err: unknown) {
      Alert.alert("خطا", err instanceof Error ? err.message : "ذخیره رمز عبور انجام نشد.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <KeyRound size={16} color={COLORS.amber} />
          <Text style={styles.cardTitle}>
            {hasPassword ? "تغییر رمز عبور" : "تعیین رمز عبور برای ورود در وب"}
          </Text>
        </View>
        <Pressable onPress={() => setModalOpen(true)} style={styles.primaryMiniBtn}>
          <Text style={styles.primaryMiniText}>{hasPassword ? "تغییر رمز" : "تعیین رمز"}</Text>
        </Pressable>
      </View>

      <Text style={styles.muted}>
        {hasPassword
          ? "رمز عبور برای ورود کلاسیک در وب فعال است."
          : "شما با کد پیامکی وارد شده‌اید؛ می‌توانید بدون رمز قبلی یک رمز عبور برای ورود در وب تعیین کنید."}
      </Text>

      <Modal
        visible={modalOpen}
        animationType="slide"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setModalOpen(false)}
      >
        <SafeModalWrapper variant="sheet" avoidKeyboard>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {hasPassword ? "تغییر رمز عبور حساب" : "تعیین رمز عبور جدید"}
            </Text>
            <Pressable onPress={() => setModalOpen(false)} style={styles.closeBtn}>
              <X size={18} color={COLORS.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalList}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {hasPassword ? (
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                placeholder="رمز عبور فعلی"
                placeholderTextColor={COLORS.textMuted}
                style={styles.modalSearchInputBox}
              />
            ) : (
              <Text style={styles.muted}>
                برای ورود از طریق وب‌سایت هم می‌توانید از کد پیامکی (OTP) استفاده کنید و هم رمز عبور زیر را تنظیم کنید:
              </Text>
            )}

            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder={isAdmin ? "رمز جدید (حداقل ۱۴ کاراکتر)" : "رمز جدید (حداقل ۸ کاراکتر، حرف و عدد)"}
              placeholderTextColor={COLORS.textMuted}
              style={styles.modalSearchInputBox}
            />

            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="تکرار رمز عبور جدید"
              placeholderTextColor={COLORS.textMuted}
              style={styles.modalSearchInputBox}
            />

            <Pressable
              disabled={busy}
              onPress={() => void handleSave()}
              style={styles.amberCtaBtn}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#020617" />
              ) : (
                <Text style={styles.amberCtaText}>
                  {hasPassword ? "ذخیره رمز جدید" : "ثبت رمز عبور"}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </SafeModalWrapper>
      </Modal>
    </View>
  );
}

export function MyListingsPanel({ user }: { user: UserSessionProfile }) {
  const router = useRouter();
  const [justRefreshed, setJustRefreshed] = useState(false);
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["my-properties", user.id],
    queryFn: () => apiClient.getMyProperties(),
    staleTime: 0,
  });

  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch])
  );

  const handleManualRefresh = async () => {
    Haptics.selectionAsync().catch(() => undefined);
    setJustRefreshed(false);
    try {
      const result = await refetch({ cancelRefetch: false });
      if (!result.error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        setJustRefreshed(true);
        setTimeout(() => setJustRefreshed(false), 1600);
      }
    } catch {
      // error state handled by isError banner
    }
  };

  const items = (data?.properties || []).slice(0, 15);

  const getModerationBadge = (status?: string | null) => {
    switch (status) {
      case "pending":
      case "under_review":
      case "flagged":
        return {
          label: "در صف ممیزی",
          color: COLORS.amberLight,
          bg: "rgba(245,158,11,0.16)",
        };
      case "rejected":
      case "suspended":
        return {
          label: "ردشده / تعلیق",
          color: COLORS.rose,
          bg: "rgba(244,63,94,0.14)",
        };
      default:
        return {
          label: "منتشرشده",
          color: COLORS.emeraldLight,
          bg: "rgba(16,185,129,0.16)",
        };
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <Building2 size={16} color={COLORS.amber} />
          <Text style={styles.cardTitle}>
            آگهی‌های من ({toPersianDigits(items.length)})
          </Text>
        </View>
        <Pressable
          onPress={() => void handleManualRefresh()}
          disabled={isFetching}
          hitSlop={10}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 9,
            backgroundColor: justRefreshed
              ? "rgba(16,185,129,0.14)"
              : "rgba(56,189,248,0.12)",
            borderWidth: 1,
            borderColor: justRefreshed
              ? "rgba(16,185,129,0.35)"
              : "rgba(56,189,248,0.3)",
          }}
        >
          {isFetching ? (
            <ActivityIndicator size="small" color={COLORS.skyLight} />
          ) : justRefreshed ? (
            <CheckCircle2 size={13} color={COLORS.emeraldLight} />
          ) : (
            <RefreshCw size={13} color={COLORS.skyLight} />
          )}
          <Text
            style={{
              fontFamily: FONTS.bold,
              fontSize: 11,
              color: justRefreshed ? COLORS.emeraldLight : COLORS.skyLight,
            }}
          >
            {isFetching ? "در حال دریافت..." : justRefreshed ? "به‌روزرسانی شد" : "به‌روزرسانی"}
          </Text>
        </Pressable>
      </View>

      {isError ? (
        <View
          style={{
            backgroundColor: "rgba(244,63,94,0.12)",
            borderWidth: 1,
            borderColor: "rgba(244,63,94,0.35)",
            borderRadius: RADIUS.sm,
            padding: 10,
            gap: 6,
          }}
        >
          <Text style={{ fontFamily: FONTS.bold, fontSize: 11.5, color: "#fda4af" }}>
            {error instanceof Error
              ? error.message
              : "خطا در به‌روزرسانی لیست آگهی‌ها."}
          </Text>
          <Pressable
            onPress={() => void handleManualRefresh()}
            style={{ alignSelf: "flex-start" }}
          >
            <Text style={{ fontFamily: FONTS.black, fontSize: 11, color: COLORS.amberLight }}>
              تلاش مجدد
            </Text>
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <ActivityIndicator color={COLORS.amber} style={{ marginVertical: 14 }} />
      ) : items.length === 0 ? (
        <Text style={styles.muted}>هنوز آگهی‌ای ثبت نکرده‌اید.</Text>
      ) : (
        <View style={{ gap: 8 }}>
          {items.map((item) => {
            const badge = getModerationBadge(item.moderationStatus);
            return (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/property/${item.id}`)}
                style={{
                  backgroundColor: COLORS.bg,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  borderRadius: RADIUS.sm,
                  padding: 11,
                  gap: 6,
                }}
              >
                <View style={styles.rowBetween}>
                  <Text
                    style={{
                      flex: 1,
                      fontFamily: FONTS.bold,
                      fontSize: 12,
                      color: COLORS.textPrimary,
                    }}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 7,
                      backgroundColor: badge.bg,
                    }}
                  >
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 10, color: badge.color }}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.rowBetween}>
                  <Text style={styles.muted} numberOfLines={1}>
                    {item.district} · {formatPropertyPriceLabel(item)}
                  </Text>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      router.push({
                        pathname: "/(tabs)/submit",
                        params: { editId: String(item.id) },
                      });
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: COLORS.amberGlow,
                      borderWidth: 1,
                      borderColor: COLORS.borderAmber,
                    }}
                  >
                    <Edit3 size={12} color={COLORS.amberLight} />
                    <Text style={{ fontFamily: FONTS.black, fontSize: 10.5, color: COLORS.amberLight }}>
                      ویرایش
                    </Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function BlockedUsersPanel({ user }: { user: UserSessionProfile }) {
  const queryClient = useQueryClient();
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["blocked-users", user.id],
    queryFn: () => apiClient.getBlockedUsers(),
  });

  const blockedUsers = data?.blockedUsers || [];

  const handleUnblock = (targetId: string, fullName: string) => {
    Alert.alert(
      "رفع مسدودیت کاربر",
      `آیا می‌خواهید مسدودیت «${fullName}» را بردارید تا امکان چت دوباره برقرار شود؟`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "رفع مسدودیت",
          onPress: async () => {
            try {
              setUnblockingId(targetId);
              await apiClient.unblockUser(targetId);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                () => undefined
              );
              await Promise.all([
                refetch(),
                queryClient.invalidateQueries({ queryKey: ["conversations"] }),
                queryClient.invalidateQueries({ queryKey: ["chat-messages"] }),
              ]);
            } catch (err: unknown) {
              Alert.alert(
                "خطا",
                err instanceof Error ? err.message : "رفع مسدودیت انجام نشد."
              );
            } finally {
              setUnblockingId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={styles.rowCenter}>
          <Ban size={16} color={COLORS.rose} />
          <Text style={styles.cardTitle}>
            کاربران مسدودشده ({toPersianDigits(blockedUsers.length)})
          </Text>
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color={COLORS.amber} style={{ marginVertical: 10 }} />
      ) : blockedUsers.length === 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <ShieldCheck size={14} color={COLORS.emeraldLight} />
          <Text style={styles.muted}>هیچ کاربری را مسدود نکرده‌اید.</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {blockedUsers.map((bu) => (
            <View
              key={bu.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                backgroundColor: COLORS.bg,
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: RADIUS.sm,
                paddingHorizontal: 11,
                paddingVertical: 10,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textPrimary }}
                  numberOfLines={1}
                >
                  {bu.fullName}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {getRoleLabelFa(bu.role)} · مسدود شده {formatRelativeTimeFa(bu.blockedAt)}
                </Text>
              </View>
              <Pressable
                disabled={unblockingId === bu.id}
                onPress={() => handleUnblock(bu.id, bu.fullName)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 9,
                  backgroundColor: "rgba(16,185,129,0.14)",
                  borderWidth: 1,
                  borderColor: "rgba(16,185,129,0.35)",
                }}
              >
                {unblockingId === bu.id ? (
                  <ActivityIndicator size="small" color={COLORS.emeraldLight} />
                ) : (
                  <Text
                    style={{
                      fontFamily: FONTS.black,
                      fontSize: 11,
                      color: COLORS.emeraldLight,
                    }}
                  >
                    رفع مسدودیت
                  </Text>
                )}
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  restrictedBorder: { borderColor: "rgba(244, 63, 94, 0.5)", backgroundColor: "rgba(127, 29, 29, 0.25)" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardTitle: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary, flexShrink: 1 },
  muted: { fontFamily: FONTS.regular, fontSize: 11.5, color: COLORS.textMuted, lineHeight: 18 },
  mutedCenter: { fontFamily: FONTS.bold, fontSize: 12.5, color: COLORS.textMuted, textAlign: "center", marginTop: 24 },
  warningBody: { fontFamily: FONTS.regular, fontSize: 12, color: "#ffe4e6", lineHeight: 19 },
  brandName: { fontFamily: FONTS.black, fontSize: 13, color: COLORS.textPrimary },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoBox: {
    width: 66,
    height: 66,
    borderRadius: 18,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoBoxSmall: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.amberGlow,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoImg: { width: "100%", height: "100%" },
  logoLetter: { fontFamily: FONTS.black, fontSize: 26, color: "#020617" },
  logoLetterSmall: { fontFamily: FONTS.black, fontSize: 16, color: COLORS.amberLight },
  logoBtns: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  primaryMiniBtn: {
    backgroundColor: COLORS.amber,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryMiniText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
  dangerMiniBtn: {
    backgroundColor: COLORS.roseGlow,
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    padding: 7,
    borderRadius: RADIUS.sm,
  },
  amberCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.amber,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  skyCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.skyLight,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  amberCtaText: { fontFamily: FONTS.black, fontSize: 12.5, color: "#020617" },
  outlineDangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.roseGlow,
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    paddingVertical: 9,
    borderRadius: RADIUS.md,
  },
  outlineDangerText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.rose },
  reqRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  approveBtn: {
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  approveBtnText: { fontFamily: FONTS.black, fontSize: 11.5, color: "#020617" },
  rejectBtn: {
    backgroundColor: COLORS.roseGlow,
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  rejectBtnText: { fontFamily: FONTS.bold, fontSize: 11.5, color: COLORS.rose },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: { fontFamily: FONTS.black, fontSize: 15, color: COLORS.textPrimary },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
  },
  modalSearchWrapInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
  },
  modalSearchInput: {
    flex: 1,
    height: 44,
    color: COLORS.textPrimary,
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: "right",
  },
  modalList: { padding: 16, gap: 10 },
  agencyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  joinLink: { fontFamily: FONTS.black, fontSize: 11.5, color: COLORS.skyLight },
  issuedBox: {
    backgroundColor: COLORS.emeraldGlow,
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.4)",
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  issuedText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.emeraldLight, lineHeight: 19 },
  modalSearchInputBox: {
    height: 46,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    color: COLORS.textPrimary,
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: "left",
  },
});
