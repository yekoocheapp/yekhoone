import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import { getEffectiveSiteConfig } from "@/lib/cms/siteConfigService";
import { ensureStarterGuides } from "@/lib/seo/guideService";
import { pingIndexNow, revalidateSeoRoutes } from "@/lib/seo/indexNow";
import {
  buildExploreDealUrl,
  buildPropertyUrl,
  getSeoSiteUrl,
} from "@/lib/seo/seoConfig";

export async function GET() {
  try {
    const auth = await requireAdminPermission("cms:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    await ensureStarterGuides();
    const effective = await getEffectiveSiteConfig().catch(() => null);
    const seoConfig = effective?.config.seo;

    const [
      approvedPropertiesCount,
      thinDescriptionProperties,
      missingImageProperties,
      activeCityGroups,
      activeDistrictGroups,
      verifiedAgenciesCount,
      publishedGuidesCount,
      draftGuidesCount,
    ] = await Promise.all([
      prisma.property.count({ where: { moderationStatus: "approved" } }),
      prisma.property.findMany({
        where: { moderationStatus: "approved" },
        select: { id: true, title: true, district: true, city: true, description: true, images: true },
        orderBy: { updatedAt: "desc" },
        take: 300,
      }).then((rows) =>
        rows.filter((r) => String(r.description || "").trim().length < 40).slice(0, 12)
      ),
      prisma.property.findMany({
        where: { moderationStatus: "approved" },
        select: { id: true, images: true },
        orderBy: { updatedAt: "desc" },
        take: 300,
      }).then((rows) =>
        rows.filter((r) => {
          try {
            const parsed = JSON.parse(r.images || "[]");
            return !Array.isArray(parsed) || parsed.length === 0;
          } catch {
            return true;
          }
        }).length
      ),
      prisma.property.groupBy({
        by: ["province", "city"],
        where: { moderationStatus: "approved" },
        _count: { _all: true },
      }),
      prisma.property.groupBy({
        by: ["province", "city", "district"],
        where: { moderationStatus: "approved" },
        _count: { _all: true },
      }),
      prisma.agency.count({ where: { isVerified: true } }),
      prisma.guideArticle.count({ where: { status: "published" } }),
      prisma.guideArticle.count({ where: { status: "draft" } }),
    ]);

    const activeProvincesCount = new Set(activeCityGroups.map((g) => g.province)).size;
    const siteUrl = getSeoSiteUrl();

    return NextResponse.json({
      success: true,
      health: {
        siteUrl,
        allowIndexing: Boolean(seoConfig?.allowIndexing ?? true),
        googleSiteVerificationConfigured: Boolean(seoConfig?.googleSiteVerification?.trim()),
        indexNowConfigured: Boolean((process.env.INDEXNOW_KEY || "").trim()),
        sitemapUrl: `${siteUrl}/sitemap.xml`,
        robotsUrl: `${siteUrl}/robots.txt`,
        counts: {
          approvedProperties: approvedPropertiesCount,
          activeProvinces: activeProvincesCount,
          activeCities: activeCityGroups.length,
          activeDistricts: activeDistrictGroups.length,
          verifiedAgencies: verifiedAgenciesCount,
          publishedGuides: publishedGuidesCount,
          draftGuides: draftGuidesCount,
          missingImages: missingImageProperties,
          thinDescriptions: thinDescriptionProperties.length,
        },
        warnings: thinDescriptionProperties.map((p) => ({
          id: p.id,
          title: p.title,
          location: `${p.district}، ${p.city}`,
          issue: "توضیحات کوتاه‌تر از ۴۰ کاراکتر",
        })),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/seo/health error:", error);
    return NextResponse.json(
      { error: "خطا در بررسی وضعیت سلامت سئو" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const auth = await requireAdminPermission("cms:edit_seo");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const latestProps = await prisma.property.findMany({
      where: { moderationStatus: "approved" },
      select: { id: true, title: true, district: true, city: true },
      orderBy: { updatedAt: "desc" },
      take: 20,
    });

    const paths = [
      "/",
      "/explore",
      "/price-index",
      "/compare",
      buildExploreDealUrl("sale"),
      buildExploreDealUrl("rent"),
      buildExploreDealUrl("barter"),
      buildExploreDealUrl("partnership"),
      "/agencies",
      "/guide",
      ...latestProps.map((p) => buildPropertyUrl(p.id, p.title, p.district, p.city)),
    ];

    revalidateSeoRoutes(paths);
    const indexNowResult = await pingIndexNow(paths);

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "SEO_REVALIDATE_AND_PING",
      targetType: "Seo",
      targetId: "global",
      details: {
        revalidatedCount: paths.length,
        indexNowResult,
      },
    });

    return NextResponse.json({
      success: true,
      revalidatedCount: paths.length,
      indexNow: indexNowResult,
      message: indexNowResult.sent
        ? `نقشه سایت بروزرسانی شد و ${indexNowResult.urlCount} نشانی به IndexNow ارسال شد.`
        : indexNowResult.reason === "INDEXNOW_KEY_NOT_CONFIGURED"
        ? "نقشه سایت و کش صفحات سئو با موفقیت بروزرسانی شد. (کلید INDEXNOW_KEY در سرور تنظیم نشده است.)"
        : "نقشه سایت و کش صفحات سئو بروزرسانی شد.",
    });
  } catch (error) {
    console.error("POST /api/admin/seo/health error:", error);
    return NextResponse.json(
      { error: "خطا در بروزرسانی نقشه سایت و ارسال سیگنال ایندکس" },
      { status: 500 }
    );
  }
}
