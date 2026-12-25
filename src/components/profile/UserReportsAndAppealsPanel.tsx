"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  Flag,
  LifeBuoy,
  Upload,
  Trash2,
  Send,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

interface UserTicket {
  id: string;
  category: string;
  targetType?: string | null;
  targetId?: string | null;
  subject: string;
  description: string;
  attachmentFiles: string[];
  status: string;
  adminReply?: string | null;
  handledAt?: string | null;
  createdAt: string;
}

interface UserReport {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  description?: string | null;
  attachmentFiles: string[];
  status: string;
  createdAt: string;
  resolvedAt?: string | null;
}

const TICKET_CATS = [
  { value: "appeal_property", label: "اعتراض به رد یا تعلیق آگهی" },
  { value: "appeal_account", label: "اعتراض به محدودیت حساب" },
  { value: "payment_issue", label: "مشکل پرداخت یا فاکتور" },
  { value: "bug", label: "گزارش خطای فنی سایت/اپ" },
  { value: "general_complaint", label: "شکایت یا پیشنهاد عمومی" },
];

const TICKET_STATUS_META: Record<string, { label: string; cls: string }> = {
  open: { label: "ثبت‌شده", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  in_review: { label: "در حال بررسی", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  answered: { label: "پاسخ‌داده‌شده", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  approved_restored: { label: "تأیید و بازگردانی شد", cls: "bg-emerald-500/20 text-emerald-200 border-emerald-500/40" },
  rejected: { label: "رد شد", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  closed: { label: "بسته‌شده", cls: "bg-slate-800 text-slate-300 border-slate-700" },
};

const REPORT_STATUS_META: Record<string, { label: string; cls: string }> = {
  pending: { label: "در صف بررسی", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  reviewing: { label: "در حال بررسی", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  resolved: { label: "بررسی و اقدام شد", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  dismissed: { label: "بررسی شد (عدم احراز تخلف)", cls: "bg-slate-800 text-slate-300 border-slate-700" },
};

const TARGET_LABEL: Record<string, string> = {
  property: "آگهی ملک",
  chat_message: "پیام گفتگو",
  user: "حساب کاربری",
  agency: "دپارتمان املاک",
};

export default function UserReportsAndAppealsPanel({
  defaultCategory = "general_complaint",
  defaultTargetId = "",
}: {
  defaultCategory?: string;
  defaultTargetId?: string;
}) {
  const [tickets, setTickets] = useState<UserTicket[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"tickets" | "reports">("tickets");

  const [category, setCategory] = useState(defaultCategory);
  const [targetId, setTargetId] = useState(defaultTargetId);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<Array<{ fileName: string; previewUrl: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tRes, rRes] = await Promise.all([
        fetch("/api/tickets", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
      ]);
      const tData = await tRes.json().catch(() => ({}));
      const rData = await rRes.json().catch(() => ({}));
      if (tRes.ok && Array.isArray(tData.tickets)) setTickets(tData.tickets);
      if (rRes.ok && Array.isArray(rData.reports)) setReports(rData.reports);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const handleUpload = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const picked = Array.from(list).slice(0, 3 - files.length);
    if (picked.length === 0) return;

    const fd = new FormData();
    picked.forEach((f) => fd.append("files", f));
    setUploading(true);
    setToast(null);
    try {
      const res = await fetch("/api/reports/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setToast({ kind: "err", text: data?.error || "خطا در آپلود مدرک." });
        return;
      }
      const added = (data.files as Array<{ fileName: string }>).map((x, idx) => ({
        fileName: x.fileName,
        previewUrl: URL.createObjectURL(picked[idx]),
      }));
      setFiles((prev) => [...prev, ...added].slice(0, 3));
    } catch {
      setToast({ kind: "err", text: "خطا در آپلود تصویر." });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          targetId: targetId.trim() || undefined,
          subject: subject.trim(),
          description: description.trim(),
          attachmentFiles: files.map((f) => f.fileName),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ kind: "err", text: data?.error || "ثبت درخواست انجام نشد." });
        return;
      }
      files.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      setFiles([]);
      setSubject("");
      setDescription("");
      setTargetId("");
      setToast({ kind: "ok", text: data?.message || "درخواست شما ثبت شد." });
      void loadAll();
    } catch {
      setToast({ kind: "err", text: "خطا در ارتباط با سرور." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-5">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 border border-sky-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-500/35 text-sky-400 flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-white">
              پشتیبانی، اعتراضات و گزارش‌های من
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              ثبت اعتراض به تعلیق آگهی، شکایت عمومی و پیگیری وضعیت گزارش‌های تخلف ارسالی
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${loading ? "animate-spin" : ""}`} />
          <span>به‌روزرسانی</span>
        </button>
      </div>

      {/* New Appeal / Ticket Form */}
      <form
        onSubmit={handleSubmitTicket}
        className="p-5 rounded-3xl bg-slate-900/75 border border-slate-800 space-y-4 text-xs"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          <h4 className="font-black text-white text-sm">ثبت اعتراض یا درخواست پشتیبانی جدید</h4>
        </div>

        {toast && (
          <div
            className={`p-3 rounded-2xl border flex items-center gap-2 ${
              toast.kind === "ok"
                ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/35 text-rose-300"
            }`}
          >
            {toast.kind === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="font-bold text-slate-300 block">دسته‌بندی درخواست</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white focus:border-sky-500/60 focus:outline-none"
            >
              {TICKET_CATS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          {category === "appeal_property" && (
            <div className="space-y-1">
              <label className="font-bold text-slate-300 block">شناسه عددی آگهی (اختیاری)</label>
              <input
                type="text"
                dir="ltr"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="مثلاً: 14"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white focus:border-sky-500/60 focus:outline-none"
              />
            </div>
          )}
        </div>

        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="عنوان درخواست (مثلاً: درخواست بازبینی آگهی تعلیق‌شده)"
          className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white focus:border-sky-500/60 focus:outline-none"
        />

        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="توضیحات کامل درخواست یا اعتراض خود را بنویسید..."
          className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white focus:border-sky-500/60 focus:outline-none leading-6 resize-none"
        />

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => void handleUpload(e.target.files)}
        />

        {files.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {files.map((f) => (
              <div
                key={f.fileName}
                className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-700"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.previewUrl} alt="پیوست" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setFiles((prev) => {
                      const hit = prev.find((x) => x.fileName === f.fileName);
                      if (hit) URL.revokeObjectURL(hit.previewUrl);
                      return prev.filter((x) => x.fileName !== f.fileName);
                    })
                  }
                  className="absolute top-1 left-1 p-1 rounded-lg bg-slate-950/85 text-white cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={uploading || files.length >= 3}
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? "در حال آپلود..." : "پیوست تصویر مدرک (تا ۳ فایل)"}</span>
          </button>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? "در حال ثبت..." : "ارسال درخواست"}</span>
          </button>
        </div>
      </form>

      {/* Sub-Tabs: My Tickets vs My Reports */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("tickets")}
          className={`px-4 py-2 rounded-2xl text-xs font-bold border cursor-pointer transition-all ${
            tab === "tickets"
              ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
              : "bg-slate-900 border-slate-800 text-slate-400"
          }`}
        >
          اعتراضات و تیکت‌های من ({tickets.length.toLocaleString("fa-IR")})
        </button>
        <button
          type="button"
          onClick={() => setTab("reports")}
          className={`px-4 py-2 rounded-2xl text-xs font-bold border cursor-pointer transition-all flex items-center gap-1.5 ${
            tab === "reports"
              ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
              : "bg-slate-900 border-slate-800 text-slate-400"
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>گزارش‌های تخلف من ({reports.length.toLocaleString("fa-IR")})</span>
        </button>
      </div>

      {/* Lists */}
      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">در حال بارگذاری...</div>
      ) : tab === "tickets" ? (
        tickets.length === 0 ? (
          <div className="py-10 text-center rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-500">
            هنوز اعتراض یا تیکتی ثبت نکرده‌اید.
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => {
              const st = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
              return (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="font-black text-white">{t.subject}</h5>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed whitespace-pre-wrap">{t.description}</p>
                  {t.adminReply && (
                    <div className="p-3 rounded-xl bg-sky-950/35 border border-sky-500/25 text-sky-100 space-y-1">
                      <span className="text-[10px] font-black text-sky-300 block">
                        پاسخ رسمی پشتیبانی یه‌خونه:
                      </span>
                      <p className="leading-relaxed whitespace-pre-wrap">{t.adminReply}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(t.createdAt).toLocaleString("fa-IR")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : reports.length === 0 ? (
        <div className="py-10 text-center rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-500">
          هنوز گزارش تخلفی ارسال نکرده‌اید.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => {
            const st = REPORT_STATUS_META[r.status] || REPORT_STATUS_META.pending;
            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold">
                      {TARGET_LABEL[r.targetType] || r.targetType}
                    </span>
                    <span className="font-bold text-white">شناسه: {r.targetId}</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                    {st.label}
                  </span>
                </div>
                {r.description && <p className="text-slate-300 leading-relaxed">{r.description}</p>}
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(r.createdAt).toLocaleString("fa-IR")}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
