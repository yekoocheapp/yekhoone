import React from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import {
  buildNativeAppUrl,
  detectDeviceFromUserAgent,
  extractPropertyIdFromPath,
  sanitizeInternalTargetPath
} from "@/lib/appDeepLink";
import { formatTomansPretty, parseStringArray } from "@/lib/messenger/formatter";
import SmartAppLinkBridge, {
  type SmartOpenPropertyPreview
} from "@/components/SmartAppLinkBridge";

export const dynamic = "force-dynamic";

type OpenPageProps = {
  searchParams: Promise<{ to?: string; path?: string; choose?: string }>;
};

async function loadPropertyPreview(
  targetPath: string
): Promise<SmartOpenPropertyPreview | null> {
  const propId = extractPropertyIdFromPath(targetPath);
  if (!propId) return null;

  const prop = await prisma.property.findFirst({
    where: { id: propId, moderationStatus: "approved" },
    select: {
      id: true,
      title: true,
      city: true,
      district: true,
      meters: true,
      type: true,
      isBarter: true,
      isPartnership: true,
      totalPrice: true,
      deposit: true,
      rent: true,
      images: true,
      postKind: true
    }
  });
  if (!prop) return null;

  const dealLabel =
    prop.postKind === "buyer_request"
      ? "درخواست متقاضی"
      : prop.type === "partnership" || prop.isPartnership
        ? "مشارکت در ساخت"
        : prop.type === "barter" || prop.isBarter
          ? "تهاتر و معاوضه"
          : prop.type === "rent"
            ? "رهن و اجاره"
            : "فروش";

  const priceLabel =
    prop.type === "rent"
      ? prop.deposit
        ? `ودیعه ${formatTomansPretty(prop.deposit)}`
        : "توافقی"
      : formatTomansPretty(prop.totalPrice);

  const imgs = parseStringArray(prop.images);
  const firstImg =
    imgs.find((img) => !img.toLowerCase().endsWith(".svg") && !img.startsWith("data:")) ||
    null;

  return {
    id: prop.id,
    title: prop.title,
    city: prop.city,
    district: prop.district,
    meters: prop.meters,
    priceLabel,
    dealLabel,
    imageUrl: firstImg
  };
}

export async function generateMetadata({
  searchParams
}: OpenPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const targetPath = sanitizeInternalTargetPath(sp.to || sp.path || "/");
  const prop = await loadPropertyPreview(targetPath);

  if (prop) {
    const desc = `${prop.dealLabel} در ${[prop.city, prop.district].filter(Boolean).join("، ")} — ${prop.meters > 0 ? `${prop.meters.toLocaleString("fa-IR")} متر • ` : ""}${prop.priceLabel}`;
    return {
      title: `${prop.title} | یه خونه`,
      description: desc,
      openGraph: {
        title: prop.title,
        description: desc,
        images: [`/api/og/property/${prop.id}`]
      }
    };
  }

  return {
    title: "باز کردن در یه خونه | اپلیکیشن یا مرورگر",
    description: "انتخاب باز کردن لینک سامانه هوشمند معاملات مسکن یه خونه در اپلیکیشن موبایل یا مرورگر وب."
  };
}

export default async function SmartOpenPage({ searchParams }: OpenPageProps) {
  const sp = await searchParams;
  const targetPath = sanitizeInternalTargetPath(sp.to || sp.path || "/");
  const forceChooser = sp.choose === "1";

  const headerList = await headers();
  const ua = headerList.get("user-agent") || "";
  const { isMobile, os, isPreviewBot } = detectDeviceFromUserAgent(ua);

  // Desktop users go straight to the target page in the browser with no extra screen
  if (!isMobile && !isPreviewBot && !forceChooser) {
    redirect(targetPath);
  }

  const propertyPreview = await loadPropertyPreview(targetPath);
  const nativeAppUrl = buildNativeAppUrl(targetPath);

  return (
    <SmartAppLinkBridge
      targetPath={targetPath}
      nativeAppUrl={nativeAppUrl}
      initialOs={os}
      forceChooser={forceChooser}
      propertyPreview={propertyPreview}
    />
  );
}
