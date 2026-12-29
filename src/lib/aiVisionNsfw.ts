import path from "node:path";
import fs from "node:fs/promises";
import { safeResolveInside } from "./fileSecurity";
import { recordAiScanTelemetry } from "./telemetry/telemetryStore";

export const NSFW_MODEL_ID = "AdamCodd/vit-base-nsfw-detector";
export const NSFW_FLAG_THRESHOLD = 0.55;
export const NSFW_CRITICAL_THRESHOLD = 0.8;

export interface ImageNsfwResult {
  url: string;
  nsfwScore: number; // 0..1
  sfwScore: number;  // 0..1
  label: "nsfw" | "sfw";
}

export interface PropertyNsfwScanResult {
  available: boolean;
  scannedCount: number;
  maxNsfwScore: number;
  flaggedImages: ImageNsfwResult[];
  error?: string;
}

type ClassifierFn = (
  input: unknown,
  options?: Record<string, unknown>
) => Promise<Array<{ label: string; score: number }>>;

let classifierPromise: Promise<ClassifierFn> | null = null;
let lastLoadFailureAt = 0;
const LOAD_RETRY_COOLDOWN_MS = 60_000;

async function getNsfwClassifier(): Promise<ClassifierFn> {
  if (classifierPromise) return classifierPromise;

  if (Date.now() - lastLoadFailureAt < LOAD_RETRY_COOLDOWN_MS) {
    throw new Error("مدل تشخیص تصویر موقتاً در دسترس نیست (cooldown).");
  }

  classifierPromise = (async () => {
    const cacheDir = path.join(process.cwd(), "models", "hf-cache");
    await fs.mkdir(cacheDir, { recursive: true });

    const { env, pipeline } = await import("@huggingface/transformers");
    env.cacheDir = cacheDir;
    env.allowLocalModels = true;

    // Uses ONNX quantized INT8 weights (~84 MB) — CPU-only, no GPU required.
    // Downloads once into ./models/hf-cache and runs completely offline afterwards.
    const pipe = await pipeline("image-classification", NSFW_MODEL_ID, {
      dtype: "q8"
    });
    return pipe as unknown as ClassifierFn;
  })().catch((err) => {
    classifierPromise = null;
    lastLoadFailureAt = Date.now();
    throw err;
  });

  return classifierPromise;
}

function resolveLocalUploadPath(imageUrl: string): string | null {
  if (!imageUrl || typeof imageUrl !== "string") return null;
  const trimmed = imageUrl.trim();
  if (!trimmed.startsWith("/uploads/")) return null;
  const rel = trimmed.slice("/uploads/".length).split("?")[0];
  if (!rel) return null;

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  return safeResolveInside(uploadsDir, rel);
}

/**
 * Classifies an in-memory image Buffer using the quantized ViT-NSFW ONNX model.
 * Used as a synchronous upload gate BEFORE writing user images to public/uploads/.
 */
export async function classifyImageBufferNsfw(
  buffer: Buffer,
  urlLabel = "upload-buffer"
): Promise<ImageNsfwResult> {
  const [classifier, sharpMod, tfMod] = await Promise.all([
    getNsfwClassifier(),
    import("sharp"),
    import("@huggingface/transformers")
  ]);

  const sharp = sharpMod.default;
  const { data, info } = await sharp(buffer, {
    limitInputPixels: 40_000_000,
    animated: false
  })
    .rotate()
    .resize(384, 384, { fit: "inside", withoutEnlargement: false })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rawImage = new tfMod.RawImage(
    new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength),
    info.width,
    info.height,
    info.channels as 1 | 2 | 3 | 4
  );

  const outputs = await classifier(rawImage);
  let nsfwScore = 0;
  let sfwScore = 0;

  for (const item of outputs) {
    const lbl = String(item.label || "").toLowerCase();
    const score = Number(item.score) || 0;
    if (lbl === "nsfw" || lbl === "porn" || lbl === "hentai" || lbl === "explicit") {
      nsfwScore = Math.max(nsfwScore, score);
    } else if (lbl === "sfw" || lbl === "neutral" || lbl === "normal") {
      sfwScore = Math.max(sfwScore, score);
    }
  }

  return {
    url: urlLabel,
    nsfwScore: Math.round(nsfwScore * 1000) / 1000,
    sfwScore: Math.round(sfwScore * 1000) / 1000,
    label: nsfwScore >= NSFW_FLAG_THRESHOLD ? "nsfw" : "sfw"
  };
}

/**
 * Classifies a single local image file using the quantized ViT-NSFW ONNX model.
 * Resizes safely via sharp (protects against decompression bombs and handles WebP/PNG/GIF/JPG).
 */
export async function classifyLocalImageNsfw(
  absoluteFilePath: string,
  urlLabel = absoluteFilePath
): Promise<ImageNsfwResult> {
  const fileBuffer = await fs.readFile(absoluteFilePath);
  return classifyImageBufferNsfw(fileBuffer, urlLabel);
}

/**
 * Scans up to 12 local property images for NSFW content.
 * Fails gracefully if the model cannot load (never crashes listing submission).
 */
export async function scanPropertyImagesForNsfw(
  rawImagesJson: string | null | undefined
): Promise<PropertyNsfwScanResult> {
  const result: PropertyNsfwScanResult = {
    available: true,
    scannedCount: 0,
    maxNsfwScore: 0,
    flaggedImages: []
  };

  if (!rawImagesJson) return result;

  let urls: string[] = [];
  try {
    const parsed = JSON.parse(rawImagesJson);
    if (Array.isArray(parsed)) {
      urls = parsed.filter((u): u is string => typeof u === "string");
    }
  } catch {
    return result;
  }

  const localItems: Array<{ url: string; filePath: string }> = [];
  for (const url of urls.slice(0, 12)) {
    const filePath = resolveLocalUploadPath(url);
    if (filePath) localItems.push({ url, filePath });
  }

  if (localItems.length === 0) return result;

  const scanStartMs = performance.now();
  let scanFailed = false;

  for (const item of localItems) {
    try {
      await fs.access(item.filePath);
    } catch {
      continue;
    }

    try {
      const score = await classifyLocalImageNsfw(item.filePath, item.url);
      result.scannedCount++;
      if (score.nsfwScore > result.maxNsfwScore) {
        result.maxNsfwScore = score.nsfwScore;
      }
      if (score.nsfwScore >= NSFW_FLAG_THRESHOLD) {
        result.flaggedImages.push(score);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("NSFW scan error for", item.url, msg);
      result.available = false;
      result.error = msg;
      scanFailed = true;
      break;
    }
  }

  recordAiScanTelemetry(performance.now() - scanStartMs, scanFailed);
  return result;
}
