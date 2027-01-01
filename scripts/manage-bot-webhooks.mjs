/**
 * YeKhoone Unified Omni-Channel Bot Webhook Manager (`npm run bot:webhooks`)
 *
 * Manages webhooks and checks readiness for all 4 active platforms:
 *   Telegram • WhatsApp • Bale • Eitaa
 *
 * Usage:
 *   node scripts/manage-bot-webhooks.mjs status
 *   node scripts/manage-bot-webhooks.mjs set --url https://yekhoone.ir [--platform all|telegram|bale] [--allow-http]
 *   node scripts/manage-bot-webhooks.mjs delete [--platform all|telegram|bale]
 *   node scripts/manage-bot-webhooks.mjs sync-commands [--platform all|telegram|bale]
 */
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import {
  TELEGRAM_BOT_COMMANDS,
  describeTelegramTransport,
  postJsonDirectWithRetry,
  telegramJsonPost
} from "./lib/telegram-http.mjs";

function sanitizeApiToken(text) {
  return String(text || "")
    .replace(/\/bot[^/]+\//g, "/bot<REDACTED>/")
    .replace(/\/api\/[^/]+\//g, "/api/<REDACTED>/")
    .replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot<REDACTED>");
}

function getJsonDirectIPv4(urlStr, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const endpointUrl = new URL(urlStr);
    const isHttp = endpointUrl.protocol === "http:";
    const reqModule = isHttp ? http.request : https.request;
    const port = endpointUrl.port ? Number(endpointUrl.port) : isHttp ? 80 : 443;

    let settled = false;
    let req = null;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req?.destroy();
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(new Error(sanitizeApiToken(err.message)));
      else resolve(result);
    };

    req = reqModule(
      {
        hostname: endpointUrl.hostname,
        port,
        path: `${endpointUrl.pathname}${endpointUrl.search}`,
        method: "GET",
        family: 4,
        headers: { Connection: "close" }
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on("error", (err) => finish(err));
        res.on("end", () => {
          const rawText = Buffer.concat(chunks).toString("utf8");
          let data = {};
          try {
            const parsed = rawText ? JSON.parse(rawText) : {};
            if (parsed && typeof parsed === "object") data = parsed;
          } catch {
            data = {};
          }
          finish(null, { status: res.statusCode || 500, data });
        });
      }
    );

    req.on("error", (err) => {
      const code = err.code ? `${err.code}: ` : "";
      finish(new Error(`Network error (${code}${err.message})`));
    });
    req.end();
  });
}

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

function parseArgs(argv) {
  const command = (argv[0] || "status").toLowerCase();
  const flags = {
    url: "",
    platform: "all",
    allowHttp: false
  };

  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) {
      flags.url = argv[++i].trim();
    } else if (arg.startsWith("--url=")) {
      flags.url = arg.slice("--url=".length).trim();
    } else if (arg === "--platform" && argv[i + 1]) {
      flags.platform = argv[++i].trim().toLowerCase();
    } else if (arg.startsWith("--platform=")) {
      flags.platform = arg.slice("--platform=".length).trim().toLowerCase();
    } else if (arg === "--allow-http") {
      flags.allowHttp = true;
    }
  }

  return { command, flags };
}

function getSiteUrl(overrideUrl) {
  return (
    overrideUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    "https://yekhoone.ir"
  ).replace(/\/+$/, "");
}

function mark(val) {
  return val ? "SET" : "MISSING";
}

async function callTelegramLike(baseUrl, token, method, payload = {}, useTelegramProxy = false) {
  const endpoint = `${baseUrl.replace(/\/+$/, "")}/bot${token}/${method}`;
  const { status, data } = useTelegramProxy
    ? await telegramJsonPost(endpoint, payload, 20000)
    : await postJsonDirectWithRetry(endpoint, payload, 20000, {
        maxRetries: 2,
        label: "Bale"
      });
  if (status < 200 || status >= 300 || !data.ok) {
    throw new Error(data.description || `HTTP ${status}`);
  }
  return data.result;
}

