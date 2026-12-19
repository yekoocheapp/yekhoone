import crypto from "node:crypto";
import QRCode from "qrcode";
import { getJwtSecret } from "./env";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BACKUP_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguous 0/O/1/I removed
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_WINDOW = 1; // ±30s clock skew tolerance

// One-time TOTP replay prevention store: prevents reusing the exact same 6-digit code in the same 30s window
const globalForTotpReplay = globalThis as unknown as {
  __yekhooneUsedTotpSteps?: Map<string, number>;
};
const usedTotpSteps =
  globalForTotpReplay.__yekhooneUsedTotpSteps ??
  (globalForTotpReplay.__yekhooneUsedTotpSteps = new Map<string, number>());

function pruneUsedTotpSteps(nowMs: number) {
  if (usedTotpSteps.size < 200) return;
  for (const [k, exp] of usedTotpSteps.entries()) {
    if (exp <= nowMs) usedTotpSteps.delete(k);
  }
}

export function encodeBase32(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error("Invalid Base32 TOTP secret");
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * Generates a cryptographically strong 160-bit Base32 TOTP secret (RFC 6238 compliant).
 */
export function generateTotpSecret(): string {
  return encodeBase32(crypto.randomBytes(20));
}

function getTotpEncryptionKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`yekhoone:totp-secret-enc:v1:${getJwtSecret()}`)
    .digest();
}

/**
 * Encrypts a Base32 TOTP secret with AES-256-GCM before storing in Prisma SQLite.
 */
export function encryptTotpSecret(base32Secret: string): string {
  const key = getTotpEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(base32Secret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts a stored AES-256-GCM TOTP secret.
 */
export function decryptTotpSecret(stored: string): string | null {
  try {
    const parts = stored.split(":");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const iv = Buffer.from(parts[1], "hex");
    const tag = Buffer.from(parts[2], "hex");
    const data = Buffer.from(parts[3], "hex");
    const key = getTotpEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Computes an RFC 6238 6-digit TOTP code for a given Base32 secret and counter step.
 */
export function computeTotpAtStep(base32Secret: string, counter: number): string {
  const secretBytes = decodeBase32(base32Secret);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac("sha1", secretBytes).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binCode % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

function normalizeDigits(raw: string): string {
  const persianDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  const arabicDigits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  let out = raw.trim();
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(persianDigits[i], "g"), String(i));
    out = out.replace(new RegExp(arabicDigits[i], "g"), String(i));
  }
  return out.replace(/[\s-]/g, "");
}

/**
 * Verifies a 6-digit TOTP code with ±1 step drift tolerance, constant-time compare,
 * and one-time replay protection per user/step.
 */
export function verifyTotpCode(params: {
  userId: string;
  base32Secret: string;
  code: string;
  nowMs?: number;
  preventReplay?: boolean;
}): boolean {
  const cleanCode = normalizeDigits(params.code);
  if (!/^\d{6}$/.test(cleanCode)) return false;

  const nowMs = params.nowMs ?? Date.now();
  const currentStep = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  const candidateBuf = Buffer.from(cleanCode, "utf8");

  for (let offset = -TOTP_WINDOW; offset <= TOTP_WINDOW; offset++) {
    const step = currentStep + offset;
    const expected = computeTotpAtStep(params.base32Secret, step);
    const expectedBuf = Buffer.from(expected, "utf8");
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      if (params.preventReplay !== false) {
        const replayKey = `${params.userId}:${step}`;
        pruneUsedTotpSteps(nowMs);
        if (usedTotpSteps.has(replayKey)) {
          return false;
        }
        usedTotpSteps.set(replayKey, nowMs + (TOTP_WINDOW + 2) * TOTP_STEP_SECONDS * 1000);
      }
      return true;
    }
  }

  return false;
}

/**
 * Builds an otpauth:// URI compatible with Google Authenticator, Authy, 1Password & Microsoft Authenticator.
 */
export function buildOtpAuthUri(params: {
  accountLabel: string;
  base32Secret: string;
  issuer?: string;
}): string {
  const issuer = params.issuer || "YeKhoone Admin";
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedAccount = encodeURIComponent(params.accountLabel);
  return `otpauth://totp/${encodedIssuer}:${encodedAccount}?secret=${params.base32Secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Generates an offline PNG Data URI QR code (never contacts external QR services).
 */
export async function generateOfflineQrDataUrl(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    type: "image/png",
    margin: 2,
    width: 240,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

function hashBackupCode(userId: string, normalizedCode: string): string {
  return crypto
    .createHmac("sha256", getJwtSecret())
    .update(`yekhoone:backup-code:v1:${userId}:${normalizedCode}`)
    .digest("hex");
}

/**
 * Generates 8 single-use recovery backup codes (e.g., `K4M9-7XPQ`) and their HMAC hashes.
 */
export function generateBackupCodes(userId: string, count = 8): {
  plainCodes: string[];
  hashedCodes: string[];
} {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let raw = "";
    for (let j = 0; j < 8; j++) {
      raw += BACKUP_CODE_ALPHABET[bytes[j] % BACKUP_CODE_ALPHABET.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4)}`;
    plainCodes.push(formatted);
    hashedCodes.push(hashBackupCode(userId, raw));
  }

  return { plainCodes, hashedCodes };
}

/**
 * Verifies a single-use recovery backup code and returns the remaining hash list if valid.
 */
export function consumeBackupCode(params: {
  userId: string;
  inputCode: string;
  storedHashesJson: string | null | undefined;
}): { matched: boolean; remainingHashes: string[] } {
  if (!params.storedHashesJson) {
    return { matched: false, remainingHashes: [] };
  }

  let stored: string[] = [];
  try {
    const parsed = JSON.parse(params.storedHashesJson);
    if (Array.isArray(parsed)) {
      stored = parsed.filter((x): x is string => typeof x === "string" && x.length > 0);
    }
  } catch {
    return { matched: false, remainingHashes: [] };
  }

  const normalized = params.inputCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (normalized.length < 8) {
    return { matched: false, remainingHashes: stored };
  }

  const candidateHash = Buffer.from(hashBackupCode(params.userId, normalized), "hex");
  let matchIndex = -1;
  for (let i = 0; i < stored.length; i++) {
    const expectedBuf = Buffer.from(stored[i], "hex");
    if (
      expectedBuf.length === candidateHash.length &&
      expectedBuf.length > 0 &&
      crypto.timingSafeEqual(candidateHash, expectedBuf)
    ) {
      matchIndex = i;
      break;
    }
  }

  if (matchIndex === -1) {
    return { matched: false, remainingHashes: stored };
  }

  const remainingHashes = stored.filter((_, idx) => idx !== matchIndex);
  return { matched: true, remainingHashes };
}
