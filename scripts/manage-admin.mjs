/**
 * YeKhoone — Terminal-Only Admin Account Management CLI (`npm run admin:manage`)
 *
 * Security rule: Admin passwords, admin roles/sub-roles, 2FA resets, and admin deletion
 * MUST be executed strictly from the server terminal (never via the public web interface).
 *
 * Usage:
 *   npm run admin:manage -- list
 *   npm run admin:manage -- reset-password <contact>
 *   npm run admin:manage -- change-role <contact> <super_admin|editor|moderator|seo_manager|finance_manager>
 *   npm run admin:manage -- reset-2fa <contact>
 *   npm run admin:manage -- delete <contact>
 */
import crypto from "node:crypto";
import readline from "node:readline";
import { createRequire } from "node:module";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const require = createRequire(import.meta.url);
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

const VALID_ADMIN_ROLES = [
  "super_admin",
  "editor",
  "moderator",
  "seo_manager",
  "finance_manager",
];

function promptText(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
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
    let pw = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          stdout.write("\n");
          resolve(pw);
          return;
        } else if (ch === "\u0003") {
          stdin.setRawMode(false);
          stdout.write("\nAborted.\n");
          process.exit(130);
        } else if (ch === "\u007f" || ch === "\b") {
          if (pw.length > 0) {
            pw = pw.slice(0, -1);
            stdout.write("\b \b");
          }
        } else if (ch >= " ") {
          pw += ch;
          stdout.write("*");
        }
      }
    };
    stdin.on("data", onData);
  });
}

function validateStrongPassword(pw) {
  if (!pw || pw.length < 14) return "Password must be at least 14 characters long.";
  if (!/[a-z]/.test(pw)) return "Password must contain at least one lowercase letter.";
  if (!/[A-Z]/.test(pw)) return "Password must contain at least one uppercase letter.";
  if (!/[0-9]/.test(pw)) return "Password must contain at least one digit.";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Password must contain at least one special character.";
  return null;
}

async function writeAudit(client, action, targetId, details) {
  const auditId = `aud_${crypto.randomBytes(12).toString("hex")}`;
  await client.query(
    `INSERT INTO "AuditLog" (id, "actorId", "actorName", "actorRole", action, "targetType", "targetId", details, "createdAt")
     VALUES ($1, 'system:cli', 'Server Terminal CLI', 'system:cli', $2, 'User', $3, $4, $5)`,
    [auditId, action, targetId, JSON.stringify(details), new Date()]
  );
}

