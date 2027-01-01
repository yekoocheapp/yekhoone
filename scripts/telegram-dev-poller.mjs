/**
 * YeKhoone Local Development Telegram Long-Polling Bridge (`npm run bot:dev`)
 *
 * Bridges live Telegram updates directly into your local `http://localhost:3000/api/webhooks/telegram`
 * without needing ngrok, cloudflared, or a public HTTPS domain during local development!
 *
 * Connectivity options (when api.telegram.org is unreachable directly):
 * - Set `TELEGRAM_PROXY_URL="http://127.0.0.1:10809"` (your local VPN HTTP proxy), OR
 * - Set `TELEGRAM_API_BASE_URL="https://<your-worker>.workers.dev"` (see deploy/cloudflare-telegram-relay/).
 *
 * For production deployment on a public HTTPS domain, stop this script and register the Telegram Webhook.
 */
import fs from "node:fs";
import path from "node:path";
import {
  TELEGRAM_BOT_COMMANDS,
  describeTelegramTransport,
  telegramJsonPost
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

const TOKEN = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
const API_BASE = (process.env.TELEGRAM_API_BASE_URL || "https://api.telegram.org").replace(
  /\/+$/,
  ""
);
const LOCAL_BASE = (process.env.LOCAL_WEBHOOK_ORIGIN || "http://localhost:3000").replace(
  /\/+$/,
  ""
);
const LOCAL_WEBHOOK_URL = `${LOCAL_BASE}/api/webhooks/telegram`;

if (!TOKEN) {
  console.error("[ERROR] TELEGRAM_BOT_TOKEN is missing in .env.local");
  process.exit(1);
}

if (!WEBHOOK_SECRET) {
  console.error(
    "[ERROR] TELEGRAM_WEBHOOK_SECRET is missing in .env.local (required by /api/webhooks/telegram)."
  );
  process.exit(1);
}

let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
  console.log("\n[STOP] Telegram dev poller stopped.");
  process.exit(0);
});

async function callTelegram(method, payload = {}, timeoutMs = 35000, opts = undefined) {
  const endpoint = `${API_BASE}/bot${TOKEN}/${method}`;
  const { status, data } = await telegramJsonPost(endpoint, payload, timeoutMs, opts);
  if (status < 200 || status >= 300 || !data.ok) {
    throw new Error(data.description || `Telegram HTTP ${status}`);
  }
  return data.result;
}

async function forwardToLocalWebhook(update) {
  const res = await fetch(LOCAL_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-telegram-bot-api-secret-token": WEBHOOK_SECRET
    },
    body: JSON.stringify(update),
    signal: AbortSignal.timeout(15000)
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function printNetworkHint() {
  console.error(
    "  [HINT] If api.telegram.org is blocked on your network:\n" +
      "    1) Set TELEGRAM_PROXY_URL=\"http://127.0.0.1:<VPN_HTTP_PORT>\" in .env.local, OR\n" +
      "    2) Deploy deploy/cloudflare-telegram-relay/ and set TELEGRAM_API_BASE_URL in .env.local."
  );
}

async function main() {
  console.log("\n==============================================================");
  console.log("  YeKhoone Telegram Bot - Local Dev Poller");
  console.log("==============================================================");
  console.log(`Transport: ${describeTelegramTransport()}`);
  console.log(`Target local webhook: ${LOCAL_WEBHOOK_URL}`);

  const me = await callTelegram("getMe", {}, 15000);
  console.log(`[OK] Connected to Telegram bot: @${me.username} (${me.first_name})`);

  try {
    await callTelegram("setMyCommands", { commands: TELEGRAM_BOT_COMMANDS }, 15000);
    console.log(`[OK] Synced ${TELEGRAM_BOT_COMMANDS.length} bot menu commands.`);
  } catch (cmdErr) {
    console.warn(
      `[WARN] Could not sync bot menu commands: ${cmdErr instanceof Error ? cmdErr.message : cmdErr}`
    );
  }

  // Remove any stale webhook so Telegram allows getUpdates long-polling locally
  await callTelegram("deleteWebhook", { drop_pending_updates: false }, 15000);
  console.log("[OK] Polling started! Send /start to your bot in Telegram (Ctrl+C to stop).\n");

  let offset = 0;

  while (!stopping) {
    try {
      const updates = await callTelegram(
        "getUpdates",
        {
          offset,
          timeout: 25,
          allowed_updates: ["message", "callback_query"]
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
  console.error("[ERROR] Telegram dev poller failed:", err instanceof Error ? err.message : err);
  printNetworkHint();
  process.exit(1);
});
