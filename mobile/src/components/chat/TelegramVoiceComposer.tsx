import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  AudioModule,
  RecordingPresets,
  createAudioPlayer,
  setAudioModeAsync,
  useAudioRecorder,
  type AudioPlayer,
  type AudioStatus,
  type RecordingOptions,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import {
  ChevronRight,
  Mic,
  Pause,
  Play,
  Send,
  Trash2,
} from "lucide-react-native";
import { toPersianDigits } from "@yekhoone/shared";
import { uploadChatFile } from "../../services/api";
import { COLORS, FONTS, RADIUS } from "../../theme/tokens";

export type VoiceRecorderPhase = "idle" | "recording" | "review" | "uploading";

export interface UploadedVoicePayload {
  url: string;
  fileName: string;
  fileMime: string;
  fileSize: number;
  messageType: "image" | "document" | "voice";
  voiceDuration: number;
  localUri?: string;
}

const CANCEL_DRAG_THRESHOLD = 82;
const MIN_RECORD_SECONDS = 0.6;
const REVIEW_WAVEFORM = [
  28, 48, 72, 38, 62, 88, 52, 76, 35, 84, 58, 44, 92, 68, 40, 78, 56, 34, 66, 46,
];

const VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
  numberOfChannels: 1,
  bitRate: 96000,
};

function formatDurationFa(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return toPersianDigits(`${mm}:${ss}`);
}

function normalizeMeter(db?: number): number {
  if (typeof db !== "number" || !Number.isFinite(db)) return 0.35;
  // Typical range -60 dB (quiet) to 0 dB (loud)
  const clamped = Math.max(-60, Math.min(0, db));
  return Math.max(0.15, (clamped + 60) / 60);
}

interface UseTelegramVoiceRecorderOptions {
  onBeforeStartRecording?: () => void;
  onVoiceUploaded: (payload: UploadedVoicePayload) => void | Promise<void>;
  onUploadProgress?: (pct: number | null, label?: string) => void;
}

