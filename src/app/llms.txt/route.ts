import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ensureStarterGuides } from "@/lib/seo/guideService";
import {
  buildGuideUrl,
  getSeoSiteUrl,
  toAbsoluteUrl,
} from "@/lib/seo/seoConfig";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSeoSiteUrl();
  await ensureStarterGuides().catch(() => {});

  const [approvedListings, verifiedAgencies, guides] = await Promise.all([
    prisma.property.count({ where: { moderationStatus: "approved" } }).catch(() => 0),
    prisma.agency.count({ where: { isVerified: true } }).catch(() => 0),
    prisma.guideArticle
      .findMany({
        where: { status: "published" },
        select: { slug: true, title: true, excerpt: true },
        orderBy: { publishedAt: "desc" },
        take: 12,
      })
      .catch(() => []),
  ]);

  const guideLines = guides
    .map((g) => `- [${g.title}](${toAbsoluteUrl(buildGuideUrl(g.slug))}): ${g.excerpt}`)
    .join("\n");

  const markdown = `# یه‌خونه (YeKhoone)

> سامانه هوشمند و یکپارچه معاملات مسکن، نقشه تعاملی ۳۱ استان ایران، تهاتر ملک، مشارکت در ساخت و اتاق نشست آنلاین قرارداد.
> YeKhoone is an Iranian smart real-estate platform covering all 31 provinces with verified listings, interactive maps, live housing price-per-meter index, property barter/swap, construction joint-venture partnerships, and privacy-controlled online negotiation rooms (Neshasst).

## آمار زنده سامانه
- آگهی‌های تأییدشده فعال: ${approvedListings}
- دپارتمان‌ها و آژانس‌های املاک احرازشده: ${verifiedAgencies}
- پوشش جغرافیایی: ۳۱ استان و بیش از ۴۶۰ شهر ایران

## بخش‌های اصلی و عمومی
- [صفحه اصلی یه‌خونه](${siteUrl}/): جستجوی هوشمند، نقشه تعاملی و آگهی‌های جدید
- [کاوش املاک ۳۱ استان](${siteUrl}/explore): صفحات تخصصی استان‌ها، شهرها، محله‌ها و انواع معامله
- [شاخص زنده قیمت هر متر مسکن](${siteUrl}/price-index): مقایسه میانگین، میانه و بازه قیمت شهرها و محله‌های ایران
- [مقایسه زنده دو محله یا شهر](${siteUrl}/compare): مقایسه اختلاف قیمت هر متر و آمار فایل‌های دو محدوده کنار هم
- [خرید و فروش ملک](${siteUrl}/explore/deal/sale)
- [رهن و اجاره](${siteUrl}/explore/deal/rent)
- [تهاتر و معاوضه ملک](${siteUrl}/explore/deal/barter)
- [مشارکت در ساخت و کلنگی](${siteUrl}/explore/deal/partnership)
- [آژانس‌ها و دپارتمان‌های املاک تأییدشده](${siteUrl}/agencies)
- [مجله و راهنمای مسکن](${siteUrl}/guide)
- [نقشه هوشمند املاک](${siteUrl}/map)
- [نقشه سایت XML](${siteUrl}/sitemap.xml)

## مقالات و راهنماهای تخصصی
${guideLines || `- [مجله مسکن یه‌خونه](${siteUrl}/guide)`}

## حریم خصوصی و اصالت داده
- فقط آگهی‌های بررسی و تأییدشده در فهرست عمومی و شاخص قیمت قرار می‌گیرند.
- موقعیت دقیق و اطلاعات تماس شخصی کاربران مطابق تنظیمات حریم خصوصی مالک محافظت می‌شود.
`;

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
    },
  });
}
