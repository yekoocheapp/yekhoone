/**
 * YeKhoone — PostgreSQL Connectivity & Transaction Rollback Drill
 *
 * Verifies connectivity, schema health, and safe atomic rollback
 * against PostgreSQL (`DATABASE_URL`) without leaving any canary data behind.
 */
import dotenv from "dotenv";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function runPostgresHealthDrill() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !connectionString.startsWith("postgres")) {
    throw new Error("DATABASE_URL must be configured as a PostgreSQL URL.");
  }

  console.log("======================================================");
  console.log("STARTING POSTGRESQL HEALTH & ROLLBACK DRILL");
  console.log("======================================================");

  const pool = new Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const dbMeta = await pool.query<{ version: string; db: string; size_bytes: string }>(
      "SELECT version() AS version, current_database() AS db, pg_database_size(current_database())::text AS size_bytes"
    );
    console.log(`1. Connected DB : ${dbMeta.rows[0].db} (${dbMeta.rows[0].size_bytes} bytes)`);
    console.log(`   Server       : ${dbMeta.rows[0].version.split(",")[0]}`);

    const baselineUsers = await prisma.user.count();
    const baselineProps = await prisma.property.count();
    console.log(`2. Baseline     : users=${baselineUsers}, properties=${baselineProps}`);

    // Atomic transaction rollback test
    const sentinelContact = "canary-pg-rollback-drill@example.com";
    try {
      await prisma.$transaction(async (tx) => {
        await tx.user.create({
          data: {
            contact: sentinelContact,
            firstName: "Canary",
            lastName: "Drill",
            fullName: "Canary Drill",
            passwordHash: "drill-hash",
            role: "buyer",
          },
        });
        const insideCount = await tx.user.count();
        if (insideCount !== baselineUsers + 1) {
          throw new Error("Transaction write did not increment user count!");
        }
        throw new Error("INTENTIONAL_ROLLBACK");
      });
    } catch (err) {
      if (!(err instanceof Error) || err.message !== "INTENTIONAL_ROLLBACK") {
        throw err;
      }
    }

    const afterUsers = await prisma.user.count();
    const canary = await prisma.user.findUnique({ where: { contact: sentinelContact } });
    if (afterUsers !== baselineUsers || canary !== null) {
      throw new Error("Rollback check failed — canary record persisted!");
    }

    console.log("3. Rollback OK  : zero residual canary data.");
    console.log("======================================================");
    console.log("POSTGRESQL HEALTH & ROLLBACK DRILL PASSED!");
    console.log("======================================================");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

runPostgresHealthDrill().catch((err) => {
  console.error("DRILL FAILED:", err);
  process.exit(1);
});
