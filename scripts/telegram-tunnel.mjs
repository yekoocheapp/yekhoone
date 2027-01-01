/**
 * YeKhoone Local Cloudflare Quick Tunnel (`npm run bot:tunnel`)
 *
 * Exposes your local Next.js server (`http://localhost:3000`) over a temporary public
 * `https://*.trycloudflare.com` URL and writes `MESSENGER_PUBLIC_URL` into `.env.local`
 * so Telegram / Bale / WhatsApp messages contain REAL clickable links & inline buttons!
 *
 * Your running `npm run dev` reads `MESSENGER_PUBLIC_URL` live within ~1.5s (no restart needed).
 *
 * Usage:
 *   npm run bot:tunnel
 *   node scripts/telegram-tunnel.mjs [--url http://localhost:3000] [--keep-env]
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT_DIR = process.cwd();
const ENV_LOCAL_PATH = path.join(ROOT_DIR, ".env.local");
const TRY_CLOUDFLARE_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
const AUTO_COMMENT = "# Auto-managed by npm run bot:tunnel";

function parseArgs(argv) {
  const flags = {
    url: (process.env.LOCAL_WEBHOOK_ORIGIN || "http://localhost:3000").replace(/\/+$/, ""),
    keepEnv: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) {
      flags.url = argv[++i].trim().replace(/\/+$/, "");
    } else if (arg.startsWith("--url=")) {
      flags.url = arg.slice("--url=".length).trim().replace(/\/+$/, "");
    } else if (arg === "--keep-env") {
      flags.keepEnv = true;
    }
  }
  return flags;
}

function findCloudflared() {
  const explicit = (process.env.CLOUDFLARED_BIN || "").trim();
  if (explicit && fs.existsSync(explicit)) return explicit;

  const whichCmd = process.platform === "win32" ? "where" : "which";
  const probe = spawnSync(whichCmd, ["cloudflared"], { encoding: "utf8" });
  if (probe.status === 0 && probe.stdout) {
    const first = probe.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first && fs.existsSync(first)) return first;
  }

  const fallbacks = [
    "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe",
    "C:\\Program Files\\cloudflared\\cloudflared.exe"
  ];
  for (const candidate of fallbacks) {
    if (fs.existsSync(candidate)) return candidate;
  }

  return null;
}

function writeMessengerPublicUrl(tunnelUrl) {
  let content = "";
  if (fs.existsSync(ENV_LOCAL_PATH)) {
    content = fs.readFileSync(ENV_LOCAL_PATH, "utf8");
  }
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content ? content.split(/\r?\n/) : [];
  let updated = false;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (
      trimmed.startsWith("MESSENGER_PUBLIC_URL=") ||
      trimmed.startsWith("# MESSENGER_PUBLIC_URL=")
    ) {
      lines[i] = `MESSENGER_PUBLIC_URL="${tunnelUrl}"`;
      updated = true;
      break;
    }
  }

  if (!updated) {
    if (lines.length > 0 && lines[lines.length - 1].trim() !== "") {
      lines.push("");
    }
    lines.push(AUTO_COMMENT);
    lines.push(`MESSENGER_PUBLIC_URL="${tunnelUrl}"`);
  }

  fs.writeFileSync(ENV_LOCAL_PATH, lines.join(eol).replace(/(\r?\n)*$/, eol), "utf8");
}

function cleanupMessengerPublicUrl(sessionUrl) {
  if (!sessionUrl || !fs.existsSync(ENV_LOCAL_PATH)) return;
  try {
    const content = fs.readFileSync(ENV_LOCAL_PATH, "utf8");
    const eol = content.includes("\r\n") ? "\r\n" : "\n";
    const lines = content.split(/\r?\n/);
    const next = [];
    let removed = false;

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      const matchesSession =
        trimmed === `MESSENGER_PUBLIC_URL="${sessionUrl}"` ||
        trimmed === `MESSENGER_PUBLIC_URL='${sessionUrl}'` ||
        trimmed === `MESSENGER_PUBLIC_URL=${sessionUrl}`;

      if (matchesSession) {
        if (next.length > 0 && next[next.length - 1].trim() === AUTO_COMMENT) {
          next.pop();
        }
        removed = true;
        continue;
      }
      next.push(lines[i]);
    }

    if (removed) {
      fs.writeFileSync(ENV_LOCAL_PATH, next.join(eol), "utf8");
      console.log(`[CLEANUP] Removed temporary MESSENGER_PUBLIC_URL (${sessionUrl}) from .env.local`);
    }
  } catch (err) {
    console.warn("[WARN] Could not clean up .env.local:", err instanceof Error ? err.message : err);
  }
}

async function main() {
  const { url: localOrigin, keepEnv } = parseArgs(process.argv.slice(2));
  const bin = findCloudflared();

  if (!bin) {
    console.error("[ERROR] cloudflared binary was not found on this machine.");
    console.error("Install it on Windows with:");
    console.error("  winget install --id Cloudflare.cloudflared");
    console.error("Or set CLOUDFLARED_BIN to the full path of cloudflared.exe.");
    process.exit(1);
  }

  console.log("\n==============================================================");
  console.log("  YeKhoone Cloudflare Quick Tunnel (Real Clickable Bot Links)");
  console.log("==============================================================");
  console.log(`Binary: ${bin}`);
  console.log(`Local target: ${localOrigin}`);
  console.log("Starting temporary HTTPS tunnel...\n");

  const child = spawn(bin, ["tunnel", "--url", localOrigin, "--no-autoupdate"], {
    stdio: ["ignore", "pipe", "pipe"]
  });

  let activeUrl = null;
  let cleanedUp = false;

  const doCleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (!keepEnv && activeUrl) {
      cleanupMessengerPublicUrl(activeUrl);
    }
  };

  const handleChunk = (chunk) => {
    const text = chunk.toString("utf8");
    const match = text.match(TRY_CLOUDFLARE_RE);
    if (match && !activeUrl) {
      activeUrl = match[0].replace(/\/+$/, "");
      writeMessengerPublicUrl(activeUrl);
      console.log("\n==============================================================");
      console.log(`  [READY] Public HTTPS URL: ${activeUrl}`);
      console.log(`  [OK] Saved to .env.local -> MESSENGER_PUBLIC_URL="${activeUrl}"`);
      console.log("  [OK] Running `npm run dev` picks this up automatically in ~1.5s!");
      console.log("  [TEST] Send /latest in @YeKhooneBot (or post a listing):");
      console.log("         - Desktop Telegram: opens the listing directly in your browser");
      console.log("         - Phone Telegram:   opens /open (App vs Browser chooser)");
      console.log(`  [PREVIEW CHOOSER] ${activeUrl}/open?to=/property/23&choose=1`);
      console.log("  Press Ctrl+C to stop the tunnel and clean up .env.local.");
      console.log("==============================================================\n");
    }
  };

  child.stdout.on("data", handleChunk);
  child.stderr.on("data", handleChunk);

  child.on("error", (err) => {
    console.error("[ERROR] Failed to start cloudflared:", err.message);
    doCleanup();
    process.exit(1);
  });

  const stop = () => {
    doCleanup();
    if (!child.killed) {
      child.kill("SIGINT");
    }
    process.exit(0);
  };

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  child.on("exit", (code) => {
    doCleanup();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("[ERROR]", err instanceof Error ? err.message : err);
  process.exit(1);
});
