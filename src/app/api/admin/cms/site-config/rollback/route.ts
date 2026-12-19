import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin";
import { getAdminCmsState, rollbackSiteConfigVersion } from "@/lib/cms/siteConfigService";

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(["cms:publish", "cms:publish_seo"]);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => null);
    const { versionId, changeNote } = (body || {}) as {
      versionId?: string;
      changeNote?: string;
    };

    if (!versionId || typeof versionId !== "string") {
      return NextResponse.json(
        { error: "شناسه نسخه هدف (versionId) الزامی است." },
        { status: 400 }
      );
    }

    const result = await rollbackSiteConfigVersion({
      targetVersionId: versionId,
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
      newVersionId: result.newVersionId,
      newVersionNumber: result.newVersionNumber,
      restoredFromVersionNumber: result.restoredFromVersionNumber,
      changedSections: result.changedSections,
      message: `سایت با موفقیت به نسخه v${result.restoredFromVersionNumber} بازگردانی شد (منتشرشده به عنوان v${result.newVersionNumber}).`,
      state: freshState,
    });
  } catch (error) {
    console.error("POST /api/admin/cms/site-config/rollback error:", error);
    return NextResponse.json(
      { error: "خطا در بازگردانی نسخه تاریخی" },
      { status: 500 }
    );
  }
}
