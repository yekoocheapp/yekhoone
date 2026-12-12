import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const dbPath = path.join(process.cwd(), "prisma", "dev.db");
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
  "developerProfile" in existingPrisma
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
