/**
 * Environment configuration and startup validation for YeKhoone.
 * Ensures security-critical variables are strictly validated before handling requests.
 */

const DEV_FALLBACK_JWT_SECRET = "yekhoone_secret_jwt_key_2026_luxury_tehran_real_estate";
let hasWarnedDevSecret = false;

export interface AppConfig {
  nodeEnv: "development" | "production" | "test";
  databaseUrl: string;
  jwtSecret: string;
  port: number;
  appUrl: string;
}

export function validateEnv(): AppConfig {
  const nodeEnv = (process.env.NODE_ENV as "development" | "production" | "test") || "development";
  const databaseUrl =
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/yekhoone?schema=public";
  const rawJwtSecret = process.env.JWT_SECRET;
  const port = parseInt(process.env.PORT || "3000", 10);
  const appUrl = getSiteUrl(`http://localhost:${port}`);

  if (nodeEnv === "production") {
    if (!rawJwtSecret) {
      throw new Error(
        "[FATAL CONFIGURATION ERROR] JWT_SECRET must be defined in production. Application startup aborted."
      );
    }

    if (rawJwtSecret === DEV_FALLBACK_JWT_SECRET) {
      throw new Error(
        "[FATAL CONFIGURATION ERROR] JWT_SECRET cannot use the development fallback key in production. Aborting."
      );
    }

    if (rawJwtSecret.length < 32) {
      throw new Error(
        "[FATAL CONFIGURATION ERROR] JWT_SECRET must be at least 32 characters long in production. Aborting."
      );
    }
  } else {
    if (!rawJwtSecret && !hasWarnedDevSecret) {
      console.warn(
        "[SECURITY NOTICE] No JWT_SECRET specified. Using development fallback secret key. Never use this in staging/production."
      );
      hasWarnedDevSecret = true;
    }
  }

  const jwtSecret = rawJwtSecret || DEV_FALLBACK_JWT_SECRET;

  return {
    nodeEnv,
    databaseUrl,
    jwtSecret,
    port,
    appUrl,
  };
}

export function getJwtSecret(): string {
  const config = validateEnv();
  return config.jwtSecret;
}

export function getSiteUrl(fallback = "https://yekhoone.ir"): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    fallback;
  return raw.replace(/\/+$/, "");
}
