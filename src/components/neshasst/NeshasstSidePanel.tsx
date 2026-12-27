"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  MessageSquare,
  Paperclip,
  Printer,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  X
} from "lucide-react";
import type {
  NeshasstApprovalRecord,
  NeshasstMinutes
} from "@/lib/neshasstTypes";
import type { RoomMessage, RoomParticipant } from "@/hooks/useNeshasstRoom";

interface NeshasstSidePanelProps {
  sessionId: string;
  sessionTitle: string;
  propertyAddress: string;
  activeTab: "chat" | "minutes";
  onChangeTab: (tab: "chat" | "minutes") => void;
  onClose: () => void;
  myUserId: string;
  messages: RoomMessage[];
  participants: RoomParticipant[];
  minutes: NeshasstMinutes | null;
  approvals: Array<NeshasstApprovalRecord & { roleLabel?: string }>;
}

export default function NeshasstSidePanel({
  sessionId,
  sessionTitle,
  propertyAddress,
  activeTab,
  onChangeTab,
  onClose,
  myUserId,
  messages,
  participants,
  minutes,
  approvals
}: NeshasstSidePanelProps) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [chatErr, setChatErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Minutes local editing state
  const [formMinutes, setFormMinutes] = useState<NeshasstMinutes>(
    minutes || {
      version: 1,
      agreedPriceTomans: "",
      depositTomans: "",
      rentTomans: "",
      paymentSchedule: "",
      handoverDate: "",
      deedTransferDate: "",
      specialConditions: "",
      updatedBy: "",
      updatedAt: ""
    }
  );
  const [isDirty, setIsDirty] = useState(false);
  const [savingMinutes, setSavingMinutes] = useState(false);
  const [approving, setApproving] = useState(false);
  const [minutesNotice, setMinutesNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!minutes || isDirty) return;
    const t = setTimeout(() => setFormMinutes(minutes), 0);
    return () => clearTimeout(t);
  }, [minutes, isDirty]);

  useEffect(() => {
    if (activeTab === "chat") {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, activeTab]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setChatErr(null);
    setSending(true);
    try {
      const res = await fetch(`/api/neshasst/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text })
      });
      const data = await res.json();
      if (!res.ok) {
        setChatErr(data?.error || "خطا در ارسال پیام.");
        return;
      }
      setDraft("");
    } catch {
      setChatErr("خطا در ارتباط با سرور.");
    } finally {
      setSending(false);
    }
  };

  const handleUploadDoc = async (file: File | undefined) => {
    if (!file) return;
    setChatErr(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/neshasst/${sessionId}/upload`, {
        method: "POST",
        body: fd
      });
      const data = await res.json();
      if (!res.ok) {
        setChatErr(data?.error || "خطا در آپلود مدرک.");
      }
    } catch {
      setChatErr("خطا در آپلود مدرک.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSaveMinutes = async () => {
    setSavingMinutes(true);
    setMinutesNotice(null);
    try {
      const res = await fetch(`/api/neshasst/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_minutes",
          minutes: formMinutes
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setMinutesNotice(data?.error || "خطا در ذخیره صورت‌جلسه.");
        return;
      }
      setIsDirty(false);
      if (data.minutes) setFormMinutes(data.minutes);
      setMinutesNotice("صورت‌جلسه ذخیره شد؛ تأییدهای نسخه قبل نیازمند تأیید مجدد هستند.");
    } catch {
      setMinutesNotice("خطا در ارتباط با سرور.");
    } finally {
      setSavingMinutes(false);
    }
  };

  const handleApproveMinutes = async () => {
    setApproving(true);
    setMinutesNotice(null);
    try {
      const res = await fetch(`/api/neshasst/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_minutes" })
      });
      const data = await res.json();
      if (!res.ok) {
        setMinutesNotice(data?.error || "ثبت تأیید انجام نشد.");
        return;
      }
      setMinutesNotice("تأیید دیجیتال شما برای نسخه فعلی ثبت شد.");
    } catch {
      setMinutesNotice("خطا در ارتباط با سرور.");
    } finally {
      setApproving(false);
    }
  };

  const handlePrintMinutes = () => {
    const win = window.open("", "_blank", "width=840,height=900");
    if (!win) return;
    const currentVer = minutes?.version ?? formMinutes.version;
    const rowsHtml = approvals
      .map((a) => {
        const isCurrent = a.approvedVersion === currentVer;
        return `<tr>
          <td>${a.fullName}</td>
          <td>${a.roleLabel || a.roleSlot}</td>
          <td>نسخه ${a.approvedVersion} (${isCurrent ? "معتبر" : "قدیمی"})</td>
          <td>${new Date(a.approvedAt).toLocaleString("fa-IR")}</td>
        </tr>`;
      })
      .join("");
    const attendeesHtml = participants
      .map((p) => `<li>${p.fullName} — ${p.roleLabel}</li>`)
      .join("");

    win.document.write(`<!doctype html>
      <html lang="fa" dir="rtl"><head><meta charset="utf-8" />
      <title>صورت‌جلسه ${sessionTitle}</title>
      <style>
        body{font-family:Tahoma,Arial,sans-serif;padding:28px;color:#0f172a;line-height:1.8}
        h1{font-size:18px;border-bottom:2px solid #0284c7;padding-bottom:8px}
        .box{border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin:12px 0;background:#f8fafc}
        table{width:100%;border-collapse:collapse;margin-top:10px}
        th,td{border:1px solid #cbd5e1;padding:8px;font-size:12px;text-align:right}
        th{background:#e2e8f0}
      </style></head><body>
      <h1>صورت‌جلسه توافقات اتاق نشست آنلاین یه‌خونه</h1>
      <div class="box">
        <div><strong>عنوان:</strong> ${sessionTitle}</div>
        <div><strong>نشانی ملک:</strong> ${propertyAddress}</div>
        <div><strong>نسخه صورت‌جلسه:</strong> ${currentVer}</div>
        <div><strong>تاریخ چاپ:</strong> ${new Date().toLocaleString("fa-IR")}</div>
      </div>
      <div class="box">
        <div><strong>قیمت توافقی (تومان):</strong> ${formMinutes.agreedPriceTomans || "—"}</div>
        <div><strong>ودیعه (تومان):</strong> ${formMinutes.depositTomans || "—"}</div>
        <div><strong>اجاره ماهانه (تومان):</strong> ${formMinutes.rentTomans || "—"}</div>
        <div><strong>تاریخ تحویل:</strong> ${formMinutes.handoverDate || "—"}</div>
        <div><strong>تاریخ تنظیم سند:</strong> ${formMinutes.deedTransferDate || "—"}</div>
        <div><strong>نحوه پرداخت و چک‌ها:</strong> ${formMinutes.paymentSchedule || "—"}</div>
        <div><strong>شروط ویژه:</strong> ${formMinutes.specialConditions || "—"}</div>
      </div>
      <h3>حاضرین ثبت‌شده</h3><ul>${attendeesHtml}</ul>
      <h3>مهر تأیید دیجیتال طرفین</h3>
      <table><thead><tr><th>نام</th><th>نقش</th><th>وضعیت نسخه</th><th>زمان تأیید</th></tr></thead>
      <tbody>${rowsHtml || "<tr><td colspan='4'>هنوز تأییدی ثبت نشده است.</td></tr>"}</tbody></table>
      <script>window.print();</script>
      </body></html>`);
    win.document.close();
  };

  const currentVersion = minutes?.version ?? 1;
  const myApproval = approvals.find((a) => a.userId === myUserId);
  const myApprovedCurrent = myApproval?.approvedVersion === currentVersion;

  return (
    <aside
      dir="rtl"
      className="w-full sm:w-[360px] lg:w-[390px] h-full bg-slate-950/95 border-r border-slate-800 flex flex-col shrink-0 z-20"
    >
      {/* Tabs Header */}
      <div className="px-3 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-1">
          <button
            type="button"
            onClick={() => onChangeTab("chat")}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "chat"
                ? "bg-sky-500/20 border border-sky-500/40 text-sky-300"
                : "text-slate-400 hover:text-white border border-transparent"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>چت و مدارک</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab("minutes")}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "minutes"
                ? "bg-amber-500/20 border border-amber-500/40 text-amber-300"
                : "text-slate-400 hover:text-white border border-transparent"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>صورت‌جلسه</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* TAB 1: CHAT & PRIVATE DOCUMENTS */}
      {activeTab === "chat" ? (
        <>
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs">
            {messages.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                پیام‌ها و مدارک خصوصی ردوبدل‌شده در این اتاق اینجا نمایش داده می‌شوند.
              </div>
            ) : (
              messages.map((m) => {
                if (m.messageType === "system") {
                  return (
                    <div
                      key={m.id}
                      className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[10px] text-sky-300 text-center"
                    >
                      {m.body}
                    </div>
                  );
                }
                const mine = m.senderId === myUserId;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[88%] p-3 rounded-2xl border space-y-1 ${
                        mine
                          ? "bg-sky-950/70 border-sky-500/35 text-slate-50 rounded-tl-sm"
                          : "bg-slate-900 border-slate-700/80 text-slate-100 rounded-tr-sm"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-sky-300/90 font-bold">
                        <span>{m.senderName}</span>
                        <span className="text-slate-400 font-normal">{m.roleLabel}</span>
                      </div>
                      {m.messageType === "image" && m.attachmentUrl && (
                        <a
                          href={m.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-xl overflow-hidden border border-white/10"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.attachmentUrl}
                            alt={m.attachmentName || "مدرک"}
                            className="max-h-44 w-auto object-cover"
                          />
                        </a>
                      )}
                      {m.messageType === "document" && m.attachmentUrl && (
                        <a
                          href={m.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 p-2 rounded-xl bg-slate-950/80 border border-slate-700 text-amber-300 font-bold hover:border-amber-500/50"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          <span className="truncate">{m.attachmentName || "دریافت PDF"}</span>
                        </a>
                      )}
                      <p className="leading-relaxed whitespace-pre-wrap">{m.body}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <div className="p-3 border-t border-slate-800 bg-slate-900/90 space-y-2 shrink-0">
            {chatErr && (
              <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-1.5">
                {chatErr}
              </p>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => void handleUploadDoc(e.target.files?.[0])}
            />
            <form onSubmit={handleSendText} className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                title="ارسال مدرک یا تصویر خصوصی (JPG/PNG/WebP/PDF)"
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 cursor-pointer shrink-0"
              >
                {uploading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                ) : (
                  <Paperclip className="w-4 h-4" />
                )}
              </button>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="پیام داخل اتاق..."
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-sky-500/60 focus:outline-none text-xs text-white"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="p-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </>
      ) : (
        /* TAB 2: LIVE COLLABORATIVE CONTRACT MINUTES */
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold text-[10px]">
              نسخه {currentVersion.toLocaleString("fa-IR")}
            </span>
            <button
              type="button"
              onClick={handlePrintMinutes}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-sky-400" />
              <span>چاپ / PDF</span>
            </button>
          </div>

          {minutesNotice && (
            <div className="p-2.5 rounded-xl bg-sky-950/40 border border-sky-500/30 text-sky-200 text-[11px]">
              {minutesNotice}
            </div>
          )}

          <div className="space-y-2.5">
            <input
              type="text"
              value={formMinutes.agreedPriceTomans}
              onChange={(e) => {
                setIsDirty(true);
                setFormMinutes((p) => ({ ...p, agreedPriceTomans: e.target.value }));
              }}
              placeholder="مبلغ کل توافقی (تومان)..."
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={formMinutes.depositTomans}
                onChange={(e) => {
                  setIsDirty(true);
                  setFormMinutes((p) => ({ ...p, depositTomans: e.target.value }));
                }}
                placeholder="ودیعه (تومان)"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
              />
              <input
                type="text"
                value={formMinutes.rentTomans}
                onChange={(e) => {
                  setIsDirty(true);
                  setFormMinutes((p) => ({ ...p, rentTomans: e.target.value }));
                }}
                placeholder="اجاره ماهانه"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={formMinutes.handoverDate}
                onChange={(e) => {
                  setIsDirty(true);
                  setFormMinutes((p) => ({ ...p, handoverDate: e.target.value }));
                }}
                placeholder="تاریخ تحویل"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
              />
              <input
                type="text"
                value={formMinutes.deedTransferDate}
                onChange={(e) => {
                  setIsDirty(true);
                  setFormMinutes((p) => ({ ...p, deedTransferDate: e.target.value }));
                }}
                placeholder="تاریخ تنظیم سند"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
              />
            </div>
            <textarea
              rows={2}
              value={formMinutes.paymentSchedule}
              onChange={(e) => {
                setIsDirty(true);
                setFormMinutes((p) => ({ ...p, paymentSchedule: e.target.value }));
              }}
              placeholder="نحوه پرداخت، چک‌ها و زمان‌بندی تسویه..."
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white resize-none"
            />
            <textarea
              rows={3}
              value={formMinutes.specialConditions}
              onChange={(e) => {
                setIsDirty(true);
                setFormMinutes((p) => ({ ...p, specialConditions: e.target.value }));
              }}
              placeholder="شروط ویژه، تعهدات طرفین، پارکینگ/انباری..."
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={savingMinutes}
              onClick={() => void handleSaveMinutes()}
              className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingMinutes ? "ذخیره..." : "ذخیره نسخه جدید"}</span>
            </button>
            <button
              type="button"
              disabled={approving || myApprovedCurrent || isDirty}
              onClick={() => void handleApproveMinutes()}
              className={`py-2.5 px-3 rounded-xl font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                myApprovedCurrent
                  ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{myApprovedCurrent ? "تأیید شده" : "تأیید نسخه فعلی"}</span>
            </button>
          </div>

          {/* Per-Party Digital Approvals */}
          <div className="p-3 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 font-black text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>وضعیت تأیید دیجیتال طرفین</span>
            </div>
            {approvals.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                هنوز هیچ طرفی این نسخه از صورت‌جلسه را تأیید نکرده است.
              </p>
            ) : (
              <div className="space-y-1.5">
                {approvals.map((a) => {
                  const fresh = a.approvedVersion === currentVersion;
                  return (
                    <div
                      key={a.userId}
                      className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <span className="font-bold text-white truncate">
                        {a.fullName}{" "}
                        <span className="text-slate-400 font-normal">({a.roleLabel})</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          fresh
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {fresh ? "تأیید معتبر" : `قدیمی (نسخه ${a.approvedVersion})`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
