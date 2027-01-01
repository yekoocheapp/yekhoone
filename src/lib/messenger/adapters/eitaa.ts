import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { getPublicSiteUrl, normalizePersianText } from "../formatter";
import type {
  FormattedPropertyMessage,
  MessengerAdapter,
  MessengerSendResult,
  PlatformReadinessStatus
} from "../types";

const MAX_EITAA_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_EXT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp"
};
const EITAA_PUBLIC_USERNAME_RE = /^[A-Za-z][A-Za-z0-9_]{2,63}$/;
const TRANSIENT_ERROR_RE =
  /timed out|timeout|ETIMEDOUT|ECONNRESET|ECONNABORTED|EAI_AGAIN|ENOTFOUND|EPIPE|socket hang up/i;

export function normalizeEitaaChatId(raw: string): string {
  return String(raw || "").trim().replace(/^@+/, "");
}

function sanitizeEitaaToken(text: string): string {
  return String(text || "")
    .replace(/\/api\/[^/]+\//g, "/api/<REDACTED>/")
    .replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot<REDACTED>");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonObject(rawText: string): Record<string, unknown> {
  try {
    const parsed = rawText ? JSON.parse(rawText) : {};
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function postEitaaDirectOnce(
  endpointUrl: URL,
  bodyBuffer: Buffer,
  contentType: string,
  timeoutMs: number
): Promise<{ status: number; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const isHttp = endpointUrl.protocol === "http:";
    const reqModule = isHttp ? http.request : https.request;
    const port = endpointUrl.port
      ? Number(endpointUrl.port)
      : isHttp
        ? 80
        : 443;

    let settled = false;
    let req: http.ClientRequest | null = null;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req?.destroy();
      reject(new Error(`Eitaa request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = (
      err: Error | null,
      result?: { status: number; data: Record<string, unknown> }
    ) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        reject(new Error(sanitizeEitaaToken(err.message)));
      } else if (result) {
        resolve(result);
      }
    };

    req = reqModule(
      {
        hostname: endpointUrl.hostname,
        port,
        path: `${endpointUrl.pathname}${endpointUrl.search}`,
        method: "POST",
        family: 4,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(bodyBuffer.byteLength),
          Connection: "close"
        }
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on("error", (err) => finish(err));
        res.on("end", () => {
          const rawText = Buffer.concat(chunks).toString("utf8");
          finish(null, {
            status: res.statusCode || 500,
            data: parseJsonObject(rawText)
          });
        });
      }
    );

    req.on("error", (err: NodeJS.ErrnoException) => {
      const code = err.code ? `${err.code}: ` : "";
      finish(new Error(`Eitaa network error (${code}${err.message})`));
    });

    req.write(bodyBuffer);
    req.end();
  });
}

async function postEitaaDirectWithRetry(
  endpoint: string,
  bodyBuffer: Buffer,
  contentType: string,
  timeoutMs = 20000,
  maxRetries = 2
): Promise<{ status: number; data: Record<string, unknown> }> {
  const endpointUrl = new URL(endpoint);
  const backoffs = [800, 1800, 3000];
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await postEitaaDirectOnce(endpointUrl, bodyBuffer, contentType, timeoutMs);
      if (res.status >= 500 && attempt < maxRetries) {
        await sleep(backoffs[Math.min(attempt, backoffs.length - 1)]);
        continue;
      }
      return res;
    } catch (err) {
      const normalized = err instanceof Error ? err : new Error("Eitaa request failed");
      lastError = new Error(sanitizeEitaaToken(normalized.message));
      if (attempt < maxRetries && TRANSIENT_ERROR_RE.test(lastError.message)) {
        await sleep(backoffs[Math.min(attempt, backoffs.length - 1)]);
        continue;
      }
      throw lastError;
    }
  }

  throw lastError || new Error("Eitaa request failed");
}

function buildMultipartFormBuffer(
  fields: Array<{ name: string; value: string }>,
  file: { name: string; filename: string; contentType: string; bytes: Uint8Array }
): { body: Buffer; contentType: string } {
  const boundary = `----YeKhooneEitaa${crypto.randomBytes(12).toString("hex")}`;
  const parts: Buffer[] = [];
  const safeFilename = path.basename(file.filename).replace(/["\r\n]/g, "_") || "image.jpg";

  for (const field of fields) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${field.name}"\r\n\r\n` +
          `${field.value}\r\n`,
        "utf8"
      )
    );
  }

  parts.push(
    Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${file.name}"; filename="${safeFilename}"\r\n` +
        `Content-Type: ${file.contentType}\r\n\r\n`,
      "utf8"
    )
  );
  parts.push(Buffer.from(file.bytes));
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"));

  return {
    body: Buffer.concat(parts),
    contentType: `multipart/form-data; boundary=${boundary}`
  };
}

function isPublicHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function loadPropertyImageForEitaa(
  photoUrl: string
): Promise<{ bytes: Uint8Array; mimeType: string; fileName: string } | null> {
  if (!photoUrl) return null;

  // 1. Try reading local static asset inside public/ (e.g., /uploads/... or /tehran-night-hero.jpg)
  let localRelPath: string | null = null;
  if (photoUrl.startsWith("/") && !photoUrl.startsWith("/api/")) {
    localRelPath = photoUrl.split("?")[0];
  } else {
    try {
      const parsed = new URL(photoUrl);
      const siteHost = new URL(getPublicSiteUrl()).hostname.toLowerCase();
      if (
        (parsed.hostname.toLowerCase() === siteHost ||
          parsed.hostname.toLowerCase() === "localhost" ||
          parsed.hostname.toLowerCase() === "127.0.0.1") &&
        !parsed.pathname.startsWith("/api/")
      ) {
        localRelPath = parsed.pathname;
      }
    } catch {
      // ignore invalid URL
    }
  }

  if (localRelPath) {
    try {
      const decoded = decodeURIComponent(localRelPath).replace(/^\/+/, "");
      const ext = path.extname(decoded).toLowerCase();
      const mimeType = ALLOWED_IMAGE_EXT_MIME[ext];
      if (mimeType) {
        const publicRoot = path.resolve(process.cwd(), "public");
        const resolved = path.resolve(publicRoot, decoded);
        if (resolved.startsWith(publicRoot + path.sep)) {
          const stat = await fs.stat(resolved);
          if (stat.isFile() && stat.size > 0 && stat.size <= MAX_EITAA_IMAGE_BYTES) {
            const buf = await fs.readFile(resolved);
            return {
              bytes: new Uint8Array(buf),
              mimeType,
              fileName: path.basename(resolved)
            };
          }
        }
      }
    } catch {
      // fallback to remote fetch if applicable
    }
  }

  // 2. Fallback: fetch from a safe public http(s) URL
  if (!isPublicHttpUrl(photoUrl)) return null;
  try {
    const res = await fetch(photoUrl, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const rawContentType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!rawContentType.startsWith("image/")) return null;
    const contentLen = Number(res.headers.get("content-length") || "0");
    if (contentLen > MAX_EITAA_IMAGE_BYTES) return null;

    const ab = await res.arrayBuffer();
    if (ab.byteLength === 0 || ab.byteLength > MAX_EITAA_IMAGE_BYTES) return null;

    const ext =
      rawContentType === "image/png"
        ? ".png"
        : rawContentType === "image/webp"
          ? ".webp"
          : ".jpg";

    return {
      bytes: new Uint8Array(ab),
      mimeType: rawContentType,
      fileName: `yekhoone-property${ext}`
    };
  } catch {
    return null;
  }
}

async function sendEitaaFile(
  chatId: string,
  photoUrl: string,
  caption: string
): Promise<MessengerSendResult> {
  const token = getEitaaToken();
  if (!token) {
    return {
      ok: false,
      skipped: true,
      reason: "EITAA_BOT_TOKEN is not configured"
    };
  }

  const image = await loadPropertyImageForEitaa(photoUrl);
  if (!image) {
    return { ok: false, error: "image_unavailable" };
  }

  const endpoint = `${getEitaaBaseUrl()}/${encodeURIComponent(token)}/sendFile`;
  const normalizedChatId = normalizeEitaaChatId(chatId);
  const { body, contentType } = buildMultipartFormBuffer(
    [
      { name: "chat_id", value: normalizedChatId },
      { name: "caption", value: caption }
    ],
    {
      name: "file",
      filename: image.fileName,
      contentType: image.mimeType,
      bytes: image.bytes
    }
  );

  try {
    const { status, data } = await postEitaaDirectWithRetry(
      endpoint,
      body,
      contentType,
      25000,
      1
    );
    const parsed = data as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (status < 200 || status >= 300 || parsed.ok === false) {
      return {
        ok: false,
        error: parsed.description || `Eitaa HTTP ${status}`,
        raw: parsed
      };
    }
    return {
      ok: true,
      externalMessageId: parsed.result?.message_id
        ? String(parsed.result.message_id)
        : undefined,
      raw: parsed
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeEitaaToken(
        err instanceof Error ? err.message : "Eitaa sendFile request failed"
      )
    };
  }
}

function getEitaaToken(): string {
  return (process.env.EITAA_BOT_TOKEN || "").trim();
}

function getEitaaBaseUrl(): string {
  const custom = process.env.EITAA_API_BASE_URL?.trim();
  return (custom || "https://eitaayar.ir/api").replace(/\/+$/, "");
}

export function resolveEitaaBroadcastChannels(province?: string, city?: string): string[] {
  const targets = new Set<string>();
  const defaultChat = (process.env.EITAA_DEFAULT_CHAT_ID || "").trim();
  if (defaultChat) targets.add(defaultChat);

  const rawMap = process.env.EITAA_CHANNEL_MAP_JSON?.trim();
  if (rawMap) {
    try {
      const parsed = JSON.parse(rawMap) as Record<string, string>;
      const normProv = normalizePersianText(province);
      const normCity = normalizePersianText(city);
      for (const [key, channelId] of Object.entries(parsed)) {
        const normKey = normalizePersianText(key);
        if (channelId && (normKey === normProv || normKey === normCity)) {
          targets.add(channelId.trim());
        }
      }
    } catch {
      // ignore invalid JSON map
    }
  }
  return Array.from(targets);
}

async function sendEitaaMessage(
  chatId: string,
  text: string
): Promise<MessengerSendResult> {
  const token = getEitaaToken();
  if (!token) {
    return {
      ok: false,
      skipped: true,
      reason: "EITAA_BOT_TOKEN is not configured"
    };
  }

  const endpoint = `${getEitaaBaseUrl()}/${encodeURIComponent(token)}/sendMessage`;
  const form = new URLSearchParams();
  form.set("chat_id", normalizeEitaaChatId(chatId));
  form.set("text", text);
  const bodyBuffer = Buffer.from(form.toString(), "utf8");

  try {
    const { status, data } = await postEitaaDirectWithRetry(
      endpoint,
      bodyBuffer,
      "application/x-www-form-urlencoded",
      20000,
      2
    );
    const parsed = data as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    if (status < 200 || status >= 300 || parsed.ok === false) {
      return {
        ok: false,
        error: parsed.description || `Eitaa HTTP ${status}`,
        raw: parsed
      };
    }
    return {
      ok: true,
      externalMessageId: parsed.result?.message_id
        ? String(parsed.result.message_id)
        : undefined,
      raw: parsed
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeEitaaToken(
        err instanceof Error ? err.message : "Eitaa request failed"
      )
    };
  }
}

export const eitaaAdapter: MessengerAdapter = {
  platform: "eitaa",

  isConfigured() {
    return Boolean(getEitaaToken());
  },

  getStatus(): PlatformReadinessStatus {
    const configured = Boolean(getEitaaToken());
    const defaultChannel = process.env.EITAA_DEFAULT_CHAT_ID?.trim() || null;
    return {
      platform: "eitaa",
      label: "ایتا (Eitaa)",
      configured,
      botUsername: defaultChannel,
      driver: "eitaayar-api",
      supportsTwoWay: false,
      channelBroadcastConfigured:
        configured &&
        Boolean(defaultChannel || process.env.EITAA_CHANNEL_MAP_JSON?.trim()),
      setupHint:
        "توکن سرویس ایتایار (eitaayar.ir) را در EITAA_BOT_TOKEN و شناسه کانال را در EITAA_DEFAULT_CHAT_ID قرار دهید. مشاوران و کاربران هم می‌توانند شناسه کانال/گروه خود را متصل کنند."
    };
  },

  buildDeepLink() {
    const explicitUser = normalizeEitaaChatId(process.env.EITAA_PUBLIC_CHANNEL_USERNAME || "");
    if (explicitUser && EITAA_PUBLIC_USERNAME_RE.test(explicitUser)) {
      return `https://eitaa.com/${explicitUser}`;
    }
    const defaultChannel = normalizeEitaaChatId(process.env.EITAA_DEFAULT_CHAT_ID || "");
    if (defaultChannel && EITAA_PUBLIC_USERNAME_RE.test(defaultChannel)) {
      return `https://eitaa.com/${defaultChannel}`;
    }
    return null;
  },

  async sendText(recipientId, text) {
    return sendEitaaMessage(recipientId, text);
  },

  async sendPropertyCard(recipientId: string, card: FormattedPropertyMessage) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        skipped: true,
        reason: "EITAA_BOT_TOKEN is not configured"
      };
    }
    // Try sending photo + caption via Eitaayar sendFile, fall back to rich text sendMessage
    if (card.photoUrl) {
      const photoRes = await sendEitaaFile(recipientId, card.photoUrl, card.captionPlain);
      if (photoRes.ok) return photoRes;
    }
    return sendEitaaMessage(recipientId, card.captionPlain);
  }
};
