"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  FileText,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
  Video,
  VideoOff,
  Volume2
} from "lucide-react";
import {
  useNeshasstRoom,
  type RemoteStreamEntry,
  type RoomParticipant
} from "@/hooks/useNeshasstRoom";
import NeshasstSidePanel from "@/components/neshasst/NeshasstSidePanel";
import {
  getPrivacyModeLabel,
  type NeshasstMediaPolicy,
  type NeshasstPrivacyMode
} from "@/lib/neshasstTypes";

interface NeshasstLiveRoomProps {
  sessionId: string;
  sessionTitle: string;
  propertyAddress: string;
  roomMode: string;
  initialPrivacyMode: NeshasstPrivacyMode;
  initialMediaPolicy: NeshasstMediaPolicy;
  myUserId: string;
  myFullName: string;
  myRoleLabel: string;
  initialMicOn: boolean;
  initialCamOn: boolean;
  selectedCameraId?: string;
  selectedMicId?: string;
  onExit: () => void;
}

function RemoteVideoTile({
  participant,
  remoteEntry,
  privacyMode,
  onReconnect
}: {
  participant: RoomParticipant;
  remoteEntry?: RemoteStreamEntry;
  privacyMode: NeshasstPrivacyMode;
  onReconnect: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isParty = participant.roleSlot === "buyer" || participant.roleSlot === "seller";
  const disguised = isParty && privacyMode === "audio_only_disguised";
  const camLocked = isParty && privacyMode !== "full_av";
  const hasRemoteVideoTrack = Boolean(
    !camLocked &&
      participant.isCamOn &&
      remoteEntry?.stream &&
      remoteEntry.stream.getVideoTracks().some((t) => t.readyState === "live")
  );

  useEffect(() => {
    if (remoteEntry?.stream) {
      if (videoRef.current) {
        videoRef.current.srcObject = remoteEntry.stream;
        void videoRef.current.play().catch(() => {});
      }
      if (audioRef.current) {
        audioRef.current.srcObject = remoteEntry.stream;
        void audioRef.current.play().catch(() => {});
      }
    }
  }, [
    remoteEntry?.stream,
    remoteEntry?.trackVersion,
    hasRemoteVideoTrack,
    participant.isScreenSharing
  ]);

  const isConnected =
    remoteEntry?.connectionState === "connected" ||
    remoteEntry?.iceConnectionState === "connected" ||
    remoteEntry?.iceConnectionState === "completed";
  const isFailed =
    remoteEntry?.connectionState === "failed" ||
    remoteEntry?.iceConnectionState === "failed";
  const localCands = remoteEntry?.localCandidates ?? 0;
  const remoteCands = remoteEntry?.remoteCandidates ?? 0;

  return (
    <div className="relative rounded-3xl overflow-hidden bg-slate-900 border border-slate-700/80 shadow-2xl flex items-center justify-center min-h-[180px]">
      {/* Hidden audio element always plays remote audio stream reliably */}
      <audio ref={audioRef} autoPlay playsInline />

      {hasRemoteVideoTrack || (participant.isScreenSharing && remoteEntry?.stream) ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <div className="w-20 h-20 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center text-2xl font-black text-sky-300 shadow-lg">
            {(participant.fullName || "ک").charAt(0)}
          </div>
          {disguised && (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
              صدای ناشناس (تغییریافته) • بدون تصویر
            </span>
          )}
          {!disguised && camLocked && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-bold">
              فقط صوتی (محرمانه)
            </span>
          )}
        </div>
      )}

      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border backdrop-blur ${
            isConnected
              ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
              : isFailed
              ? "bg-rose-500/20 border-rose-500/40 text-rose-200"
              : "bg-slate-950/75 border-slate-700 text-slate-300"
          }`}
        >
          {isConnected
            ? "متصل P2P"
            : isFailed
            ? `خطای اتصال ICE (${localCands.toLocaleString("fa-IR")}/${remoteCands.toLocaleString("fa-IR")})`
            : `در حال اتصال... (${localCands.toLocaleString("fa-IR")}/${remoteCands.toLocaleString("fa-IR")})`}
        </span>
        {!isConnected && (
          <button
            type="button"
            onClick={onReconnect}
            title="تلاش مجدد برای برقراری اتصال P2P"
            className="p-1 rounded-full bg-slate-950/80 hover:bg-amber-500/25 border border-slate-700 hover:border-amber-400/50 text-amber-300 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur border border-slate-800 min-w-0">
          {participant.isMicOn ? (
            <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <MicOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          )}
          <span className="text-xs font-black text-white truncate">{participant.fullName}</span>
        </div>
        <span className="px-2 py-1 rounded-xl bg-slate-950/80 backdrop-blur border border-slate-700 text-[10px] font-bold text-amber-300 shrink-0">
          {participant.roleLabel}
        </span>
      </div>
    </div>
  );
}

export default function NeshasstLiveRoom({
  sessionId,
  sessionTitle,
  propertyAddress,
  roomMode,
  initialPrivacyMode,
  initialMediaPolicy,
  myUserId,
  myFullName,
  myRoleLabel,
  initialMicOn,
  initialCamOn,
  selectedCameraId,
  selectedMicId,
  onExit
}: NeshasstLiveRoomProps) {
  const [callSeconds, setCallSeconds] = useState(0);
  const [sideTab, setSideTab] = useState<"chat" | "minutes" | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const room = useNeshasstRoom({
    sessionId,
    myUserId,
    initialMediaPolicy,
    initialPrivacyMode,
    initialMicOn,
    initialCamOn,
    selectedCameraId,
    selectedMicId,
    active: true
  });

  useEffect(() => {
    const t = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (localVideoRef.current && room.localVideoStream) {
      localVideoRef.current.srcObject = room.localVideoStream;
      void localVideoRef.current.play().catch(() => {});
    }
  }, [room.localVideoStream, room.isCamOn, room.isScreenSharing]);

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleHostAction = async (action: string, extra?: Record<string, unknown>) => {
    try {
      await fetch(`/api/neshasst/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(extra || {}) })
      });
    } catch {}
  };

  const onlinePeers = room.participants.filter(
    (p) => p.isOnline && p.userId !== myUserId
  );

  const totalOnline = onlinePeers.length + 1;
  const gridClass =
    roomMode === "direct_2p" || totalOnline <= 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 sm:grid-cols-2";

  if (room.moduleDisabledReason) {
    return (
      <div
        className="w-screen h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-6"
        dir="rtl"
      >
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-amber-500/40 p-7 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-black text-white">جلسه نشست متوقف شد</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {room.moduleDisabledReason}
          </p>
          <button
            type="button"
            onClick={() => void onExit()}
            className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors cursor-pointer"
          >
            بازگشت
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-dvh bg-slate-950 text-slate-100 flex flex-col overflow-hidden" dir="rtl">
      {/* Top Header */}
      <header className="h-14 sm:h-16 px-3 sm:px-5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
          >
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <h1 className="text-xs sm:text-sm font-black text-white truncate">{sessionTitle}</h1>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-slate-400 truncate">
              <span>{roomMode === "direct_2p" ? "نشست ۲ نفره مستقیم" : "نشست رسمی با املاک"}</span>
              <span>•</span>
              <span className="text-sky-300 truncate">{getPrivacyModeLabel(room.privacyMode)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Host Privacy Mode Live Switcher (ONLY in brokerage rooms!) */}
          {room.isHost && roomMode === "agency_4p" && (
            <select
              value={room.privacyMode}
              onChange={(e) =>
                void handleHostAction("set_privacy_mode", { privacyMode: e.target.value })
              }
              title="تغییر زنده حالت محرمانگی طرفین"
              className="hidden md:block px-2.5 py-1.5 rounded-xl bg-slate-950 border border-sky-500/40 text-[11px] font-bold text-sky-200 cursor-pointer"
            >
              <option value="full_av">تصویری و صوتی کامل</option>
              <option value="audio_only_clear">فقط صوتی (قطع تصویر طرفین)</option>
              {/* Future option kept in engine: "audio_only_disguised" */}
            </select>
          )}

          {room.isHost && (
            <button
              type="button"
              onClick={() => void handleHostAction("toggle_lock")}
              title={room.isLocked ? "باز کردن قفل اتاق" : "قفل کردن اتاق"}
              className={`p-2 rounded-xl border text-xs cursor-pointer ${
                room.isLocked
                  ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                  : "bg-slate-800 border-slate-700 text-slate-300"
              }`}
            >
              {room.isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
          )}

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-400">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimer(callSeconds)}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 font-bold">
            <Users className="w-3.5 h-3.5 text-amber-400" />
            <span>{totalOnline.toLocaleString("fa-IR")}</span>
          </div>
        </div>
      </header>

      {room.mediaNotice && (
        <div className="px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 text-amber-200 text-xs text-center font-bold flex items-center justify-center gap-2 shrink-0">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{room.mediaNotice}</span>
        </div>
      )}

      {/* Main Content Area: Video Grid + Optional Side Panel */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <main className={`flex-1 p-3 sm:p-4 grid ${gridClass} gap-3 sm:gap-4 overflow-y-auto`}>
          {/* Local User Tile */}
          <div className="relative rounded-3xl overflow-hidden bg-slate-900 border border-amber-500/35 shadow-2xl flex items-center justify-center min-h-[180px]">
            {room.localVideoStream && (room.isCamOn || room.isScreenSharing) ? (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  room.isScreenSharing ? "" : "scale-x-[-1]"
                }`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
                <div className="w-20 h-20 rounded-full bg-amber-500/15 border-2 border-amber-500/45 flex items-center justify-center text-2xl font-black text-amber-300">
                  {(myFullName || "م").charAt(0)}
                </div>
                <span className="text-[11px] text-slate-400">
                  {!room.mediaPolicy.allowVideo
                    ? "دوربین شما در حالت محرمانه قفل است"
                    : "دوربین شما خاموش است"}
                </span>
              </div>
            )}

            {room.mediaPolicy.disguiseVoice && (
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[10px] font-bold flex items-center gap-1 backdrop-blur">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>تغییر صدای زنده فعال</span>
              </div>
            )}

            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur border border-slate-800">
                {room.isMicOn ? (
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-rose-400" />
                )}
                <span className="text-xs font-black text-white">{myFullName}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black">
                  شما
                </span>
              </div>
              <span className="px-2 py-1 rounded-xl bg-slate-950/80 backdrop-blur border border-amber-500/40 text-[10px] font-bold text-amber-300">
                {myRoleLabel}
              </span>
            </div>
          </div>

          {/* Live Remote Peer Tiles */}
          {onlinePeers.map((p) => (
            <RemoteVideoTile
              key={p.userId}
              participant={p}
              remoteEntry={room.remoteStreams[p.userId]}
              privacyMode={room.privacyMode}
              onReconnect={() => void room.reconnectPeer(p.userId)}
            />
          ))}

          {/* Waiting placeholder when alone */}
          {onlinePeers.length === 0 && (
            <div className="rounded-3xl border border-dashed border-slate-700 bg-slate-900/40 flex flex-col items-center justify-center p-6 text-center space-y-2 min-h-[180px]">
              <Users className="w-10 h-10 text-slate-600" />
              <p className="text-sm font-bold text-slate-300">
                در انتظار ورود سایر طرفین نشست...
              </p>
              <p className="text-[11px] text-slate-500 max-w-xs">
                به‌محض ورود خریدار، مالک، مشاور یا سرپرست املاک به این اتاق، اتصال صوتی/تصویری به‌صورت خودکار برقرار می‌شود.
              </p>
            </div>
          )}
        </main>

        {/* Side Panel (Chat & Docs / Contract Minutes) */}
        {sideTab && (
          <NeshasstSidePanel
            sessionId={sessionId}
            sessionTitle={sessionTitle}
            propertyAddress={propertyAddress}
            activeTab={sideTab}
            onChangeTab={setSideTab}
            onClose={() => setSideTab(null)}
            myUserId={myUserId}
            messages={room.messages}
            participants={room.participants}
            minutes={room.minutes}
            approvals={room.approvals}
          />
        )}
      </div>

      {/* Bottom Glass Control Dock */}
      <footer className="h-20 px-3 sm:px-6 bg-slate-900/95 border-t border-slate-800 flex items-center justify-center gap-2 sm:gap-3 shrink-0 z-20">
        <button
          type="button"
          onClick={room.toggleMic}
          className={`flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 rounded-2xl border cursor-pointer transition-all ${
            room.isMicOn
              ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
              : "bg-rose-500/20 border-rose-500/45 text-rose-300"
          }`}
        >
          {room.isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          <span className="text-[9px] font-bold">{room.isMicOn ? "صدا وصل" : "بی‌صدا"}</span>
        </button>

        <button
          type="button"
          disabled={!room.mediaPolicy.allowVideo}
          onClick={() => void room.toggleCam()}
          title={
            !room.mediaPolicy.allowVideo
              ? "دوربین در حالت محرمانه قفل است"
              : room.isCamOn
              ? "خاموش کردن دوربین"
              : "روشن کردن دوربین"
          }
          className={`flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 rounded-2xl border transition-all ${
            !room.mediaPolicy.allowVideo
              ? "bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed"
              : room.isCamOn
              ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700 cursor-pointer"
              : "bg-rose-500/20 border-rose-500/45 text-rose-300 cursor-pointer"
          }`}
        >
          {room.isCamOn && room.mediaPolicy.allowVideo ? (
            <Video className="w-5 h-5" />
          ) : (
            <VideoOff className="w-5 h-5" />
          )}
          <span className="text-[9px] font-bold">
            {!room.mediaPolicy.allowVideo ? "قفل" : room.isCamOn ? "تصویر" : "قطع"}
          </span>
        </button>

        <button
          type="button"
          disabled={!room.mediaPolicy.allowScreenShare}
          onClick={() => void room.toggleScreenShare()}
          className={`hidden sm:flex flex-col items-center justify-center gap-1 w-16 h-14 rounded-2xl border transition-all ${
            !room.mediaPolicy.allowScreenShare
              ? "bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed"
              : room.isScreenSharing
              ? "bg-sky-500/25 border-sky-400 text-sky-200 cursor-pointer"
              : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 cursor-pointer"
          }`}
        >
          <MonitorUp className="w-5 h-5" />
          <span className="text-[9px] font-bold">اشتراک صفحه</span>
        </button>

        <button
          type="button"
          onClick={() => setSideTab((t) => (t === "chat" ? null : "chat"))}
          className={`flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 rounded-2xl border cursor-pointer transition-all ${
            sideTab === "chat"
              ? "bg-sky-500/20 border-sky-500/45 text-sky-300"
              : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-[9px] font-bold">چت/مدرک</span>
        </button>

        <button
          type="button"
          onClick={() => setSideTab((t) => (t === "minutes" ? null : "minutes"))}
          className={`flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 rounded-2xl border cursor-pointer transition-all ${
            sideTab === "minutes"
              ? "bg-amber-500/20 border-amber-500/45 text-amber-300"
              : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
          }`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[9px] font-bold">صورت‌جلسه</span>
        </button>

        <button
          type="button"
          onClick={() => setShowExitConfirm(true)}
          className="flex flex-col items-center justify-center gap-1 px-4 sm:px-6 h-14 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black shadow-lg shadow-rose-600/25 cursor-pointer"
        >
          <PhoneOff className="w-5 h-5" />
          <span className="text-[10px]">خروج</span>
        </button>
      </footer>

      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-white">خروج از اتاق نشست</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {room.isHost
                ? "می‌توانید فقط از اتاق خارج شوید یا جلسه را برای همه به‌صورت رسمی خاتمه دهید."
                : "با خروج، ارتباط صوتی و تصویری شما قطع می‌شود اما صورت‌جلسه محفوظ می‌ماند."}
            </p>
            <div className="flex flex-col gap-2">
              {room.isHost && (
                <button
                  type="button"
                  onClick={async () => {
                    await handleHostAction("conclude");
                    await room.leaveRoom();
                    onExit();
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  پایان رسمی جلسه برای همه
                </button>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  ادامه نشست
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await room.leaveRoom();
                    onExit();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
                >
                  فقط خروج من
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
