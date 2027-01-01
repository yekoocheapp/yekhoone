import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CheckCircle2, MapPin, Users } from "lucide-react";
import prisma from "@/lib/prisma";
import { getModuleStates } from "@/lib/modules/moduleService";
import { buildExploreCollectionJsonLd } from "@/lib/seo/jsonLd";
import {
  buildAgencyUrl,
  parseJsonStringArray,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import { getAgencyTypeLabel } from "@/lib/authValidation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "آژانس‌ها و دپارتمان‌های املاک تأییدشده | یه خونه",
  description:
    "فهرست دفاتر، آژانس‌ها و دپارتمان‌های املاک احرازشده در سراسر ایران همراه با فایل‌های فعال، مناطق تحت پوشش و اطلاعات رسمی در سامانه هوشمند یه خونه.",
  alternates: { canonical: "/agencies" },
};

export default async function AgenciesDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string }>;
}) {
  const sp = await searchParams;
  const cityFilter = typeof sp.city === "string" ? sp.city.trim().slice(0, 60) : "";

  const moduleSnapshot = await getModuleStates().catch(() => null);
  if (moduleSnapshot?.states.agencies?.status === "disabled") {
    return (
      <SeoPageShell activeNav="agencies">
        <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-8 sm:p-12 text-center space-y-3">
          <h1 className="text-xl font-black text-white">بخش دپارتمان‌های املاک موقتاً غیرفعال است</h1>
          <p className="text-sm text-slate-400">
            این ماژول توسط مدیریت سامانه به‌صورت موقت متوقف شده است.
          </p>
          <Link
            href="/explore"
            className="inline-flex px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
          >
            کاوش آگهی‌های املاک
          </Link>
        </div>
      </SeoPageShell>
    );
  }

  const where: Record<string, unknown> = { isVerified: true };
  if (cityFilter) where.city = cityFilter;

  const [agencies, cityGroups] = await Promise.all([
    prisma.agency
      .findMany({
        where,
        select: {
          id: true,
          name: true,
          agencyType: true,
          managerName: true,
          description: true,
          logo: true,
          province: true,
          city: true,
          districtsCovered: true,
          isVerified: true,
          _count: {
            select: {
              agents: true,
              properties: { where: { moderationStatus: "approved" } },
            },
          },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 120,
      })
      .catch(() => []),
    prisma.agency
      .groupBy({
        by: ["city"],
        where: { isVerified: true },
        _count: { _all: true },
        orderBy: { _count: { city: "desc" } },
        take: 20,
      })
      .catch(() => []),
  ]);

  const jsonLd = buildExploreCollectionJsonLd({
    title: "آژانس‌ها و دپارتمان‌های املاک تأییدشده | یه خونه",
    description:
      "فهرست دفاتر و دپارتمان‌های املاک احرازشده همراه با مناطق پوشش و فایل‌های فعال.",
    canonicalPath: "/agencies",
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "آژانس‌ها و دپارتمان‌ها", url: "/agencies" },
    ],
    properties: [],
  });

  return (
    <SeoPageShell activeNav="agencies">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-emerald-950/60 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
          <Building2 className="w-3.5 h-3.5" />
          <span>ویترین رسمی دپارتمان‌های احرازشده</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          آژانس‌ها و دپارتمان‌های املاک تأییدشده{cityFilter ? ` در ${cityFilter}` : ""}
        </h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
          با دفاتر و دپارتمان‌های معتبر املاک، سوابق، مناطق تحت پوشش و فایل‌های فعال آن‌ها در سامانه یه خونه آشنا شوید.
        </p>

        {cityGroups.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/agencies"
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                !cityFilter
                  ? "bg-white text-slate-950 border-white"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              همه شهرها
            </Link>
            {cityGroups.map((cg) => (
              <Link
                key={cg.city}
                href={`/agencies?city=${encodeURIComponent(cg.city)}`}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  cityFilter === cg.city
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/40"
                    : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
                }`}
              >
                {cg.city} ({toFaDigits(cg._count._all)})
              </Link>
            ))}
          </div>
        )}
      </section>

      {agencies.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-10 text-center space-y-2">
          <h2 className="text-base font-black text-white">هنوز دپارتمان تأییدشده‌ای در این شهر ثبت نشده است</h2>
          <p className="text-xs text-slate-400">
            مدیران املاک می‌توانند پس از ثبت‌نام و احراز هویت، ویترین اختصاصی خود را در این صفحه فعال کنند.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {agencies.map((agency) => {
            const districts = parseJsonStringArray(agency.districtsCovered).slice(0, 4);
            return (
              <Link
                key={agency.id}
                href={buildAgencyUrl(agency.id)}
                className="group rounded-3xl bg-slate-900/75 border border-slate-800 hover:border-emerald-500/45 p-5 flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={agency.logo || "/logo.jpg"}
                      alt={agency.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-slate-700 shrink-0 bg-slate-950"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-base font-black text-white group-hover:text-emerald-300 transition-colors line-clamp-1">
                        {agency.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 text-purple-200 font-bold text-[10px]">
                          {getAgencyTypeLabel(agency.agencyType)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-amber-400" />
                          {agency.city}
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          احرازشده
                        </span>
                      </div>
                    </div>
                  </div>

                  {agency.description && (
                    <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                      {agency.description}
                    </p>
                  )}

                  {districts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {districts.map((d) => (
                        <span
                          key={d}
                          className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3 text-slate-400">
                    <span>
                      <strong className="text-amber-300">{toFaDigits(agency._count.properties)}</strong> فایل فعال
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-sky-400" />
                      {toFaDigits(agency._count.agents)} مشاور
                    </span>
                  </div>
                  <span className="font-bold text-emerald-300 group-hover:text-emerald-200">
                    مشاهده ←
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </SeoPageShell>
  );
}
