import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_NAME, revokeSessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      revokeSessionToken(authHeader.slice(7).trim());
    }
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(COOKIE_NAME)?.value;
    if (cookieToken) {
      revokeSessionToken(cookieToken);
    }
  } catch {
    // Proceed with cookie clearing even if token inspection fails
  }

  const response = NextResponse.json({ success: true, message: "با موفقیت خارج شدید." });
  // Explicitly clear session cookie with expired maxAge and root path across browsers
  response.cookies.set(COOKIE_NAME, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(0),
  });
  return response;
}
