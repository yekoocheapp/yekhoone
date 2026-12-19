import { NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { requireAdminPermission } from "@/lib/admin";
import { sanitizeNextUrl } from "@/lib/urlSafety";

/**
 * GET /api/cms/draft?redirect=/
 * Enables Next.js 16 Draft Mode for authenticated CMS staff and safely redirects to an internal path.
 */
export async function GET(request: Request) {
  const auth = await requireAdminPermission("cms:preview");
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const rawRedirect = searchParams.get("redirect");
  const safeRedirect = sanitizeNextUrl(rawRedirect, "/");

  const dm = await draftMode();
  dm.enable();

  return NextResponse.redirect(new URL(safeRedirect, request.url));
}

/**
 * POST /api/cms/draft
 * Enables Next.js 16 Draft Mode without redirecting (ideal for split-screen iframe preview inside /admin).
 */
export async function POST() {
  const auth = await requireAdminPermission("cms:preview");
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const dm = await draftMode();
  dm.enable();

  return NextResponse.json({
    success: true,
    draftModeEnabled: true,
  });
}
