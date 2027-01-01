import { NextResponse } from "next/server";
import { ANDROID_APP_PACKAGE } from "@/lib/appDeepLink";

/**
 * Android Digital Asset Links endpoint for App Links auto-verification.
 * Set `ANDROID_APP_SHA256_FINGERPRINTS` as comma-separated SHA-256 cert fingerprints in production env.
 */
export async function GET() {
  const raw = process.env.ANDROID_APP_SHA256_FINGERPRINTS || "";
  const fingerprints = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const payload =
    fingerprints.length > 0
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: ANDROID_APP_PACKAGE,
              sha256_cert_fingerprints: fingerprints
            }
          }
        ]
      : [];

  return NextResponse.json(payload, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600"
    }
  });
}
