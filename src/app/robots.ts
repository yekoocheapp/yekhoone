import type { MetadataRoute } from "next";
import { getEffectiveSiteConfig } from "@/lib/cms/siteConfigService";
import { getSeoSiteUrl } from "@/lib/seo/seoConfig";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const siteUrl = getSeoSiteUrl();
  const effective = await getEffectiveSiteConfig().catch(() => null);
  const allowIndexing = effective ? effective.config.seo.allowIndexing : true;

  if (!allowIndexing) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
      host: siteUrl,
    };
  }

  // SECURITY INVARIANT: Never list stealth admin paths in robots.txt!
  // Stealth admin routes are protected via noindex metadata on their own layout instead.
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/explore",
          "/price-index",
          "/compare",
          "/property/",
          "/agencies",
          "/guide",
          "/map",
          "/app",
          "/support",
          "/llms.txt",
          "/sitemaps/",
          "/api/og/",
          "/api/seo/indexnow-key",
        ],
        disallow: [
          "/api/",
          "/admin",
          "/auth",
          "/login",
          "/register",
          "/profile",
          "/chat",
          "/neshasst",
          "/submit-property",
          "/payment",
          "/invite",
          "/mobile-chat-bridge",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
