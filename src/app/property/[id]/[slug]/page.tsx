import React from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CheckCircle2, MapPin } from "lucide-react";
import prisma from "@/lib/prisma";
import {
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  buildPropertySlug,
  safeDecodeSegment,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import { loadInitialPropertyDetail } from "@/lib/seo/ssrPropertyLoader";
import PropertyDetailClient from "@/components/property/PropertyDetailClient";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";

export const dynamic = "force-dynamic";

export default async function PropertySlugPage({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  const { id, slug } = await params;
  const propId = Number(id);
  if (!Number.isInteger(propId) || propId <= 0) {
    notFound();
  }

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
      moderationStatus: true,
    },
  });

  if (!property) {
    notFound();
  }

  const expectedSlug = buildPropertySlug(
    property.title,
    property.district,
    property.city
  );
  const decodedSlug = safeDecodeSegment(slug);

  if (
    (property.moderationStatus === "approved" ||
      property.moderationStatus === "sold") &&
    decodedSlug !== expectedSlug
  ) {
    permanentRedirect(`/property/${property.id}/${encodeURIComponent(expectedSlug)}`);
  }

  // Anti-404 Sold Property Retention Page (HTTP 200 + active similar listings)
  if (property.moderationStatus === "sold") {
    const similarActive = await prisma.property
      .findMany({
        where: {
          id: { not: property.id },
          moderationStatus: "approved",
          city: property.city,
        },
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
          pricePerMeter: true,
          deposit: true,
          rent: true,
          hasParking: true,
          hasElevator: true,
          hasStorage: true,
          isVerified: true,
          postKind: true,
          images: true,
          updatedAt: true,
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 6,
      })
      .catch(() => []);

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="rounded-3xl bg-gradient-to-l from-slate-900 via-slate-900/95 to-indigo-950/60 border border-amber-500/30 p-6 sm:p-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-black">
              <CheckCircle2 className="w-4 h-4" />
              <span>این ملک واگذار شده است</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              {property.title}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
              این فایل ({property.propertyType} {toFaDigits(property.meters)} متری در محله{" "}
              {property.district}، {property.city}) با موفقیت معامله یا از دسترس خارج شده است. فایل‌های فعال و مشابه زیر در همان محدوده همین حالا آماده بررسی هستند:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href={buildExploreDistrictUrl(
                  property.province,
                  property.city,
                  property.district
                )}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>فایل‌های فعال محله {property.district}</span>
              </Link>
              <Link
                href={buildExploreCityUrl(property.province, property.city)}
                className="px-4 py-2 rounded-xl bg-slate-950 border border-slate-700 hover:border-amber-500/40 text-slate-200 text-xs font-bold transition-colors"
              >
                همه آگهی‌های {property.city}
              </Link>
            </div>
          </div>

          <section className="space-y-4">
            <h2 className="text-base sm:text-lg font-black text-white">
              فایل‌های فعال و مشابه در {property.city}
            </h2>
            <ExploreListingGrid properties={similarActive} />
          </section>
        </div>
      </div>
    );
  }

  const ssrProperty =
    property.moderationStatus === "approved"
      ? await loadInitialPropertyDetail(property.id)
      : null;

  return <PropertyDetailClient initialProperty={ssrProperty} />;
}
