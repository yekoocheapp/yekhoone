/**
 * YeKhoone Local Development Rubika Long-Polling Bridge (`npm run bot:rubika`)
 *
 * Bridges live Rubika Bot API v3 updates into your local
 * `http://localhost:3000/api/webhooks/rubika` without needing ngrok or a public HTTPS domain.
 *
 * For production deployment on a public HTTPS domain, stop this script and register
 * your webhook URL via Rubika's `updateBotEndpoint` method.
 */
import fs from "node:fs";
import path from "node:path";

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

const TOKEN = (process.env.RUBIKA_BOT_TOKEN || "").trim();
const WEBHOOK_SECRET = (process.env.RUBIKA_WEBHOOK_SECRET || "").trim();
const API_BASE = (process.env.RUBIKA_API_BASE_URL || "https://botapi.rubika.ir/v3").replace(
  /\/+$/,
  ""
);
const LOCAL_BASE = (process.env.LOCAL_WEBHOOK_ORIGIN || "http://localhost:3000").replace(
  /\/+$/,
  ""
);
const LOCAL_WEBHOOK_URL = `${LOCAL_BASE}/api/webhooks/rubika`;

if (!TOKEN) {
  console.error("[ERROR] RUBIKA_BOT_TOKEN is missing in .env.local");
  process.exit(1);
}

if (!WEBHOOK_SECRET) {
  console.error(
    "[ERROR] RUBIKA_WEBHOOK_SECRET is missing in .env.local (required by /api/webhooks/rubika)."
  );
  process.exit(1);
}

let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
  console.log("\n[STOP] Rubika dev poller stopped.");
  process.exit(0);
});

async function callRubika(method, payload = {}, timeoutMs = 20000) {
  const url = `${API_BASE}/${encodeURIComponent(TOKEN)}/${method}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json().catch(() => ({}));
  // Rubika Bot API v3 may return HTTP 200 even on logical errors
  if (!res.ok || data.status !== "OK") {
    throw new Error(
      data.message || data.status_det || data.status || `Rubika HTTP ${res.status}`
    );
  }
  return data.data ?? data;
}

async function forwardToLocalWebhook(update) {
  const res = await fetch(LOCAL_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-rubika-webhook-secret": WEBHOOK_SECRET,
    },
    body: JSON.stringify({ update }),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  console.log("\n==============================================================");
  console.log("  YeKhoone Rubika Bot - Local Dev Poller");
  console.log("==============================================================");
  console.log(`Target local webhook: ${LOCAL_WEBHOOK_URL}`);

  const me = await callRubika("getMe", {}, 15000);
  const botInfo = me?.bot || me || {};
  const botLabel = botInfo.username
    ? `@${botInfo.username}`
    : botInfo.bot_id || "unknown";
  const botTitle = botInfo.bot_title || botInfo.title || "";
  console.log(
    `[OK] Connected to Rubika bot: ${botLabel}${botTitle ? ` (${botTitle})` : ""}`
  );
  console.log("[OK] Polling started! Send /start to your bot in Rubika (Ctrl+C to stop).\n");

  let offsetId = "";

  while (!stopping) {
    try {
      const payload = offsetId ? { limit: 50, offset_id: offsetId } : { limit: 50 };
      const result = await callRubika("getUpdates", payload, 20000);
      const updates = Array.isArray(result?.updates) ? result.updates : [];
      const nextOffset =
        typeof result?.next_offset_id === "string" && result.next_offset_id.trim()
          ? result.next_offset_id.trim()
          : "";

      if (nextOffset) {
        offsetId = nextOffset;
      }

      if (updates.length > 0) {
        for (const upd of updates) {
          const kind = upd?.type || "update";
          const summary =
            upd?.new_message?.aux_data?.button_id ||
            upd?.new_message?.aux_data?.start_id ||
            upd?.new_message?.text ||
            "(non-text update)";
          const chatId = String(upd?.chat_id || "unknown");

          try {
            const forwarded = await forwardToLocalWebhook(upd);
            console.log(
              `[${new Date().toLocaleTimeString()}] ${kind} from ${chatId}: "${String(summary).slice(0, 48)}" -> HTTP ${forwarded.status} (${forwarded.json?.action || forwarded.json?.error || "ok"})`
            );
          } catch (fwdErr) {
            console.error(
              `[WARN] Failed forwarding update for chat ${chatId} to ${LOCAL_WEBHOOK_URL}:`,
              fwdErr instanceof Error ? fwdErr.message : fwdErr
            );
          }
        }
      } else {
        await new Promise((r) => setTimeout(r, 2000));
      }
    } catch (pollErr) {
      if (stopping) break;
      const msg = pollErr instanceof Error ? pollErr.message : String(pollErr);
      console.error(`[WARN] Poll error: ${msg} - retrying in 3s...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main().catch((err) => {
  console.error("[ERROR] Rubika dev poller failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
