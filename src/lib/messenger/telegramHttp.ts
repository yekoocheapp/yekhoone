import http from "node:http";
import https from "node:https";
import tls from "node:tls";

function sanitizeToken(text: string): string {
  return text.replace(/\/bot[^/]+\//g, "/bot<REDACTED>/");
}

function isCustomRelayUrl(rawBase?: string): boolean {
  const trimmed = (rawBase || "").trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return u.hostname.toLowerCase() !== "api.telegram.org";
  } catch {
    return false;
  }
}

/**
 * Resolves the HTTP(S) proxy URL for outbound Telegram API calls.
 * - Uses `TELEGRAM_PROXY_URL` explicitly if set (works even with custom relay URLs).
 * - Falls back to `HTTPS_PROXY` / `HTTP_PROXY` only when connecting directly to `api.telegram.org`.
 */
export function resolveTelegramProxyUrl(): string | null {
  const explicit = (process.env.TELEGRAM_PROXY_URL || "").trim();
  if (explicit) return explicit;

  if (isCustomRelayUrl(process.env.TELEGRAM_API_BASE_URL)) {
    return null;
  }

  const ambient = (process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "").trim();
  return ambient || null;
}

export interface TelegramHttpResponse {
  status: number;
  data: Record<string, unknown>;
}

const TRANSIENT_ERROR_RE =
  /timed out|timeout|ETIMEDOUT|ECONNRESET|ECONNABORTED|EAI_AGAIN|ENOTFOUND|EPIPE|socket hang up|TLS tunnel|proxy connection/i;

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

function postJsonDirect(
  endpointUrl: URL,
  bodyStr: string,
  timeoutMs: number,
  label = "Telegram"
): Promise<TelegramHttpResponse> {
  return new Promise((resolve, reject) => {
    const bodyBuffer = Buffer.from(bodyStr, "utf8");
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
      reject(new Error(`${label} request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = (err: Error | null, result?: TelegramHttpResponse) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        reject(new Error(sanitizeToken(err.message)));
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
          "Content-Type": "application/json",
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
      finish(new Error(`${label} network error (${code}${err.message})`));
    });

    req.write(bodyBuffer);
    req.end();
  });
}

function postJsonViaHttpProxy(
  endpointUrl: URL,
  proxyUrl: URL,
  bodyStr: string,
  timeoutMs: number
): Promise<TelegramHttpResponse> {
  return new Promise((resolve, reject) => {
    const targetPort = endpointUrl.port
      ? Number(endpointUrl.port)
      : endpointUrl.protocol === "http:"
        ? 80
        : 443;
    const proxyPort = proxyUrl.port
      ? Number(proxyUrl.port)
      : proxyUrl.protocol === "https:"
        ? 443
        : 80;

    let settled = false;
    let activeSocket: tls.TLSSocket | null = null;
    let connectReq: http.ClientRequest | null = null;
    let targetReq: http.ClientRequest | null = null;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      targetReq?.destroy();
      connectReq?.destroy();
      activeSocket?.destroy();
      reject(new Error(`Telegram proxy request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = (err: Error | null, result?: TelegramHttpResponse) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        reject(new Error(sanitizeToken(err.message)));
      } else if (result) {
        resolve(result);
      }
    };

    const headers: Record<string, string> = {
      Host: `${endpointUrl.hostname}:${targetPort}`
    };
    if (proxyUrl.username || proxyUrl.password) {
      const creds = `${decodeURIComponent(proxyUrl.username)}:${decodeURIComponent(proxyUrl.password)}`;
      headers["Proxy-Authorization"] = `Basic ${Buffer.from(creds).toString("base64")}`;
    }

    const proxyRequester = proxyUrl.protocol === "https:" ? https.request : http.request;
    connectReq = proxyRequester({
      hostname: proxyUrl.hostname,
      port: proxyPort,
      method: "CONNECT",
      path: `${endpointUrl.hostname}:${targetPort}`,
      headers
    });

    connectReq.on("error", (err) => {
      finish(new Error(`Telegram proxy connection failed: ${err.message}`));
    });

    connectReq.on("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        finish(new Error(`Telegram proxy CONNECT returned HTTP ${res.statusCode}`));
        return;
      }

      if (endpointUrl.protocol === "https:") {
        activeSocket = tls.connect({
          socket,
          servername: endpointUrl.hostname
        });
        activeSocket.on("error", (err) => {
          finish(new Error(`Telegram TLS tunnel error: ${err.message}`));
        });
      }

      const bodyBuffer = Buffer.from(bodyStr, "utf8");
      const reqModule = endpointUrl.protocol === "http:" ? http.request : https.request;
      targetReq = reqModule(
        {
          hostname: endpointUrl.hostname,
          port: targetPort,
          path: `${endpointUrl.pathname}${endpointUrl.search}`,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": String(bodyBuffer.byteLength),
            Connection: "close"
          },
          createConnection: () => (activeSocket ?? socket) as unknown as tls.TLSSocket
        },
        (targetRes) => {
          const chunks: Buffer[] = [];
          targetRes.on("data", (chunk: Buffer | string) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          targetRes.on("error", (err) => finish(err));
          targetRes.on("end", () => {
            const rawText = Buffer.concat(chunks).toString("utf8");
            finish(null, {
              status: targetRes.statusCode || 500,
              data: parseJsonObject(rawText)
            });
          });
        }
      );

      targetReq.on("error", (err) => finish(err));
      targetReq.write(bodyBuffer);
      targetReq.end();
    });

    connectReq.end();
  });
}

