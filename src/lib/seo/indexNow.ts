import { revalidatePath, revalidateTag } from "next/cache";
import { SEO_CACHE_TAG, getSeoSiteUrl, toAbsoluteUrl } from "./seoConfig";

export interface IndexNowPingResult {
  sent: boolean;
  reason?: string;
  status?: number;
  urlCount: number;
}

export async function pingIndexNow(
  pathsOrUrls: string[]
): Promise<IndexNowPingResult> {
  const uniqueUrls = Array.from(
    new Set(
      pathsOrUrls
        .map((p) => String(p || "").trim())
        .filter(Boolean)
        .map((p) => toAbsoluteUrl(p))
    )
  ).slice(0, 100);

  if (uniqueUrls.length === 0) {
    return { sent: false, reason: "NO_URLS", urlCount: 0 };
  }

  const key = (process.env.INDEXNOW_KEY || "").trim();
  if (!key) {
    return {
      sent: false,
      reason: "INDEXNOW_KEY_NOT_CONFIGURED",
      urlCount: uniqueUrls.length,
    };
  }

  try {
    const siteUrl = getSeoSiteUrl();
    const host = new URL(siteUrl).host;
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key,
        keyLocation: `${siteUrl}/api/seo/indexnow-key`,
        urlList: uniqueUrls,
      }),
      signal: AbortSignal.timeout(4000),
    });

    return {
      sent: response.ok || response.status === 202,
      status: response.status,
      reason: response.ok || response.status === 202 ? "OK" : `HTTP_${response.status}`,
      urlCount: uniqueUrls.length,
    };
  } catch (err) {
    console.warn("pingIndexNow failed (non-blocking):", err);
    return {
      sent: false,
      reason: "NETWORK_ERROR",
      urlCount: uniqueUrls.length,
    };
  }
}

export function revalidateSeoRoutes(extraPaths: string[] = []): void {
  try {
    revalidateTag(SEO_CACHE_TAG, { expire: 0 });
  } catch {
    // Safe no-op outside Next.js request context
  }
  const defaults = [
    "/sitemap.xml",
    "/robots.txt",
    "/llms.txt",
    "/explore",
    "/price-index",
    "/agencies",
    "/guide",
    "/",
  ];
  const allPaths = Array.from(new Set([...defaults, ...extraPaths]));
  for (const path of allPaths) {
    try {
      revalidatePath(path);
    } catch {
      // Safe no-op outside Next.js request context
    }
  }
}