export function useTelegramVoiceRecorder({
  onBeforeStartRecording,
  onVoiceUploaded,
  onUploadProgress,
}: UseTelegramVoiceRecorderOptions) {
  const [phase, setPhase] = useState<VoiceRecorderPhase>("idle");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [meterLevel, setMeterLevel] = useState(0.3);
  const [slideOffsetX, setSlideOffsetX] = useState(0);
  const [isCancelArmed, setIsCancelArmed] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);

  const [reviewUri, setReviewUri] = useState<string | null>(null);
  const [reviewDurationSec, setReviewDurationSec] = useState(0);
  const [reviewPlaying, setReviewPlaying] = useState(false);
  const [reviewCurrentTime, setReviewCurrentTime] = useState(0);

  const pressActiveRef = useRef(false);
  const isRecordingRef = useRef(false);
  const startingRef = useRef(false);
  const canceledRef = useRef(false);
  const startTsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewPlayerRef = useRef<AudioPlayer | null>(null);
  const previewSubRef = useRef<{ remove: () => void } | null>(null);
  const onBeforeStartRef = useRef(onBeforeStartRecording);

  useEffect(() => {
    onBeforeStartRef.current = onBeforeStartRecording;
  }, [onBeforeStartRecording]);

  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const recorderRef = useRef(recorder);
  useEffect(() => {
    recorderRef.current = recorder;
  }, [recorder]);

  const showHint = useCallback((msg: string) => {
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    setHintText(msg);
    hintTimerRef.current = setTimeout(() => {
      setHintText(null);
    }, 2600);
  }, []);

  const clearTick = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const disposePreviewPlayer = useCallback(() => {
    try {
      previewSubRef.current?.remove();
    } catch {
      // ignore
    }
    previewSubRef.current = null;
    if (previewPlayerRef.current) {
      try {
        previewPlayerRef.current.pause();
        previewPlayerRef.current.remove();
      } catch {
        // ignore
      }
      previewPlayerRef.current = null;
    }
    setReviewPlaying(false);
    setReviewCurrentTime(0);
  }, []);

  const resetAudioModeForPlayback = useCallback(async () => {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        interruptionMode: "doNotMix",
      });
    } catch {
      // ignore
    }
  }, []);

  const discardActiveRecording = useCallback(async () => {
    clearTick();
    isRecordingRef.current = false;
    setSlideOffsetX(0);
    setIsCancelArmed(false);
    setElapsedSec(0);
    setPhase("idle");
    try {
      if (recorderRef.current.isRecording) {
        await recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    await resetAudioModeForPlayback();
  }, [clearTick, resetAudioModeForPlayback]);

  const finishRecordingToReview = useCallback(async () => {
    clearTick();
    const duration = Math.max(0, (Date.now() - startTsRef.current) / 1000);
    isRecordingRef.current = false;
    setSlideOffsetX(0);
    setIsCancelArmed(false);

    let uri: string | null = null;
    try {
      await recorderRef.current.stop();
      uri = recorderRef.current.uri;
    } catch {
      uri = null;
    }

    await resetAudioModeForPlayback();

    if (!uri || duration < MIN_RECORD_SECONDS) {
      setElapsedSec(0);
      setPhase("idle");
      showHint("برای ضبط پیام صوتی، انگشت را روی دکمه میکروفون نگه دارید");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setReviewUri(uri);
    setReviewDurationSec(Math.max(1, Math.round(duration)));
    setReviewCurrentTime(0);
    setReviewPlaying(false);
    setPhase("review");
  }, [clearTick, resetAudioModeForPlayback, showHint]);

  const startRecordingOnHold = useCallback(async () => {
    if (startingRef.current || isRecordingRef.current) return;
    startingRef.current = true;
    canceledRef.current = false;
    setSlideOffsetX(0);
    setIsCancelArmed(false);

    try {
      onBeforeStartRef.current?.();
      disposePreviewPlayer();

      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        pressActiveRef.current = false;
        Alert.alert(
          "دسترسی میکروفون",
          "برای ضبط و ارسال پیام صوتی، لطفاً مجوز میکروفون را در تنظیمات گوشی فعال کنید."
        );
        return;
      }

      // User lifted finger while OS permission modal was open — never leave zombie recording
      if (!pressActiveRef.current || canceledRef.current) {
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      if (!pressActiveRef.current || canceledRef.current) {
        await resetAudioModeForPlayback();
        return;
      }

      await recorderRef.current.prepareToRecordAsync(VOICE_RECORDING_OPTIONS);

      if (!pressActiveRef.current || canceledRef.current) {
        await resetAudioModeForPlayback();
        return;
      }

      recorderRef.current.record();
      isRecordingRef.current = true;
      startTsRef.current = Date.now();
      setElapsedSec(0);
      setMeterLevel(0.3);
      setPhase("recording");

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);

      clearTick();
      timerRef.current = setInterval(() => {
        const secs = (Date.now() - startTsRef.current) / 1000;
        setElapsedSec(secs);
        try {
          const st = recorderRef.current.getStatus();
          if (typeof st.metering === "number") {
            setMeterLevel(normalizeMeter(st.metering));
          } else {
            setMeterLevel(0.25 + 0.5 * Math.abs(Math.sin(secs * 5.2)));
          }
        } catch {
          setMeterLevel(0.25 + 0.5 * Math.abs(Math.sin(secs * 5.2)));
        }
      }, 100);
    } catch (e: unknown) {
      isRecordingRef.current = false;
      setPhase("idle");
      await resetAudioModeForPlayback();
      Alert.alert(
        "خطای ضبط صدا",
        e instanceof Error ? e.message : "شروع ضبط پیام صوتی انجام نشد."
      );
    } finally {
      startingRef.current = false;
    }
  }, [clearTick, disposePreviewPlayer, resetAudioModeForPlayback]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          pressActiveRef.current = true;
          canceledRef.current = false;
          void startRecordingOnHold();
        },
        onPanResponderMove: (_evt, gestureState) => {
          if (!isRecordingRef.current || canceledRef.current) return;
          const dist = Math.abs(gestureState.dx);
          setSlideOffsetX(gestureState.dx);
          const armed = dist >= CANCEL_DRAG_THRESHOLD * 0.72;
          setIsCancelArmed(armed);

          if (dist >= CANCEL_DRAG_THRESHOLD) {
            canceledRef.current = true;
            pressActiveRef.current = false;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
              () => undefined
            );
            void discardActiveRecording();
            showHint("ضبط پیام صوتی لغو شد");
          }
        },
        onPanResponderRelease: () => {
          pressActiveRef.current = false;
          if (canceledRef.current) return;
          if (isRecordingRef.current) {
            void finishRecordingToReview();
          } else if (!startingRef.current) {
            showHint("برای ضبط پیام صوتی، انگشت را روی دکمه میکروفون نگه دارید");
          }
        },
        onPanResponderTerminate: () => {
          pressActiveRef.current = false;
          if (isRecordingRef.current && !canceledRef.current) {
            void finishRecordingToReview();
          }
        },
      }),
    [discardActiveRecording, finishRecordingToReview, showHint, startRecordingOnHold]
  );

  const toggleReviewPlayback = useCallback(async () => {
    if (!reviewUri) return;
    try {
      await resetAudioModeForPlayback();

      if (previewPlayerRef.current) {
        if (previewPlayerRef.current.playing) {
          previewPlayerRef.current.pause();
          setReviewPlaying(false);
        } else {
          if (
            reviewDurationSec > 0 &&
            previewPlayerRef.current.currentTime >= reviewDurationSec - 0.15
          ) {
            await previewPlayerRef.current.seekTo(0);
          }
          previewPlayerRef.current.play();
          setReviewPlaying(true);
        }
        return;
      }

      const player = createAudioPlayer({ uri: reviewUri }, { updateInterval: 100 });
      previewPlayerRef.current = player;
      previewSubRef.current = player.addListener(
        "playbackStatusUpdate",
        (status: AudioStatus) => {
          if (status.didJustFinish) {
            setReviewPlaying(false);
            setReviewCurrentTime(0);
            void player.seekTo(0).catch(() => undefined);
            return;
          }
          setReviewPlaying(Boolean(status.playing));
          setReviewCurrentTime(Number(status.currentTime || 0));
          if (status.duration && status.duration > 0) {
            setReviewDurationSec(status.duration);
          }
        }
      );
      player.play();
      setReviewPlaying(true);
    } catch {
      Alert.alert("خطا", "پخش پیش‌نمایش صدا انجام نشد.");
    }
  }, [resetAudioModeForPlayback, reviewDurationSec, reviewUri]);

  const cancelReview = useCallback(() => {
    disposePreviewPlayer();
    setReviewUri(null);
    setReviewDurationSec(0);
    setElapsedSec(0);
    setPhase("idle");
    Haptics.selectionAsync().catch(() => undefined);
  }, [disposePreviewPlayer]);

  const sendReview = useCallback(async () => {
    if (!reviewUri || phase === "uploading") return;
    disposePreviewPlayer();
    const targetUri = reviewUri;
    const durationRounded = Math.max(1, Math.round(reviewDurationSec || elapsedSec));

    setPhase("uploading");
    onUploadProgress?.(5, "در حال ارسال پیام صوتی...");

    try {
      const uploaded = await uploadChatFile(
        {
          uri: targetUri,
          name: `voice_${Date.now()}.m4a`,
          type: "audio/mp4",
        },
        "voice",
        (pct) => onUploadProgress?.(pct, "در حال ارسال پیام صوتی...")
      );

      await onVoiceUploaded({
        ...uploaded,
        messageType: "voice",
        voiceDuration: durationRounded,
        localUri: targetUri,
      });

      setReviewUri(null);
      setReviewDurationSec(0);
      setElapsedSec(0);
      setPhase("idle");
    } catch (e: unknown) {
      setPhase("review");
      Alert.alert(
        "خطا در ارسال پیام صوتی",
        e instanceof Error ? e.message : "ارسال ویس ناموفق بود؛ دوباره تلاش کنید."
      );
    } finally {
      onUploadProgress?.(null);
    }
  }, [
    disposePreviewPlayer,
    elapsedSec,
    onUploadProgress,
    onVoiceUploaded,
    phase,
    reviewDurationSec,
    reviewUri,
  ]);

  useEffect(() => {
    return () => {
      clearTick();
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      disposePreviewPlayer();
      if (isRecordingRef.current) {
        recorderRef.current.stop().catch(() => undefined);
        isRecordingRef.current = false;
      }
    };
  }, [clearTick, disposePreviewPlayer]);

  return {
    phase,
    elapsedSec,
    meterLevel,
    slideOffsetX,
    isCancelArmed,
    hintText,
    reviewDurationSec,
    reviewPlaying,
    reviewCurrentTime,
    panHandlers: panResponder.panHandlers,
    toggleReviewPlayback,
    cancelReview,
    sendReview,
  };
}