async function countSuperAdmins(client) {
  const res = await client.query(
    `SELECT COUNT(*)::int AS cnt FROM "User"
     WHERE role = 'admin' AND ("adminRole" IS NULL OR "adminRole" = 'super_admin')`
  );
  return res.rows[0].cnt;
}

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("[ERROR] DATABASE_URL is not configured in .env.local or .env.");
    process.exit(1);
  }

  const [cmd = "help", arg1, arg2] = process.argv.slice(2);
  const pool = new Pool({ connectionString: dbUrl });
  const client = await pool.connect();

  try {
    if (cmd === "list") {
      const res = await client.query(
        `SELECT id, "fullName", contact, "adminRole", "totpEnabled", "lastSeenAt", "createdAt"
         FROM "User" WHERE role = 'admin' ORDER BY "createdAt" ASC`
      );
      console.log(`\nAdmin accounts (${res.rowCount}):`);
      for (const a of res.rows) {
        console.log(
          `  - ${a.contact.padEnd(28)} role=${(a.adminRole || "super_admin").padEnd(16)} 2FA=${a.totpEnabled ? "ON " : "OFF"} id=${a.id}`
        );
      }
      console.log("");
      return;
    }

    if (cmd === "reset-password") {
      if (!arg1) throw new Error("Usage: npm run admin:manage -- reset-password <contact>");
      const userRes = await client.query(
        `SELECT id, contact, role FROM "User" WHERE contact = $1 LIMIT 1`,
        [arg1.trim().toLowerCase()]
      );
      const user = userRes.rows[0];
      if (!user || user.role !== "admin") {
        throw new Error(`Admin account not found for contact: ${arg1}`);
      }
      console.log("\nPolicy: min 14 chars, upper, lower, digit, special char.");
      const pw = await promptPassword("New Strong Password: ");
      const err = validateStrongPassword(pw);
      if (err) throw new Error(err);
      const confirm = await promptPassword("Confirm Password: ");
      if (pw !== confirm) throw new Error("Passwords do not match.");

      const hash = bcrypt.hashSync(pw, 12);
      await client.query("BEGIN");
      await client.query(
        `UPDATE "User" SET "passwordHash" = $1, "hasPassword" = true, "updatedAt" = $2 WHERE id = $3`,
        [hash, new Date(), user.id]
      );
      await client.query(
        `UPDATE "RefreshToken" SET "revokedAt" = $1 WHERE "userId" = $2 AND "revokedAt" IS NULL`,
        [new Date(), user.id]
      );
      await writeAudit(client, "ADMIN_CLI_RESET_PASSWORD", user.id, { contact: user.contact });
      await client.query("COMMIT");
      console.log(`[OK] Password updated and active refresh tokens revoked for ${user.contact}.\n`);
      return;
    }

    if (cmd === "change-role") {
      if (!arg1 || !arg2 || !VALID_ADMIN_ROLES.includes(arg2)) {
        throw new Error(
          `Usage: npm run admin:manage -- change-role <contact> <${VALID_ADMIN_ROLES.join("|")}>`
        );
      }
      const userRes = await client.query(
        `SELECT id, contact, role, "adminRole" FROM "User" WHERE contact = $1 LIMIT 1`,
        [arg1.trim().toLowerCase()]
      );
      const user = userRes.rows[0];
      if (!user || user.role !== "admin") {
        throw new Error(`Admin account not found for contact: ${arg1}`);
      }
      const effectiveCurrent = user.adminRole || "super_admin";
      if (effectiveCurrent === "super_admin" && arg2 !== "super_admin") {
        const cnt = await countSuperAdmins(client);
        if (cnt <= 1) {
          throw new Error("Refusing to demote the last remaining super_admin.");
        }
      }
      await client.query("BEGIN");
      await client.query(
        `UPDATE "User" SET "adminRole" = $1, "updatedAt" = $2 WHERE id = $3`,
        [arg2, new Date(), user.id]
      );
      await writeAudit(client, "ADMIN_CLI_ROLE_CHANGE", user.id, {
        contact: user.contact,
        before: effectiveCurrent,
        after: arg2,
      });
      await client.query("COMMIT");
      console.log(`[OK] Admin role changed for ${user.contact}: ${effectiveCurrent} -> ${arg2}.\n`);
      return;
    }

    if (cmd === "reset-2fa") {
      if (!arg1) throw new Error("Usage: npm run admin:manage -- reset-2fa <contact>");
      const userRes = await client.query(
        `SELECT id, contact, role FROM "User" WHERE contact = $1 LIMIT 1`,
        [arg1.trim().toLowerCase()]
      );
      const user = userRes.rows[0];
      if (!user || user.role !== "admin") {
        throw new Error(`Admin account not found for contact: ${arg1}`);
      }
      await client.query("BEGIN");
      await client.query(
        `UPDATE "User" SET "totpEnabled" = false, "totpSecretEnc" = NULL, "totpBackupCodesJson" = NULL, "totpEnabledAt" = NULL, "updatedAt" = $1 WHERE id = $2`,
        [new Date(), user.id]
      );
      await writeAudit(client, "ADMIN_CLI_RESET_2FA", user.id, { contact: user.contact });
      await client.query("COMMIT");
      console.log(`[OK] 2FA reset for ${user.contact}. Re-enrollment required on next login.\n`);
      return;
    }

    if (cmd === "delete") {
      if (!arg1) throw new Error("Usage: npm run admin:manage -- delete <contact>");
      const userRes = await client.query(
        `SELECT id, contact, role, "adminRole" FROM "User" WHERE contact = $1 LIMIT 1`,
        [arg1.trim().toLowerCase()]
      );
      const user = userRes.rows[0];
      if (!user || user.role !== "admin") {
        throw new Error(`Admin account not found for contact: ${arg1}`);
      }
      const effectiveCurrent = user.adminRole || "super_admin";
      if (effectiveCurrent === "super_admin") {
        const cnt = await countSuperAdmins(client);
        if (cnt <= 1) {
          throw new Error("Refusing to delete the last remaining super_admin.");
        }
      }
      const answer = await promptText(
        `Type exact contact "${user.contact}" to permanently DELETE this admin account: `
      );
      if (answer !== user.contact) {
        console.log("Cancelled. No changes made.");
        return;
      }
      await client.query("BEGIN");
      await client.query(`UPDATE "Property" SET "userId" = NULL WHERE "userId" = $1`, [user.id]);
      await client.query(`DELETE FROM "User" WHERE id = $1`, [user.id]);
      await writeAudit(client, "ADMIN_CLI_DELETE", user.id, {
        contact: user.contact,
        adminRole: effectiveCurrent,
      });
      await client.query("COMMIT");
      console.log(`[OK] Admin account ${user.contact} deleted permanently.\n`);
      return;
    }

    console.log(
      "\nUsage:\n" +
        "  npm run admin:manage -- list\n" +
        "  npm run admin:manage -- reset-password <contact>\n" +
        "  npm run admin:manage -- change-role <contact> <super_admin|editor|moderator|seo_manager|finance_manager>\n" +
        "  npm run admin:manage -- reset-2fa <contact>\n" +
        "  npm run admin:manage -- delete <contact>\n"
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[ERROR]", err.message || err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
