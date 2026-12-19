import { NextResponse } from "next/server";
import { draftMode } from "next/headers";

/**
 * POST /api/cms/draft/disable
 * Exits Next.js 16 Draft Mode cleanly (protected against cross-site CSRF by src/proxy.ts).
 */
export async function POST() {
  const dm = await draftMode();
  dm.disable();

  return NextResponse.json({
    success: true,
    draftModeEnabled: false,
  });
}