export type TelegramVoiceController = ReturnType<typeof useTelegramVoiceRecorder>;

export function TelegramVoiceHintPill({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View style={styles.hintWrap} pointerEvents="none">
      <View style={styles.hintPill}>
        <Mic size={13} color={COLORS.amberLight} />
        <Text style={styles.hintText}>{text}</Text>
      </View>
    </View>
  );
}

/**
 * Replaces the text input while holding the mic button (`phase === "recording"`).
 * NOTE: The Mic hold View itself stays mounted outside this component to keep PanResponder alive!
 */
export function TelegramVoiceRecordingStrip({
  voice,
}: {
  voice: TelegramVoiceController;
}) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.25,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const clampedShift = Math.max(-72, Math.min(72, voice.slideOffsetX * 0.65));

  return (
    <View style={styles.recordingStrip}>
      <View style={styles.recLeftMeta}>
        <Animated.View style={[styles.recRedDot, { opacity: pulseAnim }]} />
        <Text style={styles.recTimerText}>{formatDurationFa(voice.elapsedSec)}</Text>
      </View>

      <View
        style={[
          styles.slideCancelBox,
          { transform: [{ translateX: clampedShift }] },
        ]}
      >
        <ChevronRight
          size={16}
          color={voice.isCancelArmed ? COLORS.rose : COLORS.textMuted}
        />
        <Text
          style={[
            styles.slideCancelText,
            voice.isCancelArmed && { color: COLORS.rose },
          ]}
        >
          {voice.isCancelArmed ? "رها کنید تا لغو شود" : "برای لغو بکشید"}
        </Text>
      </View>
    </View>
  );
}

