import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin";
import {
  cancelScheduledSiteConfig,
  getAdminCmsState,
  publishOrScheduleSiteConfig,
} from "@/lib/cms/siteConfigService";

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(["cms:publish", "cms:publish_seo"]);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const { mode, scheduledPublishAt, config, changeNote } = (body || {}) as {
      mode?: string;
      scheduledPublishAt?: string | null;
      config?: unknown;
      changeNote?: string;
    };

    const normalizedMode = mode === "schedule" ? "schedule" : "now";

    const result = await publishOrScheduleSiteConfig({
      mode: normalizedMode,
      scheduledPublishAt: scheduledPublishAt ?? null,
      input: config,
      changeNote,
      actor: {
        id: auth.user.id,
        fullName: auth.user.fullName,
        adminRole: auth.user.adminRole,
      },
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const freshState = await getAdminCmsState();

    return NextResponse.json({
      success: true,
      mode: result.mode,
      versionId: result.versionId,
      versionNumber: result.versionNumber,
      scheduledPublishAt: result.scheduledPublishAt,
      changedSections: result.changedSections,
      message:
        result.mode === "schedule"
          ? `نسخه v${result.versionNumber} برای انتشار خودکار زمان‌بندی شد.`
          : `نسخه v${result.versionNumber} با موفقیت روی سایت زنده منتشر شد.`,
      state: freshState,
    });
  } catch (error) {
    console.error("POST /api/admin/cms/site-config/publish error:", error);
    return NextResponse.json(
      { error: "خطا در انتشار یا زمان‌بندی تنظیمات سایت" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const auth = await requireAdminPermission(["cms:publish", "cms:publish_seo"]);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const result = await cancelScheduledSiteConfig({
      id: auth.user.id,
      fullName: auth.user.fullName,
      adminRole: auth.user.adminRole,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const freshState = await getAdminCmsState();

    return NextResponse.json({
      success: true,
      message: `انتشار زمان‌بندی‌شده نسخه v${result.cancelledVersionNumber} لغو شد.`,
      state: freshState,
    });
  } catch (error) {
    console.error("DELETE /api/admin/cms/site-config/publish error:", error);
    return NextResponse.json(
      { error: "خطا در لغو انتشار زمان‌بندی‌شده" },
      { status: 500 }
    );
  }
}
