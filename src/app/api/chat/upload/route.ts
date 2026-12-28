import { NextResponse } from "next/server";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import {
  detectMagicFileType,
  generateSecureFilename,
  safeResolveInside
} from "@/lib/fileSecurity";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ارسال فایل یا پیام صوتی، لطفاً وارد حساب کاربری شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    // Per-user rate limit: 40 chat uploads per 15 minutes
    const rateCheck = checkRateLimit(`chat-upload:${user.id}`, 40, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد ارسال فایل بیش از سقف مجاز است. لطفاً کمی بعد دوباره تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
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

    const originalName = (file.name || "file").trim().slice(0, 180);
    const buffer = Buffer.from(await file.arrayBuffer());

    // Strict allowlist + real binary magic-byte inspection (blocks SVG, HTML, XML, JS, executables)
    const detected = detectMagicFileType(buffer, {
      originalName,
      claimedMime: file.type,
      kindHint,
      allowAudio: true,
      allowDocuments: true,
      allowVideo: false
    });

    if (!detected) {
      return NextResponse.json(
        {
          error:
            "فرمت یا محتوای واقعی این فایل مجاز نیست. فرمت‌های مجاز: تصاویر (JPG, PNG, WEBP, GIF)، پیام صوتی (WEBM, OGG, MP3, WAV, M4A) و اسناد امن (PDF, DOCX, XLSX, PPTX, ZIP, TXT)."
        },
        { status: 400 }
      );
    }

    const messageType: "image" | "document" | "voice" =
      detected.category === "audio"
        ? "voice"
        : detected.category === "image"
        ? "image"
        : "document";

    // Store privately outside public/ so attachments are only accessible via authenticated endpoint
    const storageDir = path.join(process.cwd(), "storage", "chat-uploads");
    await mkdir(storageDir, { recursive: true });

    const safeFileName = generateSecureFilename("chat", detected.ext);
    const targetPath = safeResolveInside(storageDir, safeFileName);
    const metaPath = safeResolveInside(storageDir, `${safeFileName}.meta.json`);
    if (!targetPath || !metaPath) {
      return NextResponse.json({ error: "مسیر ذخیره‌سازی فایل نامعتبر است." }, { status: 400 });
    }

    await writeFile(targetPath, buffer);
    await writeFile(
      metaPath,
      JSON.stringify({
        uploaderId: user.id,
        mime: detected.mime,
        originalName: originalName || safeFileName,
        createdAt: new Date().toISOString()
      }),
      "utf8"
    );

    return NextResponse.json({
      success: true,
      url: `/api/chat/files/${safeFileName}`,
      fileName: originalName || safeFileName,
      fileMime: detected.mime,
      fileSize: buffer.byteLength,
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
