/**
 * Browser-safe shared types, constants, and pure helpers for the YeKhoone Online Neshasst Room.
 * Zero Node.js or Prisma imports so Client Components can safely import from here.
 */

export type NeshasstRoleSlot = "buyer" | "seller" | "agent" | "supervisor" | "admin";
export type NeshasstRoomMode = "direct_2p" | "agency_4p";
export type NeshasstPrivacyMode = "full_av" | "audio_only_clear" | "audio_only_disguised";

export const VALID_PRIVACY_MODES: readonly NeshasstPrivacyMode[] = [
  "full_av",
  "audio_only_clear",
  "audio_only_disguised"
] as const;

export interface NeshasstMediaPolicy {
  allowVideo: boolean;
  disguiseVoice: boolean;
  allowScreenShare: boolean;
}

export interface NeshasstMinutes {
  version: number;
  agreedPriceTomans: string;
  depositTomans: string;
  rentTomans: string;
  paymentSchedule: string;
  handoverDate: string;
  deedTransferDate: string;
  specialConditions: string;
  updatedBy: string;
  updatedAt: string;
}

export interface NeshasstApprovalRecord {
  userId: string;
  fullName: string;
  roleSlot: NeshasstRoleSlot;
  approvedVersion: number;
  approvedAt: string;
}

export const EMPTY_NESHASST_MINUTES: NeshasstMinutes = {
  version: 1,
  agreedPriceTomans: "",
  depositTomans: "",
  rentTomans: "",
  paymentSchedule: "",
  handoverDate: "",
  deedTransferDate: "",
  specialConditions: "",
  updatedBy: "",
  updatedAt: ""
};

export function normalizePrivacyMode(raw?: string | null): NeshasstPrivacyMode {
  if (raw === "audio_only_clear" || raw === "audio_only_disguised") {
    return raw;
  }
  return "full_av";
}

export function getNeshasstRoleLabel(slot: string): string {
  switch (slot) {
    case "buyer":
      return "خریدار / متقاضی";
    case "seller":
      return "مالک / سازنده";
    case "agent":
      return "مشاور پرونده";
    case "supervisor":
      return "مدیر املاک / سرپرست رنج";
    case "admin":
      return "ناظر سامانه";
    default:
      return "شرکت‌کننده";
  }
}

export function getPrivacyModeLabel(mode: string): string {
  switch (mode) {
    case "audio_only_clear":
      return "فقط صوتی (بدون تصویر خریدار و فروشنده)";
    case "audio_only_disguised":
      return "صوتی ناشناس (قطع تصویر + تغییر صدای خریدار و فروشنده)";
    default:
      return "تصویری و صوتی کامل";
  }
}

/**
 * Hard mutual-exclusion media policy:
 * - Agent / Supervisor / Admin ALWAYS keep full natural video & natural voice.
 * - For Buyer & Seller:
 *   - full_av              => allowVideo: true,  disguiseVoice: false, allowScreenShare: true
 *   - audio_only_clear     => allowVideo: false, disguiseVoice: false, allowScreenShare: false
 *   - audio_only_disguised => allowVideo: false, disguiseVoice: true,  allowScreenShare: false
 */
export function getParticipantMediaPolicy(
  privacyMode: string,
  roleSlot: NeshasstRoleSlot
): NeshasstMediaPolicy {
  if (roleSlot === "agent" || roleSlot === "supervisor" || roleSlot === "admin") {
    return { allowVideo: true, disguiseVoice: false, allowScreenShare: true };
  }
  const mode = normalizePrivacyMode(privacyMode);
  if (mode === "audio_only_disguised") {
    return { allowVideo: false, disguiseVoice: true, allowScreenShare: false };
  }
  if (mode === "audio_only_clear") {
    return { allowVideo: false, disguiseVoice: false, allowScreenShare: false };
  }
  return { allowVideo: true, disguiseVoice: false, allowScreenShare: true };
}

/**
 * Masks Buyer & Seller real names from EACH OTHER when privacyMode !== "full_av".
 * Agents, Supervisors, and Admins always see real names.
 */
export function maskParticipantNameForViewer(
  targetName: string,
  targetSlot: string,
  viewerSlot: NeshasstRoleSlot,
  privacyMode: string
): string {
  if (normalizePrivacyMode(privacyMode) === "full_av") {
    return targetName;
  }
  if (viewerSlot === "buyer" && targetSlot === "seller") {
    return "فروشنده (محرمانه)";
  }
  if (viewerSlot === "seller" && targetSlot === "buyer") {
    return "خریدار (محرمانه)";
  }
  return targetName;
}

export function parseMinutesJson(raw?: string | null): NeshasstMinutes {
  if (!raw) return { ...EMPTY_NESHASST_MINUTES };
  try {
    const p = JSON.parse(raw) as Partial<NeshasstMinutes>;
    return {
      version: typeof p.version === "number" && p.version >= 1 ? Math.floor(p.version) : 1,
      agreedPriceTomans: typeof p.agreedPriceTomans === "string" ? p.agreedPriceTomans : "",
      depositTomans: typeof p.depositTomans === "string" ? p.depositTomans : "",
      rentTomans: typeof p.rentTomans === "string" ? p.rentTomans : "",
      paymentSchedule: typeof p.paymentSchedule === "string" ? p.paymentSchedule : "",
      handoverDate: typeof p.handoverDate === "string" ? p.handoverDate : "",
      deedTransferDate: typeof p.deedTransferDate === "string" ? p.deedTransferDate : "",
      specialConditions: typeof p.specialConditions === "string" ? p.specialConditions : "",
      updatedBy: typeof p.updatedBy === "string" ? p.updatedBy : "",
      updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : ""
    };
  } catch {
    return { ...EMPTY_NESHASST_MINUTES };
  }
}

export function parseApprovalsJson(
  raw?: string | null
): Record<string, NeshasstApprovalRecord> {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as Record<string, NeshasstApprovalRecord>;
    if (!p || typeof p !== "object" || Array.isArray(p)) return {};
    return p;
  } catch {
    return {};
  }
}

export function canUserCreateNeshasst(role: string): boolean {
  return (
    role === "seller" ||
    role === "developer" ||
    role === "agent" ||
    role === "agency" ||
    role === "admin"
  );
}
