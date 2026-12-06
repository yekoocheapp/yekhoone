/**
 * YeKhoone Phase 6 — Database Backup & Restore Verification Drill
 * 
 * Verifies the reproducibility, integrity, and non-destructive restoration
 * of the database without altering or resetting the active dev.db database.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

function computeFileSha256(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(fileBuffer).digest("hex");
}

async function runBackupRestoreDrill() {
  console.log("======================================================");
  console.log("🚀 STARTING BACKUP & RESTORE DRILL (DISPOSABLE ISOLATED)");
  console.log("======================================================");

  const dbDir = path.resolve(__dirname, "../prisma");
  const liveDbPath = path.join(dbDir, "dev.db");
  const drillBackupPath = path.join(dbDir, "dev.db.drill-backup");
  const drillWorkingPath = path.join(dbDir, "dev.db.drill-working");

  if (!fs.existsSync(liveDbPath)) {
    throw new Error(`Live database not found at ${liveDbPath}`);
  }

  try {
    // 1. Take Snapshot
    console.log("1. Creating snapshot of live database...");
    fs.copyFileSync(liveDbPath, drillBackupPath);
    const originalHash = computeFileSha256(liveDbPath);
    const backupHash = computeFileSha256(drillBackupPath);

    console.log(`   Original DB SHA-256: ${originalHash}`);
    console.log(`   Backup   DB SHA-256: ${backupHash}`);

    if (originalHash !== backupHash) {
      throw new Error("Integrity check failed: Backup SHA-256 does not match original!");
    }
    console.log("   ✅ Snapshot integrity verified with identical SHA-256 hash.");

    // 2. Prepare Isolated Working Database Copy
    console.log("2. Setting up isolated working database for failure/mutation simulation...");
    fs.copyFileSync(drillBackupPath, drillWorkingPath);

    const testPrisma = new PrismaClient({
      adapter: new PrismaBetterSqlite3({ url: drillWorkingPath }),
    });

    const initialUsersCount = await testPrisma.user.count();
    console.log(`   Baseline users in isolated copy: ${initialUsersCount}`);

    // 3. Simulate Data Mutation / Disaster in isolated copy
    console.log("3. Simulating accidental mutation on isolated copy...");
    const canaryUser = await testPrisma.user.create({
      data: {
        contact: "canary-disaster-test@example.com",
        firstName: "Canary",
        lastName: "Test",
        fullName: "Canary Test",
        passwordHash: "drill-hash",
        role: "buyer",
      },
    });
    console.log(`   Created canary record with id: ${canaryUser.id}`);

    const mutatedCount = await testPrisma.user.count();
    console.log(`   Mutated users count: ${mutatedCount} (expected: ${initialUsersCount + 1})`);
    if (mutatedCount !== initialUsersCount + 1) {
      throw new Error("Drill failure: Mutation was not reflected in isolated working copy.");
    }

    await testPrisma.$disconnect();

    // 4. Execute Restore from Snapshot
    console.log("4. Executing simulated restore from backup snapshot...");
    fs.copyFileSync(drillBackupPath, drillWorkingPath);
    const restoredHash = computeFileSha256(drillWorkingPath);

    console.log(`   Restored DB SHA-256: ${restoredHash}`);
    if (restoredHash !== backupHash) {
      throw new Error("Integrity check failed: Restored copy does not match backup snapshot!");
    }
    console.log("   ✅ Restored copy matches backup snapshot bit-for-bit.");

    // 5. Verify data state on restored copy
    const verifyPrisma = new PrismaClient({
      adapter: new PrismaBetterSqlite3({ url: drillWorkingPath }),
    });

    const restoredUsersCount = await verifyPrisma.user.count();
    const canaryLookup = await verifyPrisma.user.findUnique({
      where: { contact: "canary-disaster-test@example.com" },
    });

    console.log(`   Post-restore users count: ${restoredUsersCount} (expected: ${initialUsersCount})`);
    console.log(`   Canary record exists? ${canaryLookup ? "YES (FAIL)" : "NO (SUCCESS)"}`);

    if (restoredUsersCount !== initialUsersCount || canaryLookup !== null) {
      throw new Error("Drill failure: Restored database contains unrecovered state!");
    }
    console.log("   ✅ Database state cleanly restored to pre-disaster snapshot.");

    await verifyPrisma.$disconnect();

    // 6. Confirm Live Database is 100% Unaffected
    console.log("6. Confirming active live database remained untouched...");
    const finalLiveHash = computeFileSha256(liveDbPath);
    if (finalLiveHash !== originalHash) {
      throw new Error("CRITICAL SAFETY VIOLATION: Live database hash changed during drill!");
    }
    console.log("   ✅ Live database is completely untouched and hash is unchanged.");

    console.log("======================================================");
    console.log("🎉 BACKUP & RESTORE DRILL COMPLETED SUCCESSFULLY!");
    console.log("======================================================");
  } finally {
    // Clean up temporary drill files
    if (fs.existsSync(drillBackupPath)) {
      fs.unlinkSync(drillBackupPath);
    }
    if (fs.existsSync(drillWorkingPath)) {
      fs.unlinkSync(drillWorkingPath);
    }
  }
}

runBackupRestoreDrill().catch((err) => {
  console.error("❌ DRILL FAILED:", err);
  process.exit(1);
});
