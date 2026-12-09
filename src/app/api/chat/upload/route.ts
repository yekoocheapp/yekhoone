import { NextResponse } from "next/server";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

// Block dangerous executable / active script extensions while allowing all image, audio, and document formats
const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".com",
  ".msi",
  ".scr",
  ".pif",
  ".ps1",
  ".sh",
  ".vbs",
  ".js",
  ".mjs",
  ".cjs",
  ".html",
  ".htm",
  ".php",
  ".jsp",
  ".asp",
  ".aspx"
]);

const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".avif",
  ".bmp",
  ".svg",
  ".heic",
  ".heif",
  ".tif",
  ".tiff",
  ".ico",
  ".jfif"
]);

const AUDIO_EXTENSIONS = new Set([
  ".webm",
  ".ogg",
  ".oga",
  ".mp3",
  ".wav",
  ".m4a",
  ".mp4",
  ".aac",
  ".flac",
  ".opus",
  ".amr"
]);

function sanitizeExtension(fileName: string, mimeType: string, kindHint: string): string {
  const rawExt = path.extname(fileName || "").toLowerCase().replace(/[^a-z0-9.]/g, "");
  if (rawExt && rawExt.length <= 10) return rawExt;
  if (kindHint === "voice" || mimeType.startsWith("audio/")) {
    if (mimeType.includes("mp4")) return ".m4a";
    if (mimeType.includes("ogg")) return ".ogg";
    if (mimeType.includes("mpeg") || mimeType.includes("mp3")) return ".mp3";
    if (mimeType.includes("wav")) return ".wav";
    return ".webm";
  }
  if (mimeType.startsWith("image/")) {
    const sub = mimeType.split("/")[1]?.split(";")[0]?.replace(/[^a-z0-9]/gi, "");
    if (sub) return `.${sub.toLowerCase()}`;
    return ".png";
  }
  return ".bin";
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ارسال فایل یا پیام صوتی، لطفاً وارد حساب کاربری شوید." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const kindHint = String(formData.get("kind") || "").toLowerCase(); // "image" | "document" | "voice"

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "فایلی برای بارگذاری ارسال نشده است." }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: "فایل انتخاب‌شده خالی است." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "حداکثر حجم مجاز فایل ۲۵ مگابایت است." },
        { status: 400 }
      );
    }

    const originalName = (file.name || "file").trim();
    const mimeType = (file.type || "application/octet-stream").toLowerCase();
    const ext = sanitizeExtension(originalName, mimeType, kindHint);

    if (BLOCKED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: "ارسال فایل‌های اجرایی یا اسکریپتی به دلایل امنیتی مجاز نیست." },
        { status: 400 }
      );
    }

    let messageType: "image" | "document" | "voice" = "document";
    if (kindHint === "voice" || mimeType.startsWith("audio/") || (kindHint !== "document" && AUDIO_EXTENSIONS.has(ext) && kindHint === "voice")) {
      messageType = "voice";
    } else if (kindHint === "image" || mimeType.startsWith("image/") || IMAGE_EXTENSIONS.has(ext)) {
      messageType = "image";
    } else if (AUDIO_EXTENSIONS.has(ext)) {
      messageType = "voice";
    } else {
      messageType = "document";
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "chat");
    await mkdir(uploadDir, { recursive: true });

    const safeFileName = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 10)}${ext}`;
    const targetPath = path.join(uploadDir, safeFileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(targetPath, buffer);

    return NextResponse.json({
      success: true,
      url: `/uploads/chat/${safeFileName}`,
      fileName: originalName || safeFileName,
      fileMime: mimeType,
      fileSize: file.size,
      messageType
    });
  } catch (error) {
    console.error("POST /api/chat/upload error:", error);
    return NextResponse.json(
      { error: "خطا در بارگذاری فایل" },
      { status: 500 }
    );
  }
}
