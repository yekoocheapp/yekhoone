import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime"
]);

const MAX_IMAGE_SIZE = 15 * 1024 * 1024; // 15MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای آپلود فایل، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "فایلی برای آپلود انتخاب نشده است." }, { status: 400 });
    }

    const mimeType = file.type.toLowerCase();
    const isImage = mimeType.startsWith("image/");
    const isVideo = mimeType.startsWith("video/");

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "فرمت فایل مجاز نیست. لطفاً تصویر (JPG, PNG, WEBP) یا ویدیو (MP4, WEBM) انتخاب کنید." },
        { status: 400 }
      );
    }

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: "حجم تصویر نمی‌تواند بیشتر از ۱۵ مگابایت باشد." }, { status: 400 });
    }

    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      return NextResponse.json({ error: "حجم ویدیو نمی‌تواند بیشتر از ۱۰۰ مگابایت باشد." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Create uploads directory in public if not exists
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });

    // Generate safe unique filename
    const originalExt = path.extname(file.name).toLowerCase() || (isImage ? ".jpg" : ".mp4");
    const sanitizedExt = originalExt.replace(/[^a-z0-9.]/g, "");
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${sanitizedExt}`;
    const filePath = path.join(uploadsDir, uniqueName);

    await fs.writeFile(filePath, buffer);

    const publicUrl = `/uploads/${uniqueName}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      filename: uniqueName,
      size: file.size,
      type: isImage ? "image" : "video"
    });
  } catch (error) {
    console.error("Upload API Error:", error);
    return NextResponse.json({ error: "خطایی هنگام بارگذاری فایل رخ داد." }, { status: 500 });
  }
}
