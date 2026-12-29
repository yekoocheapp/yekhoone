import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { buildPropertyJsonLd } from "@/lib/seo/jsonLd";
import {
  DEAL_SEO_META,
  buildAgencyUrl,
  buildExploreCityUrl,
  buildExploreDealUrl,
  buildExploreDistrictUrl,
  buildExploreProvinceUrl,
  buildPropertyUrl,
  isValidDealSeoSlug,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";

function formatPriceFa(raw?: string | null): string {
  if (!raw) return "توافقی";
  const cleaned = String(raw).trim();
  if (!cleaned) return "توافقی";
  const digitsOnly = cleaned.replace(/[,_\s]/g, "");
  if (/^\d+$/.test(digitsOnly)) {
    const num = Number(digitsOnly);
    if (Number.isFinite(num) && num > 0) {
      return `${num.toLocaleString("fa-IR")} تومان`;
    }
  }
  return toFaDigits(cleaned);
}

function getDealTypeLabelFa(type: string, isBuyerDemand: boolean): string {
  if (isBuyerDemand) return "درخواست متقاضی";
  switch (type) {
    case "rent":
      return "رهن و اجاره";
    case "barter":
      return "تهاتر و معاوضه";
    case "partnership":
      return "مشارکت در ساخت";
    default:
      return "فروش قطعی";
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const propId = Number(id);

  if (!Number.isFinite(propId) || propId <= 0) {
    return {
      title: "آگهی ملک | یه خونه",
      description: "مشاهده جزئیات آگهی ملکی در سامانه هوشمند یه خونه",
      robots: { index: false, follow: false },
    };
  }

  try {
    const property = await prisma.property.findUnique({
      where: { id: propId },
      select: {
        id: true,
        title: true,
        province: true,
        city: true,
        district: true,
        type: true,
        propertyType: true,
        meters: true,
        bedrooms: true,
        totalPrice: true,
        deposit: true,
        rent: true,
        hasParking: true,
        hasElevator: true,
        hasStorage: true,
        hasBalcony: true,
        agentRole: true,
        agencyName: true,
        tags: true,
        moderationStatus: true,
      },
    });

    if (!property || (property.moderationStatus !== "approved" && property.moderationStatus !== "sold")) {
      return {
        title: "آگهی یافت نشد | یه خونه",
        description: "این آگهی ممکن است حذف شده یا منقضی شده باشد.",
        robots: { index: false, follow: false },
      };
    }

    const isSold = property.moderationStatus === "sold";

    let parsedTags: string[] = [];
    try {
      parsedTags = property.tags ? JSON.parse(property.tags) : [];
    } catch {}

    const isBuyerDemand =
      property.agentRole === "متقاضی" ||
      property.agencyName === "درخواست متقاضی" ||
      parsedTags.includes("درخواست متقاضی");

    const dealLabel = getDealTypeLabelFa(property.type, isBuyerDemand);
    const priceText =
      property.type === "rent"
        ? `ودیعه: ${formatPriceFa(property.deposit)} | اجاره: ${
            property.rent === "0" || property.rent === "۰"
              ? "رهن کامل"
              : formatPriceFa(property.rent)
          }`
        : `قیمت: ${formatPriceFa(property.totalPrice)}`;

    const features: string[] = [];
    if (property.hasParking) features.push("پارکینگ");
    if (property.hasElevator) features.push("آسانسور");
    if (property.hasStorage) features.push("انباری");
    if (property.hasBalcony) features.push("بالکن");

    const ogTitle = isSold
      ? `(واگذار شده) ${property.title} | ${property.district}، ${property.city} • یه خونه`
      : `${property.title} | ${property.district}، ${property.city} • یه خونه`;
    const summaryParts = [
      dealLabel,
      `${toFaDigits(property.meters)} متر`,
      property.bedrooms > 0 ? `${toFaDigits(property.bedrooms)} خواب` : null,
      `${property.district}، ${property.city}`,
      priceText,
      features.length > 0 ? features.join("، ") : null,
    ].filter(Boolean);

    const ogDescription = summaryParts.join(" • ");
    const ogImageUrl = `/api/og/property/${property.id}`;
    const canonicalPath = buildPropertyUrl(
      property.id,
      property.title,
      property.district,
      property.city
    );

    return {
      title: ogTitle,
      description: ogDescription,
      alternates: {
        canonical: canonicalPath,
      },
      robots: isSold
        ? { index: false, follow: true }
        : { index: true, follow: true },
      openGraph: {
        type: "article",
        locale: "fa_IR",
        siteName: "یه خونه",
        url: canonicalPath,
        title: ogTitle,
        description: ogDescription,
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            alt: property.title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: ogTitle,
        description: ogDescription,
        images: [ogImageUrl],
      },
    };
  } catch {
    return {
      title: "مشاهده آگهی ملک | یه خونه",
      description:
        "مشاهده مشخصات، تصاویر و موقعیت مکانی ملک در سامانه هوشمند یه خونه",
    };
  }
}

export default async function PropertyDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const propId = Number(id);
  if (!Number.isInteger(propId) || propId <= 0) {
    notFound();
  }

  const property = await prisma.property.findUnique({
    where: { id: propId },
    select: {
      id: true,
      title: true,
      description: true,
      province: true,
      city: true,
      district: true,
      address: true,
      type: true,
      propertyType: true,
      meters: true,
      bedrooms: true,
      totalPrice: true,
      deposit: true,
      rent: true,
      hasParking: true,
      hasElevator: true,
      hasStorage: true,
      hasBalcony: true,
      images: true,
      lat: true,
      lng: true,
      locationVisibility: true,
      locationRadiusMeters: true,
      moderationStatus: true,
      userId: true,
      agencyId: true,
      agentPhone: true,
      postKind: true,
      createdAt: true,
      updatedAt: true,
      agency: {
        select: {
          id: true,
          name: true,
          isVerified: true,
        },
      },
    },
  });

  if (!property) {
    notFound();
  }

  if (property.moderationStatus !== "approved" && property.moderationStatus !== "sold") {
    const currentUser = await getCurrentUser();
    const isOwner = Boolean(
      currentUser && property.userId && property.userId === currentUser.id
    );
    const isAgencyManager = Boolean(
      currentUser &&
        currentUser.role === "agency" &&
        currentUser.agencyId &&
        property.agencyId === currentUser.agencyId
    );
    const isAssignedAgent = Boolean(
      currentUser &&
        property.agentPhone &&
        ((currentUser.phone && property.agentPhone === currentUser.phone) ||
          (currentUser.contact && property.agentPhone === currentUser.contact))
    );
    const isAdmin = currentUser?.role === "admin";
    if (!isOwner && !isAgencyManager && !isAssignedAgent && !isAdmin) {
      notFound();
    }
    return children;
  }

  // Isolate /property/[id]/edit from public SEO summary & JSON-LD
  const headerStore = await headers();
  const pathname = headerStore.get("x-yekhoone-pathname") || "";
  if (pathname.endsWith("/edit") || pathname.includes("/edit/")) {
    return children;
  }

  const jsonLd = buildPropertyJsonLd(property);

  // Sold listings already render the dedicated Anti-404 retention view with 6 similar active listings in [slug]/page.tsx
  if (property.moderationStatus === "sold") {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        {children}
      </>
    );
  }

  // Fetch up to 6 related approved listings in the same city/district for crawlable SSR internal linking
  const relatedListings = await prisma.property
    .findMany({
      where: {
        id: { not: property.id },
        moderationStatus: "approved",
        city: property.city,
      },
      select: {
        id: true,
        title: true,
        district: true,
        city: true,
        type: true,
        meters: true,
        totalPrice: true,
        deposit: true,
      },
      orderBy: [{ district: "asc" }, { updatedAt: "desc" }],
      take: 6,
    })
    .catch(() => []);

  const isBuyerDemand = property.postKind === "buyer_request";
  const dealLabel = getDealTypeLabelFa(property.type, isBuyerDemand);
  const featureLabels: string[] = [];
  if (property.hasParking) featureLabels.push("پارکینگ");
  if (property.hasElevator) featureLabels.push("آسانسور");
  if (property.hasStorage) featureLabels.push("انباری");
  if (property.hasBalcony) featureLabels.push("بالکن");

  const safeExcerpt = String(property.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 320);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      {children}
      {/* Server-rendered crawlable summary & internal linking mesh (strictly privacy-safe) */}
      <aside
        aria-label="خلاصه آگهی و مسیرهای مرتبط محله"
        className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-12 pt-4"
      >
        <div className="rounded-3xl bg-slate-900/60 border border-slate-800/80 p-5 sm:p-6 space-y-5">
          <nav
            aria-label="مسیر صفحه"
            className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400"
          >
            <Link href="/" className="hover:text-amber-300 transition-colors">
              یه خونه
            </Link>
            <span>/</span>
            <Link href="/explore" className="hover:text-amber-300 transition-colors">
              کاوش املاک
            </Link>
            <span>/</span>
            <Link
              href={buildExploreProvinceUrl(property.province)}
              className="hover:text-amber-300 transition-colors"
            >
              {property.province}
            </Link>
            <span>/</span>
            <Link
              href={buildExploreCityUrl(property.province, property.city)}
              className="hover:text-amber-300 transition-colors"
            >
              {property.city}
            </Link>
            <span>/</span>
            <Link
              href={buildExploreDistrictUrl(
                property.province,
                property.city,
                property.district
              )}
              className="text-amber-300 font-bold hover:text-amber-200 transition-colors"
            >
              {property.district}
            </Link>
          </nav>

          <div className="space-y-2">
            <h2 className="text-base sm:text-lg font-black text-white">
              {property.title} — {dealLabel} در {property.district}، {property.city}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {property.propertyType} {toFaDigits(property.meters)} متری
              {property.bedrooms > 0 ? `، ${toFaDigits(property.bedrooms)} خواب` : ""} در محله{" "}
              {property.district} ({property.city}، استان {property.province})
              {featureLabels.length > 0 ? ` با امکانات ${featureLabels.join("، ")}` : ""}.
              {property.type === "rent"
                ? ` ودیعه: ${formatPriceFa(property.deposit)} و اجاره: ${
                    property.rent === "0" || property.rent === "۰"
                      ? "رهن کامل"
                      : formatPriceFa(property.rent)
                  }.`
                : ` قیمت: ${formatPriceFa(property.totalPrice)}.`}
              {safeExcerpt ? ` ${safeExcerpt}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href={buildExploreCityUrl(property.province, property.city)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-slate-200 font-bold transition-colors"
            >
              همه املاک {property.city}
            </Link>
            <Link
              href={buildExploreDistrictUrl(
                property.province,
                property.city,
                property.district
              )}
              className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-amber-300 font-bold transition-colors"
            >
              املاک محله {property.district}
            </Link>
            {isValidDealSeoSlug(property.type) && (
              <Link
                href={buildExploreDealUrl(property.type)}
                className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-slate-200 font-bold transition-colors"
              >
                {DEAL_SEO_META[property.type].labelFa}
              </Link>
            )}
            {property.agency && property.agency.isVerified && (
              <Link
                href={buildAgencyUrl(property.agency.id)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 hover:border-emerald-400/60 text-emerald-300 font-bold transition-colors"
              >
                دپارتمان {property.agency.name}
              </Link>
            )}
          </div>

          {relatedListings.length > 0 && (
            <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
              <h3 className="text-xs font-black text-slate-300">
                فایل‌های مرتبط در {property.city}
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {relatedListings.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={buildPropertyUrl(item.id, item.title, item.district, item.city)}
                      className="block p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 hover:border-amber-500/40 transition-colors"
                    >
                      <div className="text-xs font-bold text-slate-100 line-clamp-1">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between gap-2">
                        <span>
                          {item.district} • {toFaDigits(item.meters)} متر
                        </span>
                        <span className="text-amber-300 font-bold">
                          {item.type === "rent"
                            ? formatPriceFa(item.deposit)
                            : formatPriceFa(item.totalPrice)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
