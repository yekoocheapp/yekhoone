import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

function resolvePostgresConnectionString(): string {
  let url = (process.env.DATABASE_URL || "").trim();
  if (!url) {
    // Support standalone CLI/tsx scripts outside Next.js runtime
    dotenv.config({ path: ".env.local" });
    dotenv.config({ path: ".env" });
    url = (process.env.DATABASE_URL || "").trim();
  }
  if (!url) {
    throw new Error(
      "[FATAL] DATABASE_URL is not set. Configure a PostgreSQL connection string in .env.local or .env."
    );
  }
  return url;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

const existingPrisma = globalForPrisma.prisma;
const hasLatestModels = Boolean(
  existingPrisma &&
  "notification" in existingPrisma &&
  "propertyView" in existingPrisma &&
  "chatConversation" in existingPrisma &&
  "chatMessage" in existingPrisma &&
  "developerProfile" in existingPrisma &&
  "cmsSiteConfig" in existingPrisma &&
  "cmsConfigVersion" in existingPrisma &&
  "cmsMediaAsset" in existingPrisma &&
  "moderationAnalysis" in existingPrisma &&
  "evidenceRecord" in existingPrisma &&
  "blacklistedIdentifier" in existingPrisma &&
  "financeSettings" in existingPrisma &&
  "financeEntry" in existingPrisma &&
  "financeInvoice" in existingPrisma &&
  "paymentTransaction" in existingPrisma &&
  "adminUserNote" in existingPrisma &&
  "userBlock" in existingPrisma &&
  "systemModule" in existingPrisma &&
  "guideArticle" in existingPrisma
);

function createPrismaClient(): PrismaClient {
  const connectionString = resolvePostgresConnectionString();
  let pool = globalForPrisma.pgPool;
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX || 15),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on("error", (err) => {
      console.error("[PostgreSQL Pool] Unexpected error on idle client:", err);
    });
    if (process.env.NODE_ENV !== "production") {
      globalForPrisma.pgPool = pool;
    }
  }
  const adapter = new PrismaPg(pool);
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = hasLatestModels ? existingPrisma! : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
