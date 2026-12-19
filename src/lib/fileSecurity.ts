import crypto from "node:crypto";
import path from "node:path";

export type FileCategory = "image" | "video" | "audio" | "document";

export interface DetectedFileSignature {
  mime: string;
  ext: string;
  category: FileCategory;
}

const DANGEROUS_TEXT_PREFIXES = [
  "<!doctype",
  "<html",
  "<head",
  "<body",
  "<script",
  "<svg",
  "<?xml",
  "<?php",
  "<iframe",
  "<object",
  "<embed",
  "<style"
];

const OFFICE_ZIP_EXTENSIONS: Record<string, string> = {
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".zip": "application/zip"
};

function matchesBytes(buf: Buffer, offset: number, expected: number[]): boolean {
  if (buf.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (buf[offset + i] !== expected[i]) return false;
  }
  return true;
}

function matchesAscii(buf: Buffer, offset: number, ascii: string): boolean {
  if (buf.length < offset + ascii.length) return false;
  return buf.subarray(offset, offset + ascii.length).toString("ascii") === ascii;
}

/**
 * Checks whether the beginning of a buffer contains HTML, SVG, XML, or PHP markup.
 */
export function hasDangerousMarkupPrefix(buf: Buffer): boolean {
  const sample = buf
    .subarray(0, Math.min(buf.length, 512))
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimStart()
    .toLowerCase();

  return DANGEROUS_TEXT_PREFIXES.some((prefix) => sample.startsWith(prefix));
}

/**
 * Detects genuine binary file type strictly via magic-byte signatures.
 * Never trusts client-supplied MIME headers or filenames to decide executable/markup safety.
 */
export function detectMagicFileType(
  buf: Buffer,
  options?: {
    originalName?: string;
    claimedMime?: string;
    kindHint?: string;
    allowDocuments?: boolean;
    allowAudio?: boolean;
    allowVideo?: boolean;
  }
): DetectedFileSignature | null {
  if (!buf || buf.length < 4) return null;

  // Reject any HTML/SVG/XML/PHP/script payload upfront regardless of claimed MIME/extension
  if (hasDangerousMarkupPrefix(buf)) {
    return null;
  }

  const claimedMime = (options?.claimedMime || "").toLowerCase();
  const kindHint = (options?.kindHint || "").toLowerCase();
  const rawExt = path.extname(options?.originalName || "").toLowerCase();

  // 1. Raster Images (strictly safe web formats — NEVER SVG)
  // JPEG: FF D8 FF
  if (matchesBytes(buf, 0, [0xff, 0xd8, 0xff])) {
    return { mime: "image/jpeg", ext: ".jpg", category: "image" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (matchesBytes(buf, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", ext: ".png", category: "image" };
  }
  // GIF: GIF87a / GIF89a
  if (matchesAscii(buf, 0, "GIF87a") || matchesAscii(buf, 0, "GIF89a")) {
    return { mime: "image/gif", ext: ".gif", category: "image" };
  }
  // WebP: RIFF....WEBP
  if (matchesAscii(buf, 0, "RIFF") && matchesAscii(buf, 8, "WEBP")) {
    return { mime: "image/webp", ext: ".webp", category: "image" };
  }

  // 2. ISO BMFF containers (MP4 / MOV / M4A)
  if (buf.length >= 12 && matchesAscii(buf, 4, "ftyp")) {
    const majorBrand = buf.subarray(8, 12).toString("ascii");
    const isAudioHint =
      options?.allowAudio &&
      (kindHint === "voice" ||
        claimedMime.startsWith("audio/") ||
        majorBrand === "M4A " ||
        majorBrand === "M4B " ||
        rawExt === ".m4a");

    if (isAudioHint) {
      return { mime: "audio/mp4", ext: ".m4a", category: "audio" };
    }
    if (options?.allowVideo) {
      if (majorBrand === "qt  ") {
        return { mime: "video/quicktime", ext: ".mov", category: "video" };
      }
      return { mime: "video/mp4", ext: ".mp4", category: "video" };
    }
  }

  // 3. EBML container (WebM video or WebM Opus voice audio)
  if (matchesBytes(buf, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    const prefersAudio =
      options?.allowAudio &&
      (kindHint === "voice" || claimedMime.startsWith("audio/") || !options?.allowVideo);
    if (prefersAudio) {
      return { mime: "audio/webm", ext: ".webm", category: "audio" };
    }
    if (options?.allowVideo) {
      return { mime: "video/webm", ext: ".webm", category: "video" };
    }
  }

  // 4. Audio formats (for voice notes / chat audio)
  if (options?.allowAudio) {
    // OGG: OggS
    if (matchesAscii(buf, 0, "OggS")) {
      return { mime: "audio/ogg", ext: ".ogg", category: "audio" };
    }
    // WAV: RIFF....WAVE
    if (matchesAscii(buf, 0, "RIFF") && matchesAscii(buf, 8, "WAVE")) {
      return { mime: "audio/wav", ext: ".wav", category: "audio" };
    }
    // FLAC: fLaC
    if (matchesAscii(buf, 0, "fLaC")) {
      return { mime: "audio/flac", ext: ".flac", category: "audio" };
    }
    // MP3: ID3 tag or MPEG sync frame
    if (
      matchesAscii(buf, 0, "ID3") ||
      (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0 && (buf[1] & 0x06) !== 0x00)
    ) {
      return { mime: "audio/mpeg", ext: ".mp3", category: "audio" };
    }
  }

  // 5. Safe Document formats (chat attachments only — served with Content-Disposition: attachment)
  if (options?.allowDocuments) {
    // PDF: %PDF-
    if (matchesAscii(buf, 0, "%PDF-")) {
      return { mime: "application/pdf", ext: ".pdf", category: "document" };
    }
    // ZIP / OOXML (DOCX / XLSX / PPTX)
    if (matchesBytes(buf, 0, [0x50, 0x4b, 0x03, 0x04])) {
      const mappedMime = OFFICE_ZIP_EXTENSIONS[rawExt];
      if (mappedMime) {
        return { mime: mappedMime, ext: rawExt, category: "document" };
      }
      return { mime: "application/zip", ext: ".zip", category: "document" };
    }
    // Plain text / CSV (no NUL bytes, no HTML/SVG/XML headers)
    if (rawExt === ".txt" || rawExt === ".csv") {
      const checkLen = Math.min(buf.length, 4096);
      let hasNullByte = false;
      for (let i = 0; i < checkLen; i++) {
        if (buf[i] === 0x00) {
          hasNullByte = true;
          break;
        }
      }
      if (!hasNullByte) {
        return {
          mime: rawExt === ".csv" ? "text/csv; charset=utf-8" : "text/plain; charset=utf-8",
          ext: rawExt,
          category: "document"
        };
      }
    }
  }

  return null;
}

/**
 * Generates a cryptographically random filename with a server-enforced safe extension.
 */
export function generateSecureFilename(prefix: string, ext: string): string {
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, "");
  const safeExt = ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const randomPart = crypto.randomBytes(16).toString("hex");
  return `${safePrefix ? `${safePrefix}_` : ""}${Date.now()}_${randomPart}${safeExt}`;
}

/**
 * Resolves a child path inside baseDir and guarantees canonical path containment (anti path-traversal).
 */
export function safeResolveInside(baseDir: string, ...segments: string[]): string | null {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  const prefix = resolvedBase.endsWith(path.sep) ? resolvedBase : `${resolvedBase}${path.sep}`;
  if (!resolvedTarget.startsWith(prefix)) {
    return null;
  }
  return resolvedTarget;
}
