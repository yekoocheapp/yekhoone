"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  SwitchCamera,
  Users,
  ShieldCheck,
  Clock,
  Maximize2,
  Minimize2,
  Volume2,
  ArrowRight,
  Lock,
  Calendar,
  Building2,
  LogIn
} from "lucide-react";

interface LiveNeshasstRecord {
  id: string;
  propertyId: number;
  title: string;
  propertyAddress: string;
  status: string;
  scheduledDate: string;
  scheduledTime: string;
  hostAgentName: string;
  hostAgencyName: string;
  buyerName: string;
  sellerName: string;
}

interface ParticipantTile {
  id: string;
  name: string;
  roleTitle: string;
  roleBadgeColor: string;
  initials: string;
  isSupervisor?: boolean;
  isCurrentUser: boolean;
}

function getInitials(name: string): string {
  const parts = (name || "ک").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ی";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export default function NeshasstCallPage() {
  const router = useRouter();
  const { baseUser, currentRole } = useUser();

  const [sessions, setSessions] = useState<LiveNeshasstRecord[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [loadingSessions, setLoadingSessions] = useState<boolean>(false);
  const [joinedRoom, setJoinedRoom] = useState<boolean>(false);

  const [callSeconds, setCallSeconds] = useState<number>(0);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isVideoOff, setIsVideoOff] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [hasCameraStream, setHasCameraStream] = useState<boolean>(false);

  const stopMediaTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setHasCameraStream(false);
  }, []);

  // Load authenticated user's real Neshasst sessions from backend (never mock data for guests — BUG-08)
  useEffect(() => {
    if (!baseUser) return;
    let active = true;
    const loadSessions = async () => {
      setLoadingSessions(true);
      try {
        const res = await fetch("/api/neshasst", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.success && Array.isArray(data.sessions)) {
          setSessions(data.sessions);
          if (data.sessions.length > 0) {
            setSelectedSessionId((prev) => prev || data.sessions[0].id);
          }
        }
      } catch {
        // Keep empty state gracefully
      } finally {
        if (active) setLoadingSessions(false);
      }
    };
    loadSessions();
    return () => {
      active = false;
    };
  }, [baseUser]);

  // Clean up media tracks on unmount
  useEffect(() => {
    return () => {
      stopMediaTracks();
    };
  }, [stopMediaTracks]);

  // Call duration timer runs ONLY after user explicitly joins a session
  useEffect(() => {
    if (!joinedRoom) return;
    const timer = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [joinedRoom]);

  // Sync mic/video mute state to active MediaStream tracks
  useEffect(() => {
    const s = streamRef.current;
    if (!s) return;
    s.getAudioTracks().forEach((track) => {
      track.enabled = !isMicMuted;
    });
    s.getVideoTracks().forEach((track) => {
      track.enabled = !isVideoOff;
    });
  }, [isMicMuted, isVideoOff, hasCameraStream]);

  // Attach active MediaStream to <video> element once mounted
  useEffect(() => {
    if (hasCameraStream && localVideoRef.current && streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
    }
  }, [hasCameraStream, joinedRoom, isVideoOff]);

  const requestLocalMedia = async (mode: "user" | "environment") => {
    stopMediaTracks();
    setMediaNotice(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMediaNotice("مرورگر شما دسترسی مستقیم به دوربین/میکروفون ندارد؛ ورود در حالت شنیداری انجام شد.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode },
        audio: true
      });
      streamRef.current = stream;
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !isMicMuted;
      });
      stream.getVideoTracks().forEach((t) => {
        t.enabled = !isVideoOff;
      });
      setHasCameraStream(true);
    } catch {
      setMediaNotice("دسترسی به دوربین یا میکروفون اعطا نشد؛ می‌توانید بدون تصویر در جلسه حضور داشته باشید.");
      setIsVideoOff(true);
    }
  };

  const handleJoinSession = async () => {
    setCallSeconds(0);
    setJoinedRoom(true);
    await requestLocalMedia(facingMode);
  };

  const handleSwitchCamera = async () => {
    const nextMode = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextMode);
    if (joinedRoom) {
      await requestLocalMedia(nextMode);
      setMediaNotice(nextMode === "environment" ? "دوربین به حالت پشتی تغییر یافت." : "دوربین به حالت جلو تغییر یافت.");
    }
  };

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Auth Gate: Unauthenticated guests CANNOT enter Neshasst or trigger webcam prompts (BUG-08)
  if (!baseUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans" dir="rtl">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-7 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-white">ورود به اتاق نشست آنلاین قرارداد</h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              اتاق نشست آنلاین تنها برای طرفین احراز هویت‌شده معامله (متقاضی، مالک، مشاور و سرپرست آژانس) در دسترس است.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/auth?next=/neshasst"
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors shadow-lg shadow-amber-500/20"
            >
              <LogIn className="w-4 h-4" />
              <span>ورود به حساب کاربری</span>
            </Link>
            <Link
              href="/"
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به صفحه اصلی</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || sessions[0] || null;

  // Empty / Pre-join Lobby Gate (Explicit opt-in before activating camera/mic)
  if (!joinedRoom) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" dir="rtl">
        <header className="h-16 px-4 sm:px-8 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <ArrowRight className="w-4 h-4 text-amber-400" />
            </Link>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white">اتاق نشست آنلاین یه خونه</h1>
              <p className="text-[11px] text-slate-400">مذاکره شفاف و ثبت صورت‌جلسه با حضور سرپرست</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl">
            <ShieldCheck className="w-4 h-4" />
            <span className="hidden sm:inline">ارتباط رمزنگاری‌شده</span>
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-8 flex flex-col justify-center gap-6">
          {loadingSessions ? (
            <div className="p-10 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-3">
              <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-400 font-bold">در حال بررسی جلسات نشست فعال شما...</p>
            </div>
          ) : !activeSession ? (
            <div className="p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400 mx-auto">
                <Calendar className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-black text-white">هنوز جلسه نشستی برای شما ثبت نشده است</h2>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
                  برای برگزاری نشست آنلاین، ابتدا از صفحه جزئیات هر آگهی درخواست نشست ثبت کنید یا از طریق پنل پروفایل جلسات زمان‌بندی‌شده را مشاهده نمایید.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors"
                >
                  مشاهده آگهی‌های مسکن
                </Link>
                <Link
                  href="/profile"
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors"
                >
                  بازگشت به پروفایل
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
              {sessions.length > 1 && (
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-2">انتخاب جلسه نشست:</label>
                  <select
                    value={activeSession.id}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} — {s.scheduledDate} ({s.scheduledTime})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{activeSession.hostAgencyName}</span>
                </div>
                <h2 className="text-xl font-black text-white">{activeSession.title}</h2>
                <p className="text-xs text-slate-400">{activeSession.propertyAddress}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block mb-1">تاریخ و ساعت</span>
                  <span className="font-bold text-white">{activeSession.scheduledDate} — {activeSession.scheduledTime}</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block mb-1">مشاور میزبان</span>
                  <span className="font-bold text-white">{activeSession.hostAgentName}</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block mb-1">متقاضی</span>
                  <span className="font-bold text-emerald-400">{activeSession.buyerName}</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block mb-1">مالک / عرضه‌کننده</span>
                  <span className="font-bold text-purple-300">{activeSession.sellerName}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleJoinSession}
                  className="flex-1 min-w-[200px] py-3.5 px-6 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <Video className="w-5 h-5" />
                  <span>پیوستن به اتاق نشست و فعال‌سازی دوربین</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsVideoOff(true);
                    setCallSeconds(0);
                    setJoinedRoom(true);
                  }}
                  className="py-3.5 px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition-colors"
                >
                  ورود بدون دوربین
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  const participants: ParticipantTile[] = [
    {
      id: "supervisor",
      name: activeSession?.hostAgencyName || "سرپرست قرارداد",
      roleTitle: "سرپرست و مدیر قرارداد",
      roleBadgeColor: "bg-amber-500 text-slate-950 border-amber-400 font-black",
      initials: getInitials(activeSession?.hostAgencyName || "س ق"),
      isSupervisor: true,
      isCurrentUser: currentRole === "agency" || currentRole === "admin"
    },
    {
      id: "agent",
      name: activeSession?.hostAgentName || "مشاور پرونده",
      roleTitle: "مشاور پرونده",
      roleBadgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/30",
      initials: getInitials(activeSession?.hostAgentName || "م پ"),
      isCurrentUser: currentRole === "agent"
    },
    {
      id: "buyer",
      name: activeSession?.buyerName || baseUser.fullName,
      roleTitle: "متقاضی مسکن",
      roleBadgeColor: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
      initials: getInitials(activeSession?.buyerName || baseUser.fullName),
      isCurrentUser: currentRole === "buyer"
    },
    {
      id: "seller",
      name: activeSession?.sellerName || "مالک و فروشنده",
      roleTitle: "مالک / سازنده",
      roleBadgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/30",
      initials: getInitials(activeSession?.sellerName || "م ف"),
      isCurrentUser: currentRole === "seller" || currentRole === "developer"
    }
  ];

  return (
    <div className="w-screen h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans select-none" dir="rtl">
      <header className="h-14 sm:h-16 px-3 sm:px-6 bg-slate-900/90 border-b border-slate-800/80 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="خروج از جلسه"
          >
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
              <h1 className="text-xs sm:text-sm font-extrabold text-white truncate">
                {activeSession?.title || "اتاق نشست آنلاین"}
              </h1>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 truncate mt-0.5">
              <span>{activeSession?.hostAgencyName}</span>
              <span>•</span>
              <span className="text-amber-400 font-bold">{activeSession?.scheduledDate} {activeSession?.scheduledTime}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-400 shadow-sm">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimer(callSeconds)}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 font-bold">
            <Users className="w-3.5 h-3.5 text-amber-400" />
            <span>۴ جایگاه نشست</span>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors hidden md:block"
            title="تمام‌صفحه"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {mediaNotice && (
        <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-xs text-center font-semibold">
          {mediaNotice}
        </div>
      )}

      <main className="flex-1 p-2 sm:p-4 grid grid-cols-1 sm:grid-cols-2 grid-rows-4 sm:grid-rows-2 gap-2 sm:gap-4 overflow-hidden max-w-7xl w-full mx-auto">
        {participants.map((p) => (
          <div
            key={p.id}
            className={`relative rounded-2xl sm:rounded-3xl overflow-hidden bg-slate-900 border transition-all duration-300 flex items-center justify-center shadow-2xl ${
              p.isSupervisor ? "border-amber-500/40" : "border-slate-800"
            }`}
          >
            {p.isCurrentUser && hasCameraStream && !isVideoOff ? (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover object-top scale-x-[-1]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 p-4 text-center">
                <div
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-2xl sm:text-3xl font-black border-2 shadow-xl ${
                    p.isSupervisor
                      ? "bg-amber-500/15 border-amber-500/50 text-amber-300"
                      : "bg-slate-800 border-slate-700 text-slate-200"
                  }`}
                >
                  {p.initials}
                </div>
                <span className="text-xs text-slate-400 font-medium">
                  {p.isCurrentUser
                    ? isVideoOff
                      ? "دوربین شما خاموش است"
                      : "آماده اتصال تصویر"
                    : "در انتظار اتصال تصویر شرکت‌کننده"}
                </span>
              </div>
            )}

            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 z-10 pointer-events-none">
              <div className="flex items-center gap-2 min-w-0 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 shadow-xl">
                {p.isCurrentUser && isMicMuted ? (
                  <MicOff className="w-3.5 h-3.5 text-red-400 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                    {p.name}
                  </span>
                  {p.isCurrentUser && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 font-black">
                      شما
                    </span>
                  )}
                </div>
              </div>

              <div className={`text-[10px] sm:text-xs px-2 sm:px-2.5 py-1 rounded-xl border shadow-lg truncate shrink-0 ${p.roleBadgeColor}`}>
                {p.roleTitle}
              </div>
            </div>
          </div>
        ))}
      </main>

      <footer className="h-20 sm:h-22 px-4 sm:px-8 bg-slate-900/95 border-t border-slate-800/80 backdrop-blur-2xl flex items-center justify-center gap-3 sm:gap-6 shrink-0 z-20">
        <button
          type="button"
          onClick={() => setIsMicMuted((prev) => !prev)}
          className={`flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 sm:h-16 rounded-2xl sm:rounded-3xl border transition-all shadow-xl ${
            isMicMuted
              ? "bg-red-500/20 border-red-500/40 text-red-400 hover:bg-red-500/30"
              : "bg-slate-800/90 border-slate-700 text-white hover:bg-slate-700"
          }`}
          title={isMicMuted ? "وصل کردن میکروفون" : "قطع میکروفون"}
        >
          {isMicMuted ? <MicOff className="w-5 h-5 sm:w-6 sm:h-6" /> : <Mic className="w-5 h-5 sm:w-6 sm:h-6" />}
          <span className="text-[10px] font-bold">{isMicMuted ? "بی‌صدا" : "صدا وصل"}</span>
        </button>

        <button
          type="button"
          onClick={async () => {
            if (isVideoOff && !hasCameraStream) {
              setIsVideoOff(false);
              await requestLocalMedia(facingMode);
            } else {
              setIsVideoOff((prev) => !prev);
            }
          }}
          className={`flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 sm:h-16 rounded-2xl sm:rounded-3xl border transition-all shadow-xl ${
            isVideoOff
              ? "bg-red-500/20 border-red-500/40 text-red-400 hover:bg-red-500/30"
              : "bg-slate-800/90 border-slate-700 text-white hover:bg-slate-700"
          }`}
          title={isVideoOff ? "روشن کردن دوربین" : "خاموش کردن دوربین"}
        >
          {isVideoOff ? <VideoOff className="w-5 h-5 sm:w-6 sm:h-6" /> : <Video className="w-5 h-5 sm:w-6 sm:h-6" />}
          <span className="text-[10px] font-bold">{isVideoOff ? "ویدیو خاموش" : "ویدیو روشن"}</span>
        </button>

        <button
          type="button"
          onClick={handleSwitchCamera}
          className="flex flex-col items-center justify-center gap-1 w-14 sm:w-16 h-14 sm:h-16 rounded-2xl sm:rounded-3xl bg-slate-800/90 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 transition-all shadow-xl"
          title="تغییر دوربین جلو / عقب"
        >
          <SwitchCamera className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400" />
          <span className="text-[10px] font-bold">تغییر دوربین</span>
        </button>

        <button
          type="button"
          onClick={() => setShowExitConfirm(true)}
          className="flex flex-col items-center justify-center gap-1 px-5 sm:px-8 h-14 sm:h-16 rounded-2xl sm:rounded-3xl bg-red-600 hover:bg-red-500 text-white font-extrabold shadow-xl shadow-red-600/30 transition-all hover:scale-105"
          title="ترک جلسه نشست"
        >
          <PhoneOff className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="text-[11px] font-black">خروج از نشست</span>
        </button>
      </footer>

      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto mb-4">
              <PhoneOff className="w-7 h-7" />
            </div>
            <h3 className="text-base font-extrabold text-white mb-2">
              آیا قصد خروج از نشست را دارید؟
            </h3>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              با خروج از نشست ارتباط تصویری شما با مشاور، سرپرست آژانس و طرف مقابل قطع خواهد شد.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors"
              >
                ادامه نشست
              </button>
              <button
                type="button"
                onClick={() => {
                  stopMediaTracks();
                  router.push("/profile");
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs transition-colors"
              >
                تایید و خروج
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
