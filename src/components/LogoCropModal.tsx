"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut
} from "lucide-react";

const MAX_FINAL_BYTES = 5 * 1024 * 1024; // 5 MB (checked ONLY after smart compression)
const TARGET_OPTIMAL_BYTES = 380 * 1024; // Soft target for super fast page loads without quality loss

type FitMode = "cover" | "contain";
type BgMode = "transparent" | "dark" | "white";

export interface LogoCropResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
}

interface LogoCropModalProps {
  file: File | null;
  accent?: "purple" | "teal" | "amber";
  title?: string;
  onCancel: () => void;
  onConfirm: (result: LogoCropResult) => Promise<void> | void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Renders the user-cropped square region onto a canvas with exact transform math
 * matching the interactive preview viewport.
 */
function drawCroppedToCanvas(
  img: HTMLImageElement,
  sizePx: number,
  params: {
    fitMode: FitMode;
    bgMode: BgMode;
    zoom: number;
    rotation: number;
    offsetX: number; // normalized fraction of viewport width (-1..1 range typical)
    offsetY: number;
  }
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (params.bgMode === "dark") {
    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, sizePx, sizePx);
  } else if (params.bgMode === "white") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sizePx, sizePx);
  } else {
    ctx.clearRect(0, 0, sizePx, sizePx);
  }

  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const isRotatedQuarter = params.rotation % 180 !== 0;
  const effW = isRotatedQuarter ? natH : natW;
  const effH = isRotatedQuarter ? natW : natH;

  const baseScale =
    params.fitMode === "cover"
      ? Math.max(sizePx / effW, sizePx / effH)
      : Math.min(sizePx / effW, sizePx / effH);

  const finalScale = baseScale * params.zoom;

  ctx.save();
  ctx.translate(
    sizePx / 2 + params.offsetX * sizePx,
    sizePx / 2 + params.offsetY * sizePx
  );
  ctx.rotate((params.rotation * Math.PI) / 180);
  ctx.drawImage(
    img,
    (-natW * finalScale) / 2,
    (-natH * finalScale) / 2,
    natW * finalScale,
    natH * finalScale
  );
  ctx.restore();

  return canvas;
}

/**
 * Smart adaptive compression ladder:
 * Preserves sharp visual quality & PNG transparency via WebP first, stepping quality and
 * dimensions only as needed to reach a lightweight logo file. Rejects ONLY if still > 5 MB.
 */
async function compressCroppedLogo(
  img: HTMLImageElement,
  transform: {
    fitMode: FitMode;
    bgMode: BgMode;
    zoom: number;
    rotation: number;
    offsetX: number;
    offsetY: number;
  },
  baseName: string
): Promise<File> {
  const dimensionSteps = [1024, 800, 640, 512];
  const qualitySteps = [0.92, 0.86, 0.8, 0.72, 0.64, 0.56];

  let smallestBlob: { blob: Blob; mime: string; ext: string } | null = null;

  for (const dim of dimensionSteps) {
    const canvas = drawCroppedToCanvas(img, dim, transform);

    // 1. Prefer WebP (keeps alpha transparency AND delivers top compression ratio)
    for (const q of qualitySteps) {
      const blob = await canvasToBlob(canvas, "image/webp", q);
      if (!blob) break;

      if (!smallestBlob || blob.size < smallestBlob.blob.size) {
        smallestBlob = { blob, mime: "image/webp", ext: "webp" };
      }

      if (blob.size <= TARGET_OPTIMAL_BYTES) {
        const cleanBase = baseName.replace(/\.[^.]+$/, "") || "logo";
        return new File([blob], `${cleanBase}.webp`, { type: "image/webp" });
      }
    }

    // 2. If non-transparent background was chosen and WebP wasn't tiny enough, also try JPEG
    if (transform.bgMode !== "transparent") {
      for (const q of [0.88, 0.8, 0.72, 0.62]) {
        const blob = await canvasToBlob(canvas, "image/jpeg", q);
        if (!blob) break;
        if (!smallestBlob || blob.size < smallestBlob.blob.size) {
          smallestBlob = { blob, mime: "image/jpeg", ext: "jpg" };
        }
        if (blob.size <= TARGET_OPTIMAL_BYTES) {
          const cleanBase = baseName.replace(/\.[^.]+$/, "") || "logo";
          return new File([blob], `${cleanBase}.jpg`, { type: "image/jpeg" });
        }
      }
    }
  }

  // Fallback to PNG if browser couldn't encode WebP/JPEG
  if (!smallestBlob) {
    const canvas = drawCroppedToCanvas(img, 512, transform);
    const pngBlob = await canvasToBlob(canvas, "image/png");
    if (!pngBlob) {
      throw new Error("مرورگر امکان پردازش این تصویر را نداشت.");
    }
    smallestBlob = { blob: pngBlob, mime: "image/png", ext: "png" };
  }

  // Check 5 MB cap ONLY AFTER smart compression finished
  if (smallestBlob.blob.size > MAX_FINAL_BYTES) {
    throw new Error(
      "حجم تصویر حتی پس از فشرده‌سازی هوشمند بیش از ۵ مگابایت است. لطفاً تصویر سبک‌تری انتخاب کنید."
    );
  }

  const cleanBase = baseName.replace(/\.[^.]+$/, "") || "logo";
  return new File([smallestBlob.blob], `${cleanBase}.${smallestBlob.ext}`, {
    type: smallestBlob.mime
  });
}

