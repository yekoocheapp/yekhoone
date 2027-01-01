"use client";

import React, { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  Lock,
  LogIn,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  Video,
  X
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import { useModules } from "@/context/ModulesContext";
import ModuleGate from "@/components/modules/ModuleGate";
import NeshasstPreJoinLobby from "@/components/neshasst/NeshasstPreJoinLobby";
import NeshasstLiveRoom from "@/components/neshasst/NeshasstLiveRoom";
import NeshasstCreateModal from "@/components/neshasst/NeshasstCreateModal";
import {
  getPrivacyModeLabel,
  type NeshasstMediaPolicy,
  type NeshasstPrivacyMode,
  type NeshasstRoleSlot
} from "@/lib/neshasstTypes";

interface SessionSummary {
  id: string;
  propertyId: number;
  title: string;
  propertyAddress: string;
  status: string;
  roomMode: string;
  privacyMode: NeshasstPrivacyMode;
  scheduledDate: string;
  scheduledTime: string;
  hostAgentName: string;
  hostAgencyName: string;
  buyerName: string;
  sellerName: string;
  onlineCount?: number;
}

interface RoomDetailPayload {
  session: SessionSummary;
  myUserId: string;
  myFullName: string;
  myRoleSlot: NeshasstRoleSlot;
  myRoleLabel: string;
  isHost: boolean;
  mediaPolicy: NeshasstMediaPolicy;
  participants: Array<{ isOnline: boolean }>;
}

function NeshasstPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const querySessionId = searchParams.get("session");
  const queryCreate = searchParams.get("create");
  const queryPropertyId = searchParams.get("propertyId");
  const queryBuyerUserId = searchParams.get("buyerUserId");
  const { baseUser, currentRole, locationReady } = useUser();
  const { confirm, alert: showAlert } = useDialog();
  const { isModuleEnabled, canWriteModule } = useModules();
  const neshasstReadable = isModuleEnabled("neshasst");
  const neshasstWritable = canWriteModule("neshasst");

  const canCreate =
    neshasstWritable &&
    (currentRole === "seller" ||
      currentRole === "developer" ||
      currentRole === "agent" ||
      currentRole === "agency" ||
      currentRole === "admin");

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(querySessionId);
  const [roomDetail, setRoomDetail] = useState<RoomDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [joinedOpts, setJoinedOpts] = useState<{
    isMicOn: boolean;
    isCamOn: boolean;
    selectedCameraId?: string;
    selectedMicId?: string;
  } | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const toggleSelect = (id: string) => {
    setSelectionMode(true);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allSelected =
    sessions.length > 0 && sessions.every((s) => selectedIds.includes(s.id));

  const runDeleteSessions = async (payload: { id?: string; ids?: string[]; all?: boolean }) => {
    setDeleting(true);
    try {
      const res = await fetch("/api/neshasst", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        await showAlert({
          title: "خطا در حذف نشست",
          message: data?.error || "حذف نشست انجام نشد.",
          tone: "danger",
        });
        return;
      }
      if (payload.all || payload.ids) {
        exitSelection();
      } else if (payload.id) {
        setSelectedIds((prev) => prev.filter((x) => x !== payload.id));
      }
      await loadSessions();
    } catch {
      await showAlert({
        title: "خطای ارتباط",
        message: "خطا در ارتباط با سرور هنگام حذف نشست.",
        tone: "danger",
      });
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteSingle = async (s: SessionSummary) => {
    const ok = await confirm({
      title: "حذف از تاریخچه نشست‌ها",
      message: `آیا از حذف «${s.title}» از تاریخچه نشست‌ها مطمئن هستید؟`,
      confirmLabel: "بله، حذف شود",
      tone: "danger",
    });
    if (!ok) return;
    void runDeleteSessions({ id: s.id });
  };

  const confirmDeleteSelected = async () => {
    if (selectedIds.length === 0 || deleting) return;
    const ok = await confirm({
      title: "حذف نشست‌های انتخاب‌شده",
      message: `آیا از حذف ${selectedIds.length.toLocaleString("fa-IR")} نشست انتخاب‌شده مطمئن هستید؟`,
      confirmLabel: "بله، حذف شود",
      tone: "danger",
    });
    if (!ok) return;
    void runDeleteSessions({ ids: selectedIds });
  };

  const confirmDeleteAll = async () => {
    if (sessions.length === 0 || deleting) return;
    const ok = await confirm({
      title: "پاک کردن تاریخچه نشست‌ها",
      message: `آیا از پاک کردن همه ${sessions.length.toLocaleString("fa-IR")} نشست از تاریخچه مطمئن هستید؟`,
      confirmLabel: "پاک کردن همه",
      tone: "danger",
    });
    if (!ok) return;
    void runDeleteSessions({ all: true });
  };

  const loadSessions = useCallback(async () => {
    if (!baseUser || !neshasstReadable) return;
    setLoadingList(true);
    try {
      const res = await fetch("/api/neshasst", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } finally {
      setLoadingList(false);
    }
  }, [baseUser, neshasstReadable]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSessions();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSessions]);

  useEffect(() => {
    if (!querySessionId) return;
    const t = setTimeout(() => setSelectedSessionId(querySessionId), 0);
    return () => clearTimeout(t);
  }, [querySessionId]);

  useEffect(() => {
    if (!canCreate || queryCreate !== "1" || selectedSessionId) return;
    const t = setTimeout(() => setCreateOpen(true), 0);
    return () => clearTimeout(t);
  }, [canCreate, queryCreate, selectedSessionId]);

  useEffect(() => {
    if (!baseUser || !selectedSessionId || !neshasstReadable) {
      const t = setTimeout(() => setRoomDetail(null), 0);
      return () => clearTimeout(t);
    }
    let cancelled = false;
    const startTimer = setTimeout(() => {
      if (!cancelled) {
        setLoadingDetail(true);
        setDetailError(null);
      }
    }, 0);
    fetch(`/api/neshasst/${selectedSessionId}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data?.session) {
          setDetailError(data?.error || "امکان ورود به این اتاق نشست وجود ندارد.");
          setRoomDetail(null);
          return;
        }
        setRoomDetail(data as RoomDetailPayload);
      })
      .catch(() => {
        if (!cancelled) setDetailError("خطا در ارتباط با سرور نشست.");
      })
      .finally(() => {
        clearTimeout(startTimer);
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(startTimer);
    };
  }, [baseUser, selectedSessionId, neshasstReadable]);

  if (!locationReady) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
      </div>
    );
  }

  // Auth Gate
  if (!baseUser || currentRole === "guest") {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4" dir="rtl">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-7 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-white">ورود به اتاق نشست آنلاین قرارداد</h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              اتاق نشست آنلاین تنها برای طرفین احراز هویت‌شده معامله (متقاضی، مالک، مشاور و مدیر املاک) در دسترس است.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href={`/auth?next=${encodeURIComponent(
                querySessionId ? `/neshasst?session=${querySessionId}` : "/neshasst"
              )}`}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>ورود به حساب کاربری</span>
            </Link>
            <Link
              href="/"
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // LIVE ROOM STATE
  if (roomDetail && joinedOpts) {
    return (
      <NeshasstLiveRoom
        sessionId={roomDetail.session.id}
        sessionTitle={roomDetail.session.title}
        propertyAddress={roomDetail.session.propertyAddress}
        roomMode={roomDetail.session.roomMode}
        initialPrivacyMode={roomDetail.session.privacyMode}
        initialMediaPolicy={roomDetail.mediaPolicy}
        myUserId={roomDetail.myUserId}
        myFullName={roomDetail.myFullName}
        myRoleLabel={roomDetail.myRoleLabel}
        initialMicOn={joinedOpts.isMicOn}
        initialCamOn={joinedOpts.isCamOn}
        selectedCameraId={joinedOpts.selectedCameraId}
        selectedMicId={joinedOpts.selectedMicId}
        onExit={() => {
          setJoinedOpts(null);
          void loadSessions();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col" dir="rtl">
      <header className="h-16 px-4 sm:px-8 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/profile"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </Link>
          <div>
            <h1 className="text-sm sm:text-base font-black text-white">اتاق نشست آنلاین یه‌خونه</h1>
            <p className="text-[11px] text-slate-400">
              مذاکره زنده WebRTC، کنترل محرمانگی طرفین و صورت‌جلسه دیجیتال
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>تنظیم نشست جدید</span>
            </button>
          )}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl">
            <ShieldCheck className="w-4 h-4" />
            <span>رمزنگاری P2P</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center py-6">
        {/* PRE-JOIN LOBBY */}
        {selectedSessionId ? (
          loadingDetail ? (
            <div className="py-20 text-center space-y-3 text-slate-400 text-xs">
              <RefreshCw className="w-7 h-7 animate-spin text-amber-400 mx-auto" />
              <span>در حال آماده‌سازی لابی نشست...</span>
            </div>
          ) : detailError || !roomDetail ? (
            <div className="max-w-md mx-auto p-8 rounded-3xl bg-slate-900 border border-rose-500/30 text-center space-y-4">
              <p className="text-sm font-black text-rose-300">{detailError || "جلسه یافت نشد."}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedSessionId(null);
                  router.replace("/neshasst");
                }}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
              >
                بازگشت به لیست جلسات
              </button>
            </div>
          ) : (
            <NeshasstPreJoinLobby
              title={roomDetail.session.title}
              propertyAddress={roomDetail.session.propertyAddress}
              roomMode={roomDetail.session.roomMode}
              privacyMode={roomDetail.session.privacyMode}
              myRoleSlot={roomDetail.myRoleSlot}
              myRoleLabel={roomDetail.myRoleLabel}
              mediaPolicy={roomDetail.mediaPolicy}
              onlineCount={roomDetail.participants.filter((p) => p.isOnline).length}
              onBack={() => {
                setSelectedSessionId(null);
                router.replace("/neshasst");
              }}
              onJoin={async (opts) => {
                await fetch(`/api/neshasst/${roomDetail.session.id}/join`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ isMicOn: opts.isMicOn, isCamOn: opts.isCamOn })
                }).catch(() => {});
                setJoinedOpts(opts);
              }}
            />
          )
        ) : (
          /* SESSIONS LIST */
          <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 space-y-5">
            {!canCreate && (
              <div className="p-4 rounded-2xl bg-sky-950/30 border border-sky-500/25 text-xs text-sky-200 leading-relaxed">
                به‌عنوان متقاضی، امکان ایجاد نشست جدید ندارید؛ هر زمان مالک، مشاور یا دپارتمان املاک برای شما اتاق نشست تنظیم کند، در همین لیست و زنگوله اعلان‌ها نمایش داده می‌شود.
              </div>
            )}

            {sessions.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-1 text-xs">
                {selectionMode ? (
                  <>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={exitSelection}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        title="لغو انتخاب"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-bold text-slate-200">
                        {selectedIds.length.toLocaleString("fa-IR")} انتخاب شده
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds(allSelected ? [] : sessions.map((s) => s.id))
                        }
                        className="text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer px-1.5"
                      >
                        {allSelected ? "لغو همه" : "همه"}
                      </button>
                      <button
                        type="button"
                        disabled={deleting || selectedIds.length === 0}
                        onClick={confirmDeleteSelected}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-[11px] text-white font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>حذف ({selectedIds.length.toLocaleString("fa-IR")})</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-slate-500 font-bold text-[11px]">
                      تاریخچه نشست‌ها ({sessions.length.toLocaleString("fa-IR")})
                    </span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSelectionMode(true)}
                        className="text-slate-400 hover:text-slate-200 font-bold cursor-pointer transition-colors"
                      >
                        انتخاب
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={confirmDeleteAll}
                        className="text-rose-400/80 hover:text-rose-300 font-bold cursor-pointer transition-colors disabled:opacity-40"
                      >
                        پاک کردن همه
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {loadingList ? (
              <div className="py-16 text-center text-xs text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin text-amber-400 mx-auto mb-2" />
                در حال دریافت جلسات نشست...
              </div>
            ) : sessions.length === 0 ? (
              <div className="p-10 rounded-3xl bg-slate-900/70 border border-dashed border-slate-800 text-center space-y-4">
                <Calendar className="w-10 h-10 text-amber-400/70 mx-auto" />
                <div className="space-y-1">
                  <h2 className="text-base font-black text-white">هنوز جلسه نشستی ثبت نشده است</h2>
                  <p className="text-xs text-slate-400">
                    {canCreate
                      ? "با دکمه «تنظیم نشست جدید» می‌توانید همین حالا یک اتاق نشست واقعی بسازید."
                      : "منتظر دعوت مالک یا مشاور از طریق چت یا صفحه آگهی باشید."}
                  </p>
                </div>
                {canCreate && (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>تنظیم اولین اتاق نشست</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sessions.map((s) => {
                  const isSelected = selectedIds.includes(s.id);
                  return (
                  <div
                    key={s.id}
                    onClick={() => {
                      if (selectionMode) toggleSelect(s.id);
                    }}
                    className={`p-5 rounded-3xl bg-slate-900/80 border transition-all space-y-3 text-xs ${
                      selectionMode ? "cursor-pointer" : ""
                    } ${
                      isSelected
                        ? "border-amber-400 bg-amber-500/10"
                        : "border-slate-800 hover:border-amber-500/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {selectionMode && (
                          <span className="shrink-0">
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-amber-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500" />
                            )}
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                          {s.roomMode === "direct_2p" ? "۲ نفره مستقیم" : "نشست املاک"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.status === "live"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : s.status === "concluded"
                              ? "bg-slate-800 text-slate-400"
                              : "bg-sky-500/15 text-sky-300"
                          }`}
                        >
                          {s.status === "live"
                            ? "در حال برگزاری"
                            : s.status === "concluded"
                            ? "پایان‌یافته"
                            : s.status === "cancelled"
                            ? "لغوشده"
                            : "زمان‌بندی‌شده"}
                        </span>
                        {!selectionMode && (
                          <button
                            type="button"
                            disabled={deleting}
                            title="حذف از تاریخچه نشست‌ها"
                            onClick={(e) => {
                              e.stopPropagation();
                              confirmDeleteSingle(s);
                            }}
                            className="p-1 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-black text-white line-clamp-1">{s.title}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        {s.propertyAddress}
                      </p>
                    </div>

                    <div className="text-[11px] text-slate-300 space-y-1 bg-slate-950/70 p-3 rounded-2xl border border-slate-800/80">
                      <div>
                        <span className="text-slate-500">زمان:</span> {s.scheduledDate} —{" "}
                        {s.scheduledTime}
                      </div>
                      <div>
                        <span className="text-slate-500">محرمانگی:</span>{" "}
                        {getPrivacyModeLabel(s.privacyMode)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-sky-400" />
                        <span>
                          {(s.onlineCount || 0).toLocaleString("fa-IR")} نفر آنلاین در اتاق
                        </span>
                      </div>
                    </div>

                    {!selectionMode &&
                      neshasstWritable &&
                      s.status !== "cancelled" &&
                      s.status !== "concluded" && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSessionId(s.id);
                          router.replace(`/neshasst?session=${s.id}`);
                        }}
                        className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                        <span>ورود به لابی و اتاق نشست</span>
                      </button>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {canCreate && (
        <NeshasstCreateModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          defaultPropertyId={
            queryPropertyId && Number.isFinite(Number(queryPropertyId))
              ? Number(queryPropertyId)
              : null
          }
          defaultBuyerId={queryBuyerUserId || null}
          onCreated={() => void loadSessions()}
        />
      )}
    </div>
  );
}

export default function NeshasstCallPage() {
  return (
    <ModuleGate moduleId="neshasst">
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
          </div>
        }
      >
        <NeshasstPageInner />
      </Suspense>
    </ModuleGate>
  );
}
