import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin";
import { getAdminCmsState, saveSiteConfigDraft } from "@/lib/cms/siteConfigService";

export async function GET() {
  try {
    const auth = await requireAdminPermission("cms:read");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const state = await getAdminCmsState();

    return NextResponse.json({
      success: true,
      caller: {
        id: auth.user.id,
        fullName: auth.user.fullName,
        adminRole: auth.user.adminRole,
        permissions: auth.user.permissions,
      },
      ...state,
    });
  } catch (error) {
    console.error("GET /api/admin/cms/site-config error:", error);
    return NextResponse.json(
      { error: "خطا در واکشی اطلاعات استودیوی مدیریت محتوا (CMS)" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission([
      "cms:edit_content",
      "cms:edit_seo",
      "cms:manage_maintenance",
      "cms:manage_flags",
    ]);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
    }

    const { config, changeNote } = body as { config?: unknown; changeNote?: string };
    if (!config || typeof config !== "object") {
      return NextResponse.json({ error: "آبجکت تنظیمات (config) الزامی است." }, { status: 400 });
    }

    const result = await saveSiteConfigDraft({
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
      message: `پیش‌نویس نسخه v${result.versionNumber} با موفقیت ذخیره شد.`,
      versionId: result.versionId,
      versionNumber: result.versionNumber,
      changedSections: result.changedSections,
      state: freshState,
    });
  } catch (error) {
    console.error("PUT /api/admin/cms/site-config error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیره پیش‌نویس تنظیمات سایت" },
      { status: 500 }
    );
  }
}
