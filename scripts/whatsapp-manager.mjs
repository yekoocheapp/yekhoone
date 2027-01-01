/**
 * YeKhoone WhatsApp Bot CLI Manager (`npm run bot:whatsapp`)
 *
 * Manages self-hosted WAHA sessions (start, status, terminal QR scan, test send, logout)
 * and checks WhatsApp Cloud API readiness.
 *
 * Usage:
 *   node scripts/whatsapp-manager.mjs status
 *   node scripts/whatsapp-manager.mjs start
 *   node scripts/whatsapp-manager.mjs qr
 *   node scripts/whatsapp-manager.mjs test <phone>
 *   node scripts/whatsapp-manager.mjs logout
 */
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";

const ROOT_DIR = process.cwd();

function loadEnvFiles() {
  for (const fname of [".env.local", ".env"]) {
    const p = path.join(ROOT_DIR, fname);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFiles();

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizePhone(raw) {
  const digits = String(raw || "")
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("09") && digits.length === 11) return `98${digits.slice(1)}`;
  if (digits.startsWith("9") && digits.length === 10) return `98${digits}`;
  return digits;
}

function getConfig() {
  const rawDriver = (process.env.WHATSAPP_DRIVER || "").trim().toLowerCase();
  const driver =
    rawDriver === "selfhosted" || rawDriver === "evolution" || rawDriver === "waha"
      ? "selfhosted"
      : !rawDriver && process.env.WHATSAPP_SELFHOSTED_URL?.trim() && !process.env.WHATSAPP_CLOUD_TOKEN?.trim()
        ? "selfhosted"
        : "cloud";
  const engine = (process.env.WHATSAPP_SELFHOSTED_ENGINE || "waha").trim().toLowerCase();
  const baseUrl = (process.env.WHATSAPP_SELFHOSTED_URL || "http://localhost:3001")
    .trim()
    .replace(/\/+$/, "");
  const apiKey = (process.env.WHATSAPP_SELFHOSTED_API_KEY || "").trim();
  const webhookSecret = (process.env.WHATSAPP_WEBHOOK_SECRET || "").trim();
  const instance =
    (process.env.WHATSAPP_INSTANCE || "").trim() || (engine === "waha" ? "default" : "yekhoone");
  const webhookTarget = (
    process.env.WAHA_WEBHOOK_TARGET_URL ||
    "http://host.docker.internal:3000/api/webhooks/whatsapp"
  ).trim();
  const publicNumber = (process.env.WHATSAPP_PUBLIC_NUMBER || "").trim();

  return { driver, engine, baseUrl, apiKey, webhookSecret, instance, webhookTarget, publicNumber };
}

async function wahaRequest(cfg, method, apiPath, body) {
  const url = `${cfg.baseUrl}${apiPath}`;
  const headers = {
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(cfg.apiKey ? { "X-Api-Key": cfg.apiKey } : {})
  };
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000)
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json, text };
}

function buildWahaSessionConfig(cfg) {
  return {
    name: cfg.instance,
    start: true,
    config: {
      webhooks: [
        {
          url: cfg.webhookTarget,
          events: ["message", "session.status"],
          ...(cfg.webhookSecret
            ? {
                hmac: {
                  key: cfg.webhookSecret
                }
              }
            : {})
        }
      ]
    }
  };
}

async function cmdStatus(cfg) {
  console.log("\n==============================================================");
  console.log("  YeKhoone WhatsApp Bot Status");
  console.log("==============================================================");
  console.log(`Driver: ${cfg.driver} | Engine: ${cfg.engine} | Session: ${cfg.instance}`);
  console.log(`Public Bot Number: ${cfg.publicNumber || "(not set — add WHATSAPP_PUBLIC_NUMBER)"}`);
  console.log(`Webhook Secret: ${cfg.webhookSecret ? "SET" : "MISSING"} | API Key: ${cfg.apiKey ? "SET" : "MISSING"}`);

  if (cfg.driver === "cloud") {
    console.log(
      `Cloud Token: ${process.env.WHATSAPP_CLOUD_TOKEN ? "SET" : "MISSING"} | Phone ID: ${process.env.WHATSAPP_PHONE_NUMBER_ID ? "SET" : "MISSING"}`
    );
    console.log(`App Secret (HMAC): ${process.env.WHATSAPP_APP_SECRET ? "SET" : "MISSING"} | Verify Token: ${process.env.WHATSAPP_VERIFY_TOKEN ? "SET" : "MISSING"}\n`);
    return;
  }

  console.log(`Self-Hosted URL: ${cfg.baseUrl}`);
  console.log(`Dashboard URL: ${cfg.baseUrl}/dashboard`);
  if (cfg.engine !== "waha") {
    console.log("(Live session check is built for WAHA engine.)\n");
    return;
  }

  try {
    const res = await wahaRequest(cfg, "GET", `/api/sessions/${encodeURIComponent(cfg.instance)}`);
    if (!res.ok) {
      if (res.status === 404) {
        console.log("[INFO] Session not created yet. Run: npm run bot:whatsapp -- start");
      } else {
        console.log(`[WARN] WAHA HTTP ${res.status}: ${res.json?.message || res.text.slice(0, 120)}`);
      }
      console.log("");
      return;
    }
    const s = res.json || {};
    console.log(`[OK] Live WAHA Status: ${s.status || "UNKNOWN"}`);
    if (s.me?.id) {
      console.log(`[OK] Connected WhatsApp: ${s.me.id}${s.me.pushName ? ` (${s.me.pushName})` : ""}`);
    }
    if (s.status === "SCAN_QR_CODE") {
      console.log("[NEXT] Run `npm run bot:whatsapp -- qr` to scan the QR code!");
    }
  } catch (err) {
    console.log(`[OFFLINE] Could not reach WAHA at ${cfg.baseUrl}: ${err instanceof Error ? err.message : err}`);
    console.log("[HINT] Start Docker Desktop, then run:");
    console.log("       docker compose -f deploy/whatsapp-selfhosted/docker-compose.yml --env-file .env.local up -d");
  }
  console.log("");
}

