import type { Metadata } from "next";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

function toFaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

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
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const propId = Number(id);

  if (!Number.isFinite(propId) || propId <= 0) {
    return {
      title: "آگهی ملک | یه خونه",
      description: "مشاهده جزئیات آگهی ملکی در سامانه هوشمند یه خونه"
    };
  }

  try {
    const property = await prisma.property.findUnique({
      where: { id: propId },
      select: {
        id: true,
        title: true,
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
        agentRole: true,
        agencyName: true,
        tags: true,
        description: true,
        moderationStatus: true
      }
    });

    if (!property || property.moderationStatus !== "approved") {
      return {
        title: "آگهی یافت نشد | یه خونه",
        description: "این آگهی ممکن است حذف شده یا منقضی شده باشد."
      };
    }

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
            property.rent === "0" || property.rent === "۰" ? "رهن کامل" : formatPriceFa(property.rent)
          }`
        : `قیمت: ${formatPriceFa(property.totalPrice)}`;

    const features: string[] = [];
    if (property.hasParking) features.push("پارکینگ");
    if (property.hasElevator) features.push("آسانسور");
    if (property.hasStorage) features.push("انباری");
    if (property.hasBalcony) features.push("بالکن");

    const ogTitle = `${property.title} | ${property.district} • یه خونه`;
    const summaryParts = [
      dealLabel,
      `${toFaDigits(property.meters)} متر`,
      property.bedrooms > 0 ? `${toFaDigits(property.bedrooms)} خواب` : null,
      property.district,
      priceText,
      features.length > 0 ? features.join("، ") : null
    ].filter(Boolean);

    const ogDescription = summaryParts.join(" • ");
    const ogImageUrl = `/api/og/property/${property.id}`;

    return {
      title: ogTitle,
      description: ogDescription,
      openGraph: {
        type: "article",
        locale: "fa_IR",
        siteName: "یه خونه",
        url: `/property/${property.id}`,
        title: ogTitle,
        description: ogDescription,
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            alt: property.title
          }
        ]
      },
      twitter: {
        card: "summary_large_image",
        title: ogTitle,
        description: ogDescription,
        images: [ogImageUrl]
      }
    };
  } catch {
    return {
      title: "مشاهده آگهی ملک | یه خونه",
      description: "مشاهده مشخصات، تصاویر و موقعیت مکانی ملک در سامانه هوشمند یه خونه"
    };
  }
}

export default async function PropertyDetailLayout({
  children,
  params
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
      moderationStatus: true,
      userId: true,
      agencyId: true,
      agentPhone: true
    }
  });

  if (!property) {
    notFound();
  }

  if (property.moderationStatus !== "approved") {
    const currentUser = await getCurrentUser();
    const isOwner = Boolean(currentUser && property.userId && property.userId === currentUser.id);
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
  }

  return children;
}
