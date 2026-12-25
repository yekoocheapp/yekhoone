"use client";

import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Flag,
  X,
  Upload,
  Trash2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Lock,
} from "lucide-react";
import { useUser } from "@/context/UserContext";

export type ReportTargetType = "property" | "chat_message" | "user" | "agency";

interface ReportViolationModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string | number;
  targetTitle?: string;
  targetPreviewText?: string;
  mode?: "full" | "preview";
}

const PREVIEW_CARD_REASONS: Array<{ value: string; label: string; hint: string }> = [
  {
    value: "inappropriate",
    label: "تصویر کاور نامناسب / غیرمجاز",
    hint: "عکس غیراخلاقی، توهین‌آمیز یا غیرمرتبط با ملک",
  },
  {
    value: "misleading_cover",
    label: "تصویر گمراه‌کننده یا جعلی",
    hint: "رندر/عکس غیرواقعی یا نامرتبط با مشخصات کارت",
  },
  {
    value: "clickbait_title",
    label: "عنوان فریبنده / کلیک‌بیت",
    hint: "تیتر اغراق‌آمیز برای جذب کلیک غیرواقعی",
  },
  {
    value: "incorrect_price",
    label: "قیمت غیرواقعی یا صوری",
    hint: "مثل ۱ تومان یا قیمت نامعتبر برای فریب فیلتر",
  },
  {
    value: "duplicate",
    label: "کارت تکراری / اسپم",
    hint: "ثبت چندباره یک فایل پشت سر هم در لیست",
  },
];

const REASONS_BY_TARGET: Record<
  ReportTargetType,
  Array<{ value: string; label: string; hint: string }>
> = {
  property: [
    { value: "fraud", label: "کلاهبرداری یا مدارک جعلی", hint: "درخواست بیعانه مشکوک، سند صوری" },
    { value: "incorrect_price", label: "قیمت غیرواقعی یا صوری", hint: "اختلاف فاحش با قیمت واقعی بازار" },
    { value: "inappropriate", label: "تصاویر یا متن نامناسب", hint: "محتوای غیراخلاقی، توهین‌آمیز یا غیرمرتبط" },
    { value: "duplicate", label: "آگهی تکراری یا اسپم", hint: "ثبت چندباره یک فایل واحد" },
    { value: "non_responsive", label: "عدم پاسخگویی آگهی‌دهنده", hint: "تماس و چت بی‌پاسخ" },
    { value: "other", label: "سایر تخلفات", hint: "موضوع دیگری خارج از موارد بالا" },
  ],
  chat_message: [
    { value: "fraud", label: "درخواست بیعانه / کلاهبرداری", hint: "پیشنهاد انتقال وجه خارج از ضابطه" },
    { value: "phishing", label: "لینک مشکوک یا فیشینگ", hint: "ارسال لینک درگاه جعلی یا بدافزار" },
    { value: "harassment", label: "مزاحمت یا الفاظ نامناسب", hint: "توهین، تهدید یا پیام آزاردهنده" },
    { value: "inappropriate", label: "محتوای غیراخلاقی / نامربوط", hint: "تصویر یا متن خارج از قوانین" },
    { value: "other", label: "سایر تخلفات", hint: "مورد دیگری در این پیام" },
  ],
  user: [
    { value: "fraud", label: "کلاهبرداری یا جعل هویت", hint: "معرفی نادرست یا سوءاستفاده مالی" },
    { value: "harassment", label: "رفتار غیرحرفه‌ای یا مزاحمت", hint: "توهین یا پیام‌های آزاردهنده" },
    { value: "inappropriate", label: "نقض قوانین سامانه", hint: "انتشار محتوای غیرمجاز" },
    { value: "other", label: "سایر موارد", hint: "توضیح در کادر پایین" },
  ],
  agency: [
    { value: "fraud", label: "تخلف مالی / کلاهبرداری", hint: "کمیسیون غیرقانونی یا فریب متقاضی" },
    { value: "duplicate", label: "آگهی‌گذاری انبوه فیک", hint: "انتشار فایل‌های غیرواقعی یا تکراری" },
    { value: "inappropriate", label: "پوشش‌دادن مشاور متخلف", hint: "بی‌توجهی به تخلفات ثبت‌شده" },
    { value: "other", label: "سایر موارد", hint: "توضیح در کادر پایین" },
  ],
};

