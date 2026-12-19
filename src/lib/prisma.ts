import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

function resolveSqliteDatabasePath(): string {
  const defaultPath = path.join(process.cwd(), "prisma", "dev.db");
  const rawUrl = (process.env.DATABASE_URL || "").trim();
  if (!rawUrl) return defaultPath;

  const stripped = rawUrl.startsWith("file:") ? rawUrl.slice("file:".length) : rawUrl;
  const withoutQuery = stripped.split("?")[0]?.trim() || "";
  if (!withoutQuery) return defaultPath;
  if (withoutQuery === ":memory:") return ":memory:";
  if (path.isAbsolute(withoutQuery)) return withoutQuery;

  const fromRoot = path.resolve(process.cwd(), withoutQuery);
  if (fs.existsSync(fromRoot)) return fromRoot;

  // Support legacy Prisma schema-relative URLs like "file:./dev.db" -> "<cwd>/prisma/dev.db"
  const fromPrismaDir = path.resolve(process.cwd(), "prisma", withoutQuery);
  if (fs.existsSync(fromPrismaDir)) return fromPrismaDir;

  return fromRoot;
}

const dbPath = resolveSqliteDatabasePath();
const adapter = new PrismaBetterSqlite3({ url: dbPath });

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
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
  "cmsMediaAsset" in existingPrisma
);

export const prisma = hasLatestModels
  ? existingPrisma!
  : new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
