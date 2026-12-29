import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getEffectiveSiteConfig } from "@/lib/cms/siteConfigService";
import { getSeoSiteUrl } from "@/lib/seo/seoConfig";

export const dynamic = "force-dynamic";

const PROPERTIES_PER_SITEMAP = 5000;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const siteUrl = getSeoSiteUrl();
  const effective = await getEffectiveSiteConfig().catch(() => null);
  if (effective && !effective.config.seo.allowIndexing) {
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>`,
      {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  }

  const approvedCount = await prisma.property
    .count({ where: { moderationStatus: "approved" } })
    .catch(() => 0);

  const chunks = Math.max(1, Math.ceil(approvedCount / PROPERTIES_PER_SITEMAP));
  const lastmod = new Date().toISOString();

  const sitemapUrls = [
    `${siteUrl}/sitemaps/core.xml`,
    `${siteUrl}/sitemaps/locations.xml`,
    ...Array.from(
      { length: chunks },
      (_, i) => `${siteUrl}/sitemaps/properties-${i + 1}.xml`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (loc) => `  <sitemap>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${lastmod}</lastmod>
  </sitemap>`
  )
  .join("\n")}
</sitemapindex>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
