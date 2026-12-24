import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import { EVIDENCE_STORAGE_DIR } from "@/lib/evidenceBlacklist";
import { safeResolveInside } from "@/lib/fileSecurity";

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif"
};

/**
 * Strictly admin-only private stream for archived legal evidence images.
 * Never publicly accessible, never cached, served with strict sandbox headers.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "شناسه مدرک نامعتبر است." }, { status: 400 });
    }

    const record = await prisma.evidenceRecord.findUnique({ where: { id } });
    if (!record || !record.fileName) {
      return NextResponse.json({ error: "فایل مدرک یافت نشد." }, { status: 404 });
    }

    const safePath = safeResolveInside(EVIDENCE_STORAGE_DIR, record.fileName);
    if (!safePath) {
      return NextResponse.json({ error: "مسیر فایل نامعتبر است." }, { status: 400 });
    }

    const buffer = await fs.readFile(safePath);
    const ext = path.extname(record.fileName).toLowerCase();
    const mime = EXT_TO_MIME[ext] || "application/octet-stream";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox;"
      }
    });
  } catch (error) {
    console.error("GET /api/admin/evidence/[id]/file error:", error);
    return NextResponse.json({ error: "خطا در خواندن فایل مدرک" }, { status: 404 });
  }
}
