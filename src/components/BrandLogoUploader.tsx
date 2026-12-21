"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Crop,
  HardHat,
  Loader2,
  Trash2,
  Upload
} from "lucide-react";
import LogoCropModal, { type LogoCropResult } from "./LogoCropModal";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif"
]);

function formatSizeShort(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface BrandLogoUploaderProps {
  value: string | null;
  onChange: (nextUrl: string | null) => Promise<void> | void;
  label: string;
  helperText?: string;
  accent?: "purple" | "teal" | "amber";
  fallbackIcon?: "agency" | "developer";
  /** Treat this default stock URL as "no custom logo uploaded yet" */
  defaultPlaceholderUrl?: string;
}

export default function BrandLogoUploader({
  value,
  onChange,
  label,
  helperText = "تصویر پس از انتخاب، با امکان برش دقیق مربعی و فشرده‌سازی هوشمند بدون افت کیفیت بهینه می‌شود.",
  accent = "purple",
  fallbackIcon = "agency",
  defaultPlaceholderUrl
}: BrandLogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const hasCustomLogo = Boolean(
    value && value.trim() && (!defaultPlaceholderUrl || value !== defaultPlaceholderUrl)
  );

  const accentClasses =
    accent === "teal"
      ? {
          borderActive: "border-teal-400/70 bg-teal-500/10",
          borderIdle: "border-teal-500/25 bg-slate-950/70",
          button: "bg-teal-500/20 hover:bg-teal-500/30 border-teal-400/40 text-teal-200",
          iconBox: "bg-teal-500/15 border-teal-500/35 text-teal-300"
        }
      : accent === "amber"
      ? {
          borderActive: "border-amber-400/70 bg-amber-500/10",
          borderIdle: "border-amber-500/25 bg-slate-950/70",
          button: "bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/40 text-amber-200",
          iconBox: "bg-amber-500/15 border-amber-500/35 text-amber-300"
        }
      : {
          borderActive: "border-purple-400/70 bg-purple-500/10",
          borderIdle: "border-purple-500/25 bg-slate-950/70",
          button: "bg-purple-500/20 hover:bg-purple-500/30 border-purple-400/40 text-purple-200",
          iconBox: "bg-purple-500/15 border-purple-500/35 text-purple-300"
        };

  const handleSelectFile = (file: File | undefined) => {
    setError(null);
    setSuccess(null);
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type) && !file.type.startsWith("image/")) {
      setError("فقط فایل تصویری معتبر (PNG، JPG، WEBP یا GIF) مجاز است.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    // Never reject raw file size upfront — open cropper & smart compression first!
    setPendingFile(file);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleCropConfirmed = async ({ file, originalBytes, compressedBytes }: LogoCropResult) => {
    setPendingFile(null);
    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        setError(data?.error || "آپلود تصویر لوگو ناموفق بود.");
        return;
      }

      await onChange(String(data.url));
      const savingsNote =
        compressedBytes < originalBytes
          ? ` (بهینه‌شده: ${formatSizeShort(originalBytes)} ← ${formatSizeShort(compressedBytes)})`
          : "";
      setSuccess(`لوگو با موفقیت برش داده، ذخیره و بهینه‌سازی شد${savingsNote}.`);
      setTimeout(() => setSuccess(null), 5000);
    } catch {
      setError("خطا در برقراری ارتباط با سرور هنگام آپلود لوگو.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      await onChange(null);
      setSuccess("لوگو حذف شد.");
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError("خطا در حذف لوگو.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          handleSelectFile(file);
        }}
        className={`p-4 rounded-2xl border transition-colors ${
          dragging ? accentClasses.borderActive : accentClasses.borderIdle
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Exact Square Logo Preview Box */}
          <div
            onClick={() => !uploading && inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !uploading) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            title="کلیک برای انتخاب و برش لوگو"
            className={`w-20 h-20 rounded-2xl border overflow-hidden flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-[1.03] relative ${accentClasses.iconBox}`}
          >
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : hasCustomLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value!}
                alt={label}
                className="w-full h-full object-cover"
              />
            ) : fallbackIcon === "developer" ? (
              <HardHat className="w-8 h-8 opacity-80" />
            ) : (
              <Building2 className="w-8 h-8 opacity-80" />
            )}
          </div>

          {/* Info & Action Controls */}
          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <div className="text-xs sm:text-sm font-black text-white">{label}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{helperText}</p>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${accentClasses.button}`}
              >
                {hasCustomLogo ? <Crop className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
                <span>
                  {uploading
                    ? "در حال آپلود..."
                    : hasCustomLogo
                    ? "تغییر و برش لوگو"
                    : "آپلود و برش لوگو"}
                </span>
              </button>

              {hasCustomLogo && !uploading && (
                <button
                  type="button"
                  onClick={() => void handleRemove()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف لوگو</span>
                </button>
              )}
            </div>

            {error && (
              <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            {success && (
              <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{success}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      <LogoCropModal
        file={pendingFile}
        accent={accent}
        title={`برش و بهینه‌سازی ${label}`}
        onCancel={() => setPendingFile(null)}
        onConfirm={handleCropConfirmed}
      />
    </>
  );
}
