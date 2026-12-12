import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import localFont from "next/font/local";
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

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://yekhoone.ir";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "یه خونه | سامانه هوشمند املاک و نقشه سراسر ایران (YeKhoone)",
  description: "سامانه هوشمند و یکپارچه معاملات مسکن در ۳۱ استان و تمامی شهرها و شهرستان‌های ایران با نقشه هوشمند ۲ بعدی، تور مجازی املاک و اتاق نشست آنلاین قرارداد.",
  icons: {
    icon: "/logo.jpg",
    apple: "/logo.jpg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "یه خونه",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "یه خونه",
    title: "یه خونه | سامانه هوشمند املاک سراسر ایران",
    description: "سامانه هوشمند معاملات مسکن در سراسر ایران با نقشه ۲ بعدی، تور مجازی ۳۶۰ درجه و عدالت شایسته‌محور.",
    images: [
      {
        url: "/tehran-night-hero.jpg",
        width: 1200,
        height: 630,
        alt: "یه خونه - سامانه هوشمند املاک سراسر ایران",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "یه خونه | سامانه هوشمند املاک سراسر ایران",
    description: "سامانه هوشمند معاملات مسکن در سراسر ایران با نقشه ۲ بعدی، تور مجازی ۳۶۰ درجه و عدالت شایسته‌محور.",
    images: ["/tehran-night-hero.jpg"],
  },
};

import { UserProvider } from "@/context/UserContext";
import PersianFormValidation from "@/components/PersianFormValidation";
import IosPwaInstallBanner from "@/components/IosPwaInstallBanner";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="ltr" className={`${vazirmatn.variable} ${iranNastaliq.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <link rel="icon" href="/logo.jpg" />
        <meta name="theme-color" content="#1e1b4b" />
      </head>
      <body
        dir="rtl"
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950"
      >
        <PersianFormValidation />
        <UserProvider>{children}</UserProvider>
        <IosPwaInstallBanner />
      </body>
    </html>
  );
}
