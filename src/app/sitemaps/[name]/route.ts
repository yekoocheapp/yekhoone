import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { IRAN_PROVINCES } from "@/data/iranLocations";
import { getEffectiveSiteConfig } from "@/lib/cms/siteConfigService";
import { getModuleStates } from "@/lib/modules/moduleService";
import { ensureStarterGuides } from "@/lib/seo/guideService";
import {
  ORDERED_CITY_INTENTS,
  buildAgencyUrl,
  buildExploreCityUrl,
  buildExploreDealUrl,
  buildExploreDistrictUrl,
  buildExploreIntentUrl,
  buildExploreProvinceUrl,
  buildGuideUrl,
  buildPriceIndexUrl,
  buildPropertyUrl,
  parsePublicImageUrls,
  toAbsoluteUrl,
} from "@/lib/seo/seoConfig";

export const dynamic = "force-dynamic";

const PROPERTIES_PER_SITEMAP = 5000;

interface SitemapEntry {
  url: string;
  lastModified?: Date;
  changeFrequency?: string;
  priority?: number;
  images?: string[];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildUrlSetXml(entries: SitemapEntry[], withImages = false): string {
  const ns = withImages
    ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
    : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

  const body = entries
    .map((e) => {
      const parts = [`    <loc>${escapeXml(e.url)}</loc>`];
      if (e.lastModified) parts.push(`    <lastmod>${e.lastModified.toISOString()}</lastmod>`);
      if (e.changeFrequency) parts.push(`    <changefreq>${e.changeFrequency}</changefreq>`);
      if (e.priority !== undefined) parts.push(`    <priority>${e.priority.toFixed(2)}</priority>`);
      if (withImages && e.images && e.images.length > 0) {
        for (const img of e.images) {
          parts.push(
            `    <image:image><image:loc>${escapeXml(img)}</image:loc></image:image>`
          );
        }
      }
      return `  <url>\n${parts.join("\n")}\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${ns}>\n${body}\n</urlset>`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  const effective = await getEffectiveSiteConfig().catch(() => null);
  if (effective && !effective.config.seo.allowIndexing) {
    return new NextResponse(buildUrlSetXml([]), {
      status: 200,
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  }

  const moduleSnapshot = await getModuleStates().catch(() => null);
  const isEnabled = (id: "barter" | "partnership" | "mapAtlas" | "agencies") =>
    !moduleSnapshot || moduleSnapshot.states[id]?.status !== "disabled";

  const barterEnabled = isEnabled("barter");
  const partnershipEnabled = isEnabled("partnership");
  const mapEnabled = isEnabled("mapAtlas");
  const agenciesEnabled = isEnabled("agencies");

  const disabledDeals: string[] = [];
  if (!barterEnabled) disabledDeals.push("barter");
  if (!partnershipEnabled) disabledDeals.push("partnership");
  const propWhere: Record<string, unknown> = { moderationStatus: "approved" };
  if (disabledDeals.length > 0) {
    propWhere.type = { notIn: disabledDeals };
  }

  const now = new Date();
  const xmlHeaders = {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
  };

  if (name === "core.xml") {
    const entries: SitemapEntry[] = [
      { url: toAbsoluteUrl("/"), lastModified: now, changeFrequency: "hourly", priority: 1.0 },
      { url: toAbsoluteUrl("/explore"), lastModified: now, changeFrequency: "daily", priority: 0.95 },
      { url: toAbsoluteUrl("/price-index"), lastModified: now, changeFrequency: "daily", priority: 0.92 },
      { url: toAbsoluteUrl("/compare"), lastModified: now, changeFrequency: "daily", priority: 0.88 },
      { url: toAbsoluteUrl("/llms.txt"), lastModified: now, changeFrequency: "weekly", priority: 0.4 },
      { url: toAbsoluteUrl(buildExploreDealUrl("sale")), lastModified: now, changeFrequency: "daily", priority: 0.9 },
      { url: toAbsoluteUrl(buildExploreDealUrl("rent")), lastModified: now, changeFrequency: "daily", priority: 0.9 },
      { url: toAbsoluteUrl("/guide"), lastModified: now, changeFrequency: "weekly", priority: 0.85 },
      { url: toAbsoluteUrl("/app"), lastModified: now, changeFrequency: "monthly", priority: 0.7 },
      { url: toAbsoluteUrl("/support"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    ];
    if (barterEnabled) {
      entries.push({ url: toAbsoluteUrl(buildExploreDealUrl("barter")), lastModified: now, changeFrequency: "daily", priority: 0.85 });
    }
    if (partnershipEnabled) {
      entries.push({ url: toAbsoluteUrl(buildExploreDealUrl("partnership")), lastModified: now, changeFrequency: "daily", priority: 0.85 });
    }
    if (mapEnabled) {
      entries.push({ url: toAbsoluteUrl("/map"), lastModified: now, changeFrequency: "daily", priority: 0.85 });
    }
    if (agenciesEnabled) {
      entries.push({ url: toAbsoluteUrl("/agencies"), lastModified: now, changeFrequency: "daily", priority: 0.8 });
    }

    try {
      await ensureStarterGuides();
      const [priceCities, agencies, guides] = await Promise.all([
        prisma.property.groupBy({
          by: ["city"],
          where: { moderationStatus: "approved", postKind: "property_listing", type: "sale" },
          _count: { _all: true },
          orderBy: { _count: { city: "desc" } },
          take: 200,
        }),
        agenciesEnabled
          ? prisma.agency.findMany({
              where: { isVerified: true },
              select: { id: true, updatedAt: true },
              take: 2000,
            })
          : Promise.resolve([]),
        prisma.guideArticle.findMany({
          where: { status: "published" },
          select: { slug: true, updatedAt: true },
          orderBy: { publishedAt: "desc" },
          take: 1000,
        }),
      ]);

      for (const c of priceCities) {
        if (!c.city) continue;
        entries.push({
          url: toAbsoluteUrl(buildPriceIndexUrl(c.city)),
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.85,
        });
      }
      for (const a of agencies) {
        entries.push({
          url: toAbsoluteUrl(buildAgencyUrl(a.id)),
          lastModified: a.updatedAt,
          changeFrequency: "weekly",
          priority: 0.75,
        });
      }
      for (const g of guides) {
        entries.push({
          url: toAbsoluteUrl(buildGuideUrl(g.slug)),
          lastModified: g.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8,
        });
      }
    } catch (error) {
      console.error("core.xml sitemap error:", error);
    }

    return new NextResponse(buildUrlSetXml(entries), { status: 200, headers: xmlHeaders });
  }

  if (name === "locations.xml") {
    const map = new Map<string, SitemapEntry>();
    const add = (e: SitemapEntry) => {
      if (!map.has(e.url)) map.set(e.url, e);
    };

    for (const p of IRAN_PROVINCES) {
      add({ url: toAbsoluteUrl(buildExploreProvinceUrl(p.name)), lastModified: now, changeFrequency: "daily", priority: 0.8 });
      if (p.capital) {
        add({ url: toAbsoluteUrl(buildExploreCityUrl(p.name, p.capital)), lastModified: now, changeFrequency: "daily", priority: 0.85 });
      }
    }

    try {
      const [activeCities, activeDistricts, activeCityDealTypes] = await Promise.all([
        prisma.property.groupBy({
          by: ["province", "city"],
          where: propWhere,
          _count: { _all: true },
          orderBy: { _count: { city: "desc" } },
          take: 500,
        }),
        prisma.property.groupBy({
          by: ["province", "city", "district"],
          where: propWhere,
          _count: { _all: true },
          orderBy: { _count: { district: "desc" } },
          take: 2000,
        }),
        prisma.property.groupBy({
          by: ["province", "city", "type", "propertyType"],
          where: propWhere,
          _count: { _all: true },
          orderBy: { _count: { city: "desc" } },
          take: 1500,
        }),
      ]);

      for (const c of activeCities) {
        if (!c.province || !c.city) continue;
        add({
          url: toAbsoluteUrl(buildExploreCityUrl(c.province, c.city)),
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.85,
        });
      }
      for (const d of activeDistricts) {
        if (!d.province || !d.city || !d.district) continue;
        add({
          url: toAbsoluteUrl(buildExploreDistrictUrl(d.province, d.city, d.district)),
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
      // Only emit high-intent clean URLs that genuinely have >=1 approved listing
      for (const row of activeCityDealTypes) {
        for (const intent of ORDERED_CITY_INTENTS) {
          if (disabledDeals.includes(intent.deal)) continue;
          const matchesDeal = intent.deal === row.type;
          const matchesType =
            !intent.propertyType ||
            Boolean(row.propertyType && row.propertyType.includes(intent.propertyType));
          if (matchesDeal && matchesType) {
            add({
              url: toAbsoluteUrl(buildExploreIntentUrl(row.province, row.city, intent.slug)),
              lastModified: now,
              changeFrequency: "daily",
              priority: 0.86,
            });
          }
        }
      }
    } catch (error) {
      console.error("locations.xml sitemap error:", error);
    }

    return new NextResponse(buildUrlSetXml(Array.from(map.values())), {
      status: 200,
      headers: xmlHeaders,
    });
  }

  const propMatch = /^properties-(\d+)\.xml$/.exec(name);
  if (propMatch) {
    const chunkIndex = Number(propMatch[1]);
    if (!Number.isInteger(chunkIndex) || chunkIndex < 1 || chunkIndex > 500) {
      return new NextResponse("Not found", { status: 404 });
    }
    const skip = (chunkIndex - 1) * PROPERTIES_PER_SITEMAP;
    try {
      const rows = await prisma.property.findMany({
        where: propWhere,
        select: {
          id: true,
          title: true,
          district: true,
          city: true,
          images: true,
          updatedAt: true,
        },
        orderBy: { id: "asc" },
        skip,
        take: PROPERTIES_PER_SITEMAP,
      });

      const entries: SitemapEntry[] = rows.map((p) => ({
        url: toAbsoluteUrl(buildPropertyUrl(p.id, p.title, p.district, p.city)),
        lastModified: p.updatedAt,
        changeFrequency: "daily",
        priority: 0.82,
        images: parsePublicImageUrls(p.images),
      }));

      return new NextResponse(buildUrlSetXml(entries, true), {
        status: 200,
        headers: xmlHeaders,
      });
    } catch (error) {
      console.error(`${name} sitemap error:`, error);
      return new NextResponse(buildUrlSetXml([], true), { status: 200, headers: xmlHeaders });
    }
  }

  return new NextResponse("Sitemap not found", { status: 404 });
}
