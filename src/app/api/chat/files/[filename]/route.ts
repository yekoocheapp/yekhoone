import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { safeResolveInside } from "@/lib/fileSecurity";

const SAFE_CHAT_FILENAME_RE = /^chat_\d+_[a-f0-9]{32}\.[a-z0-9]{2,5}$/;

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".flac": "audio/flac",
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".zip": "application/zip",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8"
};

const INLINE_SAFE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
  "audio/flac"
]);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده فایل‌های چت، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const { filename } = await params;
    if (!SAFE_CHAT_FILENAME_RE.test(filename)) {
      return NextResponse.json({ error: "نام فایل نامعتبر است." }, { status: 400 });
    }

    const storageDir = path.join(process.cwd(), "storage", "chat-uploads");
    const filePath = safeResolveInside(storageDir, filename);
    const metaPath = safeResolveInside(storageDir, `${filename}.meta.json`);
    if (!filePath || !metaPath) {
      return NextResponse.json({ error: "مسیر فایل نامعتبر است." }, { status: 400 });
    }

    // Read optional uploader metadata
    let meta: { uploaderId?: string; mime?: string; originalName?: string } | null = null;
    try {
      const rawMeta = await fs.readFile(metaPath, "utf8");
      meta = JSON.parse(rawMeta);
    } catch {
      meta = null;
    }

    // Authorization: Admin, original uploader, or participant in a conversation referencing this attachment
    let authorized = user.role === "admin" || (meta?.uploaderId && meta.uploaderId === user.id);

    if (!authorized) {
      const attachmentUrl = `/api/chat/files/${filename}`;
      const found = await prisma.chatMessage.findFirst({
        where: {
          attachmentUrl,
          conversation: {
            OR: [{ buyerId: user.id }, { ownerId: user.id }]
          }
        },
        select: { id: true }
      });
      authorized = Boolean(found);
    }

    if (!authorized) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به فایل چت." }, { status: 403 });
    }

    let fileBuffer: Buffer;
    try {
      fileBuffer = await fs.readFile(filePath);
    } catch {
      return NextResponse.json({ error: "فایل مورد نظر یافت نشد." }, { status: 404 });
    }

    const ext = path.extname(filename).toLowerCase();
    const mime = meta?.mime || EXT_TO_MIME[ext] || "application/octet-stream";
    const disposition = INLINE_SAFE_MIMES.has(mime) ? "inline" : "attachment";
    const safeDownloadName = (meta?.originalName || filename).replace(/["\r\n\\]/g, "_");
    const totalLength = fileBuffer.byteLength;

    const baseHeaders: Record<string, string> = {
      "Content-Type": mime,
      "Content-Disposition": `${disposition}; filename="${encodeURIComponent(safeDownloadName)}"`,
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, max-age=3600"
    };

    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
      if (!match) {
        return new NextResponse(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${totalLength}`,
            "Accept-Ranges": "bytes"
          }
        });
      }

      const [, startRaw, endRaw] = match;
      let start: number;
      let end: number;

      if (startRaw === "" && endRaw === "") {
        return new NextResponse(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${totalLength}`,
            "Accept-Ranges": "bytes"
          }
        });
      } else if (startRaw === "") {
        // Suffix byte range: bytes=-500
        const suffixLen = Number.parseInt(endRaw, 10);
        if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
          return new NextResponse(null, {
            status: 416,
            headers: {
              "Content-Range": `bytes */${totalLength}`,
              "Accept-Ranges": "bytes"
            }
          });
        }
        start = Math.max(0, totalLength - suffixLen);
        end = totalLength - 1;
      } else {
        start = Number.parseInt(startRaw, 10);
        end = endRaw === "" ? totalLength - 1 : Math.min(totalLength - 1, Number.parseInt(endRaw, 10));
      }

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start > end ||
        start >= totalLength
      ) {
        return new NextResponse(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${totalLength}`,
            "Accept-Ranges": "bytes"
          }
        });
      }

      const chunk = fileBuffer.subarray(start, end + 1);
      return new NextResponse(new Uint8Array(chunk), {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${totalLength}`,
          "Content-Length": String(chunk.byteLength)
        }
      });
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(totalLength)
      }
    });
  } catch (error) {
    console.error("GET /api/chat/files/[filename] error:", error);
    return NextResponse.json({ error: "خطا در بازیابی فایل چت." }, { status: 500 });
  }
}
