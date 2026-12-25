import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "./prisma";
import { normalizeIranMobile } from "@/data/iranLocations";
import { generateSecureFilename, safeResolveInside } from "./fileSecurity";
import { recordAuditLog } from "./admin";
import { sendAccountBanLegalNoticeSms } from "./sms";
import { notifyOffenderNetwork } from "./offenderNetworkAlerts";

export const EVIDENCE_STORAGE_DIR = path.join(process.cwd(), "storage", "evidence");

export const BLACKLIST_BLOCK_MESSAGE =
  "دسترسی این حساب کاربری یا شماره تماس به دلیل نقض شدید قوانین و قرار گرفتن در لیست سیاه مسدود شده است. سامانه یه‌خونه حق پیگیری قانونی را برای خود محفوظ می‌دارد.";

function canonicalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("@")) return null;
  const normalized = normalizeIranMobile(trimmed);
  return /^09\d{9}$/.test(normalized) ? normalized : null;
}

export function resolvePublicUploadFile(imageUrl: string): string | null {
  if (!imageUrl || typeof imageUrl !== "string") return null;
  const trimmed = imageUrl.trim();
  if (!trimmed.startsWith("/uploads/")) return null;
  const rel = trimmed.slice("/uploads/".length).split("?")[0];
  if (!rel || rel.includes("..")) return null;
  return safeResolveInside(path.join(process.cwd(), "public", "uploads"), rel);
}

/**
 * Checks whether a phone, contact, or userId is actively blacklisted.
 */
export async function isBlacklisted(input: {
  phone?: string | null;
  contact?: string | null;
  userId?: string | null;
}): Promise<boolean> {
  try {
    const orConditions: Array<Record<string, unknown>> = [];
    const canonPhone = canonicalizePhone(input.phone) || canonicalizePhone(input.contact);
    const normContact = input.contact
      ? input.contact.includes("@")
        ? input.contact.trim().toLowerCase()
        : normalizeIranMobile(input.contact.trim())
      : null;

    if (canonPhone) orConditions.push({ phone: canonPhone });
    if (normContact) orConditions.push({ contact: normContact });
    if (input.userId) orConditions.push({ userId: input.userId });

    if (orConditions.length === 0) return false;

    const hit = await prisma.blacklistedIdentifier.findFirst({
      where: {
        isActive: true,
        OR: orConditions
      },
      select: { id: true }
    });
    return Boolean(hit);
  } catch (err) {
    console.error("isBlacklisted check error:", err);
    return false;
  }
}

export async function archiveEvidenceBuffer(params: {
  buffer: Buffer;
  ext: string;
  userId?: string | null;
  userFullName?: string | null;
  userPhone?: string | null;
  userContact?: string | null;
  propertyId?: number | null;
  propertyTitle?: string | null;
  violationType: "nsfw_image" | "abusive_text" | "both" | "fraud";
  nsfwScore?: number | null;
  textSnapshot?: string | null;
  ipAddress?: string | null;
  adminNote?: string | null;
}) {
  await fs.mkdir(EVIDENCE_STORAGE_DIR, { recursive: true });
  const safeExt = params.ext.startsWith(".") ? params.ext : `.${params.ext}`;
  const fileName = generateSecureFilename("evidence", safeExt);
  const fullPath = safeResolveInside(EVIDENCE_STORAGE_DIR, fileName);
  if (!fullPath) {
    throw new Error("مسیر ذخیره‌سازی مدرک نامعتبر است.");
  }

  await fs.writeFile(fullPath, params.buffer);
  const fileSha256 = crypto.createHash("sha256").update(params.buffer).digest("hex");

  return prisma.evidenceRecord.create({
    data: {
      userId: params.userId ?? null,
      userFullName: params.userFullName ?? null,
      userPhone: canonicalizePhone(params.userPhone || params.userContact),
      userContact: params.userContact ?? null,
      propertyId: params.propertyId ?? null,
      propertyTitle: params.propertyTitle ?? null,
      violationType: params.violationType,
      nsfwScore: params.nsfwScore ?? null,
      textSnapshot: params.textSnapshot ?? null,
      fileName,
      fileSha256,
      ipAddress: params.ipAddress ?? null,
      status: "archived",
      adminNote: params.adminNote ?? null
    }
  });
}

