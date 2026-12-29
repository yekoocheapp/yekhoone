import fs from "fs/promises";
import path from "path";
import { safeResolveInside } from "@/lib/fileSecurity";

export function toFaDigitsOg(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function rtlLine(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .reverse()
    .join(" ");
}

export function wrapRtlLines(
  text: string,
  maxCharsPerLine = 26,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) {
    const usedWordCount = lines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
    const remaining = words.slice(usedWordCount).join(" ");
    const finalLine =
      remaining.length > maxCharsPerLine + 4
        ? `${remaining.slice(0, maxCharsPerLine + 1)}...`
        : remaining;
    lines.push(finalLine);
  }
  return lines.slice(0, maxLines).map((l) => rtlLine(l));
}

const MAX_LOCAL_OG_BYTES = 8 * 1024 * 1024;

export async function readLocalOgImageDataUri(
  relativePublicPath: string
): Promise<string | null> {
  try {
    const normalized = relativePublicPath.replace(/^\/+/, "");
    if (!normalized || normalized.includes("\\") || normalized.includes("\0")) {
      return null;
    }
    const publicDir = path.join(process.cwd(), "public");
    const fullPath = safeResolveInside(publicDir, normalized);
    if (!fullPath) return null;
    const ext = path.extname(fullPath).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
    };
    const mime = mimeMap[ext];
    if (!mime) return null;
    const stat = await fs.stat(fullPath);
    if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_LOCAL_OG_BYTES) {
      return null;
    }
    const buf = await fs.readFile(fullPath);
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

let cachedFont: ArrayBuffer | null = null;

export async function loadOgPersianFont(): Promise<ArrayBuffer | null> {
  if (cachedFont) return cachedFont;
  const candidatePaths = [
    path.join(process.cwd(), "public", "fonts", "Vazirmatn-Bold.ttf"),
    path.join(process.cwd(), "public", "fonts", "Vazirmatn-Regular.ttf"),
    "C:\\Windows\\Fonts\\tahomabd.ttf",
    "C:\\Windows\\Fonts\\tahoma.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
  ];
  for (const p of candidatePaths) {
    try {
      const buf = await fs.readFile(p);
      if (buf && buf.byteLength > 1024) {
        cachedFont = buf.buffer.slice(
          buf.byteOffset,
          buf.byteOffset + buf.byteLength
        );
        return cachedFont;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}
