import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { detectMagicFileType, generateSecureFilename, safeResolveInside } from "./fileSecurity";

export const REPORT_EVIDENCE_DIR = path.join(process.cwd(), "storage", "report-evidence");
export const MAX_REPORT_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_REPORT_ATTACHMENTS_COUNT = 3;

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]{8,128}$/;

export function isValidReportAttachmentName(fileName: string): boolean {
  if (!fileName || typeof fileName !== "string") return false;
  if (fileName.includes("..") || fileName.includes("/") || fileName.includes("\\")) return false;
  return SAFE_FILENAME_RE.test(fileName);
}

export function sanitizeAttachmentList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!isValidReportAttachmentName(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= MAX_REPORT_ATTACHMENTS_COUNT) break;
  }
  return out;
}

export function parseAttachmentList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    return sanitizeAttachmentList(JSON.parse(raw));
  } catch {
    return [];
  }
}

export async function savePrivateReportImage(file: File): Promise<{
  fileName: string;
  mime: string;
  size: number;
  sha256: string;
}> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new Error("فایل ارسالی نامعتبر است.");
  }
  if (file.size <= 0 || file.size > MAX_REPORT_ATTACHMENT_BYTES) {
    throw new Error("حجم هر تصویر مدرک باید کمتر از ۵ مگابایت باشد.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectMagicFileType(buffer, {
    originalName: file.name,
    claimedMime: file.type,
    allowDocuments: false,
    allowAudio: false,
    allowVideo: false,
  });

  if (!detected || detected.category !== "image" || !ALLOWED_IMAGE_MIMES.has(detected.mime)) {
    throw new Error("فقط تصاویر معتبر با فرمت JPG، PNG یا WebP مجاز هستند.");
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const fileName = generateSecureFilename("rpt", detected.ext);

  await fs.mkdir(REPORT_EVIDENCE_DIR, { recursive: true });
  const targetPath = safeResolveInside(REPORT_EVIDENCE_DIR, fileName);
  if (!targetPath) {
    throw new Error("مسیر ذخیره‌سازی نامعتبر است.");
  }

  await fs.writeFile(targetPath, buffer);
  return {
    fileName,
    mime: detected.mime,
    size: buffer.length,
    sha256,
  };
}

export async function readPrivateReportImage(fileName: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  if (!isValidReportAttachmentName(fileName)) return null;
  const targetPath = safeResolveInside(REPORT_EVIDENCE_DIR, fileName);
  if (!targetPath) return null;

  try {
    const buffer = await fs.readFile(targetPath);
    const ext = path.extname(fileName).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
        ? "image/webp"
        : "image/jpeg";
    return { buffer, contentType };
  } catch {
    return null;
  }
}

export function getPrivateReportImageFullPath(fileName: string): string | null {
  if (!isValidReportAttachmentName(fileName)) return null;
  return safeResolveInside(REPORT_EVIDENCE_DIR, fileName);
}