async function showStatus(siteUrl) {
  console.log("\n==============================================================");
  console.log("  YeKhoone Messenger Bots Status (Telegram / WhatsApp / Bale / Eitaa)");
  console.log("==============================================================");
  console.log(`Site URL: ${siteUrl}\n`);

  // 1. Telegram
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const tgBase = (process.env.TELEGRAM_API_BASE_URL || "https://api.telegram.org").trim();
  const tgSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  const tgChannel = (process.env.TELEGRAM_CHANNEL_ID || "").trim();
  console.log("1) Telegram:");
  console.log(`   Transport: ${describeTelegramTransport()}`);
  console.log(
    `   Token: ${mark(tgToken)} | Username: ${process.env.TELEGRAM_BOT_USERNAME || "-"} | Secret: ${mark(tgSecret)} | Channel: ${tgChannel || "-"}`
  );
  console.log(`   Webhook URL: ${siteUrl}/api/webhooks/telegram`);
  if (tgToken) {
    try {
      const me = await callTelegramLike(tgBase, tgToken, "getMe", {}, true);
      const info = await callTelegramLike(tgBase, tgToken, "getWebhookInfo", {}, true);
      console.log(`   Live Bot: @${me.username} (${me.first_name})`);
      console.log(
        `   Live Webhook: ${info.url || "(not set — ready for npm run bot:dev)"} | Pending: ${info.pending_update_count ?? 0}`
      );
      if (info.last_error_message) {
        console.log(`   Last Error: ${info.last_error_message}`);
      }
    } catch (err) {
      console.log(`   Live Check: unreachable (${err instanceof Error ? err.message : err})`);
      console.log("   Hint: set TELEGRAM_PROXY_URL or TELEGRAM_API_BASE_URL (Cloudflare Worker relay).");
    }
  }

  // 2. Bale
  const baleToken = (process.env.BALE_BOT_TOKEN || "").trim();
  const baleBase = (process.env.BALE_API_BASE_URL || "https://tapi.bale.ai").trim();
  const baleSecret = (process.env.BALE_WEBHOOK_SECRET || "").trim();
  const baleChannel = (process.env.BALE_CHANNEL_ID || "").trim();
  console.log("\n2) Bale (بازوی بله):");
  console.log(`   Transport: direct IPv4 (${baleBase})`);
  console.log(
    `   Token: ${mark(baleToken)} | Username: ${process.env.BALE_BOT_USERNAME || "-"} | Secret: ${mark(baleSecret)} | Channel: ${baleChannel || "-"}`
  );
  console.log(`   Webhook URL: ${siteUrl}/api/webhooks/bale`);
  if (baleToken) {
    try {
      const me = await callTelegramLike(baleBase, baleToken, "getMe");
      const info = await callTelegramLike(baleBase, baleToken, "getWebhookInfo");
      console.log(`   Live Bot: @${me.username} (${me.first_name})`);
      console.log(
        `   Live Webhook: ${info.url || "(not set — ready for npm run bot:bale)"} | Pending: ${info.pending_update_count ?? 0}`
      );
    } catch (err) {
      console.log(`   Live Check: unreachable (${err instanceof Error ? err.message : err})`);
      console.log("   Hint: tapi.bale.ai is domestic — bypass bale.ai in VPN or pause VPN while testing Bale.");
    }
  }

  // 3. WhatsApp
  const waDriverRaw = (process.env.WHATSAPP_DRIVER || "").trim().toLowerCase();
  const waDriver =
    waDriverRaw === "selfhosted" || waDriverRaw === "evolution" || waDriverRaw === "waha"
      ? "selfhosted"
      : !waDriverRaw && process.env.WHATSAPP_SELFHOSTED_URL?.trim() && !process.env.WHATSAPP_CLOUD_TOKEN?.trim()
        ? "selfhosted"
        : "cloud";
  console.log("\n3) WhatsApp:");
  console.log(
    `   Driver: ${waDriver} | Public Number: ${process.env.WHATSAPP_PUBLIC_NUMBER || "-"}`
  );
  if (waDriver === "cloud") {
    console.log(
      `   Cloud Token: ${mark(process.env.WHATSAPP_CLOUD_TOKEN)} | Phone ID: ${mark(process.env.WHATSAPP_PHONE_NUMBER_ID)} | Graph: ${process.env.WHATSAPP_GRAPH_API_VERSION || "v21.0"}`
    );
  } else {
    console.log(
      `   Engine: ${process.env.WHATSAPP_SELFHOSTED_ENGINE || "evolution"} | URL: ${mark(process.env.WHATSAPP_SELFHOSTED_URL)} | API Key: ${mark(process.env.WHATSAPP_SELFHOSTED_API_KEY)} | Instance: ${process.env.WHATSAPP_INSTANCE || "yekhoone"}`
    );
  }
  console.log(
    `   Webhook Auth — App Secret (HMAC): ${mark(process.env.WHATSAPP_APP_SECRET)} | Webhook Secret: ${mark(process.env.WHATSAPP_WEBHOOK_SECRET)} | Verify Token: ${mark(process.env.WHATSAPP_VERIFY_TOKEN)}`
  );
  console.log(`   Webhook URL: ${siteUrl}/api/webhooks/whatsapp`);
  if (waDriver === "selfhosted" && (process.env.WHATSAPP_SELFHOSTED_ENGINE || "evolution").toLowerCase() === "waha" && process.env.WHATSAPP_SELFHOSTED_URL?.trim()) {
    const waBase = process.env.WHATSAPP_SELFHOSTED_URL.trim().replace(/\/+$/, "");
    const waInstance = (process.env.WHATSAPP_INSTANCE || "default").trim();
    const waApiKey = (process.env.WHATSAPP_SELFHOSTED_API_KEY || "").trim();
    try {
      const res = await fetch(`${waBase}/api/sessions/${encodeURIComponent(waInstance)}`, {
        headers: waApiKey ? { "X-Api-Key": waApiKey } : {},
        signal: AbortSignal.timeout(4000)
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        console.log(`   Live WAHA: ${data.status || "OK"}${data.me?.id ? ` (${data.me.id})` : ""}`);
      } else {
        console.log(`   Live WAHA: HTTP ${res.status} (run: npm run bot:whatsapp -- start)`);
      }
    } catch {
      console.log("   Live WAHA: unreachable (start Docker Desktop & docker compose up -d)");
    }
  }

  // 4. Eitaa (Eitaayar)
  const eitaaToken = (process.env.EITAA_BOT_TOKEN || "").trim();
  const eitaaBase = (process.env.EITAA_API_BASE_URL || "https://eitaayar.ir/api").replace(/\/+$/, "");
  const eitaaDefault = (process.env.EITAA_DEFAULT_CHAT_ID || "").trim();
  let eitaaMapCount = 0;
  if (process.env.EITAA_CHANNEL_MAP_JSON?.trim()) {
    try {
      eitaaMapCount = Object.keys(JSON.parse(process.env.EITAA_CHANNEL_MAP_JSON)).length;
    } catch {
      eitaaMapCount = -1;
    }
  }
  console.log("\n4) Eitaa (ایتایار):");
  console.log(`   Transport: direct IPv4 (${eitaaBase})`);
  console.log(
    `   Token: ${mark(eitaaToken)} | Default Channel: ${eitaaDefault || "-"} | City/Province Map: ${eitaaMapCount === -1 ? "INVALID JSON" : `${eitaaMapCount} entries`}`
  );
  if (eitaaToken) {
    try {
      const { status, data } = await getJsonDirectIPv4(
        `${eitaaBase}/${encodeURIComponent(eitaaToken)}/getMe`,
        15000
      );
      if (status >= 200 && status < 300 && data.ok === true) {
        const name = [data.result?.first_name, data.result?.last_name]
          .filter(Boolean)
          .join(" ")
          .trim();
        const username = data.result?.username || "-";
        console.log(`   Live Check: OK (${name || "connected"}, username: ${username})`);
      } else {
        console.log(`   Live Check: failed (${data.description || `HTTP ${status}`})`);
      }
    } catch (err) {
      console.log(`   Live Check: unreachable (${sanitizeApiToken(err instanceof Error ? err.message : err)})`);
    }
  }

  console.log("");
}

async function setWebhooks(siteUrl, platform, allowHttp) {
  let parsedUrl;
  try {
    parsedUrl = new URL(siteUrl);
  } catch {
    console.error(`[ERROR] Invalid URL: ${siteUrl}`);
    process.exit(1);
  }
  if (!allowHttp && parsedUrl.protocol !== "https:") {
    console.error(
      `[ERROR] Refusing to register non-HTTPS webhook URL (${siteUrl}). Pass --allow-http only for special local proxy testing.`
    );
    process.exit(1);
  }

  const doTg = platform === "all" || platform === "telegram";
  const doBale = platform === "all" || platform === "bale";

  if (doTg) {
    const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    const secret = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
    const base = (process.env.TELEGRAM_API_BASE_URL || "https://api.telegram.org").trim();
    if (!token || !secret) {
      console.error("[SKIP] Telegram requires both TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET.");
    } else {
      const url = `${siteUrl}/api/webhooks/telegram`;
      await callTelegramLike(base, token, "setWebhook", {
        url,
        secret_token: secret,
        allowed_updates: ["message", "callback_query"]
      }, true);
      console.log(`[OK] Telegram webhook set -> ${url}`);
      await callTelegramLike(base, token, "setMyCommands", {
        commands: TELEGRAM_BOT_COMMANDS
      }, true);
      console.log(`[OK] Telegram menu synced (${TELEGRAM_BOT_COMMANDS.length} commands).`);
    }
  }

  if (doBale) {
    const token = (process.env.BALE_BOT_TOKEN || "").trim();
    const secret = (process.env.BALE_WEBHOOK_SECRET || "").trim();
    const base = (process.env.BALE_API_BASE_URL || "https://tapi.bale.ai").trim();
    if (!token || !secret) {
      console.error("[SKIP] Bale requires both BALE_BOT_TOKEN and BALE_WEBHOOK_SECRET.");
    } else {
      const url = `${siteUrl}/api/webhooks/bale`;
      await callTelegramLike(base, token, "setWebhook", {
        url,
        secret_token: secret
      });
      console.log(`[OK] Bale webhook set -> ${url}`);
      try {
        await callTelegramLike(base, token, "setMyCommands", {
          commands: TELEGRAM_BOT_COMMANDS
        });
        console.log(`[OK] Bale menu synced (${TELEGRAM_BOT_COMMANDS.length} commands).`);
      } catch (cmdErr) {
        console.log(
          `[WARN] Could not sync Bale menu (non-fatal): ${cmdErr instanceof Error ? cmdErr.message : cmdErr}`
        );
      }
      console.log(
        "     NOTE: If Bale's gateway does not forward `x-bale-bot-api-secret-token`, inject `x-webhook-secret` at your reverse proxy (Nginx/Cloudflare) for `/api/webhooks/bale`."
      );
    }
  }

  console.log("\nWhatsApp Webhook Setup (manual step in dashboard / engine):");
  console.log(`  Callback URL: ${siteUrl}/api/webhooks/whatsapp`);
  console.log("  - Meta Cloud API: set Verify Token = WHATSAPP_VERIFY_TOKEN and App Secret = WHATSAPP_APP_SECRET (sends X-Hub-Signature-256).");
  console.log("  - Evolution API v2 / WAHA: configure header `x-whatsapp-webhook-secret` (or `apikey`) = WHATSAPP_WEBHOOK_SECRET.");
  console.log("  - Eitaa (Eitaayar): outbound channel/group publisher only (no inbound webhook needed).\n");
}

async function deleteWebhooks(platform) {
  const doTg = platform === "all" || platform === "telegram";
  const doBale = platform === "all" || platform === "bale";

  if (doTg) {
    const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    const base = (process.env.TELEGRAM_API_BASE_URL || "https://api.telegram.org").trim();
    if (!token) {
      console.log("[SKIP] Telegram token missing.");
    } else {
      await callTelegramLike(base, token, "deleteWebhook", { drop_pending_updates: false }, true);
      console.log("[OK] Telegram webhook deleted (ready for npm run bot:dev).");
    }
  }

  if (doBale) {
    const token = (process.env.BALE_BOT_TOKEN || "").trim();
    const base = (process.env.BALE_API_BASE_URL || "https://tapi.bale.ai").trim();
    if (!token) {
      console.log("[SKIP] Bale token missing.");
    } else {
      await callTelegramLike(base, token, "deleteWebhook", {});
      console.log("[OK] Bale webhook deleted (ready for npm run bot:bale).");
    }
  }
}

async function syncCommands(platform) {
  const doTg = platform === "all" || platform === "telegram";
  const doBale = platform === "all" || platform === "bale";
  let syncedAny = false;

  if (doTg) {
    const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    const base = (process.env.TELEGRAM_API_BASE_URL || "https://api.telegram.org").trim();
    if (!token) {
      if (platform === "telegram") {
        console.error("[ERROR] TELEGRAM_BOT_TOKEN is missing.");
        process.exit(1);
      }
      console.log("[SKIP] Telegram token missing.");
    } else {
      await callTelegramLike(base, token, "setMyCommands", {
        commands: TELEGRAM_BOT_COMMANDS
      }, true);
      syncedAny = true;
      console.log(`[OK] Synced ${TELEGRAM_BOT_COMMANDS.length} Telegram commands via ${describeTelegramTransport()}:`);
      for (const cmd of TELEGRAM_BOT_COMMANDS) {
        console.log(`   /${cmd.command} — ${cmd.description}`);
      }
    }
  }

  if (doBale) {
    const token = (process.env.BALE_BOT_TOKEN || "").trim();
    const base = (process.env.BALE_API_BASE_URL || "https://tapi.bale.ai").trim();
    if (!token) {
      if (platform === "bale") {
        console.error("[ERROR] BALE_BOT_TOKEN is missing.");
        process.exit(1);
      }
      console.log("[SKIP] Bale token missing.");
    } else {
      await callTelegramLike(base, token, "setMyCommands", {
        commands: TELEGRAM_BOT_COMMANDS
      }, false);
      syncedAny = true;
      console.log(`[OK] Synced ${TELEGRAM_BOT_COMMANDS.length} Bale commands via direct IPv4 (${base}):`);
      for (const cmd of TELEGRAM_BOT_COMMANDS) {
        console.log(`   /${cmd.command} — ${cmd.description}`);
      }
    }
  }

  if (!syncedAny) {
    console.error("[ERROR] No configured bot platform found for sync-commands.");
    process.exit(1);
  }
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const siteUrl = getSiteUrl(flags.url);

  if (command === "status") {
    await showStatus(siteUrl);
  } else if (command === "set") {
    await setWebhooks(siteUrl, flags.platform, flags.allowHttp);
  } else if (command === "delete") {
    await deleteWebhooks(flags.platform);
  } else if (command === "sync-commands") {
    await syncCommands(flags.platform);
  } else {
    console.error(`Unknown command: ${command}`);
    console.error("Usage: node scripts/manage-bot-webhooks.mjs [status|set|delete|sync-commands] [--url https://...] [--platform all|telegram|bale] [--allow-http]");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[ERROR]", err instanceof Error ? err.message : err);
  process.exit(1);
});
