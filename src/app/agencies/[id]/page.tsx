import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CheckCircle2, MapPin, Phone, Users } from "lucide-react";
import prisma from "@/lib/prisma";
import { getModuleStates } from "@/lib/modules/moduleService";
import { buildAgencyJsonLd } from "@/lib/seo/jsonLd";
import {
  buildAgencyUrl,
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  parseJsonStringArray,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";
import AgencyShareQrCard from "@/components/seo/AgencyShareQrCard";
import { getAgencyTypeLabel, parseOfficePhoneList } from "@/lib/authValidation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const agency = await prisma.agency
    .findUnique({
      where: { id },
      select: { id: true, name: true, agencyType: true, city: true, province: true, description: true, isVerified: true, logo: true },
    })
    .catch(() => null);

  if (!agency || !agency.isVerified) {
    return { title: "مجموعه یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }

  const typeLabel = getAgencyTypeLabel(agency.agencyType);

  return {
    title: `${typeLabel} ${agency.name} در ${agency.city} | یه خونه`,
    description:
      agency.description?.slice(0, 180) ||
      `مشاهده فایل‌های فعال، مناطق تحت پوشش و اطلاعات رسمی ${typeLabel} تأییدشده ${agency.name} در ${agency.city} (${agency.province}) در سامانه یه خونه.`,
    alternates: { canonical: buildAgencyUrl(agency.id) },
    openGraph: {
      title: `${typeLabel} ${agency.name} | یه خونه`,
      description: agency.description || `فایل‌های فعال ${agency.name} در ${agency.city}`,
      images: [`/api/og/agency/${agency.id}`],
    },
  };
}

export default async function AgencyProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const moduleSnapshot = await getModuleStates().catch(() => null);
  if (moduleSnapshot?.states.agencies?.status === "disabled") {
    return (
      <SeoPageShell activeNav="agencies">
        <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-8 sm:p-12 text-center space-y-3">
          <h1 className="text-xl font-black text-white">بخش دپارتمان‌های املاک موقتاً غیرفعال است</h1>
          <Link
            href="/explore"
            className="inline-flex px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
          >
            کاوش املاک
          </Link>
        </div>
      </SeoPageShell>
    );
  }

  // Strictly omit private fields like ownerNationalCode
  const agency = await prisma.agency
    .findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        agencyType: true,
        managerName: true,
        licenseNumber: true,
        officePhone: true,
        address: true,
        logo: true,
        description: true,
        province: true,
        city: true,
        districtsCovered: true,
        isVerified: true,
        _count: {
          select: { agents: true },
        },
      },
    })
    .catch(() => null);

  if (!agency || !agency.isVerified) {
    notFound();
  }

  const properties = await prisma.property
    .findMany({
      where: {
        agencyId: agency.id,
        moderationStatus: "approved",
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
      orderBy: { updatedAt: "desc" },
      take: 36,
    })
    .catch(() => []);

  const districtsCovered = parseJsonStringArray(agency.districtsCovered);
  const jsonLd = buildAgencyJsonLd(
    {
      id: agency.id,
      name: agency.name,
      description: agency.description,
      logo: agency.logo,
      province: agency.province,
      city: agency.city,
      officePhone: agency.officePhone,
      districtsCovered,
    },
    properties.length
  );

  return (
    <SeoPageShell activeNav="agencies">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-emerald-950/60 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-5">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <Link href="/" className="hover:text-amber-300">یه خونه</Link>
          <span>/</span>
          <Link href="/agencies" className="hover:text-amber-300">دپارتمان‌ها</Link>
          <span>/</span>
          <span className="text-emerald-300 font-bold">{agency.name}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={agency.logo || "/logo.jpg"}
            alt={`لوگوی دپارتمان ${agency.name}`}
            className="w-20 h-20 rounded-3xl object-cover border border-emerald-500/35 bg-slate-950 shrink-0"
          />
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black text-white">{agency.name}</h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-500/15 border border-purple-500/35 text-purple-200 text-xs font-bold">
                {getAgencyTypeLabel(agency.agencyType)}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                تأییدشده توسط یه خونه
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <Link
                href={buildExploreCityUrl(agency.province, agency.city)}
                className="inline-flex items-center gap-1 hover:text-amber-300 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {agency.city}، استان {agency.province}
                </span>
              </Link>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-sky-400" />
                <span>{toFaDigits(properties.length)} فایل فعال</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-violet-400" />
                <span>{toFaDigits(agency._count.agents)} مشاور فعال</span>
              </span>
              {agency.licenseNumber && (
                <span className="text-slate-400">
                  کد صنفی: {toFaDigits(agency.licenseNumber)}
                </span>
              )}
            </div>

            {agency.description && (
              <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                {agency.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/80">
          {parseOfficePhoneList(agency.officePhone).map((officePhone) => (
            <a
              key={officePhone}
              href={`tel:${officePhone}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span dir="ltr">{officePhone}</span>
            </a>
          ))}
          <AgencyShareQrCard
            agencyId={agency.id}
            agencyName={agency.name}
            city={`${agency.city}، استان ${agency.province}`}
          />
          {agency.address && (
            <span className="text-xs text-slate-400">{agency.address}</span>
          )}
        </div>

        {districtsCovered.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-slate-500 font-bold ml-1">مناطق تحت پوشش:</span>
            {districtsCovered.map((d) => (
              <Link
                key={d}
                href={buildExploreDistrictUrl(agency.province, agency.city, d)}
                className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-xs text-slate-300 hover:text-amber-300 font-medium transition-colors"
              >
                {d}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-base sm:text-lg font-black text-white">
          فایل‌های فعال دپارتمان {agency.name}
        </h2>
        <ExploreListingGrid
          properties={properties}
          emptyTitle="این دپارتمان فعلاً فایل منتشرشده‌ای ندارد"
          emptyHint="فایل‌های جدید این دپارتمان پس از تأیید در همین صفحه نمایش داده می‌شوند."
        />
      </section>
    </SeoPageShell>
  );
}