export async function archivePublicUploadToEvidence(params: {
  imageUrl: string;
  userId?: string | null;
  userFullName?: string | null;
  userPhone?: string | null;
  userContact?: string | null;
  propertyId?: number | null;
  propertyTitle?: string | null;
  violationType: "nsfw_image" | "abusive_text" | "both" | "fraud";
  nsfwScore?: number | null;
  textSnapshot?: string | null;
  ipAddress?: string | null;
  adminNote?: string | null;
}) {
  const srcPath = resolvePublicUploadFile(params.imageUrl);
  if (!srcPath) return null;
  try {
    const buffer = await fs.readFile(srcPath);
    const ext = path.extname(srcPath).toLowerCase() || ".bin";
    return await archiveEvidenceBuffer({
      buffer,
      ext,
      userId: params.userId,
      userFullName: params.userFullName,
      userPhone: params.userPhone,
      userContact: params.userContact,
      propertyId: params.propertyId,
      propertyTitle: params.propertyTitle,
      violationType: params.violationType,
      nsfwScore: params.nsfwScore,
      textSnapshot: params.textSnapshot,
      ipAddress: params.ipAddress,
      adminNote: params.adminNote
    });
  } catch (err) {
    console.error("archivePublicUploadToEvidence error:", err);
    return null;
  }
}

export async function archiveTextEvidence(params: {
  userId?: string | null;
  userFullName?: string | null;
  userPhone?: string | null;
  userContact?: string | null;
  propertyId?: number | null;
  propertyTitle?: string | null;
  violationType: "abusive_text" | "nsfw_image" | "both" | "fraud";
  textSnapshot: string;
  nsfwScore?: number | null;
  ipAddress?: string | null;
  adminNote?: string | null;
}) {
  return prisma.evidenceRecord.create({
    data: {
      userId: params.userId ?? null,
      userFullName: params.userFullName ?? null,
      userPhone: canonicalizePhone(params.userPhone || params.userContact),
      userContact: params.userContact ?? null,
      propertyId: params.propertyId ?? null,
      propertyTitle: params.propertyTitle ?? null,
      violationType: params.violationType,
      nsfwScore: params.nsfwScore ?? null,
      textSnapshot: params.textSnapshot.slice(0, 4000),
      ipAddress: params.ipAddress ?? null,
      status: "archived",
      adminNote: params.adminNote ?? null
    }
  });
}

