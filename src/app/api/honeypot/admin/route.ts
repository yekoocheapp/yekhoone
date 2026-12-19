import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { recordAuditLog } from "@/lib/admin";

interface HoneypotAttemptState {
  count: number;
  lastAttemptMs: number;
  lastLoggedMs: number;
}

const MAX_TRACKED_IPS = 10_000;
const ATTEMPT_WINDOW_MS = 30 * 60 * 1000; // 30 min
const AUDIT_LOG_COOLDOWN_MS = 60 * 1000; // Max 1 AuditLog row per IP per minute (anti-log-flooding)

const globalForHoneypot = globalThis as unknown as {
  __yekhooneHoneypotIps?: Map<string, HoneypotAttemptState>;
};
const honeypotStore =
  globalForHoneypot.__yekhooneHoneypotIps ??
  (globalForHoneypot.__yekhooneHoneypotIps = new Map<string, HoneypotAttemptState>());

const SQLI_REGEX = /('|--|;|\/\*|\bunion\b|\bselect\b|\bor\s+1\s*=\s*1\b|\bdrop\b|\bsleep\s*\()/i;
const XSS_REGEX = /(<script|onerror\s*=|onload\s*=|javascript:|<svg)/i;
const COMMON_ADMIN_USERS = new Set([
  "admin",
  "administrator",
  "root",
  "superadmin",
  "super_admin",
  "sysadmin",
  "manager",
  "admin@yekhoone.ir",
  "admin@admin.com",
]);
const COMMON_WEAK_PASSWORDS = new Set([
  "admin",
  "admin123",
  "1234",
  "12345",
  "123456",
  "12345678",
  "password",
  "root",
  "qwerty",
  "toor",
  "111111",
  "000000",
]);

function classifyProbe(username: string, password: string, serverKey: string): {
  code: "sqli_probe" | "xss_probe" | "default_creds" | "brute_force";
  label: string;
  immediateTrap: boolean;
} {
  const combined = `${username} ${password} ${serverKey}`;
  if (SQLI_REGEX.test(combined)) {
    return { code: "sqli_probe", label: "الگوی تزریق SQL (SQL Injection Probe)", immediateTrap: true };
  }
  if (XSS_REGEX.test(combined)) {
    return { code: "xss_probe", label: "الگوی تزریق کد (XSS Probe)", immediateTrap: true };
  }
  const uLower = username.trim().toLowerCase();
  const pLower = password.trim().toLowerCase();
  if (COMMON_ADMIN_USERS.has(uLower) && COMMON_WEAK_PASSWORDS.has(pLower)) {
    return {
      code: "default_creds",
      label: "آزمون نام کاربری و رمزهای پیش‌فرض (Credential Stuffing)",
      immediateTrap: true,
    };
  }
  return {
    code: "brute_force",
    label: "تلاش مکرر برای ورود غیرمجاز (Brute-Force)",
    immediateTrap: false,
  };
}

function pruneStore(nowMs: number) {
  if (honeypotStore.size < MAX_TRACKED_IPS) return;
  for (const [k, v] of honeypotStore.entries()) {
    if (nowMs - v.lastAttemptMs > ATTEMPT_WINDOW_MS) {
      honeypotStore.delete(k);
    }
  }
  while (honeypotStore.size >= MAX_TRACKED_IPS) {
    const first = honeypotStore.keys().next().value;
    if (!first) break;
    honeypotStore.delete(first);
  }
}

/**
 * Isolated Honeypot Trap Endpoint for decoy `/admin` login form.
 * - ZERO real User DB lookups, ZERO bcrypt hashing (immune to CPU/DB exhaustion DoS)
 * - Rate-limited telemetry logging to AuditLog (prevents log flooding)
 * - Controlled tarpit friction + springs the humorous Honeypot Reveal on attempt #3 or attack probes
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`honeypot-admin:${ip}`, 30, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        {
          trapped: true,
          incidentCode: `HP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
          attempts: 30,
          patternLabel: "حمله خودکار پرتکرار (Rate Limit Triggered)",
        },
        { status: 200 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
      serverKey?: string;
    };

    const username = typeof body.username === "string" ? body.username.trim().slice(0, 80) : "";
    const password = typeof body.password === "string" ? body.password.slice(0, 128) : "";
    const serverKey = typeof body.serverKey === "string" ? body.serverKey.trim().slice(0, 64) : "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "وارد کردن شناسه مدیریت و کلمه عبور الزامی است." },
        { status: 400 }
      );
    }

    const nowMs = Date.now();
    pruneStore(nowMs);

    const existing = honeypotStore.get(ip);
    const prevCount =
      existing && nowMs - existing.lastAttemptMs <= ATTEMPT_WINDOW_MS ? existing.count : 0;
    const nextCount = prevCount + 1;
    const shouldWriteAudit =
      !existing || nowMs - existing.lastLoggedMs >= AUDIT_LOG_COOLDOWN_MS;

    const classification = classifyProbe(username, password, serverKey);
    const incidentCode = `HP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    honeypotStore.set(ip, {
      count: nextCount,
      lastAttemptMs: nowMs,
      lastLoggedMs: shouldWriteAudit ? nowMs : existing?.lastLoggedMs ?? nowMs,
    });

    if (shouldWriteAudit) {
      const ua = (request.headers.get("user-agent") || "unknown").slice(0, 180);
      // NEVER log raw password text — log only safe metadata & attack classification
      await recordAuditLog({
        actorId: `honeypot:${ip}`,
        actorName: "تله امنیتی /admin (Honeypot)",
        actorRole: "attacker_probe",
        action: "HONEYPOT_ADMIN_TRAP",
        targetType: "Honeypot",
        targetId: "/admin",
        ipAddress: ip,
        details: {
          incidentCode,
          attemptedUsername: username.slice(0, 64),
          passwordLength: password.length,
          providedServerKey: Boolean(serverKey),
          attackClassification: classification.code,
          attemptCountInWindow: nextCount,
          userAgent: ua,
        },
      });
    }

    // Controlled lightweight tarpit (700ms) slows scripted guessing without risking server threads
    await new Promise((r) => setTimeout(r, 700));

    const shouldSpringTrap = classification.immediateTrap || nextCount >= 3;
    if (shouldSpringTrap) {
      return NextResponse.json({
        success: false,
        trapped: true,
        incidentCode,
        attempts: nextCount,
        patternLabel: classification.label,
      });
    }

    return NextResponse.json(
      {
        success: false,
        trapped: false,
        attempts: nextCount,
        attemptsRemaining: Math.max(1, 3 - nextCount),
        error: `شناسه مدیریت یا کلمه عبور نادرست است. (${Math.max(1, 3 - nextCount)} تلاش باقی‌مانده قبل از بررسی امنیتی)`,
      },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { error: "خطای موقت در برقراری ارتباط با سرویس احراز هویت." },
      { status: 500 }
    );
  }
}
