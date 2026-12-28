import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Linking,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from "expo-audio";
import {
  ArrowRight,
  Ban,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  Edit3,
  FileText,
  Flag,
  Home,
  Image as ImageIcon,
  Keyboard as KeyboardIcon,
  MapPin,
  Mic,
  MoreVertical,
  Paperclip,
  Pause,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Smile,
  Trash2,
  Video,
  X,
} from "lucide-react-native";
import {
  formatRelativeTimeFa,
  getRoleLabelFa,
  toPersianDigits,
  type ChatConversationItem,
  type ChatMessageItem,
} from "@yekhoone/shared";
import {
  API_BASE_URL,
  apiClient,
  getStoredAccessToken,
  uploadChatFile,
  uploadCompressedChatImage,
} from "../../src/services/api";
import { useApp } from "../../src/context/AppContext";
import { MobileModuleGate } from "../../src/components/MobileModuleGate";
import { ReportViolationModal } from "../../src/components/ReportViolationModal";
import { useKeyboardInset } from "../../src/hooks/useKeyboardInset";
import { EmojiPickerTray } from "../../src/components/chat/EmojiPickerTray";
import {
  TelegramVoiceHintPill,
  TelegramVoiceRecordingStrip,
  TelegramVoiceReviewBar,
  useTelegramVoiceRecorder,
  type UploadedVoicePayload,
} from "../../src/components/chat/TelegramVoiceComposer";
import {
  MobileUndoDeleteBar,
  ThanosDeleteWrapper,
  type MobilePendingDeleteItem,
} from "../../src/components/chat/TelegramDeleteEffects";
import {
  ChatAttachmentViewerModal,
  type ChatAttachmentPreview,
} from "../../src/components/chat/ChatAttachmentViewerModal";
import { COLORS, FONTS, RADIUS } from "../../src/theme/tokens";

const AVATAR_COLORS = [
  "#0ea5e9",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#14b8a6",
  "#6366f1",
  "#ef4444",
];

const WAVEFORM_BARS = [
  32, 55, 78, 42, 65, 92, 50, 74, 38, 86, 60,
  45, 95, 70, 36, 80, 58, 42, 72, 52, 38, 28,
];

function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function formatClockFa(iso?: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return toPersianDigits(`${hh}:${mm}`);
  } catch {
    return "";
  }
}

function formatDateLabelFa(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    if (sameDay(d, now)) return "امروز";
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (sameDay(d, yest)) return "دیروز";
    return d.toLocaleDateString("fa-IR", { month: "long", day: "numeric" });
  } catch {
    return "";
  }
}

function formatDurationFa(sec?: number | null): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return toPersianDigits(`${mm}:${ss}`);
}

