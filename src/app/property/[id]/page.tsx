import React from "react";
import { notFound, permanentRedirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { buildPropertySlug } from "@/lib/seo/seoConfig";
import PropertyDetailClient from "@/components/property/PropertyDetailClient";

export const dynamic = "force-dynamic";

export default async function PropertyRedirectOrDraftPage({
  params,
}: {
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
      district: true,
      city: true,
      moderationStatus: true,
    },
  });

  if (!property) {
    notFound();
  }

  if (
    property.moderationStatus === "approved" ||
    property.moderationStatus === "sold"
  ) {
    const slug = buildPropertySlug(
      property.title,
      property.district,
      property.city
    );
    permanentRedirect(`/property/${property.id}/${encodeURIComponent(slug)}`);
  }

  return <PropertyDetailClient />;
}
