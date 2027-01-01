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

/**
 * Verifies WAHA `X-Webhook-Hmac` signature (hex digest using `X-Webhook-Hmac-Algorithm`,
 * defaulting to `sha512`).
 */
export function verifyWahaHmacSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string,
  algorithmHeader?: string | null
): boolean {
  if (!signatureHeader || !secret) return false;
  const rawAlgo = (algorithmHeader || "sha512").trim().toLowerCase();
  const algo = rawAlgo === "sha256" ? "sha256" : rawAlgo === "sha512" ? "sha512" : null;
  if (!algo) return false;
  const expected = crypto
    .createHmac(algo, secret)
    .update(rawBody, "utf8")
    .digest("hex");
  return timingSafeEqualStrings(signatureHeader.trim().toLowerCase(), expected);
}
