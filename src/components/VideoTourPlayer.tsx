"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import Image from "next/image";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Calendar,
  Video,
  Sparkles,
  Image as ImageIcon,
  AlertCircle
} from "lucide-react";

interface VideoChapter {
  time: number;
  label: string;
  image: string;
  desc: string;
}

interface VideoTourPlayerProps {
  videoUrl?: string;
  posterImage: string;
  galleryImages?: string[];
  propertyTitle: string;
  agentName: string;
  agentPhone: string;
  onBookVisit?: () => void;
  onSwitchTo360?: () => void;
}

function getSafeMediaUrl(raw?: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

export default function VideoTourPlayer({
  videoUrl,
  posterImage,
  galleryImages,
  propertyTitle,
  agentName,
  onBookVisit
}: VideoTourPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const safeVideoUrl = useMemo(() => getSafeMediaUrl(videoUrl), [videoUrl]);
  const safePoster =
    (posterImage && posterImage.trim().length > 0 && posterImage.trim()) ||
    "/property-default-cover.svg";

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(60);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [videoFailed, setVideoFailed] = useState<boolean>(false);
  const [currentChapterIndex, setCurrentChapterIndex] = useState<number>(0);

  const useRealVideo = Boolean(safeVideoUrl) && !videoFailed;

  // Build authentic gallery slides strictly from this property's own real images (no fabricated Unsplash descriptions)
  const chapters: VideoChapter[] = useMemo(() => {
    const validGallery = (galleryImages || [])
      .map((u) => (typeof u === "string" ? u.trim() : ""))
      .filter((u) => u.length > 0);
    const uniqueImgs = Array.from(new Set(validGallery.length > 0 ? validGallery : [safePoster])).slice(0, 6);
    const stepSeconds = Math.max(10, Math.floor(60 / Math.max(1, uniqueImgs.length)));
    return uniqueImgs.map((img, idx) => ({
      time: idx * stepSeconds,
      label: uniqueImgs.length === 1 ? "نمای اصلی ملک" : `تصویر ${idx + 1} از ${uniqueImgs.length}`,
      image: img,
      desc: propertyTitle || "گالری تصاویر واقعی ثبت‌شده برای این فایل ملکی"
    }));
  }, [galleryImages, safePoster, propertyTitle]);

  const fallbackDuration = useMemo(() => {
    return Math.max(20, chapters.length * 15);
  }, [chapters.length]);

  const effectiveDuration = useRealVideo ? duration : fallbackDuration;

  // Sync video mute state directly to <video> element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Listen for browser fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Slideshow playback timer ONLY when no real video stream is active (stable dependencies — no per-second teardown)
  useEffect(() => {
    if (useRealVideo || !isPlaying) return;
    const totalDur = fallbackDuration;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 1;
        if (next >= totalDur) {
          setIsPlaying(false);
          setCurrentChapterIndex(0);
          return 0;
        }
        const chapterIdx = Math.min(
          chapters.length - 1,
          Math.floor((next / totalDur) * chapters.length)
        );
        setCurrentChapterIndex(chapterIdx);
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [useRealVideo, isPlaying, fallbackDuration, chapters.length]);

  const togglePlay = () => {
    if (useRealVideo && videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      return next;
    });
  };

  const seekTo = (ratio: number) => {
    const clampedRatio = Math.max(0, Math.min(1, ratio));
    const targetSec = clampedRatio * effectiveDuration;
    if (useRealVideo && videoRef.current) {
      videoRef.current.currentTime = targetSec;
      setCurrentTime(targetSec);
      return;
    }
    setCurrentTime(Math.round(targetSec));
    const chapterIdx = Math.min(
      chapters.length - 1,
      Math.floor(clampedRatio * chapters.length)
    );
    setCurrentChapterIndex(chapterIdx);
  };

  const jumpToChapter = (index: number) => {
    setCurrentChapterIndex(index);
    const target = Math.round((index / Math.max(1, chapters.length)) * fallbackDuration);
    setCurrentTime(target);
    setIsPlaying(true);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const activeChapter = chapters[currentChapterIndex] || chapters[0];
  const progressPercent = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      className={`relative w-full rounded-3xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl group transition-all select-none ${
        isFullscreen ? "h-screen rounded-none" : "h-[450px] sm:h-[540px] md:h-[600px]"
      }`}
    >
      {/* Visual Layer: Real HTML5 <video> when uploaded, else property's own authentic photo slideshow */}
      <div className="absolute inset-0 overflow-hidden bg-slate-950">
        {useRealVideo && safeVideoUrl ? (
          <video
            ref={videoRef}
            src={safeVideoUrl}
            poster={safePoster}
            playsInline
            muted={isMuted}
            preload="metadata"
            onClick={togglePlay}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
            }}
            onTimeUpdate={(e) => {
              setCurrentTime(e.currentTarget.currentTime);
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onError={() => {
              setVideoFailed(true);
              setIsPlaying(false);
            }}
            className="w-full h-full object-contain bg-black cursor-pointer"
          />
        ) : (
          <>
            <Image
              src={activeChapter?.image || safePoster}
              alt={propertyTitle || activeChapter?.label || "تصویر ملک"}
              fill
              priority
              className={`object-cover transition-all duration-1000 ${
                isPlaying ? "scale-105 brightness-95" : "scale-100 brightness-75"
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-black/60" />
          </>
        )}
      </div>

      {/* Paused Hero Overlay with Play Button */}
      {!isPlaying && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer z-20 bg-black/40 backdrop-blur-[2px] transition-all hover:bg-black/30"
        >
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-l from-amber-500 to-orange-500 text-slate-950 flex items-center justify-center shadow-2xl shadow-amber-500/40 hover:scale-110 transition-transform">
            <Play className="w-9 h-9 fill-slate-950 mr-1" />
          </div>
          <span className="mt-4 text-lg font-black text-white drop-shadow-md text-center px-4">
            {useRealVideo ? "پخش ویدیوی واقعی ثبت‌شده برای این ملک" : "پخش اسلایدشو تصاویر این ملک"}
          </span>
          <span className="text-xs text-slate-300 mt-1.5 flex items-center gap-1.5 px-4 text-center">
            {videoFailed ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>فرمت ویدیو در مرورگر پشتیبانی نشد؛ نمایش تصاویر واقعی ملک</span>
              </>
            ) : useRealVideo ? (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>ویدیوی اختصاصی بارگذاری‌شده توسط آگهی‌دهنده</span>
              </>
            ) : (
              <>
                <ImageIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>برای این ملک ویدیویی ثبت نشده است؛ مشاهده خودکار تصاویر واقعی</span>
              </>
            )}
          </span>
        </div>
      )}

      {/* Top Header Overlay Bar */}
      <div className="absolute top-4 right-4 left-4 flex items-center justify-between pointer-events-none z-20 gap-2">
        <div className="flex items-center gap-2 pointer-events-auto min-w-0">
          <div className="bg-slate-950/85 backdrop-blur-md px-3.5 py-1.5 rounded-2xl border border-slate-800 shadow-xl flex items-center gap-2 min-w-0">
            <Video className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-bold text-white truncate">
              {useRealVideo ? "تور ویدیویی ملک" : activeChapter?.label || "گالری تصاویر"}
            </span>
            <span className="text-slate-600">|</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold border border-amber-500/30 shrink-0">
              {useRealVideo ? "ویدیو واقعی" : "اسلایدشو"}
            </span>
          </div>

          {agentName && (
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-950/85 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-slate-800 text-[11px] text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="truncate max-w-[160px]">ثبت‌کننده: {agentName}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto shrink-0">
          {onBookVisit && (
            <button
              type="button"
              onClick={onBookVisit}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 text-xs font-bold shadow-xl shadow-amber-500/20 transition-all hover:scale-105"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>هماهنگی بازدید حضوری</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Controls Overlay */}
      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent p-4 sm:p-6 z-20 flex flex-col gap-3">
        {/* Progress Timeline */}
        <div className="flex items-center gap-3 text-xs font-mono text-slate-300" dir="ltr">
          <span className="w-10 text-left">{formatTime(currentTime)}</span>
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const clickPos = (e.clientX - rect.left) / rect.width;
              seekTo(clickPos);
            }}
            className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden cursor-pointer relative"
          >
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="w-10 text-right text-slate-400">{formatTime(effectiveDuration)}</span>
        </div>

        {/* Chapter Selectors (slideshow mode) & Playback Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {!useRealVideo && chapters.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
              <span className="text-[11px] text-slate-400 font-semibold ml-1 shrink-0">تصاویر:</span>
              {chapters.map((ch, idx) => (
                <button
                  type="button"
                  key={`${ch.image}-${idx}`}
                  onClick={() => jumpToChapter(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                    currentChapterIndex === idx
                      ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
                      : "bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-800"
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-400 truncate flex-1">{propertyTitle}</div>
          )}

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={togglePlay}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white border border-slate-800"
              title={isPlaying ? "توقف موقت" : "پخش"}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
            </button>

            {useRealVideo && (
              <button
                type="button"
                onClick={toggleMute}
                className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white border border-slate-800"
                title={isMuted ? "وصل صدا" : "قطع صدا"}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white border border-slate-800"
              title="تمام‌صفحه"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
