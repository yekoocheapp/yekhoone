import http from "node:http";
import https from "node:https";
import tls from "node:tls";

export const TELEGRAM_BOT_COMMANDS = [
  { command: "start", description: "منوی اصلی و راهنمای سریع یه خونه" },
  { command: "latest", description: "جدیدترین آگهی‌های ثبت‌شده امروز" },
  { command: "search", description: "جستجوی فوری (مثال: /search آپارتمان سعادت آباد)" },
  { command: "new", description: "ثبت گوش‌به‌زنگ جدید (مثال: /new آپارتمان فروش پونک)" },
  { command: "alerts", description: "مدیریت، توقف و حذف گوش‌به‌زنگ‌های من" },
  { command: "help", description: "راهنمای کامل دستورات ربات" }
];

const TRANSIENT_ERROR_RE =
  /timed out|timeout|ETIMEDOUT|ECONNRESET|ECONNABORTED|EAI_AGAIN|ENOTFOUND|EPIPE|socket hang up|TLS tunnel|proxy connection/i;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeToken(text) {
  return String(text || "").replace(/\/bot[^/]+\//g, "/bot<REDACTED>/");
}

function parseJsonObject(rawText) {
  try {
    const parsed = rawText ? JSON.parse(rawText) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function isCustomRelayUrl(rawBase) {
  const trimmed = String(rawBase || "").trim();
  if (!trimmed) return false;
  try {
    return new URL(trimmed).hostname.toLowerCase() !== "api.telegram.org";
  } catch {
    return false;
  }
}

export function resolveTelegramProxyUrl() {
  const explicit = (process.env.TELEGRAM_PROXY_URL || "").trim();
  if (explicit) return explicit;
  if (isCustomRelayUrl(process.env.TELEGRAM_API_BASE_URL)) return null;
  const ambient = (process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "").trim();
  return ambient || null;
}

export function describeTelegramTransport() {
  const rawBase = (process.env.TELEGRAM_API_BASE_URL || "").trim();
  const proxy = resolveTelegramProxyUrl();
  if (proxy) {
    try {
      const u = new URL(proxy);
      return `proxy (${u.protocol}//${u.host})`;
    } catch {
      return "proxy";
    }
  }
  if (isCustomRelayUrl(rawBase)) {
    return `relay (${rawBase.replace(/\/+$/, "")})`;
  }
  return "direct IPv4 (https://api.telegram.org)";
}

function postJsonDirect(endpointUrl, bodyStr, timeoutMs, label = "Telegram") {
  return new Promise((resolve, reject) => {
    const bodyBuffer = Buffer.from(bodyStr, "utf8");
    const isHttp = endpointUrl.protocol === "http:";
    const reqModule = isHttp ? http.request : https.request;
    const port = endpointUrl.port ? Number(endpointUrl.port) : isHttp ? 80 : 443;

    let settled = false;
    let req = null;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req?.destroy();
      reject(new Error(`${label} request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(new Error(sanitizeToken(err.message)));
      else resolve(result);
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
        const chunks = [];
        res.on("data", (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on("error", (err) => finish(err));
        res.on("end", () => {
          const rawText = Buffer.concat(chunks).toString("utf8");
          finish(null, { status: res.statusCode || 500, data: parseJsonObject(rawText) });
        });
      }
    );

    req.on("error", (err) => {
      const code = err.code ? `${err.code}: ` : "";
      finish(new Error(`${label} network error (${code}${err.message})`));
    });

    req.write(bodyBuffer);
    req.end();
  });
}

function postJsonViaHttpProxy(endpointUrl, proxyUrl, bodyStr, timeoutMs) {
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
    let activeSocket = null;
    let connectReq = null;
    let targetReq = null;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      targetReq?.destroy();
      connectReq?.destroy();
      activeSocket?.destroy();
      reject(new Error(`Telegram proxy request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(new Error(sanitizeToken(err.message)));
      else resolve(result);
    };

    const headers = { Host: `${endpointUrl.hostname}:${targetPort}` };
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
          createConnection: () => activeSocket ?? socket
        },
        (targetRes) => {
          const chunks = [];
          targetRes.on("data", (chunk) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          targetRes.on("error", (err) => finish(err));
          targetRes.on("end", () => {
            const rawText = Buffer.concat(chunks).toString("utf8");
            finish(null, { status: targetRes.statusCode || 500, data: parseJsonObject(rawText) });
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

export async function postJsonDirectWithRetry(endpoint, payload, timeoutMs = 20000, opts = {}) {
  const bodyStr = JSON.stringify(payload);
  const endpointUrl = new URL(endpoint);
  const maxRetries = opts.maxRetries ?? 2;
  const label = opts.label || "Bot API";
  const backoffs = [800, 1800, 3000];

  let lastError = null;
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

export async function telegramJsonPost(endpoint, payload, timeoutMs = 20000, opts = {}) {
  const proxyRaw = resolveTelegramProxyUrl();
  const bodyStr = JSON.stringify(payload);
  const endpointUrl = new URL(endpoint);
  const maxRetries = opts.maxRetries ?? 2;
  const backoffs = [800, 1800, 3000];

  let proxyUrl = null;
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

  let lastError = null;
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
