import { NextResponse } from "next/server";
import { IOS_BUNDLE_ID } from "@/lib/appDeepLink";

/**
 * Apple Universal Links (AASA) endpoint.
 * Intentionally excludes `/open` so Telegram/WhatsApp smart links always show
 * the user's App-or-Browser chooser on iOS.
 */
export async function GET() {
  const teamId = (process.env.APPLE_TEAM_ID || "").trim();
  const details = teamId
    ? [
        {
          appID: `${teamId}.${IOS_BUNDLE_ID}`,
          paths: ["/property/*", "/map", "/invite/*"]
        }
      ]
    : [];

  return NextResponse.json(
    {
      applinks: {
        apps: [],
        details
      }
    },
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600"
      }
    }
  );
}
