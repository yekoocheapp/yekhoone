import crypto from "node:crypto";
import { getJwtSecret } from "./env";
import { timingSafeEqualStrings } from "./webhookSecurity";

// Unambiguous alphanumeric alphabet (omits O, 0, I, 1, l)
const CHAR_POOL = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CAPTCHA_LENGTH = 5;
export const CAPTCHA_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_CONSUMED_NONCES = 10_000;

type ConsumedNonceMap = Map<string, number>; // nonce -> expiresAt ms

const globalForCaptcha = globalThis as unknown as {
  __yekhooneConsumedCaptchaNonces?: ConsumedNonceMap;
};

function getConsumedMap(): ConsumedNonceMap {
  if (!globalForCaptcha.__yekhooneConsumedCaptchaNonces) {
    globalForCaptcha.__yekhooneConsumedCaptchaNonces = new Map<string, number>();
  }
  return globalForCaptcha.__yekhooneConsumedCaptchaNonces;
}

function pruneConsumedNonces(now: number): void {
  const store = getConsumedMap();
  if (store.size < 250) return;
  for (const [nonce, exp] of store.entries()) {
    if (exp <= now) store.delete(nonce);
  }
  while (store.size > MAX_CONSUMED_NONCES) {
    const oldest = store.keys().next().value;
    if (!oldest) break;
    store.delete(oldest);
  }
}

export function normalizeCaptchaAnswer(raw: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return String(raw || "")
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)))
    .replace(/\s+/g, "")
    .toUpperCase();
}

function getCaptchaSigningSecret(): string {
  return `yekhoone_captcha_v1:${getJwtSecret()}`;
}

function hmacHex(secret: string, data: string): string {
  return crypto.createHmac("sha256", secret).update(data, "utf8").digest("hex");
}

function buildCaptchaSvg(code: string): string {
  const width = 156;
  const height = 44;
  const colors = ["#38bdf8", "#34d399", "#fbbf24", "#f472b6", "#a78bfa"];
  const curveColors = [
    "rgba(245, 158, 11, 0.45)",
    "rgba(56, 189, 248, 0.45)",
    "rgba(168, 85, 247, 0.45)"
  ];

  // Subtle background grid
  const gridLines: string[] = [];
  for (let x = 14; x < width; x += 16) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="rgba(148,163,184,0.08)" stroke-width="1"/>`);
  }
  for (let y = 11; y < height; y += 11) {
    gridLines.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="rgba(148,163,184,0.08)" stroke-width="1"/>`);
  }

  // Interference curves
  const curves: string[] = [];
  for (let i = 0; i < 3; i++) {
    const y1 = crypto.randomInt(4, height - 4);
    const cy1 = crypto.randomInt(2, height - 2);
    const cy2 = crypto.randomInt(2, height - 2);
    const y2 = crypto.randomInt(4, height - 4);
    curves.push(
      `<path d="M 0 ${y1} C ${Math.round(width * 0.3)} ${cy1}, ${Math.round(
        width * 0.7
      )} ${cy2}, ${width} ${y2}" fill="none" stroke="${curveColors[i]}" stroke-width="1.6"/>`
    );
  }

  // Noise dots
  const dots: string[] = [];
  for (let i = 0; i < 28; i++) {
    const cx = crypto.randomInt(4, width - 4);
    const cy = crypto.randomInt(4, height - 4);
    const r = (crypto.randomInt(7, 17) / 10).toFixed(1);
    dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(148,163,184,0.28)"/>`);
  }

  // Distorted characters
  const slotWidth = width / code.length;
  const glyphs: string[] = [];
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const x = Math.round(i * slotWidth + slotWidth / 2 + crypto.randomInt(-3, 4));
    const y = Math.round(height / 2 + 7 + crypto.randomInt(-3, 4));
    const angle = crypto.randomInt(-16, 17);
    const color = colors[i % colors.length];
    const fontSize = crypto.randomInt(21, 25);
    glyphs.push(
      `<text x="${x}" y="${y}" fill="${color}" font-size="${fontSize}" font-weight="900" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" text-anchor="middle" transform="rotate(${angle} ${x} ${y})">${ch}</text>`
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#090d16"/><stop offset="50%" stop-color="#0f172a"/><stop offset="100%" stop-color="#090d16"/></linearGradient></defs>`,
    `<rect width="${width}" height="${height}" rx="10" fill="url(#bg)"/>`,
    ...gridLines,
    ...curves,
    ...dots,
    ...glyphs,
    `</svg>`
  ].join("");
}

