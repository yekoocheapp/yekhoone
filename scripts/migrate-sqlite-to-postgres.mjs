/**
 * One-shot safe data migration: SQLite (`prisma/dev.db`) -> PostgreSQL (`DATABASE_URL`).
 *
 * - Reads SQLite in read-only mode (never modifies `prisma/dev.db`).
 * - Inspects PostgreSQL `information_schema.columns` so SQLite `0/1` booleans and
 *   millisecond-epoch / ISO timestamps convert strictly to native PostgreSQL types.
 * - Inserts in strict FK dependency order inside a single transaction.
 * - Resets PostgreSQL integer sequences (`Property`, `BarterTerms`, `PartnershipTerms`).
 * - Prints and asserts 100% row-count parity for every migrated table.
 */
import path from "node:path";
import { createRequire } from "node:module";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { Pool } = require("pg");

const SQLITE_PATH = path.resolve(process.cwd(), "prisma", "dev.db");
const PG_URL = process.env.DATABASE_URL;

if (!PG_URL || !PG_URL.startsWith("postgres")) {
  console.error("[FATAL] DATABASE_URL must be a PostgreSQL connection string.");
  process.exit(1);
}

// Strict FK dependency order (parents before children)
const TABLE_ORDER = [
  "Agency",
  "User",
  "BuyerProfile",
  "SellerProfile",
  "DeveloperProfile",
  "AgentProfile",
  "Property",
  "BarterTerms",
  "PartnershipTerms",
  "Favorite",
  "NeshasstSession",
  "SavedSearch",
  "AgencyInvitation",
  "Report",
  "AuditLog",
  "RoleUpgradeRequest",
  "Notification",
  "PropertyView",
  "ChatConversation",
  "ChatMessage",
  "RefreshToken",
  "DevicePushToken",
  "MessengerConnection",
  "MessengerLinkToken",
  "AlertDeliveryLog",
  "OtpCode",
  "CmsSiteConfig",
  "CmsConfigVersion",
  "CmsMediaAsset",
  "ModerationAnalysis",
  "ModerationFeedback",
  "EvidenceRecord",
  "BlacklistedIdentifier",
];

function convertValue(val, dataType) {
  if (val === null || val === undefined) return null;
  if (dataType === "boolean") {
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val !== 0;
    if (typeof val === "string") return val === "1" || val.toLowerCase() === "true";
    return Boolean(val);
  }
  if (dataType.includes("timestamp") || dataType === "date") {
    if (val instanceof Date) return val;
    if (typeof val === "number") return new Date(val);
    if (typeof val === "string") {
      if (/^\d+$/.test(val.trim())) return new Date(Number(val.trim()));
      const parsed = new Date(val);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }
  return val;
}

async function main() {
  const sqlite = new Database(SQLITE_PATH, { readonly: true });
  const pool = new Pool({ connectionString: PG_URL });

  const sqliteTables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_prisma_%'"
    )
    .all()
    .map((r) => r.name);

  // Include any extra table not listed in TABLE_ORDER at the end
  const orderedTables = [
    ...TABLE_ORDER.filter((t) => sqliteTables.includes(t)),
    ...sqliteTables.filter((t) => !TABLE_ORDER.includes(t)),
  ];

  console.log(`\n[MIGRATE] Source SQLite : ${SQLITE_PATH}`);
  console.log(`[MIGRATE] Tables found  : ${orderedTables.length}\n`);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Disable triggers? No, FK order is clean; clear existing rows first for idempotent rerun
    const reverseTables = [...orderedTables].reverse();
    for (const table of reverseTables) {
      const check = await client.query(
        "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1",
        [table]
      );
      if (check.rowCount === 0) continue;
      await client.query(`DELETE FROM "${table}"`);
    }

    const summary = [];
    for (const table of orderedTables) {
      const colInfo = await client.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1`,
        [table]
      );
      if (colInfo.rowCount === 0) {
        console.warn(`  [SKIP] Table "${table}" does not exist in PostgreSQL schema.`);
        continue;
      }

      const pgColTypes = new Map(colInfo.rows.map((r) => [r.column_name, r.data_type]));
      const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all();

      if (rows.length > 0) {
        const cols = Object.keys(rows[0]).filter((c) => pgColTypes.has(c));
        const quotedCols = cols.map((c) => `"${c}"`).join(", ");
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
        const sql = `INSERT INTO "${table}" (${quotedCols}) VALUES (${placeholders})`;

        for (const row of rows) {
          const vals = cols.map((c) => convertValue(row[c], pgColTypes.get(c)));
          await client.query(sql, vals);
        }
      }

      const pgCountRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM "${table}"`);
      const pgCount = pgCountRes.rows[0].cnt;
      summary.push({ table, sqliteCount: rows.length, pgCount, ok: rows.length === pgCount });
      console.log(
        `  [${rows.length === pgCount ? "OK" : "MISMATCH"}] ${table.padEnd(24)} SQLite=${String(rows.length).padStart(4)}  PG=${String(pgCount).padStart(4)}`
      );
    }

    // Reset integer sequences for autoincrement primary keys
    for (const seqTable of ["Property", "BarterTerms", "PartnershipTerms"]) {
      const seqRes = await client.query(
        "SELECT pg_get_serial_sequence($1, 'id') AS seq",
        [`public."${seqTable}"`]
      );
      const seqName = seqRes.rows[0]?.seq;
      if (!seqName) continue;
      const maxRes = await client.query(
        `SELECT COALESCE(MAX("id"), 0)::bigint AS max_id FROM "${seqTable}"`
      );
      const maxId = Number(maxRes.rows[0].max_id);
      if (maxId > 0) {
        await client.query("SELECT setval($1, $2, true)", [seqName, maxId]);
      } else {
        await client.query("SELECT setval($1, 1, false)", [seqName]);
      }
      console.log(`  [SEQ] Reset ${seqName} -> ${maxId > 0 ? maxId : "1 (unused)"}`);
    }

    const mismatches = summary.filter((s) => !s.ok);
    if (mismatches.length > 0) {
      throw new Error(`Row count mismatch detected: ${JSON.stringify(mismatches)}`);
    }

    await client.query("COMMIT");
    const totalRows = summary.reduce((acc, s) => acc + s.pgCount, 0);
    console.log(`\n[SUCCESS] Migrated ${summary.length} tables (${totalRows} total rows) with 100% parity!\n`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("\n[FAILED] Transaction rolled back:", err);
    process.exitCode = 1;
  } finally {
    client.release();
    sqlite.close();
    await pool.end();
  }
}

main();
