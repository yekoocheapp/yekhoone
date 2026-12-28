import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getModuleStates } from "@/lib/modules/moduleService";

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`modules_public_status:${ip}`, 240, 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌ها بیش از حد مجاز است." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rate.resetMs / 1000).toString() },
        }
      );
    }

    const snapshot = await getModuleStates();
    return NextResponse.json(
      {
        success: true,
        version: snapshot.version,
        updatedAt: snapshot.updatedAt,
        modules: snapshot.states,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/modules/status error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت وضعیت ماژول‌ها" },
      { status: 500 }
    );
  }
}