async function cmdStart(cfg) {
  if (cfg.driver !== "selfhosted" || cfg.engine !== "waha") {
    console.error("[ERROR] `start` is supported for self-hosted WAHA mode.");
    process.exit(1);
  }
  const existing = await wahaRequest(cfg, "GET", `/api/sessions/${encodeURIComponent(cfg.instance)}`);
  if (existing.status === 404) {
    const created = await wahaRequest(cfg, "POST", "/api/sessions", buildWahaSessionConfig(cfg));
    if (!created.ok) {
      console.error(`[ERROR] Failed to create WAHA session (HTTP ${created.status}):`, created.json?.message || created.text);
      process.exit(1);
    }
    console.log(`[OK] Created & started WAHA session "${cfg.instance}" with webhook -> ${cfg.webhookTarget}`);
  } else {
    const started = await wahaRequest(
      cfg,
      "POST",
      `/api/sessions/${encodeURIComponent(cfg.instance)}/start`,
      {}
    );
    if (!started.ok && started.status !== 422) {
      console.error(`[ERROR] Failed to start WAHA session (HTTP ${started.status}):`, started.json?.message || started.text);
      process.exit(1);
    }
    console.log(`[OK] WAHA session "${cfg.instance}" is running (status: ${started.json?.status || existing.json?.status || "STARTING"}).`);
  }
  console.log("[NEXT] Run: npm run bot:whatsapp -- qr");
}

async function cmdQr(cfg) {
  if (cfg.driver !== "selfhosted" || cfg.engine !== "waha") {
    console.error("[ERROR] `qr` is supported for self-hosted WAHA mode.");
    process.exit(1);
  }
  console.log(`WAHA Dashboard: ${cfg.baseUrl}/dashboard`);
  const res = await wahaRequest(
    cfg,
    "GET",
    `/api/${encodeURIComponent(cfg.instance)}/auth/qr?format=raw`
  );
  if (!res.ok) {
    console.error(`[ERROR] Could not fetch QR code (HTTP ${res.status}): ${res.json?.message || res.text.slice(0, 160)}`);
    console.error("        Make sure the session is in SCAN_QR_CODE state (run `npm run bot:whatsapp -- status`).");
    process.exit(1);
  }
  const qrValue = res.json?.value || res.json?.qr || "";
  if (!qrValue) {
    console.log("[INFO] No raw QR string returned. Open the WAHA Dashboard in your browser to scan:");
    console.log(`       ${cfg.baseUrl}/dashboard`);
    return;
  }
  const rendered = await QRCode.toString(qrValue, { type: "terminal", small: true });
  console.log("\nScan this QR code in WhatsApp (Linked Devices -> Link a Device):\n");
  console.log(rendered);
}

async function cmdTest(cfg, rawPhone) {
  const phone = normalizePhone(rawPhone);
  if (!phone) {
    console.error("Usage: npm run bot:whatsapp -- test 09123456789");
    process.exit(1);
  }
  const text =
    "🏡 تست موفق ربات هوشمند یه خونه روی واتساپ!\n\nبرای دیدن منوی امکانات عدد 1 را ارسال کنید یا بنویسید: سلام";

  if (cfg.driver === "selfhosted" && cfg.engine === "waha") {
    const res = await wahaRequest(cfg, "POST", "/api/sendText", {
      session: cfg.instance,
      chatId: `${phone}@c.us`,
      text
    });
    if (!res.ok) {
      console.error(`[ERROR] WAHA sendText failed (HTTP ${res.status}):`, res.json?.message || res.text);
      process.exit(1);
    }
    console.log(`[OK] Test message sent to +${phone}! (id: ${res.json?.id || "ok"})`);
    return;
  }

  console.error("[INFO] For Meta Cloud or Evolution API, test via /profile?tab=alerts -> «ارسال کارت تست».");
}

async function cmdLogout(cfg) {
  if (cfg.driver !== "selfhosted" || cfg.engine !== "waha") {
    console.error("[ERROR] `logout` is supported for self-hosted WAHA mode.");
    process.exit(1);
  }
  const res = await wahaRequest(
    cfg,
    "POST",
    `/api/sessions/${encodeURIComponent(cfg.instance)}/logout`,
    {}
  );
  if (!res.ok) {
    console.error(`[ERROR] Logout failed (HTTP ${res.status}):`, res.json?.message || res.text);
    process.exit(1);
  }
  console.log(`[OK] Logged out WAHA session "${cfg.instance}".`);
}

async function main() {
  const command = (process.argv[2] || "status").toLowerCase();
  const cfg = getConfig();

  if (command === "status") await cmdStatus(cfg);
  else if (command === "start") await cmdStart(cfg);
  else if (command === "qr") await cmdQr(cfg);
  else if (command === "test") await cmdTest(cfg, process.argv[3]);
  else if (command === "logout") await cmdLogout(cfg);
  else {
    console.error(`Unknown command: ${command}`);
    console.error("Usage: node scripts/whatsapp-manager.mjs [status|start|qr|test <phone>|logout]");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[ERROR]", err instanceof Error ? err.message : err);
  process.exit(1);
});