export default function LogoCropModal({
  file,
  accent = "purple",
  title = "تنظیم، برش و بهینه‌سازی لوگو",
  onCancel,
  onConfirm
}: LogoCropModalProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const miniBoxCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({ active: false, startX: 0, startY: 0, origOffsetX: 0, origOffsetY: 0 });

  const [imgReady, setImgReady] = useState(false);
  const [fitMode, setFitMode] = useState<FitMode>("cover");
  const [bgMode, setBgMode] = useState<BgMode>("transparent");
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load selected file into HTMLImageElement
  useEffect(() => {
    if (!file) {
      imgRef.current = null;
      return;
    }
    let active = true;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
      setImgReady(true);
      setFitMode("cover");
      setBgMode("transparent");
      setZoom(1);
      setRotation(0);
      setOffset({ x: 0, y: 0 });
      setError(null);
    };
    img.onerror = () => {
      if (!active) return;
      setError("امکان خواندن این فایل تصویری وجود ندارد.");
    };
    img.src = objectUrl;

    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
      imgRef.current = null;
      setImgReady(false);
    };
  }, [file]);

  const redrawPreviews = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const params = {
      fitMode,
      bgMode,
      zoom,
      rotation,
      offsetX: offset.x,
      offsetY: offset.y
    };

    const mainCanvas = previewCanvasRef.current;
    if (mainCanvas) {
      const rendered = drawCroppedToCanvas(img, 360, params);
      const ctx = mainCanvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
        ctx.drawImage(rendered, 0, 0, mainCanvas.width, mainCanvas.height);
      }
    }

    const miniCanvas = miniBoxCanvasRef.current;
    if (miniCanvas) {
      const rendered = drawCroppedToCanvas(img, 128, params);
      const ctx = miniCanvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, miniCanvas.width, miniCanvas.height);
        ctx.drawImage(rendered, 0, 0, miniCanvas.width, miniCanvas.height);
      }
    }
  }, [fitMode, bgMode, zoom, rotation, offset]);

  useEffect(() => {
    if (imgReady) redrawPreviews();
  }, [imgReady, redrawPreviews]);

  if (!file) return null;

  const accentBtnClass =
    accent === "teal"
      ? "bg-gradient-to-l from-teal-500 to-emerald-500 hover:from-teal-400 text-slate-950 shadow-teal-500/20"
      : accent === "amber"
      ? "bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 shadow-amber-500/20"
      : "bg-gradient-to-l from-purple-500 to-indigo-600 hover:from-purple-400 text-white shadow-purple-500/25";

  const accentRingClass =
    accent === "teal"
      ? "bg-teal-500/20 border-teal-400 text-teal-200"
      : accent === "amber"
      ? "bg-amber-500/20 border-amber-400 text-amber-200"
      : "bg-purple-500/20 border-purple-400 text-purple-200";

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: offset.x,
      origOffsetY: offset.y
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - dragStateRef.current.startX) / (rect.width || 1);
    const dy = (e.clientY - dragStateRef.current.startY) / (rect.height || 1);
    setOffset({
      x: Math.max(-1.2, Math.min(1.2, dragStateRef.current.origOffsetX + dx)),
      y: Math.max(-1.2, Math.min(1.2, dragStateRef.current.origOffsetY + dy))
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
    setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((prev) => Number(Math.max(0.5, Math.min(4, prev + delta)).toFixed(2)));
  };

  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img) return;
    setProcessing(true);
    setError(null);
    try {
      const compressedFile = await compressCroppedLogo(
        img,
        {
          fitMode,
          bgMode,
          zoom,
          rotation,
          offsetX: offset.x,
          offsetY: offset.y
        },
        file.name
      );
      await onConfirm({
        file: compressedFile,
        originalBytes: file.size,
        compressedBytes: compressedFile.size
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در برش یا فشرده‌سازی تصویر لوگو."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150"
      dir="rtl"
    >
      <div
        className="fixed inset-0"
        onClick={() => !processing && onCancel()}
      />

      <div className="relative z-10 w-full max-w-2xl bg-slate-900 border border-slate-700/90 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
          <div>
            <h3 className="text-sm sm:text-base font-black text-white">{title}</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              تصویر را داخل کادر مربعی جابه‌جا و تنظیم کنید تا دقیقاً هم‌اندازه باکس لوگو نمایش داده شود.
            </p>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-red-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Interactive Square Cropper */}
            <div className="md:col-span-7 flex flex-col items-center gap-2.5">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                className={`relative w-full max-w-[320px] aspect-square rounded-2xl overflow-hidden border-2 border-slate-600/80 select-none touch-none ${
                  dragging ? "cursor-grabbing border-amber-400" : "cursor-grab"
                }`}
                style={{
                  backgroundImage:
                    bgMode === "transparent"
                      ? "linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)"
                      : undefined,
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                  backgroundColor:
                    bgMode === "white"
                      ? "#ffffff"
                      : bgMode === "dark"
                      ? "#090d16"
                      : "#0f172a"
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  width={360}
                  height={360}
                  className="w-full h-full block pointer-events-none"
                />

                {/* Rule-of-thirds subtle crop grid */}
                <div className="absolute inset-0 pointer-events-none border border-white/25 rounded-2xl">
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/15" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/15" />
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/15" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/15" />
                </div>

                {!imgReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70">
                    <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                  </div>
                )}
              </div>

              <span className="text-[11px] text-slate-400">
                برای جابه‌جایی تصویر بکشید • با اسکرول ماوس زوم کنید
              </span>
            </div>

            {/* Controls & Live Box Preview */}
            <div className="md:col-span-5 space-y-4">
              {/* Live Box Preview */}
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
                <div
                  className="w-16 h-16 rounded-2xl overflow-hidden border border-slate-700 shrink-0"
                  style={{
                    backgroundColor:
                      bgMode === "white"
                        ? "#ffffff"
                        : bgMode === "dark"
                        ? "#090d16"
                        : "#0f172a"
                  }}
                >
                  <canvas
                    ref={miniBoxCanvasRef}
                    width={128}
                    height={128}
                    className="w-full h-full block"
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-white">پیش‌نمایش داخل باکس</div>
                  <div className="text-[10px] text-slate-400">
                    دقیقاً هم‌اندازه نمایش در سایت و پروفایل
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono" dir="ltr">
                    ورودی: {formatFileSize(file.size)}
                  </div>
                </div>
              </div>

              {/* Fit Mode */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-300">
                  نحوه قرارگیری در باکس مربعی:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode("cover");
                      setOffset({ x: 0, y: 0 });
                    }}
                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      fitMode === "cover"
                        ? accentRingClass
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>پر کردن کادر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode("contain");
                      setZoom(1);
                      setOffset({ x: 0, y: 0 });
                    }}
                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      fitMode === "contain"
                        ? accentRingClass
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>نمایش کامل</span>
                  </button>
                </div>
              </div>

              {/* Zoom Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-300">بزرگ‌نمایی</span>
                  <span className="font-mono text-slate-400" dir="ltr">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Number(Math.max(0.5, z - 0.15).toFixed(2)))
                    }
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    aria-label="کوچک‌نمایی"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0.5}
                    max={4}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="flex-1 accent-amber-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => Number(Math.min(4, z + 0.15).toFixed(2)))
                    }
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    aria-label="بزرگ‌نمایی"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Background fill & Rotate */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-300">پس‌زمینه کادر:</span>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>چرخش ۹۰°</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "transparent", label: "شفاف" },
                      { id: "dark", label: "تیره" },
                      { id: "white", label: "سفید" }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBgMode(opt.id)}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                        bgMode === opt.id
                          ? accentRingClass
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFitMode("cover");
                  setZoom(1);
                  setRotation(0);
                  setOffset({ x: 0, y: 0 });
                }}
                className="text-[11px] text-slate-400 hover:text-amber-300 underline underline-offset-4 cursor-pointer"
              >
                بازنشانی برش
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            انصراف
          </button>

          <button
            type="button"
            disabled={!imgReady || processing}
            onClick={() => void handleConfirm()}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black shadow-lg transition-all cursor-pointer disabled:opacity-50 ${accentBtnClass}`}
          >
            {processing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>در حال برش و فشرده‌سازی هوشمند...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>تأیید برش و آپلود لوگو</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
