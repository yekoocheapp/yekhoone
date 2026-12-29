import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import { hasAdminPermission, resolveAdminRole } from "@/lib/cms/permissions";
import { ensureStarterGuides, estimateReadingMinutes } from "@/lib/seo/guideService";
import { pingIndexNow, revalidateSeoRoutes } from "@/lib/seo/indexNow";
import {
  VALID_GUIDE_CATEGORIES,
  buildGuideUrl,
  normalizeSeoSlug,
} from "@/lib/seo/seoConfig";

function sanitizeOptionalCoverUrl(raw: unknown): string | null {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//")) return s.slice(0, 300);
  if (/^https?:\/\//i.test(s)) return s.slice(0, 300);
  return null;
}

export async function GET() {
  try {
    const auth = await requireAdminPermission("cms:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    await ensureStarterGuides();
    const guides = await prisma.guideArticle.findMany({
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
    });

    return NextResponse.json({ success: true, guides });
  } catch (error) {
    console.error("GET /api/admin/guides error:", error);
    return NextResponse.json({ error: "خطا در واکشی مقالات مجله" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission("cms:edit_seo");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const title = String(body?.title || "").trim().slice(0, 180);
    const excerpt = String(body?.excerpt || "").trim().slice(0, 400);
    const content = String(body?.content || "").trim().slice(0, 40000);
    const category = VALID_GUIDE_CATEGORIES.includes(body?.category)
      ? body.category
      : "buying_guide";
    const requestedStatus = body?.status === "published" ? "published" : "draft";

    if (title.length < 5) {
      return NextResponse.json({ error: "عنوان مقاله باید حداقل ۵ کاراکتر باشد." }, { status: 400 });
    }
    if (excerpt.length < 15) {
      return NextResponse.json({ error: "خلاصه مقاله باید حداقل ۱۵ کاراکتر باشد." }, { status: 400 });
    }
    if (content.length < 40) {
      return NextResponse.json({ error: "متن مقاله باید حداقل ۴۰ کاراکتر باشد." }, { status: 400 });
    }

    const adminRole = resolveAdminRole(
      auth.user.role,
      (auth.user as { adminRole?: string | null }).adminRole
    );
    if (
      requestedStatus === "published" &&
      !hasAdminPermission(adminRole, "cms:publish_seo") &&
      !hasAdminPermission(adminRole, "cms:publish")
    ) {
      return NextResponse.json(
        { error: "شما دسترسی انتشار عمومی مقاله را ندارید؛ می‌توانید به‌صورت پیش‌نویس ذخیره کنید." },
        { status: 403 }
      );
    }

    let baseSlug = normalizeSeoSlug(body?.slug || title);
    if (!baseSlug) baseSlug = `guide-${Date.now()}`;
    let finalSlug = baseSlug;
    let counter = 1;
    while (await prisma.guideArticle.findUnique({ where: { slug: finalSlug }, select: { id: true } })) {
      counter += 1;
      finalSlug = `${baseSlug}-${counter}`.slice(0, 130);
    }

    const rawTags = Array.isArray(body?.tags)
      ? body.tags
      : String(body?.tags || "")
          .split(/[،,]/)
          .map((t) => t.trim())
          .filter(Boolean);
    const cleanTags = rawTags
      .map((t: unknown) => String(t || "").trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);

    const created = await prisma.guideArticle.create({
      data: {
        slug: finalSlug,
        title,
        excerpt,
        content,
        category,
        coverImageUrl: sanitizeOptionalCoverUrl(body?.coverImageUrl),
        tags: JSON.stringify(cleanTags),
        relatedCity: String(body?.relatedCity || "").trim().slice(0, 60) || null,
        relatedDistrict: String(body?.relatedDistrict || "").trim().slice(0, 80) || null,
        seoTitle: String(body?.seoTitle || "").trim().slice(0, 160) || null,
        seoDescription: String(body?.seoDescription || "").trim().slice(0, 320) || null,
        readingMinutes: estimateReadingMinutes(content),
        status: requestedStatus,
        authorId: auth.user.id,
        authorName: auth.user.fullName || "تحریریه یه خونه",
        publishedAt: requestedStatus === "published" ? new Date() : null,
      },
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "GUIDE_CREATE",
      targetType: "GuideArticle",
      targetId: created.id,
      details: { title: created.title, slug: created.slug, status: created.status },
    });

    if (created.status === "published") {
      const path = buildGuideUrl(created.slug);
      revalidateSeoRoutes([path, "/guide"]);
      void pingIndexNow([path, "/guide"]);
    }

    return NextResponse.json({ success: true, guide: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/guides error:", error);
    return NextResponse.json({ error: "خطا در ایجاد مقاله مجله" }, { status: 500 });
  }
}
