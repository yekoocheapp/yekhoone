import fs from "node:fs/promises";
import path from "node:path";
import prisma from "./prisma";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "./agentStatus";
import {
  detectMagicFileType,
  generateSecureFilename,
  safeResolveInside
} from "./fileSecurity";
import {
  getParticipantMediaPolicy,
  normalizePrivacyMode,
  type NeshasstPrivacyMode,
  type NeshasstRoleSlot
} from "./neshasstTypes";

export * from "./neshasstTypes";

export const NESHASST_DOCS_DIR = path.join(process.cwd(), "storage", "neshasst-docs");
export const MAX_NESHASST_DOC_BYTES = 8 * 1024 * 1024; // 8 MB
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;
const SAFE_FILE_RE = /^[a-zA-Z0-9._-]{8,128}$/;

export interface NeshasstAuthUser {
  id: string;
  fullName: string;
  role: string;
  phone?: string | null;
  contact: string;
  agencyId?: string | null;
  agencyApprovalStatus?: string | null;
}

export async function authorizeNeshasstSession(
  sessionId: string,
  user: NeshasstAuthUser
) {
  if (!sessionId || !SAFE_ID_RE.test(sessionId)) {
    return {
      authorized: false as const,
      status: 400,
      error: "شناسه اتاق نشست نامعتبر است."
    };
  }

  if (isAgentRestrictedAsGuest(user)) {
    return {
      authorized: false as const,
      status: 403,
      error: AGENT_GUEST_RESTRICTION_MESSAGE
    };
  }

  const session = await prisma.neshasstSession.findUnique({
    where: { id: sessionId },
    include: {
      property: {
        select: {
          id: true,
          title: true,
          district: true,
          address: true,
          type: true,
          totalPrice: true,
          deposit: true,
          rent: true,
          userId: true,
          agencyId: true,
          agentPhone: true,
          agentName: true,
          agencyName: true
        }
      }
    }
  });

  if (!session) {
    return {
      authorized: false as const,
      status: 404,
      error: "اتاق نشست مورد نظر یافت نشد."
    };
  }

  const isBuyer = Boolean(session.buyerId && session.buyerId === user.id);
  const isSeller = Boolean(
    (session.sellerId && session.sellerId === user.id) ||
      (session.property.userId === user.id &&
        (user.role === "seller" || user.role === "developer"))
  );
  const isAssignedAgent = Boolean(
    user.role === "agent" &&
      (session.hostUserId === user.id ||
        session.property.userId === user.id ||
        (user.phone && session.property.agentPhone === user.phone) ||
        (user.contact && session.property.agentPhone === user.contact))
  );
  const isAgencyManager = Boolean(
    user.role === "agency" &&
      user.agencyId &&
      session.property.agencyId === user.agencyId
  );
  const isAdmin = user.role === "admin";

  if (!isBuyer && !isSeller && !isAssignedAgent && !isAgencyManager && !isAdmin) {
    return {
      authorized: false as const,
      status: 403,
      error: "شما مجوز دسترسی به این اتاق نشست را ندارید."
    };
  }

  let myRoleSlot: NeshasstRoleSlot = "buyer";
  if (isAdmin) myRoleSlot = "admin";
  else if (isAgencyManager) myRoleSlot = "supervisor";
  else if (isAssignedAgent) myRoleSlot = "agent";
  else if (isSeller) myRoleSlot = "seller";
  else if (isBuyer) myRoleSlot = "buyer";

  const isHost = Boolean(
    session.hostUserId === user.id ||
      isAgencyManager ||
      isAssignedAgent ||
      isAdmin ||
      (session.roomMode === "direct_2p" && isSeller)
  );

  const privacyMode: NeshasstPrivacyMode =
    session.roomMode === "direct_2p"
      ? "full_av"
      : normalizePrivacyMode(session.privacyMode);

  const mediaPolicy = getParticipantMediaPolicy(privacyMode, myRoleSlot);

  return {
    authorized: true as const,
    session,
    myRoleSlot,
    isHost,
    privacyMode,
    mediaPolicy
  };
}

// ==================== PRIVATE DOCUMENT STORAGE ====================

export function isValidNeshasstFileName(fileName: string): boolean {
  if (!fileName || typeof fileName !== "string") return false;
  if (fileName.includes("..") || fileName.includes("/") || fileName.includes("\\")) return false;
  return SAFE_FILE_RE.test(fileName);
}

export async function saveNeshasstDoc(
  sessionId: string,
  file: File
): Promise<{
  fileName: string;
  originalName: string;
  mime: string;
  category: "image" | "document";
  size: number;
}> {
  if (!SAFE_ID_RE.test(sessionId)) {
    throw new Error("شناسه جلسه نامعتبر است.");
  }
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new Error("فایل ارسالی نامعتبر است.");
  }
  if (file.size <= 0 || file.size > MAX_NESHASST_DOC_BYTES) {
    throw new Error("حجم فایل باید کمتر از ۸ مگابایت باشد.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectMagicFileType(buffer, {
    originalName: file.name,
    claimedMime: file.type,
    allowDocuments: true,
    allowAudio: false,
    allowVideo: false
  });

  const allowedMimes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf"
  ]);

  if (!detected || !allowedMimes.has(detected.mime)) {
    throw new Error("فقط تصاویر (JPG، PNG، WebP) یا فایل PDF مجاز هستند.");
  }

  const dir = safeResolveInside(NESHASST_DOCS_DIR, sessionId);
  if (!dir) {
    throw new Error("مسیر ذخیره‌سازی نامعتبر است.");
  }

  await fs.mkdir(dir, { recursive: true });
  const fileName = generateSecureFilename("doc", detected.ext);
  const fullPath = safeResolveInside(dir, fileName);
  if (!fullPath) {
    throw new Error("مسیر فایل نامعتبر است.");
  }

  await fs.writeFile(fullPath, buffer);
  return {
    fileName,
    originalName: (file.name || fileName).slice(0, 120),
    mime: detected.mime,
    category: detected.category === "image" ? "image" : "document",
    size: buffer.length
  };
}

export async function readNeshasstDoc(
  sessionId: string,
  fileName: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!SAFE_ID_RE.test(sessionId) || !isValidNeshasstFileName(fileName)) {
    return null;
  }
  const dir = safeResolveInside(NESHASST_DOCS_DIR, sessionId);
  if (!dir) return null;
  const fullPath = safeResolveInside(dir, fileName);
  if (!fullPath) return null;

  try {
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(fileName).toLowerCase();
    const contentType =
      ext === ".pdf"
        ? "application/pdf"
        : ext === ".png"
        ? "image/png"
        : ext === ".webp"
        ? "image/webp"
        : "image/jpeg";
    return { buffer, contentType };
  } catch {
    return null;
  }
}
