import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import localFont from "next/font/local";
import { draftMode, headers } from "next/headers";
import { getSiteUrl } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth";
import { hasAdminPermission, resolveAdminRole } from "@/lib/cms/permissions";
import { getAdminSecretPath, isSecretAdminPathname } from "@/lib/adminGate";
import { getEffectiveSiteConfig } from "@/lib/cms/siteConfigService";
import { getModuleStates } from "@/lib/modules/moduleService";
import { CmsConfigProvider } from "@/context/CmsConfigContext";
import { ModulesProvider } from "@/context/ModulesContext";
import { UserProvider } from "@/context/UserContext";
import { DialogProvider } from "@/context/DialogContext";
import PersianFormValidation from "@/components/PersianFormValidation";
import IosPwaInstallBanner from "@/components/IosPwaInstallBanner";
import DraftPreviewBanner from "@/components/cms/DraftPreviewBanner";
import MaintenanceGate from "@/components/cms/MaintenanceGate";
import GlobalAnnouncementBar from "@/components/cms/GlobalAnnouncementBar";
import { buildOrganizationAndWebSiteJsonLd } from "@/lib/seo/jsonLd";
import { serializeJsonLd } from "@/lib/seo/seoConfig";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const iranNastaliq = localFont({
  src: "./fonts/IranNastaliq-Web.woff2",
  variable: "--font-nastaliq",
  weight: "400",
  display: "swap",
});

const SITE_URL = getSiteUrl("https://yekhoone.ir");

async function resolveLayoutCmsContext() {
  let isDraftRequested = false;
  try {
    const dm = await draftMode();
    isDraftRequested = dm.isEnabled;
  } catch {
    isDraftRequested = false;
  }

  const user = await getCurrentUser().catch(() => null);
  const adminRole = user
    ? resolveAdminRole(user.role, (user as { adminRole?: string | null }).adminRole)
    : null;
  const isAdmin = Boolean(adminRole);
  const allowDraft = isDraftRequested && hasAdminPermission(adminRole, "cms:preview");

  const effective = await getEffectiveSiteConfig({ includeDraft: allowDraft });
  return {
    effective,
    isAdmin,
    isDraftPreview: allowDraft && effective.source === "draft",
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const { effective } = await resolveLayoutCmsContext();
  const { seo, header } = effective.config;
  const ogImage = seo.ogImageUrl || "/tehran-night-hero.jpg";

  return {
    metadataBase: new URL(SITE_URL),
    title: seo.siteTitle,
    description: seo.metaDescription,
    keywords: [
      "یه خونه",
      "خرید آپارتمان",
      "رهن و اجاره",
      "تهاتر ملک",
      "مشارکت در ساخت",
      "نقشه هوشمند املاک",
      "اتاق نشست آنلاین قرارداد",
      "املاک ایران",
    ],
    alternates: {
      canonical: "/",
    },
    ...(seo.googleSiteVerification
      ? { verification: { google: seo.googleSiteVerification } }
      : {}),
    robots: seo.allowIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
    icons: {
      icon: header.logoUrl || "/logo.jpg",
      apple: header.logoUrl || "/logo.jpg",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: header.brandName || "یه خونه",
    },
    openGraph: {
      type: "website",
      locale: "fa_IR",
      siteName: header.brandName || "یه خونه",
      title: seo.ogTitle || seo.siteTitle,
      description: seo.ogDescription || seo.metaDescription,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: seo.ogTitle || seo.siteTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.ogTitle || seo.siteTitle,
      description: seo.ogDescription || seo.metaDescription,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ effective, isAdmin, isDraftPreview }, headerStore, moduleSnapshot] =
    await Promise.all([
      resolveLayoutCmsContext(),
      headers(),
      getModuleStates(),
    ]);

  const initialPathname = headerStore.get("x-yekhoone-pathname") || "/";
  const isStealthAdminRoute = isSecretAdminPathname(initialPathname);
  const adminPanelPath = isAdmin ? getAdminSecretPath() : null;
  const showLayoutAnnouncement =
    initialPathname !== "/" &&
    initialPathname !== "/admin" &&
    !initialPathname.startsWith("/admin/") &&
    !isStealthAdminRoute;

  return (
    <html
      lang="fa"
      dir="ltr"
      className={`${vazirmatn.variable} ${iranNastaliq.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link rel="icon" href={effective.config.header.logoUrl || "/logo.jpg"} />
        <meta name="theme-color" content="#1e1b4b" />
      </head>
      <body
        dir="rtl"
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950"
      >
        {!isStealthAdminRoute && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: serializeJsonLd(
                buildOrganizationAndWebSiteJsonLd(effective.config)
              ),
            }}
          />
        )}
        <PersianFormValidation />
        <CmsConfigProvider
          initialConfig={effective.config}
          isDraftPreview={isDraftPreview}
          versionNumber={effective.versionNumber}
          source={effective.source}
          adminPanelPath={adminPanelPath}
        >
          <ModulesProvider
            initialModules={moduleSnapshot.states}
            initialVersion={moduleSnapshot.version}
            isAdmin={isAdmin}
          >
            <UserProvider>
              <DialogProvider>
              <MaintenanceGate
                maintenance={effective.config.maintenance}
                brandName={effective.config.header.brandName}
                logoUrl={effective.config.header.logoUrl}
                isAdmin={isAdmin}
                isStealthAdminRoute={isStealthAdminRoute}
                adminPanelPath={adminPanelPath}
                initialPathname={initialPathname}
              >
                {showLayoutAnnouncement && <GlobalAnnouncementBar />}
                {children}
                <DraftPreviewBanner />
              </MaintenanceGate>
              </DialogProvider>
            </UserProvider>
          </ModulesProvider>
        </CmsConfigProvider>
        <IosPwaInstallBanner />
      </body>
    </html>
  );
}