/**
 * Posts JSON directly over IPv4 `node:https` (never using `TELEGRAM_PROXY_URL` or ambient
 * proxies) with automatic retry on transient network/5xx errors. Suitable for domestic
 * Telegram-compatible Bot APIs such as Bale (`tapi.bale.ai`).
 */
export async function postJsonDirectWithRetry(
  endpoint: string,
  payload: Record<string, unknown>,
  timeoutMs = 20000,
  opts?: { maxRetries?: number; label?: string }
): Promise<TelegramHttpResponse> {
  const bodyStr = JSON.stringify(payload);
  const endpointUrl = new URL(endpoint);
  const maxRetries = opts?.maxRetries ?? 2;
  const label = opts?.label || "Bot API";
  const backoffs = [800, 1800, 3000];

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await postJsonDirect(endpointUrl, bodyStr, timeoutMs, label);
      if (res.status >= 500 && attempt < maxRetries) {
        await sleep(backoffs[Math.min(attempt, backoffs.length - 1)]);
        continue;
      }
      return res;
    } catch (err) {
      const normalized = err instanceof Error ? err : new Error(`${label} request failed`);
      lastError = new Error(sanitizeToken(normalized.message));
      if (attempt < maxRetries && TRANSIENT_ERROR_RE.test(lastError.message)) {
        await sleep(backoffs[Math.min(attempt, backoffs.length - 1)]);
        continue;
      }
      throw lastError;
    }
  }

  throw lastError || new Error(`${label} request failed`);
}

/**
 * Posts JSON to a Telegram Bot API endpoint using IPv4 `node:https` (avoiding undici's 10s
 * connectTimeout trap and IPv6 stalls on VPN tunnels), custom relay URL, or HTTP(S) proxy
 * `CONNECT` tunnel, with automatic retry on transient network/5xx errors.
 */
export async function telegramJsonPost(
  endpoint: string,
  payload: Record<string, unknown>,
  timeoutMs = 20000,
  opts?: { maxRetries?: number }
): Promise<TelegramHttpResponse> {
  const proxyRaw = resolveTelegramProxyUrl();
  const bodyStr = JSON.stringify(payload);
  const endpointUrl = new URL(endpoint);
  const maxRetries = opts?.maxRetries ?? 2;
  const backoffs = [800, 1800, 3000];

  let proxyUrl: URL | null = null;
  if (proxyRaw) {
    try {
      const parsed = new URL(proxyRaw);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        proxyUrl = parsed;
      }
    } catch {
      proxyUrl = null;
    }
  }

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = proxyUrl
        ? await postJsonViaHttpProxy(endpointUrl, proxyUrl, bodyStr, timeoutMs)
        : await postJsonDirect(endpointUrl, bodyStr, timeoutMs);

      if (res.status >= 500 && attempt < maxRetries) {
        await sleep(backoffs[Math.min(attempt, backoffs.length - 1)]);
        continue;
      }
      return res;
    } catch (err) {
      const normalized = err instanceof Error ? err : new Error("Telegram request failed");
      lastError = new Error(sanitizeToken(normalized.message));
      if (attempt < maxRetries && TRANSIENT_ERROR_RE.test(lastError.message)) {
        await sleep(backoffs[Math.min(attempt, backoffs.length - 1)]);
        continue;
      }
      throw lastError;
    }
  }

  throw lastError || new Error("Telegram request failed");
}
