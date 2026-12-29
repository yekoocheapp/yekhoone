/**
 * In-memory sliding window rate limiter for YeKhoone API routes.
 * Mitigates brute-force attacks, endpoint spam, and resource exhaustion.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const MAX_STORE_KEYS = 25_000;
const rateLimitStore = new Map<string, RateLimitRecord>();

// Clean up stale records periodically (every 5 minutes)
if (typeof setInterval !== "undefined") {
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      // Keep only timestamps from the last 1 hour max
      record.timestamps = record.timestamps.filter((ts) => now - ts < 3600000);
      if (record.timestamps.length === 0) {
        rateLimitStore.delete(key);
      }
    }
  }, 300000);

  // Allow Node process to exit cleanly without waiting for this interval
  if (cleanupTimer && typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetMs: number;
}

/**
 * Check whether a given identifier has exceeded the allowed rate limit within the time window.
 *
 * @param key Unique key, e.g. `signin:${ip}` or `invitations:${userId}`
 * @param maxRequests Maximum requests allowed in the window
 * @param windowMs Time window in milliseconds
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  let record = rateLimitStore.get(key);
  if (!record) {
    // Bound store size against IP-spray memory exhaustion
    if (rateLimitStore.size >= MAX_STORE_KEYS) {
      const oldestKey = rateLimitStore.keys().next().value;
      if (oldestKey !== undefined) {
        rateLimitStore.delete(oldestKey);
      }
    }
    record = { timestamps: [] };
    rateLimitStore.set(key, record);
  }

  // Filter out timestamps outside the sliding window
  record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

  if (record.timestamps.length >= maxRequests) {
    const oldest = record.timestamps[0];
    const resetMs = Math.max(0, oldest + windowMs - now);
    return {
      success: false,
      limit: maxRequests,
      remaining: 0,
      resetMs,
    };
  }

  record.timestamps.push(now);
  const remaining = maxRequests - record.timestamps.length;

  return {
    success: true,
    limit: maxRequests,
    remaining,
    resetMs: windowMs,
  };
}

function sanitizeIpToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^\[|\]$/g, "");
  if (!trimmed || trimmed.length > 45) return null;
  // Allow IPv4, IPv6, and IPv4-mapped IPv6 characters only
  if (!/^[0-9a-fA-F:.]+$/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Helper to extract client IP from Next.js request headers safely.
 * Mitigates X-Forwarded-For spoofing by trusting proxy headers only when configured
 * (default: 1 trusted reverse-proxy hop taking the right-most appended hop).
 */
export function getClientIp(request: Request): string {
  const headers = request.headers;
  const trustProxy = (process.env.TRUST_PROXY || "").toLowerCase();

  if (trustProxy === "false" || trustProxy === "0") {
    return "127.0.0.1";
  }

  // Cloudflare single-source header (when explicitly behind CF or trusted proxy)
  if (trustProxy === "cloudflare") {
    const cfIp = sanitizeIpToken(headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  const realIp = sanitizeIpToken(headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const ips = forwardedFor
      .split(",")
      .map((ip) => sanitizeIpToken(ip))
      .filter((ip): ip is string => Boolean(ip));

    if (ips.length > 0) {
      // Behind N trusted reverse proxies, the real client IP sits at length - N
      const parsedHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || "1", 10);
      const trustedHops = Number.isFinite(parsedHops) && parsedHops >= 1 ? parsedHops : 1;
      const targetIndex = Math.max(0, ips.length - trustedHops);
      return ips[targetIndex];
    }
  }

  return "127.0.0.1";
}

/**
 * Returns lightweight store occupancy stats for telemetry/scale monitoring.
 */
export function getRateLimitStoreStats(): { keys: number; maxKeys: number } {
  return { keys: rateLimitStore.size, maxKeys: MAX_STORE_KEYS };
}

/**
 * Clear rate limit store (for test suite execution).
 */
export function resetRateLimitsForTesting(): void {
  rateLimitStore.clear();
}
