import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  detectMagicFileType,
  generateSecureFilename,
  safeResolveInside,
} from "@/lib/fileSecurity";

const MAX_CMS_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_CATEGORIES = new Set(["hero", "og", "brand", "general"]);

export async function GET() {
  try {
    const auth = await requireAdminPermission("cms:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const assets = await prisma.cmsMediaAsset.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      success: true,
      assets,
    });
  } catch (error) {
    console.error("GET /api/admin/cms/upload error:", error);
    return NextResponse.json({ error: "خطا در دریافت کتابخانه رسانه CMS" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission("cms:upload_media");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`cms_upload:${auth.user.id}`, 40, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد آپلود تصاویر CMS بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rate.resetMs / 1000).toString() },
        }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawCategory = String(formData.get("category") || "general").trim().toLowerCase();
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "general";
    const altText = String(formData.get("altText") || "").trim().slice(0, 160) || null;

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "تصویری برای آپلود انتخاب نشده است." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_CMS_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "حجم تصویر CMS باید بین ۱ بایت تا ۱۰ مگابایت باشد." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectMagicFileType(buffer, {
      originalName: file.name,
      claimedMime: file.type,
      allowVideo: false,
      allowAudio: false,
      allowDocuments: false,
    });

    if (!detected || detected.category !== "image") {
      return NextResponse.json(
        { error: "تنها تصاویر معتبر JPG، PNG، WEBP یا GIF (با امضای باینری واقعی) مجاز هستند." },
        { status: 400 }
      );
    }

    const cmsUploadsDir = path.join(process.cwd(), "public", "uploads", "cms");
    await fs.mkdir(cmsUploadsDir, { recursive: true });

    const filename = generateSecureFilename(`cms_${category}`, detected.ext);
    const resolvedPath = safeResolveInside(cmsUploadsDir, filename);
    if (!resolvedPath) {
      return NextResponse.json({ error: "مسیر ذخیره‌سازی فایل نامعتبر است." }, { status: 400 });
    }

    await fs.writeFile(resolvedPath, buffer);
    const publicUrl = `/uploads/cms/${filename}`;

    const asset = await prisma.cmsMediaAsset.create({
      data: {
        url: publicUrl,
        filename,
        mimeType: detected.mime,
        sizeBytes: buffer.byteLength,
        altText,
        category,
        uploadedById: auth.user.id,
        uploadedByName: auth.user.fullName,
      },
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "CMS_MEDIA_UPLOAD",
      targetType: "CmsMediaAsset",
      targetId: asset.id,
      details: {
        url: asset.url,
        category: asset.category,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
      },
    });

    return NextResponse.json({
      success: true,
      url: asset.url,
      asset,
    });
  } catch (error) {
    console.error("POST /api/admin/cms/upload error:", error);
    return NextResponse.json({ error: "خطا در آپلود تصویر CMS" }, { status: 500 });
  }
}
