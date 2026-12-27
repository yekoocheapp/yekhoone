import { NextResponse } from "next/server";
import { COOKIE_NAME, getCurrentUser, signToken } from "@/lib/auth";

const ALLOWED_NEXT_RE = /^\/neshasst(\?[a-zA-Z0-9_=&%-]*)?$/;
const BRIDGE_COOKIE_MAX_AGE_SECONDS = 2 * 60 * 60; // 2 hours

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * GET /api/auth/mobile-web-bridge?next=/neshasst...
 * Exchanges a verified mobile Bearer Authorization header into a short-lived HttpOnly
 * session cookie for same-origin WebView features (e.g. Online Neshasst WebRTC room).
 * Never accepts tokens via URL query parameters.
 *
 * Returns a 200 OK HTML hop page instead of a 302 redirect so Android/iOS WebView
 * reliably commits the Set-Cookie on the exact same hostname before navigating.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "احراز هویت الزامی است." },
      {
        status: 401,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawNext = (searchParams.get("next") || "/neshasst").trim();
  const safeNext = ALLOWED_NEXT_RE.test(rawNext) ? rawNext : "/neshasst";

  const sessionToken = signToken({
    userId: user.id,
    contact: user.contact,
    role: user.role,
    fullName: user.fullName,
    tokenType: "session",
  });

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const reqProto = new URL(request.url).protocol.toLowerCase();
  const isHttps = forwardedProto === "https" || reqProto === "https:";

  const escapedNext = escapeHtmlAttr(safeNext);
  const jsNext = JSON.stringify(safeNext);

  const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="refresh" content="1;url=${escapedNext}" />
  <title>اتاق نشست آنلاین یه‌خونه</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#020617;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px;}
    .box{background:#0f172a;border:1px solid #1e293b;border-radius:20px;padding:24px 28px;max-width:340px;}
    .spin{width:32px;height:32px;border:3px solid #334155;border-top-color:#f59e0b;border-radius:50%;margin:0 auto 14px;animation:s .8s linear infinite;}
    @keyframes s{to{transform:rotate(360deg)}}
    a{color:#fbbf24;text-decoration:none;font-size:13px;display:inline-block;margin-top:12px;}
  </style>
</head>
<body>
  <div class="box">
    <div class="spin"></div>
    <div style="font-weight:700;font-size:14px;">در حال انتقال امن به اتاق نشست...</div>
    <a href="${escapedNext}">ادامه دستی</a>
  </div>
  <script>setTimeout(function(){window.location.replace(${jsNext});},80);</script>
</body>
</html>`;

  const response = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });

  response.cookies.set(COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: BRIDGE_COOKIE_MAX_AGE_SECONDS,
    secure: isHttps,
  });

  return response;
}