export async function removePublicUploadFile(imageUrl: string): Promise<boolean> {
  const filePath = resolvePublicUploadFile(imageUrl);
  if (!filePath) return false;
  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Deletes a property cleanly and removes its local public uploaded images.
 * Optionally archives evidence first (image + text snapshot).
 */
export async function deletePropertyAndMedia(params: {
  propertyId: number;
  adminUser: { id: string; fullName: string; role: string };
  archiveFirst?: boolean;
  blacklistUser?: boolean;
  sendLegalSms?: boolean;
  notifyNetwork?: boolean;
  suspendOtherListings?: boolean;
  reason?: string;
  ipAddress?: string | null;
}) {
  const property = await prisma.property.findUnique({
    where: { id: params.propertyId },
    include: {
      user: { select: { id: true, fullName: true, phone: true, contact: true, role: true } },
      moderationAnalysis: true
    }
  });

  if (!property) {
    return { notFound: true as const };
  }

  // Safety guard: never allow auto-blacklisting an admin account
  const isTargetAdmin = property.user?.role === "admin";
  let imageUrls: string[] = [];
  try {
    const parsed = JSON.parse(property.images || "[]");
    if (Array.isArray(parsed)) {
      imageUrls = parsed.filter((u): u is string => typeof u === "string");
    }
  } catch {
    imageUrls = [];
  }

  let reasonsList: Array<{ code?: string; detailFa?: string }> = [];
  try {
    const parsed = JSON.parse(property.moderationAnalysis?.reasonsJson || "[]");
    if (Array.isArray(parsed)) reasonsList = parsed;
  } catch {
    reasonsList = [];
  }

  const hasNsfw = reasonsList.some((r) => r.code?.startsWith("nsfw_image"));
  const hasAbusive = reasonsList.some((r) => r.code === "abusive_language");
  const violationType: "nsfw_image" | "abusive_text" | "both" | "fraud" =
    hasNsfw && hasAbusive
      ? "both"
      : hasNsfw
      ? "nsfw_image"
      : hasAbusive
      ? "abusive_text"
      : "fraud";

  const textSnapshot = `عنوان: ${property.title}\n\nتوضیحات:\n${property.description}`;
  const createdEvidenceIds: string[] = [];
  const finalReason =
    params.reason?.trim() ||
    (hasNsfw
      ? "انتشار تصویر مستهجن یا غیراخلاقی"
      : hasAbusive
      ? "استفاده از الفاظ رکیک و غیراخلاقی"
      : "نقض شدید قوانین سامانه یه‌خونه");

  // 1. Archive evidence BEFORE deleting public files
  if (params.archiveFirst) {
    const localImages = imageUrls.filter((u) => u.startsWith("/uploads/"));
    if (localImages.length > 0) {
      for (const url of localImages.slice(0, 6)) {
        const rec = await archivePublicUploadToEvidence({
          imageUrl: url,
          userId: property.userId,
          userFullName: property.user?.fullName || property.agentName,
          userPhone: property.user?.phone || property.agentPhone,
          userContact: property.user?.contact,
          propertyId: property.id,
          propertyTitle: property.title,
          violationType,
          nsfwScore: property.moderationAnalysis ? property.moderationAnalysis.riskScore / 100 : null,
          textSnapshot,
          ipAddress: params.ipAddress,
          adminNote: finalReason
        });
        if (rec) createdEvidenceIds.push(rec.id);
      }
    }

    if (createdEvidenceIds.length === 0) {
      const textRec = await archiveTextEvidence({
        userId: property.userId,
        userFullName: property.user?.fullName || property.agentName,
        userPhone: property.user?.phone || property.agentPhone,
        userContact: property.user?.contact,
        propertyId: property.id,
        propertyTitle: property.title,
        violationType,
        textSnapshot,
        nsfwScore: property.moderationAnalysis ? property.moderationAnalysis.riskScore / 100 : null,
        ipAddress: params.ipAddress,
        adminNote: finalReason
      });
      createdEvidenceIds.push(textRec.id);
    }
  }

  // 2. Blacklist user + revoke mobile tokens + send legal SMS + neutral in-system network alerts
  let blacklisted = false;
  let smsSent = false;
  let smsProvider = "";
  let notifiedAgencyManagers = 0;
  let notifiedRecentContacts = 0;
  let suspendedOtherListings = 0;

  if (params.blacklistUser && property.user && !isTargetAdmin) {
    const canonPhone =
      canonicalizePhone(property.user.phone) ||
      canonicalizePhone(property.user.contact) ||
      canonicalizePhone(property.agentPhone);
    const normContact = property.user.contact.includes("@")
      ? property.user.contact.trim().toLowerCase()
      : normalizeIranMobile(property.user.contact.trim());

    if (params.sendLegalSms !== false && canonPhone) {
      const smsRes = await sendAccountBanLegalNoticeSms({ phone: canonPhone });
      smsSent = smsRes.delivered;
      smsProvider = smsRes.provider;
    }

    // Avoid unique conflict on phone or contact
    const existing = await prisma.blacklistedIdentifier.findFirst({
      where: {
        OR: [
          ...(canonPhone ? [{ phone: canonPhone }] : []),
          { contact: normContact }
        ]
      }
    });

    if (existing) {
      await prisma.blacklistedIdentifier.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          reason: finalReason,
          evidenceId: createdEvidenceIds[0] || existing.evidenceId,
          bannedBy: params.adminUser.fullName,
          smsSent: existing.smsSent || smsSent
        }
      });
    } else {
      await prisma.blacklistedIdentifier.create({
        data: {
          phone: canonPhone,
          contact: normContact,
          userId: property.user.id,
          userName: property.user.fullName,
          reason: finalReason,
          evidenceId: createdEvidenceIds[0] || null,
          bannedBy: params.adminUser.fullName,
          isActive: true,
          smsSent
        }
      });
    }

    // Immediately invalidate all mobile refresh tokens for this user
    await prisma.refreshToken.updateMany({
      where: { userId: property.user.id, revokedAt: null },
      data: { revokedAt: new Date() }
    });

    // Notify affiliated agency & past-7-day contacts (in-system neutral notice ONLY, no violation details, no SMS)
    if (params.notifyNetwork !== false || params.suspendOtherListings) {
      const netRes = await notifyOffenderNetwork({
        offenderUserId: property.user.id,
        offenderFullName: property.user.fullName,
        adminActor: params.adminUser,
        excludePropertyId: property.id,
        suspendOtherListings: Boolean(params.suspendOtherListings)
      });
      notifiedAgencyManagers = netRes.notifiedAgencyManagers;
      notifiedRecentContacts = netRes.notifiedRecentContacts;
      suspendedOtherListings = netRes.suspendedOtherListings;
    }

    blacklisted = true;
  }

  // 3. Delete property from DB
  await prisma.property.delete({ where: { id: property.id } });

  // 4. Remove public copies of uploaded images from public/uploads/
  let removedFilesCount = 0;
  for (const url of imageUrls) {
    if (await removePublicUploadFile(url)) {
      removedFilesCount++;
    }
  }

  // 5. Record full audit log
  await recordAuditLog({
    actorId: params.adminUser.id,
    actorName: params.adminUser.fullName,
    actorRole: params.adminUser.role,
    action: "PROPERTY_DELETE",
    targetType: "Property",
    targetId: String(property.id),
    ipAddress: params.ipAddress ?? undefined,
    details: {
      propertyId: property.id,
      propertyTitle: property.title,
      archivedEvidenceIds: createdEvidenceIds,
      blacklisted,
      smsSent,
      smsProvider,
      notifiedAgencyManagers,
      notifiedRecentContacts,
      suspendedOtherListings,
      removedFilesCount,
      reason: finalReason
    }
  });

  return {
    notFound: false as const,
    propertyId: property.id,
    archivedEvidenceIds: createdEvidenceIds,
    blacklisted,
    smsSent,
    smsProvider,
    notifiedAgencyManagers,
    notifiedRecentContacts,
    suspendedOtherListings,
    removedFilesCount
  };
}

