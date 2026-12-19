import crypto from "node:crypto";

/**
 * Constant-time string comparison using SHA-256 digests so neither content nor length
 * leaks via timing side channels.
 */
export function timingSafeEqualStrings(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash("sha256").update(provided, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Meta WhatsApp Cloud API `X-Hub-Signature-256` header (`sha256=<hex>`).
 */
export function verifyMetaHubSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const trimmed = signatureHeader.trim();
  if (!trimmed.startsWith("sha256=")) return false;
  const expectedSig = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex")}`;
  return timingSafeEqualStrings(trimmed, expectedSig);
}
