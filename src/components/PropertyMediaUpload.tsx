"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import {
  Upload,
  Trash2,
  Star,
  Check,
  Video,
  Eye,
  ImageIcon,
  Loader2,
  Link as LinkIcon,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Info,
  Play
} from "lucide-react";

export interface PropertyMediaUploadProps {
  images: string[];
  onChangeImages: (images: string[]) => void;
  videoUrl?: string;
  onChangeVideoUrl: (url: string) => void;
  hasVirtualTour?: boolean;
  onChangeHasVirtualTour: (hasTour: boolean) => void;
  virtualTourData?: string | null;
  onChangeVirtualTourData: (data: string | null) => void;
  className?: string;
}

export default function PropertyMediaUpload({
  images = [],
  onChangeImages,
  videoUrl = "",
  onChangeVideoUrl,
  hasVirtualTour = false,
  onChangeHasVirtualTour,
  virtualTourData = null,
  onChangeVirtualTourData,
  className = ""
}: PropertyMediaUploadProps) {
  const [activeTab, setActiveTab] = useState<"photos" | "video" | "tour360">("photos");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Video URL Input state
  const [inputVideoUrl, setInputVideoUrl] = useState(videoUrl || "");

  // 360 Tour state
  const [tourLinkInput, setTourLinkInput] = useState("");
  const [tourRoomName, setTourRoomName] = useState("سالن اصلی و نشیمن");

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const panoramaInputRef = useRef<HTMLInputElement>(null);

  // Handle uploading files through /api/upload
  const handleUploadFiles = async (files: FileList | null, type: "image" | "video" | "panorama") => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);

    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "خطا در بارگذاری فایل");
        }

        if (data.url) {
          uploadedUrls.push(data.url);
        }
      }

      if (type === "image") {
        onChangeImages([...images, ...uploadedUrls]);
      } else if (type === "video" && uploadedUrls[0]) {
        onChangeVideoUrl(uploadedUrls[0]);
        setInputVideoUrl(uploadedUrls[0]);
      } else if (type === "panorama" && uploadedUrls[0]) {
        const newTour = {
          enabled: true,
          startingRoomId: "room-1",
          rooms: [
            {
              id: "room-1",
              name: tourRoomName || "سالن اصلی",
              panoramaUrl: uploadedUrls[0],
              description: "تصویر پانوراما ۳۶۰ درجه ملک",
              hotspots: []
            }
          ]
        };
        onChangeHasVirtualTour(true);
        onChangeVirtualTourData(JSON.stringify(newTour));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطایی در آپلود رخ داد.";
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  // Set Cover Image (move to index 0)
  const handleSetCover = (index: number) => {
    if (index === 0) return;
    const targetImage = images[index];
    const remaining = images.filter((_, i) => i !== index);
    onChangeImages([targetImage, ...remaining]);
  };

  // Delete Image
  const handleDeleteImage = (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    onChangeImages(updated);
  };

  // Reorder Image (Move Left or Right)
  const handleMoveImage = (index: number, direction: "prev" | "next") => {
    const targetIndex = direction === "prev" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const updated = [...images];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    onChangeImages(updated);
  };

  // Save Video URL
  const handleApplyVideoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputVideoUrl.trim();
    onChangeVideoUrl(trimmed);
  };

  // Remove Video
  const handleRemoveVideo = () => {
    onChangeVideoUrl("");
    setInputVideoUrl("");
  };

  // Save 360 Link
  const handleApplyTourLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tourLinkInput.trim();
    if (!trimmed) return;
    const newTour = {
      enabled: true,
      externalUrl: trimmed,
      rooms: [
        {
          id: "room-external",
          name: tourRoomName || "بازدید ۳۶۰ درجه",
          panoramaUrl: trimmed,
          description: "تور مجازی خارجی ملک",
          hotspots: []
        }
      ]
    };
    onChangeHasVirtualTour(true);
    onChangeVirtualTourData(JSON.stringify(newTour));
  };

  // Remove 360 Tour
  const handleRemoveTour = () => {
    onChangeHasVirtualTour(false);
    onChangeVirtualTourData(null);
    setTourLinkInput("");
  };

  // Check 360 tour status
  let parsedTourRoom: string | null = null;
  if (hasVirtualTour && virtualTourData) {
    try {
      const parsed = typeof virtualTourData === "string" ? JSON.parse(virtualTourData) : virtualTourData;
      parsedTourRoom = parsed?.rooms?.[0]?.name || parsed?.rooms?.[0]?.panoramaUrl || "تور ۳۶۰ فعال";
    } catch {
      parsedTourRoom = "تور ۳۶۰ فعال";
    }
  }

  return (
    <div className={`space-y-4 pt-3 border-t border-slate-800 ${className}`}>
      {/* SECTION TABS */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label className="block text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>رسانه‌های آگهی (عکس، ویدیو، تور ۳۶۰)</span>
        </label>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800">
          {/* Tab 1: Photos */}
          <button
            type="button"
            onClick={() => setActiveTab("photos")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "photos"
                ? "bg-blue-500 text-white shadow-sm shadow-blue-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>عکس‌ها</span>
            {images.length > 0 && (
              <span className="w-5 h-5 rounded-full bg-slate-900 text-[10px] flex items-center justify-center font-black">
                {images.length}
              </span>
            )}
          </button>

          {/* Tab 2: Video */}
          <button
            type="button"
            onClick={() => setActiveTab("video")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "video"
                ? "bg-red-500 text-white shadow-sm shadow-red-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>ویدیو تور</span>
            {videoUrl && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
          </button>

          {/* Tab 3: 360 Tour */}
          <button
            type="button"
            onClick={() => setActiveTab("tour360")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === "tour360"
                ? "bg-gradient-to-l from-indigo-500 to-purple-600 text-white shadow-sm shadow-purple-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>تور ۳۶۰°</span>
            {hasVirtualTour && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
          </button>
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {uploadError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center justify-between">
          <span>{uploadError}</span>
          <button type="button" onClick={() => setUploadError(null)} className="text-xs font-bold hover:underline">
            بستن
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 1: PHOTOS (عکس‌ها و انتخاب هوشمند کاور توسط آگهی‌دهنده) */}
      {/* ============================================================== */}
      {activeTab === "photos" && (
        <div className="space-y-4">
          {/* Helper Notice */}
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
            <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <span>
              عکس‌های اختصاصی ملک خود را بارگذاری کنید. <strong>اولین تصویر (دارای کادر طلایی)</strong> به‌عنوان تصویر شاخص و کاور اصلی در کارت آگهی و نقشه نمایش داده می‌شود. می‌توانید با زدن دکمه «انتخاب به عنوان کاور» روی هر عکس، کاور اصلی را تعیین کنید.
            </span>
          </div>

          {/* Upload & Add Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Hidden Input for Multiple Images */}
            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handleUploadFiles(e.target.files, "image")}
            />

            <button
              type="button"
              disabled={isUploading}
              onClick={() => imageInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-l from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال بارگذاری فایل...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>بارگذاری عکس از دستگاه (چندتایی)</span>
                </>
              )}
            </button>
            <span className="text-[11px] text-slate-400 font-medium">
              (فرمت‌های مجاز: JPG, PNG, WEBP — حداکثر ۱۵ مگابایت)
            </span>
          </div>

          {/* GALLERY GRID */}
          {images.length === 0 ? (
            <div
              onClick={() => imageInputRef.current?.click()}
              className="p-8 sm:p-10 rounded-3xl border-2 border-dashed border-slate-800 hover:border-blue-500/50 bg-slate-950/40 cursor-pointer text-center space-y-3 transition-colors group"
            >
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto group-hover:scale-110 transition-transform">
                <ImageIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs sm:text-sm font-bold text-white">
                  هیچ عکسی هنوز بارگذاری نشده است
                </h4>
                <p className="text-[11px] text-slate-400">
                  برای شروع، دکمه بالا را بزنید یا عکس‌های ملک را اینجا رها کنید (JPG, PNG, WEBP)
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-bold px-1">
                <span>عکس‌های بارگذاری‌شده ({images.length} تصویر)</span>
                <span className="text-amber-400">تصویر اول، کاور اصلی فایل است</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {images
                  .filter(
                    (imgUrl): imgUrl is string =>
                      typeof imgUrl === "string" && imgUrl.trim().length > 0
                  )
                  .map((imgUrl, idx) => {
                  const isCover = idx === 0;
                  return (
                    <div
                      key={idx}
                      className={`relative rounded-2xl overflow-hidden aspect-[4/3] group border-2 transition-all ${
                        isCover
                          ? "border-amber-500 ring-2 ring-amber-500/40 shadow-lg shadow-amber-500/20"
                          : "border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <Image
                        src={imgUrl}
                        alt={`تصویر شماره ${idx + 1}`}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      {/* Top Badges & Controls */}
                      <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-1 pointer-events-none">
                        {isCover ? (
                          <span className="px-2 py-0.5 rounded-lg bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 text-[10px] font-black flex items-center gap-1 shadow-md">
                            <Star className="w-3 h-3 fill-slate-950" />
                            <span>کاور اصلی</span>
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white text-[10px] font-bold">
                            {idx + 1}
                          </span>
                        )}

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteImage(idx);
                          }}
                          className="w-6 h-6 rounded-lg bg-rose-500/80 hover:bg-rose-500 text-white flex items-center justify-center pointer-events-auto transition-transform hover:scale-110 shadow-md"
                          title="حذف این عکس"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Bottom Controls */}
                      <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex items-center justify-between gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                        {/* Order Navigation */}
                        <div className="flex items-center gap-0.5">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveImage(idx, "prev");
                              }}
                              className="p-1 rounded-md bg-slate-900/80 text-slate-300 hover:text-white hover:bg-slate-800"
                              title="انتقال به جلو (کاور)"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {idx < images.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveImage(idx, "next");
                              }}
                              className="p-1 rounded-md bg-slate-900/80 text-slate-300 hover:text-white hover:bg-slate-800"
                              title="انتقال به عقب"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Set Cover Button (if not cover) */}
                        {!isCover ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSetCover(idx);
                            }}
                            className="px-2 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-500 text-slate-950 font-black text-[10px] flex items-center gap-1 transition-all shadow-sm"
                          >
                            <Star className="w-2.5 h-2.5" />
                            <span>انتخاب کاور</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-amber-300 font-bold flex items-center gap-0.5">
                            <Check className="w-3 h-3" />
                            <span>شاخص</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: VIDEO WALKTHROUGH (ویدیو تور ملک) */}
      {/* ============================================================== */}
      {activeTab === "video" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
            <Video className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>
              بارگذاری ویدیو تور باعث جذب ۱۰ برابری مشتریان واقعی و بازدید آنلاین متقاضیان می‌شود. می‌توانید فایل ویدیویی آپلود کنید یا لینک ویدیو در آپارات یا یوتیوب را قرار دهید.
            </span>
          </div>

          {videoUrl ? (
            <div className="space-y-3 p-4 rounded-3xl bg-slate-950 border border-red-500/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Play className="w-4 h-4 text-red-400" />
                  <span>ویدیو تور بارگذاری شده</span>
                </span>
                <button
                  type="button"
                  onClick={handleRemoveVideo}
                  className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف ویدیو</span>
                </button>
              </div>

              {/* Video Player Preview */}
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-72 flex items-center justify-center">
                <video src={videoUrl} controls className="w-full h-full object-contain" />
              </div>

              <div className="text-[11px] text-slate-400 font-mono break-all bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                {videoUrl}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Upload Video Button */}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files, "video")}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => videoInputRef.current?.click()}
                  className="p-6 rounded-2xl bg-slate-950 border border-slate-800 hover:border-red-500/40 text-center space-y-2 group transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mx-auto group-hover:scale-110 transition-transform">
                    {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                  </div>
                  <h4 className="text-xs font-bold text-white">آپلود ویدیو از دستگاه</h4>
                  <p className="text-[10px] text-slate-500">فرمت MP4 یا WEBM تا ۱۰۰ مگابایت</p>
                </button>

                {/* Direct Video URL Form */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <label className="block text-xs font-bold text-white">یا درج لینک ویدیو (URL)</label>
                  <input
                    type="url"
                    placeholder="https://... (لینک مستقیم mp4 یا آپارات)"
                    value={inputVideoUrl}
                    onChange={(e) => setInputVideoUrl(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-red-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyVideoUrl}
                    disabled={!inputVideoUrl.trim()}
                    className="w-full py-2 rounded-xl bg-red-500 hover:bg-red-400 text-white font-bold text-xs transition-all disabled:opacity-40"
                  >
                    ثبت ویدیو
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: 360 VIRTUAL TOUR (تور مجازی ۳۶۰ درجه) */}
      {/* ============================================================== */}
      {activeTab === "tour360" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
            <Eye className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
            <span>
              تور مجازی ۳۶۰ درجه امکان چرخش کامل و تعاملی در داخل سالن یا اتاق‌های ملک را به مشتریان می‌دهد. می‌توانید یک تصویر پانوراما ۳۶۰° آپلود کنید یا لینک تور ماترپورت (Matterport) یا Kuula را وارد فرمایید.
            </span>
          </div>

          {hasVirtualTour ? (
            <div className="p-4 rounded-3xl bg-slate-950 border border-purple-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>تور ۳۶۰ درجه برای این ملک فعال است</span>
                </span>
                <button
                  type="button"
                  onClick={handleRemoveTour}
                  className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>غیرفعال‌سازی و حذف تور</span>
                </button>
              </div>

              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-200">
                <strong>فضای ثبت شده:</strong> {parsedTourRoom}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Panorama Upload Input */}
              <input
                ref={panoramaInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files, "panorama")}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Upload Panorama Photo */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5 text-purple-400" />
                    <span>روش ۱: آپلود تصویر پانوراما ۳۶۰°</span>
                  </h4>
                  <input
                    type="text"
                    value={tourRoomName}
                    onChange={(e) => setTourRoomName(e.target.value)}
                    placeholder="عنوان فضا (مثال: سالن پذیرایی)"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => panoramaInputRef.current?.click()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-l from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
                  >
                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    <span>انتخاب تصویر ۳۶۰° (Equirectangular)</span>
                  </button>
                </div>

                {/* 2. External 360 Link */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1">
                    <LinkIcon className="w-3.5 h-3.5 text-purple-400" />
                    <span>روش ۲: لینک تور مجازی خارجی</span>
                  </h4>
                  <input
                    type="url"
                    value={tourLinkInput}
                    onChange={(e) => setTourLinkInput(e.target.value)}
                    placeholder="https://my.matterport.com/show/?m=... یا Kuula"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyTourLink}
                    disabled={!tourLinkInput.trim()}
                    className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs transition-all disabled:opacity-40"
                  >
                    فعال‌سازی با این لینک
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
