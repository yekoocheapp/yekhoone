import type { SiteConfigData } from "@/lib/cms/siteConfigSchema";
import { applyLocationPrivacy } from "@/lib/propertyPrivacy";
import { parseOfficePhoneList } from "@/lib/authValidation";
import {
  DEAL_SEO_META,
  buildAgencyUrl,
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  buildExploreProvinceUrl,
  buildGuideUrl,
  buildPropertyUrl,
  getSeoSiteUrl,
  isValidDealSeoSlug,
  parsePublicImageUrls,
  toAbsoluteUrl,
} from "./seoConfig";

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface JsonLdPropertyInput {
  id: number;
  title: string;
  description: string;
  province: string;
  city: string;
  district: string;
  address: string;
  type: string;
  propertyType: string;
  meters: number;
  bedrooms: number;
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
  images?: string | null;
  lat: number;
  lng: number;
  locationVisibility?: string | null;
  locationRadiusMeters?: number | null;
  moderationStatus?: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

function parseOfferPriceNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const normalized = String(raw)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^0-9]/g, "");
  if (!normalized) return null;
  const val = Number(normalized);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function buildBreadcrumbNodes(items: BreadcrumbItem[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.url),
    })),
  };
}

export function buildOrganizationAndWebSiteJsonLd(siteConfig: SiteConfigData) {
  const siteUrl = getSeoSiteUrl();
  const brandName = siteConfig.header.brandName || "یه خونه";
  const logoUrl = toAbsoluteUrl(siteConfig.header.logoUrl || "/logo.jpg");

  const socialSameAs = Object.values(siteConfig.footer.socialLinks || {}).filter(
    (u): u is string => typeof u === "string" && /^https?:\/\//i.test(u.trim())
  );

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: brandName,
        alternateName: "YeKhoone",
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: logoUrl,
        },
        description: siteConfig.seo.metaDescription,
        ...(socialSameAs.length > 0 ? { sameAs: socialSameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: brandName,
        inLanguage: "fa-IR",
        publisher: { "@id": `${siteUrl}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${siteUrl}/explore?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function buildPropertyJsonLd(property: JsonLdPropertyInput) {
  const siteUrl = getSeoSiteUrl();
  const canonicalPath = buildPropertyUrl(property.id, property.title, property.district, property.city);
  const canonicalUrl = toAbsoluteUrl(canonicalPath);
  const images = parsePublicImageUrls(property.images);
  const visibility = property.locationVisibility || "approximate";

  // Privacy invariant: strictly enforce locationVisibility; never emit exact coordinates unless exact.
  const safeLocation = applyLocationPrivacy(
    {
      id: property.id,
      lat: property.lat,
      lng: property.lng,
      address: property.address,
      district: property.district,
      city: property.city,
      locationVisibility: visibility,
      locationRadiusMeters: property.locationRadiusMeters ?? 300,
    },
    false
  );

  const isExact = visibility === "exact";
  const priceNumber =
    property.type === "rent"
      ? parseOfferPriceNumber(property.rent) ?? parseOfferPriceNumber(property.deposit)
      : parseOfferPriceNumber(property.totalPrice);

  const dealLabel = isValidDealSeoSlug(property.type)
    ? DEAL_SEO_META[property.type].labelFa
    : "آگهی ملک";

  const breadcrumbs: BreadcrumbItem[] = [
    { name: "یه خونه", url: "/" },
    { name: "کاوش املاک", url: "/explore" },
    { name: property.province, url: buildExploreProvinceUrl(property.province) },
    { name: property.city, url: buildExploreCityUrl(property.province, property.city) },
    {
      name: property.district,
      url: buildExploreDistrictUrl(property.province, property.city, property.district),
    },
    { name: property.title, url: canonicalPath },
  ];

  const placeNode: Record<string, unknown> = {
    "@type": "Place",
    name: `${property.district}، ${property.city}`,
    address: {
      "@type": "PostalAddress",
      addressCountry: "IR",
      addressRegion: property.province,
      addressLocality: property.city,
      streetAddress: isExact ? safeLocation.address : property.district,
    },
  };

  if (isExact && safeLocation.lat !== null && safeLocation.lng !== null) {
    placeNode.geo = {
      "@type": "GeoCoordinates",
      latitude: safeLocation.lat,
      longitude: safeLocation.lng,
    };
  }

  const listingNode: Record<string, unknown> = {
    "@type": "RealEstateListing",
    "@id": `${canonicalUrl}#listing`,
    url: canonicalUrl,
    name: property.title,
    description: property.description.slice(0, 600),
    inLanguage: "fa-IR",
    category: `${dealLabel} • ${property.propertyType}`,
    datePosted: property.createdAt ? new Date(property.createdAt).toISOString() : undefined,
    dateModified: property.updatedAt ? new Date(property.updatedAt).toISOString() : undefined,
    image: images.length > 0 ? images : [toAbsoluteUrl(`/api/og/property/${property.id}`)],
    floorSize: {
      "@type": "QuantitativeValue",
      value: property.meters,
      unitCode: "MTK",
    },
    ...(property.bedrooms > 0 ? { numberOfRooms: property.bedrooms } : {}),
    contentLocation: placeNode,
    publisher: { "@id": `${siteUrl}/#organization` },
  };

  if (priceNumber !== null) {
    // IRR is official ISO currency (1 Toman = 10 IRR)
    listingNode.offers = {
      "@type": "Offer",
      url: canonicalUrl,
      price: priceNumber * 10,
      priceCurrency: "IRR",
      availability:
        property.moderationStatus === "sold"
          ? "https://schema.org/SoldOut"
          : "https://schema.org/InStock",
      businessFunction:
        property.type === "rent"
          ? "http://purl.org/goodrelations/v1#LeaseOut"
          : "http://purl.org/goodrelations/v1#Sell",
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [listingNode, buildBreadcrumbNodes(breadcrumbs)],
  };
}

export interface ExploreCollectionJsonLdInput {
  title: string;
  description: string;
  canonicalPath: string;
  breadcrumbs: BreadcrumbItem[];
  properties: Array<{ id: number; title: string }>;
  faqs?: Array<{ question: string; answer: string }>;
}

export function buildExploreCollectionJsonLd(input: ExploreCollectionJsonLdInput) {
  const canonicalUrl = toAbsoluteUrl(input.canonicalPath);
  const graph: Array<Record<string, unknown>> = [
    {
      "@type": "CollectionPage",
      "@id": `${canonicalUrl}#collection`,
      url: canonicalUrl,
      name: input.title,
      description: input.description,
      inLanguage: "fa-IR",
    },
    buildBreadcrumbNodes(input.breadcrumbs),
  ];

  if (input.properties.length > 0) {
    graph.push({
      "@type": "ItemList",
      name: input.title,
      numberOfItems: input.properties.length,
      itemListElement: input.properties.slice(0, 12).map((prop, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: toAbsoluteUrl(buildPropertyUrl(prop.id)),
        name: prop.title,
      })),
    });
  }

  if (input.faqs && input.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: input.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function buildPriceIndexDatasetJsonLd(input: {
  title: string;
  description: string;
  canonicalPath: string;
  breadcrumbs: BreadcrumbItem[];
  faqs?: Array<{ question: string; answer: string }>;
}) {
  const siteUrl = getSeoSiteUrl();
  const canonicalUrl = toAbsoluteUrl(input.canonicalPath);
  const graph: Array<Record<string, unknown>> = [
    {
      "@type": "Dataset",
      "@id": `${canonicalUrl}#dataset`,
      name: input.title,
      description: input.description,
      url: canonicalUrl,
      inLanguage: "fa-IR",
      creator: { "@id": `${siteUrl}/#organization` },
      license: `${siteUrl}/explore`,
      temporalCoverage: "2026/..",
    },
    buildBreadcrumbNodes(input.breadcrumbs),
  ];

  if (input.faqs && input.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: input.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export interface AgencyJsonLdInput {
  id: string;
  name: string;
  description?: string | null;
  logo?: string | null;
  province: string;
  city: string;
  officePhone?: string | null;
  districtsCovered?: string[];
}

export function buildAgencyJsonLd(agency: AgencyJsonLdInput, approvedCount: number) {
  const canonicalUrl = toAbsoluteUrl(buildAgencyUrl(agency.id));
  const breadcrumbs: BreadcrumbItem[] = [
    { name: "یه خونه", url: "/" },
    { name: "آژانس‌ها و دپارتمان‌های تأییدشده", url: "/agencies" },
    { name: agency.name, url: buildAgencyUrl(agency.id) },
  ];

  const officePhones = parseOfficePhoneList(agency.officePhone);
  const agentNode: Record<string, unknown> = {
    "@type": "RealEstateAgent",
    "@id": `${canonicalUrl}#agency`,
    name: agency.name,
    url: canonicalUrl,
    image: toAbsoluteUrl(agency.logo || "/logo.jpg"),
    description:
      agency.description ||
      `دپارتمان و آژانس املاک تأییدشده ${agency.name} فعال در ${agency.city} (${approvedCount} فایل فعال در سامانه یه خونه).`,
    address: {
      "@type": "PostalAddress",
      addressCountry: "IR",
      addressRegion: agency.province,
      addressLocality: agency.city,
    },
    ...(officePhones.length > 0
      ? { telephone: officePhones.length === 1 ? officePhones[0] : officePhones }
      : {}),
    ...(agency.districtsCovered && agency.districtsCovered.length > 0
      ? {
          areaServed: agency.districtsCovered.map((d) => ({
            "@type": "Place",
            name: `${d}، ${agency.city}`,
          })),
        }
      : {}),
  };

  return {
    "@context": "https://schema.org",
    "@graph": [agentNode, buildBreadcrumbNodes(breadcrumbs)],
  };
}

export interface GuideJsonLdInput {
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl?: string | null;
  authorName: string;
  publishedAt?: Date | string | null;
  updatedAt?: Date | string | null;
  categoryLabel: string;
}

export function buildGuideArticleJsonLd(article: GuideJsonLdInput) {
  const siteUrl = getSeoSiteUrl();
  const canonicalUrl = toAbsoluteUrl(buildGuideUrl(article.slug));
  const breadcrumbs: BreadcrumbItem[] = [
    { name: "یه خونه", url: "/" },
    { name: "مجله و راهنمای مسکن", url: "/guide" },
    { name: article.title, url: buildGuideUrl(article.slug) },
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${canonicalUrl}#article`,
        mainEntityOfPage: canonicalUrl,
        headline: article.title,
        description: article.excerpt,
        articleSection: article.categoryLabel,
        inLanguage: "fa-IR",
        image: [toAbsoluteUrl(article.coverImageUrl || "/tehran-night-hero.jpg")],
        datePublished: article.publishedAt
          ? new Date(article.publishedAt).toISOString()
          : undefined,
        dateModified: article.updatedAt
          ? new Date(article.updatedAt).toISOString()
          : undefined,
        author: {
          "@type": "Organization",
          name: article.authorName || "تحریریه یه خونه",
        },
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
      },
      buildBreadcrumbNodes(breadcrumbs),
    ],
  };
}
