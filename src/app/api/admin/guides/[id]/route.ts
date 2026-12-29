import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import { hasAdminPermission, resolveAdminRole } from "@/lib/cms/permissions";
import { estimateReadingMinutes } from "@/lib/seo/guideService";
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

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("cms:edit_seo");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    const existing = await prisma.guideArticle.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "مقاله مورد نظر یافت نشد." }, { status: 404 });
    }

    const body = await request.json();
    const nextStatus =
      body?.status === "published"
        ? "published"
        : body?.status === "draft"
        ? "draft"
        : existing.status;

    const adminRole = resolveAdminRole(
      auth.user.role,
      (auth.user as { adminRole?: string | null }).adminRole
    );
    if (
      nextStatus === "published" &&
      existing.status !== "published" &&
      !hasAdminPermission(adminRole, "cms:publish_seo") &&
      !hasAdminPermission(adminRole, "cms:publish")
    ) {
      return NextResponse.json(
        { error: "شما دسترسی انتشار عمومی مقاله را ندارید." },
        { status: 403 }
      );
    }

    const title =
      body?.title !== undefined ? String(body.title).trim().slice(0, 180) : existing.title;
    const excerpt =
      body?.excerpt !== undefined ? String(body.excerpt).trim().slice(0, 400) : existing.excerpt;
    const content =
      body?.content !== undefined ? String(body.content).trim().slice(0, 40000) : existing.content;
    const category =
      body?.category && VALID_GUIDE_CATEGORIES.includes(body.category)
        ? body.category
        : existing.category;

    if (title.length < 5 || excerpt.length < 15 || content.length < 40) {
      return NextResponse.json(
        { error: "عنوان، خلاصه یا متن مقاله کوتاه‌تر از حد مجاز است." },
        { status: 400 }
      );
    }

    let nextSlug = existing.slug;
    if (body?.slug !== undefined) {
      const normalized = normalizeSeoSlug(body.slug);
      if (normalized && normalized !== existing.slug) {
        const conflict = await prisma.guideArticle.findFirst({
          where: { slug: normalized, id: { not: id } },
          select: { id: true },
        });
        if (conflict) {
          return NextResponse.json(
            { error: "این نامک (Slug) قبلاً برای مقاله دیگری ثبت شده است." },
            { status: 409 }
          );
        }
        nextSlug = normalized;
      }
    }

    let tagsJson = existing.tags;
    if (body?.tags !== undefined) {
      const rawTags = Array.isArray(body.tags)
        ? body.tags
        : String(body.tags || "")
            .split(/[،,]/)
            .map((t) => t.trim())
            .filter(Boolean);
      const cleanTags = rawTags
        .map((t: unknown) => String(t || "").trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 10);
      tagsJson = JSON.stringify(cleanTags);
    }

    const updated = await prisma.guideArticle.update({
      where: { id },
      data: {
        slug: nextSlug,
        title,
        excerpt,
        content,
        category,
        coverImageUrl:
          body?.coverImageUrl !== undefined
            ? sanitizeOptionalCoverUrl(body.coverImageUrl)
            : existing.coverImageUrl,
        tags: tagsJson,
        relatedCity:
          body?.relatedCity !== undefined
            ? String(body.relatedCity || "").trim().slice(0, 60) || null
            : existing.relatedCity,
        relatedDistrict:
          body?.relatedDistrict !== undefined
            ? String(body.relatedDistrict || "").trim().slice(0, 80) || null
            : existing.relatedDistrict,
        seoTitle:
          body?.seoTitle !== undefined
            ? String(body.seoTitle || "").trim().slice(0, 160) || null
            : existing.seoTitle,
        seoDescription:
          body?.seoDescription !== undefined
            ? String(body.seoDescription || "").trim().slice(0, 320) || null
            : existing.seoDescription,
        readingMinutes: estimateReadingMinutes(content),
        status: nextStatus,
        publishedAt:
          nextStatus === "published"
            ? existing.publishedAt ?? new Date()
            : existing.publishedAt,
      },
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "GUIDE_UPDATE",
      targetType: "GuideArticle",
      targetId: updated.id,
      details: { title: updated.title, slug: updated.slug, status: updated.status },
    });

    const guidePath = buildGuideUrl(updated.slug);
    revalidateSeoRoutes([guidePath, buildGuideUrl(existing.slug), "/guide"]);
    if (updated.status === "published") {
      void pingIndexNow([guidePath, "/guide"]);
    }

    return NextResponse.json({ success: true, guide: updated });
  } catch (error) {
    console.error("PUT /api/admin/guides/[id] error:", error);
    return NextResponse.json({ error: "خطا در ویرایش مقاله مجله" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("cms:edit_seo");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await context.params;
    const existing = await prisma.guideArticle.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "مقاله مورد نظر یافت نشد." }, { status: 404 });
    }

    await prisma.guideArticle.delete({ where: { id } });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "GUIDE_DELETE",
      targetType: "GuideArticle",
      targetId: id,
      details: { title: existing.title, slug: existing.slug },
    });

    revalidateSeoRoutes([buildGuideUrl(existing.slug), "/guide"]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/guides/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف مقاله مجله" }, { status: 500 });
  }
}
