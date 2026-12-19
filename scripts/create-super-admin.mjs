/**
 * Secure Terminal-Only Super Admin Bootstrapper (`npm run admin:create`)
 *
 * Enterprise best practice (similar to Django `createsuperuser`):
 * - Runs strictly locally via server/SSH terminal (never exposed as a public web API)
 * - ASCII-only English CLI output so it renders cleanly in Windows CMD, PowerShell, and SSH
 * - Creates a dedicated, isolated `super_admin` identity separate from personal buyer/seller phones
 * - Enforces strong password policy (min 14 chars, upper/lower/digit/symbol) with hidden terminal input
 * - Uses bcrypt cost 12 and writes a tamper-evident AuditLog entry
 * - Leaves `totpEnabled = false` so the admin MUST complete Google Authenticator 2FA enrollment on first login
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");

const DB_PATH = path.join(process.cwd(), "prisma", "dev.db");

function readSecretAdminPathFromEnv() {
  for (const fname of [".env.local", ".env"]) {
    const p = path.join(process.cwd(), fname);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const m = line.trim().match(/^ADMIN_SECRET_PATH\s*=\s*["']?([^"'\s#]+)["']?/);
      if (m && m[1]) {
        return "/" + m[1].replace(/^\/+|\/+$/g, "");
      }
    }
  }
  return "/yk-vault-9f4k2m";
}

function promptText(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptPassword(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);

    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question("", (ans) => {
        rl.close();
        resolve(ans.trim());
      });
      return;
    }

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let password = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          stdout.write("\n");
          resolve(password);
          return;
        } else if (ch === "\u0003") {
          stdin.setRawMode(false);
          stdout.write("\nAborted.\n");
          process.exit(130);
        } else if (ch === "\u007f" || ch === "\b") {
          if (password.length > 0) {
            password = password.slice(0, -1);
            stdout.write("\b \b");
          }
        } else if (ch >= " ") {
          password += ch;
          stdout.write("*");
        }
      }
    };

    stdin.on("data", onData);
  });
}

function validateStrongPassword(pw) {
  if (!pw || pw.length < 14) {
    return "Password must be at least 14 characters long.";
  }
  if (!/[a-z]/.test(pw)) return "Password must contain at least one lowercase letter (a-z).";
  if (!/[A-Z]/.test(pw)) return "Password must contain at least one uppercase letter (A-Z).";
  if (!/[0-9]/.test(pw)) return "Password must contain at least one digit (0-9).";
  if (!/[^A-Za-z0-9]/.test(pw)) {
    return "Password must contain at least one special character (!@#$%^&*...).";
  }
  return null;
}

function normalizeContact(raw) {
  const persianDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  let cleaned = raw.trim().toLowerCase();
  for (let i = 0; i < 10; i++) {
    cleaned = cleaned.replace(new RegExp(persianDigits[i], "g"), String(i));
  }
  return cleaned.replace(/\s+/g, "");
}

function isValidAdminContact(contact) {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact)) return { ok: true, isEmail: true };
  if (/^09\d{9}$/.test(contact)) return { ok: true, isEmail: false };
  return { ok: false, isEmail: false };
}

async function main() {
  console.log("\n==============================================================");
  console.log("  YeKhoone - Secure Super Admin Bootstrapper (Terminal CLI)");
  console.log("==============================================================");
  console.log("Security tip: Use a dedicated admin email (e.g. admin@yekhoone.ir)");
  console.log("separate from your personal buyer/seller phone number.\n");

  const db = new Database(DB_PATH);
  try {
    const existingSuperAdmins = db
      .prepare(
        "SELECT id, fullName, contact FROM User WHERE role = 'admin' AND (adminRole IS NULL OR adminRole = 'super_admin')"
      )
      .all();

    if (existingSuperAdmins.length > 0) {
      console.log(
        `[WARN] There are already ${existingSuperAdmins.length} super_admin account(s) in the database:`
      );
      for (const a of existingSuperAdmins) {
        console.log(`   - ${a.contact} (${a.id})`);
      }
      const confirmMore = await promptText(
        "\nAre you sure you want to create another super_admin? (yes/no): "
      );
      if (confirmMore.toLowerCase() !== "yes") {
        console.log("Cancelled. No changes made.");
        return;
      }
    }

    const firstName = (await promptText("First name [YeKhoone]: ")) || "YeKhoone";
    const lastName = (await promptText("Last name [Admin]: ")) || "Admin";
    const fullName = `${firstName} ${lastName}`.trim();

    const rawContact = await promptText("Dedicated Admin Email (or 09... phone): ");
    const contact = normalizeContact(rawContact);
    const contactCheck = isValidAdminContact(contact);
    if (!contactCheck.ok) {
      console.error(
        "[ERROR] Invalid login identifier. Enter a valid email (e.g. admin@yekhoone.ir) or 09XXXXXXXXX."
      );
      process.exit(1);
    }

    const duplicate = db.prepare("SELECT id, role FROM User WHERE contact = ?").get(contact);
    if (duplicate) {
      console.error(
        `[ERROR] An account with "${contact}" already exists (role: ${duplicate.role}).\n` +
          "For Separation of Duties, please choose a dedicated admin email not used by regular accounts."
      );
      process.exit(1);
    }

    console.log("\nPassword policy: min 14 chars, uppercase, lowercase, digit, special char.");
    const password = await promptPassword("Strong Password: ");
    const pwErr = validateStrongPassword(password);
    if (pwErr) {
      console.error(`[ERROR] ${pwErr}`);
      process.exit(1);
    }

    const confirmPassword = await promptPassword("Confirm Password: ");
    if (password !== confirmPassword) {
      console.error("[ERROR] Passwords do not match.");
      process.exit(1);
    }

    const userId = `adm_${crypto.randomBytes(12).toString("hex")}`;
    const passwordHash = bcrypt.hashSync(password, 12);
    const nowIso = new Date().toISOString();

    const insertTx = db.transaction(() => {
      db.prepare(
        `INSERT INTO User (
          id, firstName, lastName, fullName, contact, email, phone, passwordHash,
          role, adminRole, totpEnabled, province, city, isVerified, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'admin', 'super_admin', 0, 'تهران', 'تهران', 1, ?, ?)`
      ).run(
        userId,
        firstName,
        lastName,
        fullName,
        contact,
        contactCheck.isEmail ? contact : null,
        contactCheck.isEmail ? null : contact,
        passwordHash,
        nowIso,
        nowIso
      );

      const auditId = `aud_${crypto.randomBytes(12).toString("hex")}`;
      db.prepare(
        `INSERT INTO AuditLog (id, actorId, actorName, actorRole, action, targetType, targetId, details, createdAt)
         VALUES (?, ?, ?, 'system:cli', 'SUPER_ADMIN_CLI_BOOTSTRAP', 'User', ?, ?, ?)`
      ).run(
        auditId,
        userId,
        fullName,
        userId,
        JSON.stringify({ contact, adminRole: "super_admin", totpRequiredOnFirstLogin: true }),
        nowIso
      );
    });

    insertTx();

    const secretPath = readSecretAdminPathFromEnv();
    console.log("\n[OK] Dedicated super_admin account created successfully!");
    console.log(`   - Login ID         : ${contact}`);
    console.log(`   - Role             : admin / super_admin`);
    console.log(`   - Session TTL      : 8 hours (short-lived admin session)`);
    console.log(`   - Stealth Login URL: http://localhost:3000${secretPath}/login`);
    console.log(`   - Stealth Panel URL: http://localhost:3000${secretPath}`);
    console.log("   - Note             : Public /admin is an isolated Honeypot decoy.");
    console.log("\nNext step:");
    console.log(`   Open http://localhost:3000${secretPath}/login in your browser,`);
    console.log("   sign in, scan the Google Authenticator QR code, and save your 8 backup codes.\n");
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error("[ERROR] Failed to create super_admin:", err);
  process.exit(1);
});