const TITLE_BY_TARGET: Record<ReportTargetType, string> = {
  property: "گزارش تخلف آگهی",
  chat_message: "گزارش پیام متخلفانه",
  user: "گزارش حساب کاربری",
  agency: "گزارش دپارتمان املاک",
};

interface UploadedEvidence {
  fileName: string;
  previewUrl: string;
}

export default function ReportViolationModal({
  open,
  onClose,
  targetType,
  targetId,
  targetTitle,
  targetPreviewText,
  mode = "full",
}: ReportViolationModalProps) {
  const { baseUser, currentRole } = useUser();
  const isAuthenticated = Boolean(baseUser && currentRole !== "guest");
  const isPreviewMode = targetType === "property" && mode === "preview";

  const options = isPreviewMode ? PREVIEW_CARD_REASONS : REASONS_BY_TARGET[targetType];
  const [reason, setReason] = useState<string>(options[0].value);
  const [description, setDescription] = useState<string>("");
  const [attachments, setAttachments] = useState<UploadedEvidence[]>([]);
  const [uploading, setUploading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleClose = () => {
    attachments.forEach((a) => URL.revokeObjectURL(a.previewUrl));
    setAttachments([]);
    setDescription("");
    setErrorMsg(null);
    setSuccessMsg(null);
    setReason(options[0].value);
    onClose();
  };

  if (!open || typeof document === "undefined") return null;

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    const remaining = 3 - attachments.length;
    if (remaining <= 0) {
      setErrorMsg("حداکثر ۳ تصویر مدرک می‌توانید پیوست کنید.");
      return;
    }

    const picked = Array.from(files).slice(0, remaining);
    const formData = new FormData();
    for (const f of picked) {
      formData.append("files", f);
    }

    setUploading(true);
    try {
      const res = await fetch("/api/reports/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "خطا در آپلود تصویر مدرک.");
        return;
      }

      const added: UploadedEvidence[] = (data.files as Array<{ fileName: string }>).map(
        (item, idx) => ({
          fileName: item.fileName,
          previewUrl: URL.createObjectURL(picked[idx]),
        })
      );
      setAttachments((prev) => [...prev, ...added].slice(0, 3));
    } catch {
      setErrorMsg("خطا در برقراری ارتباط هنگام آپلود مدرک.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveAttachment = (fileName: string) => {
    setAttachments((prev) => {
      const found = prev.find((a) => a.fileName === fileName);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((a) => a.fileName !== fileName);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          description: description.trim(),
          attachmentFiles: attachments.map((a) => a.fileName),
          source: isPreviewMode ? "preview_card" : targetType === "chat_message" ? "chat" : "detail_page",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "ثبت گزارش انجام نشد.");
        return;
      }
      setSuccessMsg(
        data?.message || "گزارش شما با موفقیت ثبت شد و توسط تیم نظارت بررسی می‌شود."
      );
    } catch {
      setErrorMsg("خطا در ارتباط با سرور هنگام ثبت گزارش.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      dir="rtl"
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div className="fixed inset-0" onClick={handleClose} />

      <div className="relative z-10 w-full max-w-lg max-h-[90vh] rounded-[28px] bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-rose-500/30 shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col">
        <div className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-rose-500/10 blur-3xl" />

        {/* Header */}
        <div className="relative px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">
                {isPreviewMode ? "گزارش پیش‌نمایش آگهی" : TITLE_BY_TARGET[targetType]}
              </h3>
              {isPreviewMode ? (
                <p className="text-[11px] text-amber-300/90">
                  فقط تخلفات قابل‌تشخیص از روی عکس، عنوان و قیمت کارت
                </p>
              ) : targetTitle ? (
                <p className="text-[11px] text-slate-400 truncate max-w-[280px]">{targetTitle}</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="relative p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {!isAuthenticated ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <p className="text-sm font-black text-white">ورود به حساب کاربری لازم است</p>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
                برای جلوگیری از گزارش‌های جعلی و حفظ امنیت بازار، فقط کاربران واردشده می‌توانند گزارش تخلف ثبت کنند.
              </p>
              <Link
                href="/auth"
                onClick={handleClose}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
              >
                ورود / ثبت‌نام در یه‌خونه
              </Link>
            </div>
          ) : successMsg ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-black text-white">گزارش شما با سپاس ثبت شد</h4>
              <p className="text-xs text-slate-300 leading-relaxed max-w-sm mx-auto">
                {successMsg}
              </p>
              <p className="text-[11px] text-sky-300/90">
                نتیجه بررسی از طریق پیام رسمی «پشتیبانی یه‌خونه» برای شما ارسال خواهد شد.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-2 px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
              >
                بستن
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {targetPreviewText && (
                <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300 space-y-1">
                  <span className="text-[10px] font-bold text-rose-300 block">
                    پیش‌نمایش مورد گزارش‌شده (اسنپ‌شات امن):
                  </span>
                  <p className="line-clamp-3 leading-relaxed">«{targetPreviewText}»</p>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Reason Radio Cards */}
              <div className="space-y-2">
                <label className="text-xs font-black text-white block">دلیل گزارش تخلف</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {options.map((opt) => {
                    const active = reason === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setReason(opt.value)}
                        className={`text-right p-3 rounded-2xl border transition-all cursor-pointer ${
                          active
                            ? "bg-rose-500/12 border-rose-500/50 text-white shadow-sm"
                            : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <span className="block font-bold text-xs">{opt.label}</span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">{opt.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-black text-white block">
                  توضیحات تکمیلی{" "}
                  <span className="text-[10px] text-slate-400 font-normal">
                    {reason === "fraud" || reason === "other" ? "(الزامی)" : "(اختیاری)"}
                  </span>
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={1200}
                  placeholder="جزئیاتی که به بررسی سریع‌تر کمک می‌کند را بنویسید..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 focus:border-rose-500/60 focus:outline-none text-white text-xs leading-6 resize-none"
                />
              </div>

              {/* Private Evidence Screenshot Upload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-white">
                    پیوست اسکرین‌شات / مدرک (اختیاری)
                  </label>
                  <span className="text-[10px] text-slate-400">
                    حداکثر ۳ تصویر JPG/PNG/WebP
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUploadFiles(e.target.files)}
                />

                {attachments.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {attachments.map((att) => (
                      <div
                        key={att.fileName}
                        className="relative h-20 rounded-xl overflow-hidden border border-slate-700 bg-slate-950"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={att.previewUrl}
                          alt="مدرک پیوست"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.fileName)}
                          className="absolute top-1 left-1 p-1 rounded-lg bg-slate-950/85 hover:bg-rose-600 text-white cursor-pointer"
                          title="حذف تصویر"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {attachments.length < 3 && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-2xl border border-dashed border-slate-700 hover:border-sky-500/50 bg-slate-950/50 text-slate-300 hover:text-sky-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {uploading ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-sky-400" />
                    ) : (
                      <Upload className="w-4 h-4 text-sky-400" />
                    )}
                    <span>
                      {uploading
                        ? "در حال آپلود امن مدرک..."
                        : "افزودن اسکرین‌شات یا تصویر مدرک (ذخیره کاملاً خصوصی)"}
                    </span>
                  </button>
                )}
              </div>

              {/* Confidentiality Assurance */}
              <div className="p-3 rounded-2xl bg-sky-950/30 border border-sky-500/20 text-[11px] text-sky-200/90 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  هویت شما کاملاً محرمانه می‌ماند و تصاویر مدرک فقط در بخش خصوصی تیم نظارت یه‌خونه نگهداری می‌شوند.
                </span>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-600/20 cursor-pointer"
                >
                  {submitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Flag className="w-4 h-4" />
                  )}
                  <span>{submitting ? "در حال ثبت..." : "ثبت گزارش تخلف"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
