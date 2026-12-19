import { NextResponse } from "next/server";

/**
 * WhatsApp bot integration has been disabled in favor of Telegram, Bale, Rubika, and Eitaa.
 * Kept fail-closed (HTTP 503) so legacy webhook callers and security probes receive an explicit rejection.
 */
export async function GET() {
  return NextResponse.json(
    { ok: false, error: "WhatsApp bot integration is disabled" },
    { status: 503 }
  );
}

export async function POST() {
  return NextResponse.json(
    { ok: false, error: "WhatsApp bot integration is disabled" },
    { status: 503 }
  );
}