/**
 * Full-width Telegram review strip shown after releasing finger (`phase === "review" | "uploading"`).
 * Provides Cancel/Trash, Play/Pause preview with waveform & duration, and Send.
 */
export function TelegramVoiceReviewBar({
  voice,
}: {
  voice: TelegramVoiceController;
}) {
  const uploading = voice.phase === "uploading";
  const progress =
    voice.reviewDurationSec > 0
      ? Math.min(1, voice.reviewCurrentTime / voice.reviewDurationSec)
      : 0;

  return (
    <View style={styles.reviewBar}>
      <Pressable
        onPress={voice.cancelReview}
        disabled={uploading}
        style={styles.reviewCancelBtn}
        accessibilityLabel="حذف و لغو پیام صوتی"
      >
        <Trash2 size={19} color={COLORS.rose} />
      </Pressable>

      <View style={styles.reviewPill}>
        <Pressable
          onPress={() => void voice.toggleReviewPlayback()}
          disabled={uploading}
          style={styles.reviewPlayBtn}
          accessibilityLabel={voice.reviewPlaying ? "توقف پیش‌نمایش" : "پخش پیش‌نمایش"}
        >
          {voice.reviewPlaying ? (
            <Pause size={15} color="#020617" />
          ) : (
            <Play size={15} color="#020617" />
          )}
        </Pressable>

        <View style={styles.reviewWaveRow}>
          {REVIEW_WAVEFORM.map((h, idx) => {
            const active = idx / REVIEW_WAVEFORM.length <= progress;
            return (
              <View
                key={idx}
                style={[
                  styles.reviewWaveBar,
                  {
                    height: Math.max(4, Math.round((h / 100) * 20)),
                    backgroundColor: active
                      ? COLORS.amberLight
                      : "rgba(255,255,255,0.28)",
                  },
                ]}
              />
            );
          })}
        </View>

        <Text style={styles.reviewTimerText}>
          {voice.reviewPlaying
            ? formatDurationFa(voice.reviewCurrentTime)
            : formatDurationFa(voice.reviewDurationSec)}
        </Text>
      </View>

      <Pressable
        onPress={() => void voice.sendReview()}
        disabled={uploading}
        style={styles.reviewSendBtn}
        accessibilityLabel="ارسال پیام صوتی"
      >
        {uploading ? (
          <ActivityIndicator size="small" color="#020617" />
        ) : (
          <Send size={18} color="#020617" />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hintWrap: {
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  hintPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: "#111b2f",
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  hintText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
  },
  recordingStrip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 21,
    backgroundColor: "rgba(244, 63, 94, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.35)",
    overflow: "hidden",
  },
  recLeftMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  recRedDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: COLORS.rose,
  },
  recTimerText: {
    fontFamily: FONTS.black,
    fontSize: 13,
    color: "#ffffff",
  },
  slideCancelBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  slideCancelText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  reviewBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reviewCancelBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(244, 63, 94, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  reviewPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 8,
    borderRadius: 21,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderAmber,
  },
  reviewPlayBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewWaveRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 2,
    height: 22,
  },
  reviewWaveBar: {
    width: 2.5,
    borderRadius: 2,
  },
  reviewTimerText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.amberLight,
    minWidth: 34,
    textAlign: "center",
  },
  reviewSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
});
