import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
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
import {
  PARTNERSHIP_DOC_KINDS,
  getOptionLabel
} from "@/lib/partnershipSpecs";

const MAX_DOC_SIZE = 15 * 1024 * 1024; // 15 MB
const DOC_KIND_SET = new Set<string>(PARTNERSHIP_DOC_KINDS.map((k) => k.value));

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای آپلود مدارک فنی، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("propertySubmission", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const rate = checkRateLimit(`jv-doc-upload:${user.id}`, 25, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد آپلود مدارک بیش از سقف مجاز است. لطفاً کمی بعد تلاش کنید." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawKind = String(formData.get("kind") || "other_doc");
    const kind = (DOC_KIND_SET.has(rawKind) ? rawKind : "other_doc") as
      | "dastoor_naghsh"
      | "utm_map"
      | "permit"
      | "other_doc";
    const customLabel = String(formData.get("label") || "").trim().slice(0, 80);

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "فایلی انتخاب نشده است." }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: "فایل انتخاب‌شده خالی است." }, { status: 400 });
    }

    if (file.size > MAX_DOC_SIZE) {
      return NextResponse.json(
        { error: "حجم هر مدرک فنی نباید بیش از ۱۵ مگابایت باشد." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectMagicFileType(buffer, {
      originalName: file.name,
      claimedMime: file.type,
      allowDocuments: true,
      allowAudio: false,
      allowVideo: false
    });

    const allowedExt = new Set([".pdf", ".jpg", ".png", ".webp", ".gif"]);
    if (!detected || !allowedExt.has(detected.ext)) {
      return NextResponse.json(
        {
          error:
            "فقط فایل‌های معتبر PDF یا تصویر (JPG، PNG، WEBP) برای مدارک فنی مجاز هستند."
        },
        { status: 400 }
      );
    }

    // Stored privately OUTSIDE public/ so guests cannot guess static URLs
    const docsDir = path.join(process.cwd(), "storage", "partnership-docs");
    await fs.mkdir(docsDir, { recursive: true });

    const secureName = generateSecureFilename("jvdoc", detected.ext);
    const targetPath = safeResolveInside(docsDir, secureName);
    if (!targetPath) {
      return NextResponse.json({ error: "مسیر ذخیره‌سازی نامعتبر است." }, { status: 400 });
    }

    await fs.writeFile(targetPath, buffer);

    return NextResponse.json({
      success: true,
      document: {
        filename: secureName,
        label: customLabel || getOptionLabel(PARTNERSHIP_DOC_KINDS, kind),
        kind,
        mime: detected.mime,
        size: buffer.byteLength
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/properties/documents/upload error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام آپلود مدرک فنی رخ داد." },
      { status: 500 }
    );
  }
}
