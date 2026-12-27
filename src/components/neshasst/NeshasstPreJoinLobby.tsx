"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Mic,
  MicOff,
  ShieldAlert,
  ShieldCheck,
  Users,
  Video,
  VideoOff,
  Volume2
} from "lucide-react";
import {
  acquireCameraStream,
  acquireMicStream,
  createMicLevelMeter,
  describeMediaDeviceError
} from "@/lib/neshasstWebRTC";
import {
  getPrivacyModeLabel,
  type NeshasstMediaPolicy,
  type NeshasstPrivacyMode,
  type NeshasstRoleSlot
} from "@/lib/neshasstTypes";

interface NeshasstPreJoinLobbyProps {
  title: string;
  propertyAddress: string;
  roomMode: string;
  privacyMode: NeshasstPrivacyMode;
  myRoleSlot: NeshasstRoleSlot;
  myRoleLabel: string;
  mediaPolicy: NeshasstMediaPolicy;
  onlineCount: number;
  onJoin: (opts: {
    isMicOn: boolean;
    isCamOn: boolean;
    selectedCameraId?: string;
    selectedMicId?: string;
  }) => void;
  onBack: () => void;
}

export default function NeshasstPreJoinLobby({
  title,
  propertyAddress,
  roomMode,
  privacyMode,
  myRoleSlot,
  myRoleLabel,
  mediaPolicy,
  onlineCount,
  onJoin,
  onBack
}: NeshasstPreJoinLobbyProps) {
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [selectedMicId, setSelectedMicId] = useState<string>("");
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(mediaPolicy.allowVideo);
  const [micLevel, setMicLevel] = useState(0);
  const [previewVideoStream, setPreviewVideoStream] = useState<MediaStream | null>(null);
  const [camErr, setCamErr] = useState<string | null>(null);
  const [micErr, setMicErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [joining, setJoining] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const meterCleanupRef = useRef<(() => void) | null>(null);
  const activeCameraIdRef = useRef<string | null>(null);
  const activeMicIdRef = useRef<string | null>(null);
  const lastCamRetryRef = useRef<number>(0);
  const lastMicRetryRef = useRef<number>(0);

  const stopVideoPreview = () => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = null;
    }
    activeCameraIdRef.current = null;
  };

  const stopAudioPreview = () => {
    if (meterCleanupRef.current) {
      meterCleanupRef.current();
      meterCleanupRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    activeMicIdRef.current = null;
  };

  const refreshDevices = async (cancelledRef?: { value: boolean }) => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return { cams: [], auds: [] };
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (cancelledRef?.value) return { cams: [], auds: [] };
      const cams = devices.filter((d) => d.kind === "videoinput");
      const auds = devices.filter((d) => d.kind === "audioinput");
      setCameras(cams);
      setMics(auds);
      return { cams, auds };
    } catch {
      return { cams: [], auds: [] };
    }
  };

  // Unmount-only hardware cleanup so state updates never stop/reopen the active camera on Windows
  useEffect(() => {
    return () => {
      if (meterCleanupRef.current) {
        meterCleanupRef.current();
        meterCleanupRef.current = null;
      }
      if (videoStreamRef.current) {
        videoStreamRef.current.getTracks().forEach((t) => t.stop());
        videoStreamRef.current = null;
      }
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      }
      activeCameraIdRef.current = null;
      activeMicIdRef.current = null;
    };
  }, []);

  // Independent camera effect (prevents mic toggles/failures from breaking PlayStation Camera via PSCam4Windows)
  useEffect(() => {
    const cancelledRef = { value: false };
    let clearTimer: ReturnType<typeof setTimeout> | null = null;

    if (!mediaPolicy.allowVideo || !isCamOn) {
      stopVideoPreview();
      clearTimer = setTimeout(() => {
        if (!cancelledRef.value) {
          setPreviewVideoStream(null);
          setCamErr(null);
        }
      }, 0);
      return () => {
        cancelledRef.value = true;
        if (clearTimer) clearTimeout(clearTimer);
      };
    }

    const hasLiveVideoTrack = Boolean(
      videoStreamRef.current?.getVideoTracks().some((t) => t.readyState === "live")
    );
    if (
      hasLiveVideoTrack &&
      selectedCameraId === activeCameraIdRef.current &&
      retryNonce === lastCamRetryRef.current
    ) {
      return () => {
        cancelledRef.value = true;
      };
    }

    const hadPreviousStream = Boolean(videoStreamRef.current);
    stopVideoPreview();
    lastCamRetryRef.current = retryNonce;

    const setupCamera = async () => {
      setCamErr(null);
      setPreviewVideoStream(null);
      if (hadPreviousStream) {
        await new Promise((resolve) => setTimeout(resolve, 180));
        if (cancelledRef.value) return;
      }
      try {
        const stream = await acquireCameraStream(selectedCameraId || undefined);
        if (cancelledRef.value) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        videoStreamRef.current = stream;
        const detectedId = stream.getVideoTracks()[0]?.getSettings?.().deviceId || "";
        const resolvedId = selectedCameraId || detectedId;
        activeCameraIdRef.current = resolvedId || "";
        setPreviewVideoStream(stream);

        const { cams } = await refreshDevices(cancelledRef);
        if (!cancelledRef.value && !selectedCameraId) {
          const nextId = detectedId || cams[0]?.deviceId || "";
          if (nextId) {
            activeCameraIdRef.current = nextId;
            setSelectedCameraId(nextId);
          }
        }
      } catch (err) {
        if (!cancelledRef.value) {
          setPreviewVideoStream(null);
          setCamErr(describeMediaDeviceError(err, "camera"));
        }
      }
    };

    void setupCamera();

    return () => {
      cancelledRef.value = true;
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, [mediaPolicy.allowVideo, isCamOn, selectedCameraId, retryNonce]);

  // Bind preview stream explicitly via effect and trigger play() for Edge reliability
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = mediaPolicy.allowVideo && isCamOn ? previewVideoStream : null;
    if (mediaPolicy.allowVideo && isCamOn && previewVideoStream) {
      void el.play().catch(() => {});
    }
  }, [previewVideoStream, isCamOn, mediaPolicy.allowVideo]);

  // Independent microphone effect
  useEffect(() => {
    const cancelledRef = { value: false };
    let clearTimer: ReturnType<typeof setTimeout> | null = null;

    if (!isMicOn) {
      stopAudioPreview();
      clearTimer = setTimeout(() => {
        if (!cancelledRef.value) {
          setMicLevel(0);
          setMicErr(null);
        }
      }, 0);
      return () => {
        cancelledRef.value = true;
        if (clearTimer) clearTimeout(clearTimer);
      };
    }

    const hasLiveAudioTrack = Boolean(
      audioStreamRef.current?.getAudioTracks().some((t) => t.readyState === "live")
    );
    if (
      hasLiveAudioTrack &&
      selectedMicId === activeMicIdRef.current &&
      retryNonce === lastMicRetryRef.current
    ) {
      return () => {
        cancelledRef.value = true;
      };
    }

    const hadPreviousStream = Boolean(audioStreamRef.current);
    stopAudioPreview();
    lastMicRetryRef.current = retryNonce;

    const setupMic = async () => {
      setMicErr(null);
      if (hadPreviousStream) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        if (cancelledRef.value) return;
      }
      try {
        const stream = await acquireMicStream(selectedMicId || undefined);
        if (cancelledRef.value) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        audioStreamRef.current = stream;
        const detectedId = stream.getAudioTracks()[0]?.getSettings?.().deviceId || "";
        const resolvedId = selectedMicId || detectedId;
        activeMicIdRef.current = resolvedId || "";
        meterCleanupRef.current = createMicLevelMeter(stream, (lvl) => {
          if (!cancelledRef.value) setMicLevel(lvl);
        });

        const { auds } = await refreshDevices(cancelledRef);
        if (!cancelledRef.value && !selectedMicId) {
          const nextId = detectedId || auds[0]?.deviceId || "";
          if (nextId) {
            activeMicIdRef.current = nextId;
            setSelectedMicId(nextId);
          }
        }
      } catch (err) {
        if (!cancelledRef.value) {
          setMicLevel(0);
          setMicErr(describeMediaDeviceError(err, "mic"));
        }
      }
    };

    void setupMic();

    return () => {
      cancelledRef.value = true;
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, [isMicOn, selectedMicId, retryNonce]);

  const handleJoinClick = async () => {
    if (joining) return;
    setJoining(true);
    const shouldRelease = Boolean(videoStreamRef.current || audioStreamRef.current);
    stopAudioPreview();
    stopVideoPreview();
    setPreviewVideoStream(null);
    if (shouldRelease) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    onJoin({
      isMicOn: isMicOn && !micErr,
      isCamOn: mediaPolicy.allowVideo && isCamOn && !camErr,
      selectedCameraId: selectedCameraId || undefined,
      selectedMicId: selectedMicId || undefined
    });
  };

  const isIntermediary =
    myRoleSlot === "agent" || myRoleSlot === "supervisor" || myRoleSlot === "admin";

  return (
    <div className="max-w-4xl w-full mx-auto p-4 sm:p-6 space-y-5" dir="rtl">
      {/* Privacy Policy Banner */}
      <div
        className={`p-4 rounded-3xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
          privacyMode === "audio_only_disguised"
            ? "bg-rose-950/30 border-rose-500/40 text-rose-100"
            : privacyMode === "audio_only_clear"
            ? "bg-amber-950/30 border-amber-500/40 text-amber-100"
            : "bg-emerald-950/25 border-emerald-500/35 text-emerald-100"
        }`}
      >
        <div className="flex items-start gap-2.5">
          {privacyMode === "full_av" ? (
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="font-black">{getPrivacyModeLabel(privacyMode)}</p>
            <p className="text-[11px] opacity-85">
              {isIntermediary
                ? "شما به‌عنوان میزبان/ناظر املاک با تصویر و صدای باز وارد اتاق می‌شوید و نام واقعی طرفین را می‌بینید."
                : privacyMode === "audio_only_disguised"
                ? "برای حفظ محرمانگی معامله، دوربین شما غیرفعال است."
                : privacyMode === "audio_only_clear"
                ? "برای حفظ محرمانگی معامله، دوربین شما در این نشست غیرفعال است و ارتباط به‌صورت صوتی انجام می‌شود."
                : "این نشست با تصویر و صدا برای طرفین برگزار می‌شود."}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-slate-950/70 border border-white/15 font-bold text-[11px]">
          {roomMode === "direct_2p" ? "نشست ۲ نفره مستقیم" : "نشست رسمی با املاک"}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Preview Box */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative aspect-video rounded-3xl overflow-hidden bg-slate-900 border border-slate-700/80 shadow-2xl flex items-center justify-center">
            {mediaPolicy.allowVideo && isCamOn && Boolean(previewVideoStream) && !camErr ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="text-center space-y-2.5 p-6 max-w-md">
                <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 text-amber-400 flex items-center justify-center mx-auto">
                  <VideoOff className="w-8 h-8" />
                </div>
                <p className="text-xs font-bold text-slate-200 leading-relaxed">
                  {!mediaPolicy.allowVideo
                    ? "دوربین در حالت محرمانه غیرفعال است"
                    : camErr || "دوربین خاموش است"}
                </p>
                {mediaPolicy.allowVideo && isCamOn && camErr && (
                  <button
                    type="button"
                    onClick={() => setRetryNonce((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>تلاش مجدد برای اتصال دوربین</span>
                  </button>
                )}
              </div>
            )}

            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-xl bg-slate-950/80 backdrop-blur border border-white/10 text-[11px] font-bold text-white">
                نقش شما: {myRoleLabel}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsMicOn((v) => !v)}
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isMicOn
                      ? "bg-slate-900/90 border-slate-700 text-white"
                      : "bg-rose-600/90 border-rose-400 text-white"
                  }`}
                >
                  {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  disabled={!mediaPolicy.allowVideo}
                  onClick={() => setIsCamOn((v) => !v)}
                  className={`p-2.5 rounded-xl border transition-all ${
                    !mediaPolicy.allowVideo
                      ? "bg-slate-950/70 border-slate-800 text-slate-600 cursor-not-allowed"
                      : isCamOn
                      ? "bg-slate-900/90 border-slate-700 text-white cursor-pointer"
                      : "bg-rose-600/90 border-rose-400 text-white cursor-pointer"
                  }`}
                >
                  {isCamOn && mediaPolicy.allowVideo ? (
                    <Video className="w-4 h-4" />
                  ) : (
                    <VideoOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Live Mic Level Bar */}
          <div className="space-y-1.5">
            <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center gap-3 text-xs">
              <Volume2 className={`w-4 h-4 shrink-0 ${isMicOn && !micErr ? "text-emerald-400" : "text-slate-600"}`} />
              <span className="text-[11px] text-slate-400 shrink-0">تست زنده میکروفون</span>
              <div className="flex-1 h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-l from-emerald-400 to-sky-400 transition-all duration-75"
                  style={{ width: `${isMicOn && !micErr ? micLevel : 0}%` }}
                />
              </div>
            </div>
            {isMicOn && micErr && (
              <p className="px-3 text-[11px] text-amber-300 leading-relaxed">{micErr}</p>
            )}
          </div>
        </div>

        {/* Device Pickers & Join Card */}
        <div className="lg:col-span-5 p-5 rounded-3xl bg-slate-900/85 border border-slate-800 flex flex-col justify-between gap-4 text-xs">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-black text-white">{title}</h2>
              <p className="text-[11px] text-slate-400 mt-1">{propertyAddress}</p>
              <div className="inline-flex items-center gap-1.5 mt-2.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px] font-bold">
                <Users className="w-3.5 h-3.5" />
                <span>{onlineCount.toLocaleString("fa-IR")} نفر هم‌اکنون داخل اتاق هستند</span>
              </div>
            </div>

            {mediaPolicy.allowVideo && (
              <div className="space-y-1.5">
                <label className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-amber-400" />
                  <span>انتخاب دوربین</span>
                </label>
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  {cameras.length === 0 ? (
                    <option value="">دوربین پیش‌فرض سیستم</option>
                  ) : (
                    cameras.map((c, idx) => (
                      <option key={c.deviceId || idx} value={c.deviceId}>
                        {c.label || `دوربین ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="font-bold text-slate-300 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-sky-400" />
                <span>انتخاب میکروفون</span>
              </label>
              <select
                value={selectedMicId}
                onChange={(e) => setSelectedMicId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
              >
                {mics.length === 0 ? (
                  <option value="">میکروفون پیش‌فرض سیستم</option>
                ) : (
                  mics.map((m, idx) => (
                    <option key={m.deviceId || idx} value={m.deviceId}>
                      {m.label || `میکروفون ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              disabled={joining}
              onClick={() => void handleJoinClick()}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 disabled:opacity-60 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Video className="w-4 h-4" />
              <span>{joining ? "در حال آزادسازی دوربین و ورود..." : "ورود به اتاق نشست"}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
            >
              بازگشت به لیست جلسات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