/**
 * Reusable standalone user ban/blacklist + token revocation + optional legal SMS + neutral network alerts.
 * Admin accounts are strictly protected from web-initiated banning.
 */
export async function banAndBlacklistUser(params: {
  userId: string;
  reason: string;
  adminUser: { id: string; fullName: string; role: string };
  evidenceId?: string | null;
  sendLegalSms?: boolean;
  notifyNetwork?: boolean;
  suspendOtherListings?: boolean;
}) {
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) throw new Error("USER_NOT_FOUND");
  if (user.role === "admin") throw new Error("CANNOT_BAN_ADMIN");

  const canonPhone = canonicalizePhone(user.phone) || canonicalizePhone(user.contact);
  const normContact = user.contact.includes("@")
    ? user.contact.trim().toLowerCase()
    : normalizeIranMobile(user.contact.trim());

  let smsSent = false;
  let smsProvider = "";
  if (params.sendLegalSms && canonPhone) {
    const smsRes = await sendAccountBanLegalNoticeSms({ phone: canonPhone });
    smsSent = smsRes.delivered;
    smsProvider = smsRes.provider;
  }

  const existing = await prisma.blacklistedIdentifier.findFirst({
    where: {
      OR: [...(canonPhone ? [{ phone: canonPhone }] : []), { contact: normContact }]
    }
  });

  if (existing) {
    await prisma.blacklistedIdentifier.update({
      where: { id: existing.id },
      data: {
        isActive: true,
        userId: user.id,
        userName: user.fullName,
        reason: params.reason,
        evidenceId: params.evidenceId || existing.evidenceId,
        bannedBy: params.adminUser.fullName,
        smsSent: existing.smsSent || smsSent
      }
    });
  } else {
    await prisma.blacklistedIdentifier.create({
      data: {
        phone: canonPhone,
        contact: normContact,
        userId: user.id,
        userName: user.fullName,
        reason: params.reason,
        evidenceId: params.evidenceId || null,
        bannedBy: params.adminUser.fullName,
        isActive: true,
        smsSent
      }
    });
  }

  const revoked = await prisma.refreshToken.updateMany({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() }
  });

  let notifiedAgencyManagers = 0;
  let notifiedRecentContacts = 0;
  let suspendedOtherListings = 0;
  if (params.notifyNetwork !== false || params.suspendOtherListings) {
    const netRes = await notifyOffenderNetwork({
      offenderUserId: user.id,
      offenderFullName: user.fullName,
      adminActor: params.adminUser,
      suspendOtherListings: Boolean(params.suspendOtherListings)
    });
    notifiedAgencyManagers = netRes.notifiedAgencyManagers;
    notifiedRecentContacts = netRes.notifiedRecentContacts;
    suspendedOtherListings = netRes.suspendedOtherListings;
  }

  return {
    smsSent,
    smsProvider,
    revokedTokens: revoked.count,
    notifiedAgencyManagers,
    notifiedRecentContacts,
    suspendedOtherListings
  };
}
