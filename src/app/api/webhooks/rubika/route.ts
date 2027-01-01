import { NextResponse } from "next/server";

/**
 * Rubika bot integration has been disabled in favor of Telegram, WhatsApp, Bale, and Eitaa.
 * Kept fail-closed (HTTP 503) so legacy webhook callers receive an explicit rejection.
 */
export async function GET() {
  return NextResponse.json(
    { ok: false, error: "Rubika bot integration is disabled" },
    { status: 503 }
  );
}

export async function POST() {
  return NextResponse.json(
    { ok: false, error: "Rubika bot integration is disabled" },
    { status: 503 }
  );
}
