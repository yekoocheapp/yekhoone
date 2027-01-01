/**
 * YeKhoone Local Development Bale Long-Polling Bridge (`npm run bot:bale`)
 *
 * Bridges live Bale Bot API updates directly into your local
 * `http://localhost:3000/api/webhooks/bale` without needing ngrok or a public HTTPS domain!
 *
 * For production deployment on a public HTTPS domain, stop this script and register the Bale Webhook
 * via `npm run bot:webhooks -- set --platform bale --url https://yekhoone.ir`.
 */
import fs from "node:fs";
import path from "node:path";
import {
  TELEGRAM_BOT_COMMANDS,
  postJsonDirectWithRetry
} from "./lib/telegram-http.mjs";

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

const TOKEN = (process.env.BALE_BOT_TOKEN || "").trim();
const WEBHOOK_SECRET = (process.env.BALE_WEBHOOK_SECRET || "").trim();
const API_BASE = (process.env.BALE_API_BASE_URL || "https://tapi.bale.ai").replace(
  /\/+$/,
  ""
);
const LOCAL_BASE = (process.env.LOCAL_WEBHOOK_ORIGIN || "http://localhost:3000").replace(
  /\/+$/,
  ""
);
const LOCAL_WEBHOOK_URL = `${LOCAL_BASE}/api/webhooks/bale`;

if (!TOKEN) {
  console.error("[ERROR] BALE_BOT_TOKEN is missing in .env.local");
  process.exit(1);
}

if (!WEBHOOK_SECRET) {
  console.error(
    "[ERROR] BALE_WEBHOOK_SECRET is missing in .env.local (required by /api/webhooks/bale)."
  );
  process.exit(1);
}

let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
  console.log("\n[STOP] Bale dev poller stopped.");
  process.exit(0);
});

async function callBale(method, payload = {}, timeoutMs = 35000, opts = {}) {
  const url = `${API_BASE}/bot${TOKEN}/${method}`;
  const { status, data } = await postJsonDirectWithRetry(url, payload, timeoutMs, {
    maxRetries: opts.maxRetries ?? 2,
    label: "Bale"
  });
  if (status < 200 || status >= 300 || !data.ok) {
    throw new Error(data.description || `Bale HTTP ${status}`);
  }
  return data.result;
}

async function forwardToLocalWebhook(update) {
  const res = await fetch(LOCAL_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-bale-bot-api-secret-token": WEBHOOK_SECRET
    },
    body: JSON.stringify(update),
    signal: AbortSignal.timeout(15000)
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  console.log("\n==============================================================");
  console.log("  YeKhoone Bale Bot (بازوی بله) - Local Dev Poller");
  console.log("==============================================================");
  console.log(`Target local webhook: ${LOCAL_WEBHOOK_URL}`);
  console.log(`API Endpoint: ${API_BASE} (direct IPv4 — no Telegram proxy)`);

  const me = await callBale("getMe", {}, 20000);
  console.log(`[OK] Connected to Bale bot: @${me.username} (${me.first_name})`);

  // Best-effort sync of bot command menu in Bale
  try {
    await callBale("setMyCommands", { commands: TELEGRAM_BOT_COMMANDS }, 15000);
    console.log(`[OK] Bale command menu synced (${TELEGRAM_BOT_COMMANDS.length} commands).`);
  } catch (cmdErr) {
    console.log(
      `[WARN] Could not sync Bale commands (non-fatal): ${cmdErr instanceof Error ? cmdErr.message : cmdErr}`
    );
  }

  // Remove any stale webhook so Bale allows getUpdates long-polling locally
  await callBale("deleteWebhook", {}, 15000).catch(() => {});
  console.log("[OK] Polling started! Send /start to your bot in Bale (Ctrl+C to stop).\n");

  let offset = 0;

  while (!stopping) {
    try {
      const updates = await callBale(
        "getUpdates",
        {
          offset,
          timeout: 25
        },
        35000,
        { maxRetries: 0 }
      );

      if (Array.isArray(updates) && updates.length > 0) {
        for (const upd of updates) {
          offset = Math.max(offset, Number(upd.update_id) + 1);
          const kind = upd.callback_query ? "callback_query" : "message";
          const summary =
            upd.message?.text ||
            upd.callback_query?.data ||
            "(non-text update)";
          const fromUser =
            upd.message?.from?.username ||
            upd.callback_query?.from?.username ||
            String(upd.message?.from?.id || upd.callback_query?.from?.id || "unknown");

          try {
            const forwarded = await forwardToLocalWebhook(upd);
            console.log(
              `[${new Date().toLocaleTimeString()}] ${kind} from @${fromUser}: "${summary.slice(0, 48)}" -> HTTP ${forwarded.status} (${forwarded.json?.action || forwarded.json?.error || "ok"})`
            );
          } catch (fwdErr) {
            console.error(
              `[WARN] Failed forwarding update #${upd.update_id} to ${LOCAL_WEBHOOK_URL}:`,
              fwdErr instanceof Error ? fwdErr.message : fwdErr
            );
          }
        }
      }
    } catch (pollErr) {
      if (stopping) break;
      const msg = pollErr instanceof Error ? pollErr.message : String(pollErr);
      console.error(`[WARN] Poll error: ${msg} — retrying in 3s...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main().catch((err) => {
  console.error("[ERROR] Bale dev poller failed:", err instanceof Error ? err.message : err);
  console.error(
    "[HINT] tapi.bale.ai is a domestic Iranian endpoint. If a foreign VPN is active, bypass bale.ai or pause VPN while testing Bale."
  );
  process.exit(1);
});
