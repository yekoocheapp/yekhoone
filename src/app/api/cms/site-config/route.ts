import { NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/auth";
import { hasAdminPermission, resolveAdminRole } from "@/lib/cms/permissions";
import { getEffectiveSiteConfig } from "@/lib/cms/siteConfigService";

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`cms_public_config:${ip}`, 180, 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌ها بیش از حد مجاز است." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rate.resetMs / 1000).toString() },
        }
      );
    }

    let allowDraft = false;
    try {
      const dm = await draftMode();
      if (dm.isEnabled) {
        const user = await getCurrentUser();
        const adminRole = user
          ? resolveAdminRole(user.role, (user as { adminRole?: string | null }).adminRole)
          : null;
        allowDraft = hasAdminPermission(adminRole, "cms:preview");
      }
    } catch {
      allowDraft = false;
    }

    const result = await getEffectiveSiteConfig({ includeDraft: allowDraft });

    return NextResponse.json({
      success: true,
      source: result.source,
      isDraftPreview: allowDraft && result.source === "draft",
      versionNumber: result.versionNumber,
      updatedAt: result.updatedAt,
      config: result.config,
    });
  } catch (error) {
    console.error("GET /api/cms/site-config error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت تنظیمات سامانه" },
      { status: 500 }
    );
  }
}
