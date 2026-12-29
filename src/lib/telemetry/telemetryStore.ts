/**
 * Ultra-lightweight, bounded in-memory telemetry ring buffer.
 * Zero DB overhead on hot request paths; stores rolling API timings and AI scan latencies.
 */

export type TelemetryDomain =
  | "chat_notifications"
  | "neshasst_webrtc"
  | "ai_moderation"
  | "listings_search"
  | "database_core"
  | "core_runtime";

export interface TelemetrySample {
  ts: number;
  domain: TelemetryDomain;
  route: string;
  durationMs: number;
  statusCode: number;
}

export interface AiScanSample {
  ts: number;
  durationMs: number;
  failed: boolean;
}

export interface DomainTelemetrySummary {
  domain: TelemetryDomain;
  count: number;
  rpm: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  errorCount: number;
  errorRatePct: number;
}

export interface RollingTelemetrySummary {
  windowMinutes: number;
  sampleCount: number;
  rpmTotal: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  errorRatePct: number;
  byDomain: Record<string, DomainTelemetrySummary>;
  aiScansLastHour: number;
  aiAvgLatencyMs: number;
  aiP95LatencyMs: number;
  aiErrorCountLastHour: number;
}

interface TelemetryStoreState {
  apiSamples: TelemetrySample[];
  aiSamples: AiScanSample[];
  startedAt: number;
}

const MAX_API_SAMPLES = 2_000;
const MAX_AI_SAMPLES = 500;
const API_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const AI_WINDOW_MS = 60 * 60 * 1000; // 60 minutes

const globalForTelemetry = globalThis as unknown as {
  __yekhooneTelemetryStore?: TelemetryStoreState;
};

function getStore(): TelemetryStoreState {
  if (!globalForTelemetry.__yekhooneTelemetryStore) {
    globalForTelemetry.__yekhooneTelemetryStore = {
      apiSamples: [],
      aiSamples: [],
      startedAt: Date.now(),
    };
  }
  return globalForTelemetry.__yekhooneTelemetryStore;
}

function calcP95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return Math.round(sorted[idx] * 10) / 10;
}

function calcAvg(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

/**
 * Records a single API request timing in O(1) amortized time. Never throws.
 */
export function recordApiTelemetry(entry: {
  domain: TelemetryDomain;
  route: string;
  durationMs: number;
  statusCode: number;
}): void {
  try {
    const store = getStore();
    const safeDuration = Number.isFinite(entry.durationMs)
      ? Math.max(0, Math.min(120_000, entry.durationMs))
      : 0;
    store.apiSamples.push({
      ts: Date.now(),
      domain: entry.domain,
      route: entry.route.slice(0, 80),
      durationMs: safeDuration,
      statusCode: Number.isFinite(entry.statusCode) ? entry.statusCode : 200,
    });
    if (store.apiSamples.length > MAX_API_SAMPLES) {
      store.apiSamples.splice(0, store.apiSamples.length - MAX_API_SAMPLES);
    }
  } catch {
    // Telemetry must never interrupt user traffic
  }
}

/**
 * Records an AI/NSFW moderation scan timing. Never throws.
 */
export function recordAiScanTelemetry(durationMs: number, failed = false): void {
  try {
    const store = getStore();
    const safeDuration = Number.isFinite(durationMs)
      ? Math.max(0, Math.min(120_000, durationMs))
      : 0;
    store.aiSamples.push({
      ts: Date.now(),
      durationMs: safeDuration,
      failed,
    });
    if (store.aiSamples.length > MAX_AI_SAMPLES) {
      store.aiSamples.splice(0, store.aiSamples.length - MAX_AI_SAMPLES);
    }
  } catch {
    // Never interrupt moderation flow
  }
}

/**
 * Computes rolling latency, RPM, error rate, and per-domain stats from memory.
 */
export function getRollingTelemetrySummary(): RollingTelemetrySummary {
  const store = getStore();
  const now = Date.now();
  const apiCutoff = now - API_WINDOW_MS;
  const aiCutoff = now - AI_WINDOW_MS;

  // Trim expired samples lazily
  if (store.apiSamples.length > 0 && store.apiSamples[0].ts < apiCutoff) {
    store.apiSamples = store.apiSamples.filter((s) => s.ts >= apiCutoff);
  }
  if (store.aiSamples.length > 0 && store.aiSamples[0].ts < aiCutoff) {
    store.aiSamples = store.aiSamples.filter((s) => s.ts >= aiCutoff);
  }

  const samples = store.apiSamples;
  const effectiveMinutes = Math.max(
    1,
    Math.min(15, (now - store.startedAt) / 60_000)
  );

  const allDurations = samples.map((s) => s.durationMs);
  const totalErrors = samples.filter((s) => s.statusCode >= 500).length;

  const domainBuckets = new Map<TelemetryDomain, TelemetrySample[]>();
  for (const s of samples) {
    const list = domainBuckets.get(s.domain) || [];
    list.push(s);
    domainBuckets.set(s.domain, list);
  }

  const byDomain: Record<string, DomainTelemetrySummary> = {};
  for (const [domain, list] of domainBuckets.entries()) {
    const durs = list.map((s) => s.durationMs);
    const errs = list.filter((s) => s.statusCode >= 500).length;
    byDomain[domain] = {
      domain,
      count: list.length,
      rpm: Math.round((list.length / effectiveMinutes) * 10) / 10,
      avgLatencyMs: calcAvg(durs),
      p95LatencyMs: calcP95(durs),
      errorCount: errs,
      errorRatePct:
        list.length > 0 ? Math.round((errs / list.length) * 1000) / 10 : 0,
    };
  }

  const aiDurations = store.aiSamples.map((s) => s.durationMs);
  const aiErrors = store.aiSamples.filter((s) => s.failed).length;

  return {
    windowMinutes: Math.round(effectiveMinutes * 10) / 10,
    sampleCount: samples.length,
    rpmTotal: Math.round((samples.length / effectiveMinutes) * 10) / 10,
    avgLatencyMs: calcAvg(allDurations),
    p95LatencyMs: calcP95(allDurations),
    errorRatePct:
      samples.length > 0
        ? Math.round((totalErrors / samples.length) * 1000) / 10
        : 0,
    byDomain,
    aiScansLastHour: store.aiSamples.length,
    aiAvgLatencyMs: calcAvg(aiDurations),
    aiP95LatencyMs: calcP95(aiDurations),
    aiErrorCountLastHour: aiErrors,
  };
}

/**
 * Measures real Node.js event loop lag (ms) using high-resolution timer.
 */
export function measureEventLoopLagMs(): Promise<number> {
  const start = performance.now();
  return new Promise((resolve) => {
    setTimeout(() => {
      const lag = Math.max(0, performance.now() - start);
      resolve(Math.round(lag * 10) / 10);
    }, 0);
  });
}