function formatFileSizeFa(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(1))} مگابایت`;
  }
  if (bytes >= 1024) {
    return `${toPersianDigits(Math.round(bytes / 1024))} کیلوبایت`;
  }
  return `${toPersianDigits(bytes)} بایت`;
}

export default function ChatRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { user, isModuleEnabled, canWriteModule } = useApp();
  const liveChatEnabled = isModuleEnabled("liveChat");
  const liveChatWritable = canWriteModule("liveChat");
  const neshasstWritable = canWriteModule("neshasst");
  const reportsEnabled = isModuleEnabled("reportsAndModeration");
  const bottomSheetPadding =
    Math.max(insets.bottom, Platform.OS === "android" ? 54 : 20) + 12;

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadLabel, setUploadLabel] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<ChatAttachmentPreview | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<ChatMessageItem | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessageItem | null>(null);
  const [reportingMsg, setReportingMsg] = useState<ChatMessageItem | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [reportingUser, setReportingUser] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MobilePendingDeleteItem | null>(null);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [hiddenMsgIds, setHiddenMsgIds] = useState<string[]>([]);
  const pendingDeleteRef = useRef<{
    item: MobilePendingDeleteItem;
    convId: string;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const deletingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Native expo-audio playback state for voice message bubbles
  const activePlayerRef = useRef<AudioPlayer | null>(null);
  const activePlayerSubRef = useRef<{ remove: () => void } | null>(null);
  const activeAudioIdRef = useRef<string | null>(null);
  const localVoiceUrisRef = useRef<Record<string, string>>({});
  const [audioState, setAudioState] = useState<{
    id: string | null;
    playing: boolean;
    currentTime: number;
    duration: number;
  }>({ id: null, playing: false, currentTime: 0, duration: 0 });

  const flatListRef = useRef<FlatList<ChatMessageItem>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { keyboardInset, isKeyboardVisible } = useKeyboardInset({
    includesSafeAreaBottom: true,
  });

  useEffect(() => {
    getStoredAccessToken()
      .then((tok) => setAccessToken(tok))
      .catch(() => setAccessToken(null));
  }, []);

  const { data } = useQuery({
    queryKey: ["chat-messages", id],
    queryFn: () => apiClient.getMessages(id || ""),
    enabled: Boolean(id),
    refetchInterval: 3500,
  });

  // Fallback header metadata from cached conversations list (zero flicker!)
  const cachedConv = useMemo(() => {
    const cached = queryClient.getQueryData<{
      conversations?: ChatConversationItem[];
    }>(["conversations"]);
    return cached?.conversations?.find((c) => c.id === id);
  }, [queryClient, id]);

  const messages = useMemo(() => {
    const raw = data?.messages || [];
    if (hiddenMsgIds.length === 0) return raw;
    const hiddenSet = new Set(hiddenMsgIds);
    return raw.filter((m) => !hiddenSet.has(m.id));
  }, [data?.messages, hiddenMsgIds]);
  const convDetail = data?.conversation;

  const otherName =
    convDetail?.otherParty?.fullName ||
    cachedConv?.otherParty?.fullName ||
    messages.find((m) => m.senderId !== user?.id && m.senderName)?.senderName ||
    "کاربر یه خونه";
  const otherRole =
    convDetail?.otherParty?.role || cachedConv?.otherParty?.role || "";
  const otherId =
    convDetail?.otherParty?.id || cachedConv?.otherParty?.id || otherName;
  const isBlockedByMe = Boolean(convDetail?.isBlockedByMe ?? cachedConv?.isBlockedByMe);
  const hasBlockedMe = Boolean(convDetail?.hasBlockedMe ?? cachedConv?.hasBlockedMe);
  const isBlockedAny = isBlockedByMe || hasBlockedMe;
  const isOnline = Boolean(
    !isBlockedAny && (convDetail?.otherParty?.isOnline ?? cachedConv?.otherParty?.isOnline)
  );
  const isTyping = Boolean(!isBlockedAny && convDetail?.otherParty?.isTyping);
  const lastSeenAt =
    convDetail?.otherParty?.lastSeenAt ?? cachedConv?.otherParty?.lastSeenAt;
  const propId = convDetail?.propertyId ?? cachedConv?.propertyId;
  const propTitle =
    convDetail?.propertyTitle || cachedConv?.property?.title || "";
  const propDistrict =
    convDetail?.propertyDistrict || cachedConv?.property?.district || "";

  const statusText = isBlockedByMe
    ? "مسدود شده توسط شما"
    : hasBlockedMe
    ? "امکان گفتگو غیرفعال"
    : isTyping
    ? "در حال نوشتن..."
    : isOnline
    ? "آنلاین"
    : lastSeenAt
    ? `آخرین بازدید ${formatRelativeTimeFa(lastSeenAt)}`
    : otherRole
    ? getRoleLabelFa(otherRole)
    : "چت امن یه خونه";

  const handleToggleBlock = () => {
    setHeaderMenuOpen(false);
    if (!otherId || otherId === otherName || otherId === user?.id || blockBusy) return;

    if (isBlockedByMe) {
      Alert.alert(
        "رفع مسدودیت کاربر",
        `آیا می‌خواهید مسدودیت «${otherName}» برداشته شود؟`,
        [
          { text: "انصراف", style: "cancel" },
          {
            text: "رفع مسدودیت",
            onPress: async () => {
              try {
                setBlockBusy(true);
                await apiClient.unblockUser(otherId);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                  () => undefined
                );
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: ["chat-messages", id] }),
                  queryClient.invalidateQueries({ queryKey: ["conversations"] }),
                  queryClient.invalidateQueries({ queryKey: ["blocked-users"] }),
                ]);
              } catch (err: unknown) {
                Alert.alert(
                  "خطا",
                  err instanceof Error ? err.message : "رفع مسدودیت انجام نشد."
                );
              } finally {
                setBlockBusy(false);
              }
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      "مسدود کردن کاربر",
      `با مسدود کردن «${otherName}»، هیچ‌یک از دو طرف امکان ارسال پیام یا شروع گفتگوی جدید با هم را نخواهید داشت.`,
      [
        { text: "انصراف", style: "cancel" },
        {
          text: "مسدود کردن",
          style: "destructive",
          onPress: async () => {
            try {
              setBlockBusy(true);
              await apiClient.blockUser(otherId);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
                () => undefined
              );
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["chat-messages", id] }),
                queryClient.invalidateQueries({ queryKey: ["conversations"] }),
                queryClient.invalidateQueries({ queryKey: ["blocked-users"] }),
              ]);
            } catch (err: unknown) {
              Alert.alert(
                "خطا",
                err instanceof Error ? err.message : "مسدود کردن کاربر انجام نشد."
              );
            } finally {
              setBlockBusy(false);
            }
          },
        },
      ]
    );
  };

  // Refresh conversations list unread count after opening room
  useEffect(() => {
    if (data?.messages) {
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    }
  }, [data?.messages, queryClient]);

  useEffect(() => {
    if (messages.length === 0) return;
    const t = setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
    return () => clearTimeout(t);
  }, [isKeyboardVisible, emojiOpen, messages.length]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (id) {
        apiClient.sendTypingStatus(id, false).catch(() => undefined);
      }
    };
  }, [id]);

  const handleTextChange = (next: string) => {
    setText(next);
    if (!id) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (next.trim().length > 0) {
      apiClient.sendTypingStatus(id, true).catch(() => undefined);
      typingTimerRef.current = setTimeout(() => {
        apiClient.sendTypingStatus(id, false).catch(() => undefined);
      }, 3000);
    } else {
      apiClient.sendTypingStatus(id, false).catch(() => undefined);
    }
  };

  const handleSend = async () => {
    if (!text.trim() || !id || sending) return;
    const body = text.trim();
    setText("");
    setSending(true);
    apiClient.sendTypingStatus(id, false).catch(() => undefined);

    try {
      if (editingMsg) {
        await apiClient.editMessage(id, editingMsg.id, body);
        setEditingMsg(null);
      } else {
        await apiClient.sendMessage(id, { body, messageType: "text" });
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: ["chat-messages", id] });
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (e: unknown) {
      setText(body);
      Alert.alert("خطا", e instanceof Error ? e.message : "ارسال پیام ناموفق بود.");
    } finally {
      setSending(false);
    }
  };

  const sendUploadedMedia = useCallback(
    async (payload: UploadedVoicePayload | {
      url: string;
      fileName: string;
      fileMime: string;
      fileSize: number;
      messageType: "image" | "document" | "voice";
      voiceDuration?: number;
    }) => {
      if (!id) return;
      if (
        "localUri" in payload &&
        payload.localUri &&
        payload.url
      ) {
        localVoiceUrisRef.current[payload.url] = payload.localUri;
      }
      try {
        await apiClient.sendMessage(id, {
          body: "",
          messageType: payload.messageType,
          attachmentUrl: payload.url,
          attachmentName: payload.fileName,
          attachmentMime: payload.fileMime,
          attachmentSize: payload.fileSize,
          voiceDuration: payload.voiceDuration,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => undefined
        );
        void queryClient.invalidateQueries({ queryKey: ["chat-messages", id] });
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      } catch (e: unknown) {
        Alert.alert("خطا", e instanceof Error ? e.message : "ارسال پیوست ناموفق بود.");
      }
    },
    [id, queryClient]
  );

  const stopBubblePlayback = useCallback(() => {
    try {
      activePlayerSubRef.current?.remove();
    } catch {
      // ignore
    }
    activePlayerSubRef.current = null;
    if (activePlayerRef.current) {
      try {
        activePlayerRef.current.pause();
        activePlayerRef.current.remove();
      } catch {
        // ignore
      }
      activePlayerRef.current = null;
    }
    activeAudioIdRef.current = null;
    setAudioState({ id: null, playing: false, currentTime: 0, duration: 0 });
  }, []);

  useEffect(() => {
    return () => {
      stopBubblePlayback();
    };
  }, [stopBubblePlayback]);

  const handleUploadProgress = useCallback((pct: number | null, label?: string) => {
    setUploadProgress(pct);
    setUploadLabel(pct === null ? "" : label || "در حال ارسال...");
  }, []);

  const handleBeforeStartVoice = useCallback(() => {
    Keyboard.dismiss();
    setEmojiOpen(false);
    stopBubblePlayback();
  }, [stopBubblePlayback]);

  const voice = useTelegramVoiceRecorder({
    onBeforeStartRecording: handleBeforeStartVoice,
    onVoiceUploaded: sendUploadedMedia,
    onUploadProgress: handleUploadProgress,
  });

  const handlePickImage = async (fromCamera: boolean) => {
    setAttachSheetOpen(false);
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("دسترسی دوربین", "برای عکاسی مستقیم، مجوز دوربین لازم است.");
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("دسترسی گالری", "برای انتخاب تصویر، مجوز گالری لازم است.");
          return;
        }
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      setUploadLabel("در حال ارسال تصویر...");
      setUploadProgress(5);
      const uploaded = await uploadCompressedChatImage(result.assets[0].uri, (pct) => {
        setUploadProgress(pct);
      });
      await sendUploadedMedia(uploaded);
    } catch (e: unknown) {
      Alert.alert("خطا", e instanceof Error ? e.message : "ارسال تصویر ناموفق بود.");
    } finally {
      setUploadProgress(null);
      setUploadLabel("");
    }
  };

  const handlePickDocument = async () => {
    setAttachSheetOpen(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: "*/*",
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];

      setUploadLabel("در حال ارسال فایل...");
      setUploadProgress(5);
      const uploaded = await uploadChatFile(
        {
          uri: asset.uri,
          name: asset.name || `document_${Date.now()}`,
          type: asset.mimeType || "application/octet-stream",
        },
        "document",
        (pct) => setUploadProgress(pct)
      );
      await sendUploadedMedia(uploaded);
    } catch (e: unknown) {
      Alert.alert("خطا", e instanceof Error ? e.message : "ارسال فایل ناموفق بود.");
    } finally {
      setUploadProgress(null);
      setUploadLabel("");
    }
  };

  const handleSendLocation = async () => {
    setAttachSheetOpen(false);
    if (!id) return;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("دسترسی موقعیت", "برای ارسال لوکیشن، دسترسی GPS نیاز است.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      await apiClient.sendMessage(id, {
        body: "موقعیت مکانی ارسال شد",
        messageType: "location",
        locationLat: pos.coords.latitude,
        locationLng: pos.coords.longitude,
        locationLabel: "موقعیت مکانی ارسال‌شده از یه خونه",
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined
      );
      void queryClient.invalidateQueries({ queryKey: ["chat-messages", id] });
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch {
      Alert.alert("خطا", "دریافت موقعیت مکانی انجام نشد.");
    }
  };

  const handleTogglePlayVoice = async (msg: ChatMessageItem) => {
    if (!msg.attachmentUrl) return;

    // Same bubble currently loaded -> toggle play/pause
    if (activeAudioIdRef.current === msg.id && activePlayerRef.current) {
      const player = activePlayerRef.current;
      if (player.playing) {
        player.pause();
        setAudioState((prev) => ({ ...prev, playing: false }));
      } else {
        try {
          await setAudioModeAsync({
            allowsRecording: false,
            playsInSilentMode: true,
          });
        } catch {
          // ignore
        }
        player.play();
        setAudioState((prev) => ({ ...prev, playing: true }));
      }
      return;
    }

    stopBubblePlayback();

    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        interruptionMode: "doNotMix",
      });

      const localUri = localVoiceUrisRef.current[msg.attachmentUrl];
      let source:
        | { uri: string; headers?: Record<string, string> }
        | null = null;

      if (localUri) {
        source = { uri: localUri };
      } else {
        const remoteUri = /^https?:\/\//i.test(msg.attachmentUrl)
          ? msg.attachmentUrl
          : `${API_BASE_URL}${msg.attachmentUrl}`;

        let freshToken = await getStoredAccessToken();
        if (freshToken && freshToken !== accessToken) {
          setAccessToken(freshToken);
        }

        // Preflight check if remote: auto-refresh token on 401 so ExoPlayer never fails silently
        const probe = await fetch(remoteUri, {
          method: "GET",
          headers: {
            Range: "bytes=0-1",
            ...(freshToken ? { Authorization: `Bearer ${freshToken}` } : {}),
          },
        }).catch(() => null);

        if (probe && probe.status === 401) {
          try {
            await apiClient.getMessages(id || "");
            freshToken = await getStoredAccessToken();
            if (freshToken) setAccessToken(freshToken);
          } catch {
            // fall through to error alert
          }
        } else if (probe && !probe.ok && probe.status !== 206) {
          Alert.alert(
            "پخش پیام صوتی",
            `دریافت فایل صوتی ناموفق بود (کد ${toPersianDigits(probe.status)}).`
          );
          return;
        }

        source = {
          uri: remoteUri,
          headers: freshToken
            ? { Authorization: `Bearer ${freshToken}` }
            : undefined,
        };
      }

      const player = createAudioPlayer(source, { updateInterval: 100 });
      player.volume = 1.0;

      activePlayerRef.current = player;
      activeAudioIdRef.current = msg.id;
      setAudioState({
        id: msg.id,
        playing: true,
        currentTime: 0,
        duration: msg.voiceDuration || 0,
      });

      activePlayerSubRef.current = player.addListener(
        "playbackStatusUpdate",
        (status: AudioStatus) => {
          if (activeAudioIdRef.current !== msg.id) return;
          if (status.error) {
            stopBubblePlayback();
            Alert.alert("خطا در پخش پیام صوتی", status.error);
            return;
          }
          if (status.didJustFinish) {
            stopBubblePlayback();
            return;
          }
          setAudioState({
            id: msg.id,
            playing: Boolean(status.playing),
            currentTime: Number(status.currentTime || 0),
            duration:
              status.duration && status.duration > 0
                ? status.duration
                : msg.voiceDuration || 0,
          });
        }
      );

      player.play();
    } catch (e: unknown) {
      stopBubblePlayback();
      Alert.alert(
        "پخش پیام صوتی",
        e instanceof Error ? e.message : "پخش فایل صوتی انجام نشد."
      );
    }
  };

  const handleToggleEmoji = () => {
    Haptics.selectionAsync().catch(() => undefined);
    if (emojiOpen) {
      setEmojiOpen(false);
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      Keyboard.dismiss();
      setEmojiOpen(true);
    }
  };

  const handleBackspace = () => {
    setText((prev) => {
      const chars = Array.from(prev);
      chars.pop();
      return chars.join("");
    });
  };

  const commitDeleteToServer = useCallback(
    (convId: string, messageId: string, scope: "me" | "both") => {
      apiClient
        .deleteMessage(convId, messageId, scope)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ["chat-messages", convId] });
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        })
        .catch((e: unknown) => {
          setHiddenMsgIds((prev) => prev.filter((x) => x !== messageId));
          Alert.alert("خطا", e instanceof Error ? e.message : "حذف پیام ناموفق بود.");
        });
    },
    [queryClient]
  );

  const flushPendingDelete = useCallback(() => {
    const active = pendingDeleteRef.current;
    if (!active) return;
    clearTimeout(active.timer);
    pendingDeleteRef.current = null;
    setPendingDelete(null);
    commitDeleteToServer(active.convId, active.item.messageId, active.item.scope);
  }, [commitDeleteToServer]);

  useEffect(() => {
    const animTimers = deletingTimersRef.current;
    return () => {
      Object.values(animTimers).forEach((t) => clearTimeout(t));
      flushPendingDelete();
    };
  }, [flushPendingDelete]);

  const handleDeleteMessage = (msg: ChatMessageItem, scope: "me" | "both") => {
    if (!id) return;
    setSelectedMsg(null);
    if (editingMsg?.id === msg.id) {
      setEditingMsg(null);
      setText("");
    }

    // Commit any previously queued deletion immediately
    flushPendingDelete();

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);

    // 1. Trigger Thanos Snap dust disintegration immediately
    setDeletingIds((prev) => (prev.includes(msg.id) ? prev : [...prev, msg.id]));
    if (deletingTimersRef.current[msg.id]) {
      clearTimeout(deletingTimersRef.current[msg.id]);
    }
    deletingTimersRef.current[msg.id] = setTimeout(() => {
      delete deletingTimersRef.current[msg.id];
      setHiddenMsgIds((prev) => (prev.includes(msg.id) ? prev : [...prev, msg.id]));
      setDeletingIds((prev) => prev.filter((x) => x !== msg.id));
    }, 660);

    // 2. Start 5-second circular Undo countdown bar
    const item: MobilePendingDeleteItem = {
      messageId: msg.id,
      scope,
      startedAt: Date.now(),
      durationMs: 5000,
    };
    const convId = id;
    const timer = setTimeout(() => {
      pendingDeleteRef.current = null;
      setPendingDelete(null);
      commitDeleteToServer(convId, msg.id, scope);
    }, 5000);

    pendingDeleteRef.current = { item, convId, timer };
    setPendingDelete(item);
  };

  const handleUndoDelete = () => {
    const active = pendingDeleteRef.current;
    if (!active) return;
    clearTimeout(active.timer);
    const msgId = active.item.messageId;
    pendingDeleteRef.current = null;
    setPendingDelete(null);

    if (deletingTimersRef.current[msgId]) {
      clearTimeout(deletingTimersRef.current[msgId]);
      delete deletingTimersRef.current[msgId];
    }
    setDeletingIds((prev) => prev.filter((x) => x !== msgId));
    setHiddenMsgIds((prev) => prev.filter((x) => x !== msgId));
    Haptics.selectionAsync().catch(() => undefined);
  };

  const authHeaders = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : undefined;

  const hasText = text.trim().length > 0;
  const bottomSpacer = emojiOpen ? 0 : keyboardInset;

  if (!liveChatEnabled) {
    return (
      <MobileModuleGate moduleId="liveChat" backLabel="بازگشت">
        <View />
      </MobileModuleGate>
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: bottomSpacer }]}>
      {/* Telegram-style Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)/chat");
            }
          }}
          style={styles.backBtn}
        >
          <ArrowRight size={20} color={COLORS.textPrimary} />
        </Pressable>

        <View style={[styles.headerAvatar, { backgroundColor: getAvatarColor(otherId) }]}>
          <Text style={styles.headerAvatarText}>
            {(otherName || "ک").trim().slice(0, 1)}
          </Text>
          {isOnline ? <View style={styles.headerOnlineDot} /> : null}
        </View>

        <View style={styles.headerInfo}>
          <Text style={styles.headerName} numberOfLines={1}>
            {otherName}
          </Text>
          <Text
            style={[
              styles.headerStatus,
              (isTyping || isOnline) && { color: COLORS.emerald },
            ]}
            numberOfLines={1}
          >
            {statusText}
          </Text>
        </View>

        {neshasstWritable && user && user.role !== "buyer" && propId && !isBlockedAny ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/neshasst" as never,
                params: {
                  create: "1",
                  propertyId: String(propId),
                  buyerUserId: otherId,
                },
              } as never)
            }
            style={[styles.backBtn, { backgroundColor: "rgba(245,158,11,0.16)", borderColor: COLORS.borderAmber, borderWidth: 1 }]}
            accessibilityLabel="تنظیم اتاق نشست"
          >
            <Video size={18} color={COLORS.amberLight} />
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => setHeaderMenuOpen(true)}
          style={styles.backBtn}
          accessibilityLabel="گزینه‌های گفتگو"
          hitSlop={6}
        >
          <MoreVertical size={19} color={COLORS.textSecondary} />
        </Pressable>
      </View>

      {/* Clickable Property Context Bar */}
      {propId && propTitle ? (
        <Pressable
          onPress={() => router.push(`/property/${propId}`)}
          style={styles.propBanner}
        >
          <Home size={14} color={COLORS.amber} />
          <View style={{ flex: 1 }}>
            <Text style={styles.propBannerTitle} numberOfLines={1}>
              {propTitle}
            </Text>
            {propDistrict ? (
              <Text style={styles.propBannerSub} numberOfLines={1}>
                {propDistrict}
              </Text>
            ) : null}
          </View>
          <ChevronLeft size={16} color={COLORS.textMuted} />
        </Pressable>
      ) : null}

      {/* Messages Area */}
      <View style={styles.messagesWrap}>
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() => {
            if (messages.length > 0) {
              flatListRef.current?.scrollToEnd({ animated: false });
            }
          }}
          renderItem={({ item, index }) => {
            const mine = item.senderId === user?.id;
            const prev = index > 0 ? messages[index - 1] : null;
            const showDateSep =
              !prev ||
              formatDateLabelFa(prev.createdAt) !== formatDateLabelFa(item.createdAt);
            const showSenderName =
              !mine && (!prev || prev.senderId !== item.senderId || showDateSep);
            const senderDisplay = item.senderName || otherName;
            const isVoiceActive = audioState.id === item.id;
            const voiceDuration =
              isVoiceActive && audioState.duration > 0
                ? audioState.duration
                : item.voiceDuration || 0;
            const voiceProgress =
              isVoiceActive && voiceDuration > 0
                ? Math.min(1, audioState.currentTime / voiceDuration)
                : 0;

            return (
              <View>
                {showDateSep ? (
                  <View style={styles.datePillWrap}>
                    <View style={styles.datePill}>
                      <Text style={styles.datePillText}>
                        {formatDateLabelFa(item.createdAt)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                <View
                  style={[
                    styles.bubbleRow,
                    mine ? styles.bubbleRowMine : styles.bubbleRowOther,
                  ]}
                >
                  <ThanosDeleteWrapper
                    isDeleting={deletingIds.includes(item.id)}
                    isMine={mine}
                  >
                  <Pressable
                    onLongPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
                        () => undefined
                      );
                      setSelectedMsg(item);
                    }}
                    delayLongPress={260}
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMine : styles.bubbleOther,
                    ]}
                  >
                  {showSenderName ? (
                    <Text
                      style={[
                        styles.senderLabel,
                        { color: getAvatarColor(item.senderId || senderDisplay) },
                      ]}
                    >
                      {senderDisplay}
                    </Text>
                  ) : null}

                  {/* IMAGE MESSAGE */}
                  {item.messageType === "image" && item.attachmentUrl ? (
                    <Pressable
                      onPress={() =>
                        setPreviewAttachment({
                          url: item.attachmentUrl || "",
                          name: item.attachmentName || "تصویر",
                          mime: item.attachmentMime,
                          size: item.attachmentSize,
                          messageType: "image",
                        })
                      }
                    >
                      <Image
                        source={{
                          uri: `${API_BASE_URL}${item.attachmentUrl}`,
                          headers: authHeaders,
                        }}
                        style={styles.chatImage}
                        contentFit="cover"
                        transition={160}
                      />
                    </Pressable>
                  ) : null}

                  {/* DOCUMENT / FILE MESSAGE */}
                  {item.messageType === "document" && item.attachmentUrl ? (
                    <Pressable
                      onPress={() =>
                        setPreviewAttachment({
                          url: item.attachmentUrl || "",
                          name: item.attachmentName || "فایل پیوست",
                          mime: item.attachmentMime,
                          size: item.attachmentSize,
                          messageType: "document",
                        })
                      }
                      style={[styles.docCard, mine && styles.docCardMine]}
                    >
                      <View style={[styles.docIconBox, mine && styles.docIconBoxMine]}>
                        <FileText size={20} color={mine ? "#020617" : COLORS.skyLight} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.docName} numberOfLines={1}>
                          {item.attachmentName || item.body}
                        </Text>
                        <Text style={styles.docMeta}>
                          {formatFileSizeFa(item.attachmentSize) || "مشاهده فایل"}
                        </Text>
                      </View>
                    </Pressable>
                  ) : null}

                  {/* VOICE MESSAGE */}
                  {item.messageType === "voice" && item.attachmentUrl ? (
                    <View style={styles.voiceRow}>
                      <Pressable
                        onPress={() => handleTogglePlayVoice(item)}
                        style={[styles.voicePlayBtn, mine && styles.voicePlayBtnMine]}
                      >
                        {isVoiceActive && audioState.playing ? (
                          <Pause size={16} color={mine ? "#020617" : "#ffffff"} />
                        ) : (
                          <Play size={16} color={mine ? "#020617" : "#ffffff"} />
                        )}
                      </Pressable>

                      <View style={styles.voiceBody}>
                        <View style={styles.waveformRow}>
                          {WAVEFORM_BARS.map((h, idx) => {
                            const filled = idx / WAVEFORM_BARS.length <= voiceProgress;
                            return (
                              <View
                                key={idx}
                                style={[
                                  styles.waveBar,
                                  {
                                    height: Math.max(4, Math.round((h / 100) * 24)),
                                    backgroundColor: filled
                                      ? mine
                                        ? "#fbbf24"
                                        : "#38bdf8"
                                      : "rgba(255,255,255,0.28)",
                                  },
                                ]}
                              />
                            );
                          })}
                        </View>
                        <Text style={styles.voiceTimer}>
                          {isVoiceActive
                            ? `${formatDurationFa(audioState.currentTime)} / ${formatDurationFa(voiceDuration)}`
                            : formatDurationFa(voiceDuration)}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* LOCATION MESSAGE */}
                  {item.messageType === "location" ? (
                    <Pressable
                      onPress={() => {
                        if (
                          typeof item.locationLat === "number" &&
                          typeof item.locationLng === "number"
                        ) {
                          void Linking.openURL(
                            `https://maps.google.com/?q=${item.locationLat},${item.locationLng}`
                          );
                        }
                      }}
                      style={[styles.locCard, mine && styles.locCardMine]}
                    >
                      <View style={styles.locIconBox}>
                        <MapPin size={18} color={COLORS.amber} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.locTitle} numberOfLines={1}>
                          {item.locationLabel || "موقعیت مکانی روی نقشه"}
                        </Text>
                        <Text style={styles.locSub}>لمس برای باز کردن روی نقشه</Text>
                      </View>
                    </Pressable>
                  ) : null}

                  {/* TEXT BODY */}
                  {item.messageType === "text" ? (
                    <Text selectable style={styles.bubbleText}>
                      {item.body}
                    </Text>
                  ) : null}

                  {/* Timestamp + Edited + Read Checkmarks */}
                  <View style={styles.metaRow}>
                    {item.editedAt ? (
                      <Text style={styles.editedText}>ویرایش‌شده</Text>
                    ) : null}
                    <Text style={styles.timeText}>{formatClockFa(item.createdAt)}</Text>
                    {mine ? (
                      item.isRead ? (
                        <CheckCheck size={14} color="#38bdf8" />
                      ) : (
                        <Check size={13} color="rgba(255,255,255,0.6)" />
                      )
                    ) : null}
                  </View>
                  </Pressable>
                  </ThanosDeleteWrapper>
                </View>
              </View>
            );
          }}
        />
      </View>

      {/* Upload Progress Strip */}
      {uploadProgress !== null ? (
        <View style={styles.uploadStrip}>
          <ActivityIndicator size="small" color={COLORS.amber} />
          <Text style={styles.uploadLabel}>
            {uploadLabel} ({toPersianDigits(uploadProgress)}٪)
          </Text>
          <View style={styles.uploadTrack}>
            <View
              style={[styles.uploadFill, { width: `${uploadProgress}%` }]}
            />
          </View>
        </View>
      ) : null}

      {/* Edit Mode Banner */}
      {editingMsg ? (
        <View style={styles.editBanner}>
          <Edit3 size={15} color={COLORS.amber} />
          <View style={{ flex: 1 }}>
            <Text style={styles.editBannerTitle}>در حال ویرایش پیام</Text>
            <Text style={styles.editBannerSub} numberOfLines={1}>
              {editingMsg.body}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setEditingMsg(null);
              setText("");
            }}
            hitSlop={8}
          >
            <X size={18} color={COLORS.textMuted} />
          </Pressable>
        </View>
      ) : null}

      {/* 5-Second Circular Undo Delete Bar */}
      <MobileUndoDeleteBar
        pendingDelete={pendingDelete}
        onUndo={handleUndoDelete}
      />

      {/* Telegram Hold-to-Record Hint Pill */}
      <TelegramVoiceHintPill text={voice.hintText} />

      {/* Telegram Composer Bar (or Blocked Banner / Post-Release Voice Review Bar) */}
      {!liveChatWritable ? (
        <View style={styles.blockedComposerBar}>
          <Ban size={16} color={COLORS.sky} />
          <Text style={[styles.blockedComposerText, { color: COLORS.sky }]}>
            گفتگوی زنده موقتاً در حالت فقط‌خواندنی است؛ ارسال پیام جدید غیرفعال است.
          </Text>
        </View>
      ) : isBlockedByMe ? (
        <View style={styles.blockedComposerBar}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
            <Ban size={16} color="#fda4af" />
            <Text style={styles.blockedComposerText}>
              شما این کاربر را مسدود کرده‌اید و امکان ارسال پیام وجود ندارد.
            </Text>
          </View>
          <Pressable
            disabled={blockBusy}
            onPress={handleToggleBlock}
            style={styles.unblockBtn}
          >
            {blockBusy ? (
              <ActivityIndicator size="small" color={COLORS.emeraldLight} />
            ) : (
              <Text style={styles.unblockBtnText}>رفع مسدودیت</Text>
            )}
          </Pressable>
        </View>
      ) : hasBlockedMe ? (
        <View style={styles.blockedComposerBar}>
          <Ban size={16} color={COLORS.textMuted} />
          <Text style={[styles.blockedComposerText, { color: COLORS.textMuted }]}>
            امکان ارسال پیام در این گفتگو وجود ندارد.
          </Text>
        </View>
      ) : voice.phase === "review" || voice.phase === "uploading" ? (
        <TelegramVoiceReviewBar voice={voice} />
      ) : (
        <View style={styles.composer}>
          {voice.phase === "recording" ? (
            <TelegramVoiceRecordingStrip voice={voice} />
          ) : (
            <>
              <Pressable
                onPress={handleToggleEmoji}
                style={styles.iconBtn}
                accessibilityLabel="ایموجی"
              >
                {emojiOpen ? (
                  <KeyboardIcon size={20} color={COLORS.amberLight} />
                ) : (
                  <Smile size={21} color={COLORS.textSecondary} />
                )}
              </Pressable>

              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={handleTextChange}
                onFocus={() => {
                  setEmojiOpen(false);
                  setTimeout(() => {
                    flatListRef.current?.scrollToEnd({ animated: true });
                  }, 120);
                }}
                placeholder="پیام..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                style={styles.input}
              />

              {!editingMsg ? (
                <Pressable
                  onPress={() => {
                    Keyboard.dismiss();
                    setEmojiOpen(false);
                    setAttachSheetOpen(true);
                  }}
                  style={styles.iconBtn}
                  accessibilityLabel="پیوست فایل یا تصویر"
                >
                  <Paperclip size={20} color={COLORS.textSecondary} />
                </Pressable>
              ) : null}
            </>
          )}

          {hasText || editingMsg ? (
            <Pressable
              onPress={handleSend}
              disabled={sending}
              style={styles.sendBtn}
              accessibilityLabel="ارسال پیام"
            >
              {sending ? (
                <ActivityIndicator size="small" color="#020617" />
              ) : (
                <Send size={18} color="#020617" />
              )}
            </Pressable>
          ) : (
            <View
              {...voice.panHandlers}
              style={[
                styles.micBtn,
                voice.phase === "recording" && styles.micBtnRecording,
                voice.isCancelArmed && styles.micBtnCancelArmed,
              ]}
              accessibilityLabel="برای ضبط پیام صوتی نگه دارید"
            >
              <Mic
                size={voice.phase === "recording" ? 23 : 19}
                color={voice.phase === "recording" ? "#ffffff" : "#020617"}
              />
            </View>
          )}
        </View>
      )}

      {/* Telegram Emoji Tray */}
      {emojiOpen && voice.phase === "idle" ? (
        <EmojiPickerTray
          onSelect={(emoji) => setText((prev) => `${prev}${emoji}`)}
          onBackspace={handleBackspace}
        />
      ) : null}

      {/* Telegram 4-Option Attachment Action Sheet */}
      <Modal
        visible={attachSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAttachSheetOpen(false)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setAttachSheetOpen(false)}
        >
          <Pressable
            style={[styles.attachSheet, { paddingBottom: bottomSheetPadding }]}
            onPress={() => undefined}
          >
            <Text style={styles.attachSheetTitle}>ارسال پیوست</Text>
            <View style={styles.attachGrid}>
              <Pressable
                onPress={() => void handlePickImage(false)}
                style={styles.attachItem}
              >
                <View style={[styles.attachCircle, { backgroundColor: "#0ea5e9" }]}>
                  <ImageIcon size={22} color="#ffffff" />
                </View>
                <Text style={styles.attachLabel}>گالری</Text>
              </Pressable>

              <Pressable
                onPress={() => void handlePickImage(true)}
                style={styles.attachItem}
              >
                <View style={[styles.attachCircle, { backgroundColor: "#ec4899" }]}>
                  <Camera size={22} color="#ffffff" />
                </View>
                <Text style={styles.attachLabel}>دوربین</Text>
              </Pressable>

              <Pressable
                onPress={() => void handlePickDocument()}
                style={styles.attachItem}
              >
                <View style={[styles.attachCircle, { backgroundColor: "#8b5cf6" }]}>
                  <FileText size={22} color="#ffffff" />
                </View>
                <Text style={styles.attachLabel}>فایل و سند</Text>
              </Pressable>

              <Pressable
                onPress={() => void handleSendLocation()}
                style={styles.attachItem}
              >
                <View style={[styles.attachCircle, { backgroundColor: "#10b981" }]}>
                  <MapPin size={22} color="#ffffff" />
                </View>
                <Text style={styles.attachLabel}>موقعیت</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Long-Press Message Action Sheet */}
      <Modal
        visible={Boolean(selectedMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMsg(null)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setSelectedMsg(null)}
        >
          <Pressable
            style={[styles.actionSheet, { paddingBottom: bottomSheetPadding }]}
            onPress={() => undefined}
          >
            {selectedMsg?.messageType === "text" ? (
              <Pressable
                onPress={() => {
                  const body = selectedMsg.body;
                  setSelectedMsg(null);
                  void Share.share({ message: body });
                }}
                style={styles.actionRow}
              >
                <Share2 size={17} color={COLORS.skyLight} />
                <Text style={styles.actionText}>اشتراک‌گذاری / کپی متن</Text>
              </Pressable>
            ) : null}

            {selectedMsg &&
            selectedMsg.senderId === user?.id &&
            selectedMsg.messageType === "text" ? (
              <Pressable
                onPress={() => {
                  setEditingMsg(selectedMsg);
                  setText(selectedMsg.body);
                  setSelectedMsg(null);
                  setTimeout(() => inputRef.current?.focus(), 80);
                }}
                style={styles.actionRow}
              >
                <Edit3 size={17} color={COLORS.amberLight} />
                <Text style={styles.actionText}>ویرایش پیام</Text>
              </Pressable>
            ) : null}

            {selectedMsg && selectedMsg.senderId !== user?.id ? (
              <Pressable
                onPress={() => {
                  const target = selectedMsg;
                  setSelectedMsg(null);
                  setReportingMsg(target);
                }}
                style={styles.actionRow}
              >
                <Flag size={17} color={COLORS.rose} />
                <Text style={[styles.actionText, { color: COLORS.rose }]}>
                  گزارش تخلف این پیام
                </Text>
              </Pressable>
            ) : null}

            {selectedMsg ? (
              <Pressable
                onPress={() => handleDeleteMessage(selectedMsg, "me")}
                style={styles.actionRow}
              >
                <Trash2 size={17} color={COLORS.rose} />
                <Text style={[styles.actionText, { color: COLORS.rose }]}>
                  حذف برای من
                </Text>
              </Pressable>
            ) : null}

            {selectedMsg && selectedMsg.senderId === user?.id ? (
              <Pressable
                onPress={() => handleDeleteMessage(selectedMsg, "both")}
                style={styles.actionRow}
              >
                <Trash2 size={17} color={COLORS.rose} />
                <Text style={[styles.actionText, { color: COLORS.rose }]}>
                  حذف برای دو طرف
                </Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Fullscreen Authenticated Attachment Viewer */}
      <ChatAttachmentViewerModal
        visible={Boolean(previewAttachment)}
        attachment={previewAttachment}
        token={accessToken}
        onClose={() => setPreviewAttachment(null)}
      />

      {/* Header Contact Options Sheet (Block / Unblock / Report User) */}
      <Modal
        visible={headerMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHeaderMenuOpen(false)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setHeaderMenuOpen(false)}
        >
          <Pressable
            style={[styles.actionSheet, { paddingBottom: bottomSheetPadding }]}
            onPress={() => undefined}
          >
            <Pressable
              disabled={blockBusy}
              onPress={handleToggleBlock}
              style={styles.actionRow}
            >
              {isBlockedByMe ? (
                <>
                  <ShieldCheck size={18} color={COLORS.emeraldLight} />
                  <Text style={[styles.actionText, { color: COLORS.emeraldLight }]}>
                    رفع مسدودیت کاربر
                  </Text>
                </>
              ) : (
                <>
                  <Ban size={18} color={COLORS.rose} />
                  <Text style={[styles.actionText, { color: COLORS.rose }]}>
                    مسدود کردن کاربر
                  </Text>
                </>
              )}
            </Pressable>

            {reportsEnabled ? (
              <Pressable
                onPress={() => {
                  setHeaderMenuOpen(false);
                  setReportingUser(true);
                }}
                style={styles.actionRow}
              >
                <Flag size={17} color={COLORS.amberLight} />
                <Text style={styles.actionText}>گزارش تخلف کاربر</Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {reportingMsg ? (
        <ReportViolationModal
          visible={Boolean(reportingMsg)}
          targetType="chat_message"
          targetId={reportingMsg.id}
          targetLabel={`پیام از ${otherName}`}
          onClose={() => setReportingMsg(null)}
        />
      ) : null}

      {reportingUser && otherId && otherId !== otherName ? (
        <ReportViolationModal
          visible={reportingUser}
          targetType="user"
          targetId={otherId}
          targetLabel={`کاربر: ${otherName}`}
          onClose={() => setReportingUser(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#070d1a" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatarText: {
    fontFamily: FONTS.black,
    fontSize: 16,
    color: "#ffffff",
  },
  headerOnlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: COLORS.emerald,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  headerInfo: { flex: 1, gap: 1 },
  headerName: {
    fontFamily: FONTS.black,
    fontSize: 15,
    color: COLORS.textPrimary,
    textAlign: "right",
  },
  headerStatus: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  propBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(245, 158, 11, 0.2)",
  },
  propBannerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  propBannerSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    textAlign: "right",
  },
  messagesWrap: { flex: 1 },
  list: { paddingHorizontal: 10, paddingVertical: 12, gap: 6 },
  datePillWrap: {
    alignItems: "center",
    marginVertical: 8,
  },
  datePill: {
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.16)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  datePillText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  bubbleRow: {
    width: "100%",
    flexDirection: "row",
    direction: "ltr",
  },
  bubbleRowMine: {
    justifyContent: "flex-start",
  },
  bubbleRowOther: {
    justifyContent: "flex-end",
  },
  bubble: {
    direction: "rtl",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    gap: 4,
    marginBottom: 4,
  },
  bubbleMine: {
    backgroundColor: "#78350f",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.45)",
    borderTopLeftRadius: 4,
  },
  bubbleOther: {
    backgroundColor: "#141f33",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.18)",
    borderTopRightRadius: 4,
  },
  senderLabel: {
    fontFamily: FONTS.black,
    fontSize: 11,
    textAlign: "right",
  },
  bubbleText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: "#f8fafc",
    lineHeight: 22,
    textAlign: "right",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    marginTop: 1,
  },
  editedText: {
    fontFamily: FONTS.regular,
    fontSize: 9,
    color: "rgba(255,255,255,0.55)",
  },
  timeText: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: "rgba(255,255,255,0.65)",
  },
  chatImage: {
    width: 220,
    height: 180,
    borderRadius: 12,
    backgroundColor: "#0f172a",
  },
  docCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 200,
    padding: 8,
    borderRadius: 12,
    backgroundColor: "rgba(2, 6, 23, 0.45)",
  },
  docCardMine: {
    backgroundColor: "rgba(2, 6, 23, 0.35)",
  },
  docIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(56, 189, 248, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  docIconBoxMine: {
    backgroundColor: COLORS.amber,
  },
  docName: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: "#ffffff",
    textAlign: "right",
  },
  docMeta: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: "rgba(255,255,255,0.68)",
    textAlign: "right",
  },
  voiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 205,
    paddingVertical: 4,
  },
  voicePlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#0ea5e9",
    alignItems: "center",
    justifyContent: "center",
  },
  voicePlayBtnMine: {
    backgroundColor: COLORS.amber,
  },
  voiceBody: {
    flex: 1,
    gap: 4,
  },
  waveformRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2.5,
    height: 26,
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
  voiceTimer: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: "rgba(255,255,255,0.75)",
    textAlign: "right",
  },
  locCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 200,
    padding: 8,
    borderRadius: 12,
    backgroundColor: "rgba(2, 6, 23, 0.4)",
  },
  locCardMine: {
    backgroundColor: "rgba(2, 6, 23, 0.3)",
  },
  locIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  locTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: "#ffffff",
    textAlign: "right",
  },
  locSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    color: COLORS.amberLight,
    textAlign: "right",
  },
  uploadStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  uploadLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  uploadTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surfaceElevated,
    overflow: "hidden",
  },
  uploadFill: {
    height: "100%",
    backgroundColor: COLORS.amber,
  },
  editBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#111b2f",
    borderTopWidth: 1,
    borderTopColor: COLORS.borderAmber,
  },
  editBannerTitle: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: COLORS.amber,
    textAlign: "right",
  },
  editBannerSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: "right",
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  iconBtn: {
    width: 38,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 21,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: "right",
    textAlignVertical: "center",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnRecording: {
    backgroundColor: COLORS.rose,
    transform: [{ scale: 1.18 }],
    shadowColor: COLORS.rose,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 10,
    elevation: 6,
  },
  micBtnCancelArmed: {
    backgroundColor: "#9f1239",
    transform: [{ scale: 1.08 }],
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.7)",
    justifyContent: "flex-end",
  },
  attachSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 16,
  },
  attachSheetTitle: {
    fontFamily: FONTS.black,
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlign: "center",
  },
  attachGrid: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  attachItem: {
    alignItems: "center",
    gap: 8,
  },
  attachCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  attachLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  actionSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 10,
    paddingBottom: 24,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  actionText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  blockedComposerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: "rgba(244, 63, 94, 0.25)",
  },
  blockedComposerText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: "#fda4af",
    textAlign: "right",
  },
  unblockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(16, 185, 129, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  unblockBtnText: {
    fontFamily: FONTS.black,
    fontSize: 11,
    color: COLORS.emeraldLight,
  },
});
