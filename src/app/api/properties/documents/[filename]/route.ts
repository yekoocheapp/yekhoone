import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { safeResolveInside } from "@/lib/fileSecurity";

const VALID_DOC_FILENAME_RE = /^jvdoc_\d+_[a-f0-9]{16,40}\.(pdf|jpg|png|webp|gif)$/;

const MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif"
};

/**
 * Serves uploaded JV technical documents (دستور نقشه، نقشه UTM، ...) strictly to ANY authenticated,
 * non-guest-restricted member (owners, agents, agencies, developers, buyers).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده یا دانلود مدارک فنی، ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const { filename } = await params;
    const cleanName = typeof filename === "string" ? filename.trim() : "";
    if (!VALID_DOC_FILENAME_RE.test(cleanName)) {
      return NextResponse.json({ error: "نام فایل نامعتبر است." }, { status: 400 });
    }

    const docsDir = path.join(process.cwd(), "storage", "partnership-docs");
    const targetPath = safeResolveInside(docsDir, cleanName);
    if (!targetPath) {
      return NextResponse.json({ error: "مسیر فایل نامعتبر است." }, { status: 400 });
    }

    const fileBytes = await fs.readFile(targetPath).catch(() => null);
    if (!fileBytes) {
      return NextResponse.json({ error: "فایل مدرک یافت نشد." }, { status: 404 });
    }

    const ext = path.extname(cleanName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
    const { searchParams } = new URL(request.url);
    const asAttachment = searchParams.get("download") === "1" || ext === ".pdf";

    return new NextResponse(new Uint8Array(fileBytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${asAttachment ? "attachment" : "inline"}; filename="${cleanName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error: unknown) {
    console.error("GET /api/properties/documents/[filename] error:", error);
    return NextResponse.json({ error: "خطا در دریافت مدرک فنی." }, { status: 500 });
  }
}