export interface GeneratedCaptchaChallenge {
  token: string;
  imageDataUri: string;
  expiresInSeconds: number;
}

/**
 * Generates a cryptographically random, server-signed one-time CAPTCHA challenge.
 * Plaintext answer is NEVER sent to the client — only rendered inside the SVG image.
 */
export function generateCaptchaChallenge(): GeneratedCaptchaChallenge {
  let code = "";
  for (let i = 0; i < CAPTCHA_LENGTH; i++) {
    code += CHAR_POOL[crypto.randomInt(0, CHAR_POOL.length)];
  }

  const nonce = crypto.randomBytes(12).toString("hex");
  const exp = Date.now() + CAPTCHA_TTL_MS;
  const secret = getCaptchaSigningSecret();
  const answerHash = hmacHex(secret, `ans:${nonce}:${code}`);

  const payloadB64 = Buffer.from(
    JSON.stringify({ n: nonce, h: answerHash, e: exp }),
    "utf8"
  ).toString("base64url");
  const signature = hmacHex(secret, `tok:${payloadB64}`);
  const token = `${payloadB64}.${signature}`;

  const svg = buildCaptchaSvg(code);
  const imageDataUri = `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;

  return {
    token,
    imageDataUri,
    expiresInSeconds: Math.floor(CAPTCHA_TTL_MS / 1000)
  };
}

export interface CaptchaVerifyResult {
  valid: boolean;
  error?: string;
}

/**
 * Verifies a server-signed CAPTCHA token and consumes its nonce (strict one-time use).
 */
export function verifyAndConsumeCaptcha(
  token: unknown,
  answer: unknown
): CaptchaVerifyResult {
  if (typeof token !== "string" || typeof answer !== "string") {
    return { valid: false, error: "لطفاً کد امنیتی ضد ربات را وارد کنید." };
  }

  const trimmedToken = token.trim();
  const normalizedAnswer = normalizeCaptchaAnswer(answer);
  if (!trimmedToken || normalizedAnswer.length !== CAPTCHA_LENGTH) {
    return { valid: false, error: "کد امنیتی وارد شده معتبر نیست. لطفاً مجدداً تلاش کنید." };
  }

  const parts = trimmedToken.split(".");
  if (parts.length !== 2) {
    return { valid: false, error: "توکن امنیتی نامعتبر است. لطفاً کد جدید دریافت کنید." };
  }

  const [payloadB64, providedSig] = parts;
  const secret = getCaptchaSigningSecret();
  const expectedSig = hmacHex(secret, `tok:${payloadB64}`);

  if (!timingSafeEqualStrings(providedSig, expectedSig)) {
    return { valid: false, error: "امضای کد امنیتی نامعتبر است. لطفاً کد جدید دریافت کنید." };
  }

  let parsed: { n?: string; h?: string; e?: number };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return { valid: false, error: "ساختار کد امنیتی نامعتبر است." };
  }

  const now = Date.now();
  if (!parsed.n || !parsed.h || typeof parsed.e !== "number") {
    return { valid: false, error: "کد امنیتی نامعتبر است." };
  }

  if (parsed.e <= now) {
    return { valid: false, error: "اعتبار کد امنیتی به پایان رسیده است. لطفاً کد جدید دریافت کنید." };
  }

  pruneConsumedNonces(now);
  const consumedStore = getConsumedMap();
  if (consumedStore.has(parsed.n)) {
    return { valid: false, error: "این کد امنیتی قبلاً مصرف شده است. لطفاً کد جدید دریافت کنید." };
  }

  // Consume nonce regardless of match so each token can only be tried once (prevents online guessing against one token)
  consumedStore.set(parsed.n, parsed.e);

  const candidateHash = hmacHex(secret, `ans:${parsed.n}:${normalizedAnswer}`);
  if (!timingSafeEqualStrings(candidateHash, parsed.h)) {
    return { valid: false, error: "کد امنیتی وارد شده نادرست است. لطفاً کد جدید را وارد نمایید." };
  }

  return { valid: true };
}
