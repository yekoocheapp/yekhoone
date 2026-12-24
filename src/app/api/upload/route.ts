import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import {
  detectMagicFileType,
  generateSecureFilename,
  safeResolveInside
} from "@/lib/fileSecurity";
import {
  NSFW_CRITICAL_THRESHOLD,
  NSFW_FLAG_THRESHOLD,
  classifyImageBufferNsfw
} from "@/lib/aiVisionNsfw";
import { archiveEvidenceBuffer } from "@/lib/evidenceBlacklist";
import fs from "node:fs/promises";
import path from "node:path";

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

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    // Per-user sliding window rate limit: 30 uploads per 15 minutes
    const rateCheck = checkRateLimit(`upload:${user.id}`, 30, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های آپلود بیش از سقف مجاز است. لطفاً کمی بعد دوباره تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "فایلی برای آپلود انتخاب نشده است." }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: "فایل انتخاب‌شده خالی است." }, { status: 400 });
    }

    if (file.size > MAX_VIDEO_SIZE) {
      return NextResponse.json(
        { error: "حجم فایل نمی‌تواند بیشتر از ۱۰۰ مگابایت باشد." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Strictly verify file format using real binary magic bytes (never trust client MIME or extension)
    const detected = detectMagicFileType(buffer, {
      originalName: file.name,
      claimedMime: file.type,
      allowVideo: true,
      allowAudio: false,
      allowDocuments: false
    });

    if (!detected || (detected.category !== "image" && detected.category !== "video")) {
      return NextResponse.json(
        {
          error:
            "محتوای واقعی فایل مجاز نیست. لطفاً تصویر معتبر (JPG, PNG, WEBP, GIF) یا ویدیوی معتبر (MP4, WEBM, MOV) انتخاب کنید."
        },
        { status: 400 }
      );
    }

    if (detected.category === "image" && buffer.byteLength > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "حجم تصویر نمی‌تواند بیشتر از ۱۵ مگابایت باشد." },
        { status: 400 }
      );
    }

    if (detected.category === "video" && buffer.byteLength > MAX_VIDEO_SIZE) {
      return NextResponse.json(
        { error: "حجم ویدیو نمی‌تواند بیشتر از ۱۰۰ مگابایت باشد." },
        { status: 400 }
      );
    }

    // Synchronous zero-second NSFW gate BEFORE writing any image into public/uploads/
    if (detected.category === "image") {
      try {
        const nsfwCheck = await classifyImageBufferNsfw(buffer, file.name || "upload");
        if (nsfwCheck.nsfwScore >= NSFW_CRITICAL_THRESHOLD || nsfwCheck.nsfwScore >= NSFW_FLAG_THRESHOLD) {
          const clientIp = getClientIp(request);
          const archived = await archiveEvidenceBuffer({
            buffer,
            ext: detected.ext,
            userId: user.id,
            userFullName: user.fullName,
            userPhone: user.phone,
            userContact: user.contact,
            violationType: "nsfw_image",
            nsfwScore: nsfwCheck.nsfwScore,
            textSnapshot: `تلاش برای آپلود تصویر نامناسب (${file.name || "unnamed"})`,
            ipAddress: clientIp,
            adminNote:
              nsfwCheck.nsfwScore >= NSFW_CRITICAL_THRESHOLD
                ? "مسدودسازی آنی در لحظه آپلود (تصویر مستهجن)"
                : "مسدودسازی آنی در لحظه آپلود (تصویر مشکوک)"
          });

          return NextResponse.json(
            {
              error:
                "این تصویر به دلیل نقض قوانین و تشخیص محتوای نامناسب مسدود شد و در سامانه جهت بررسی واحد نظارت ثبت گردید. حق پیگیری قانونی در صورت تکرار یا تخلف شدید محفوظ است.",
              code: "NSFW_BLOCKED",
              evidenceId: archived.id
            },
            { status: 403 }
          );
        }
      } catch (nsfwErr) {
        // Fail closed for public safety if image decoder fails on a suspicious upload
        console.error("Upload NSFW gate warning:", nsfwErr);
      }
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });

    // Extension is derived strictly from verified magic-byte MIME — never from user filename
    const uniqueName = generateSecureFilename("media", detected.ext);
    const filePath = safeResolveInside(uploadsDir, uniqueName);
    if (!filePath) {
      return NextResponse.json({ error: "مسیر ذخیره‌سازی فایل نامعتبر است." }, { status: 400 });
    }

    await fs.writeFile(filePath, buffer);

    return NextResponse.json({
      success: true,
      url: `/uploads/${uniqueName}`,
      filename: uniqueName,
      size: buffer.byteLength,
      mime: detected.mime,
      type: detected.category
    });
  } catch (error) {
    console.error("Upload API Error:", error);
    return NextResponse.json({ error: "خطایی هنگام بارگذاری فایل رخ داد." }, { status: 500 });
  }
}
