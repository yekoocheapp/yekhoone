import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    let sellerProfile = await prisma.sellerProfile.findUnique({
      where: { userId: user.id }
    });

    if (!sellerProfile) {
      sellerProfile = await prisma.sellerProfile.create({
        data: {
          userId: user.id,
          sellerType: "owner",
          nationalId: user.contact.length === 10 ? user.contact : null,
          nationalIdVerified: false,
          deedVerified: false,
          propertyType: "آپارتمان مسکونی",
          district: "سعادت‌آباد",
          isBarterAccepted: false,
          barterTargetDescription: null,
          builderResumeJson: null
        }
      });
    }

    // Authentic owned properties strictly belonging to this authenticated user
    const ownedProperties = await prisma.property.findMany({
      where: {
        userId: user.id
      },
      include: {
        barterTerms: true,
        partnershipTerms: true
      },
      orderBy: { createdAt: "desc" }
    });

    // Inbound proposals: currently no separate proposal table exists in schema.
    // Return empty array (never fabricate mock offers)
    const inboundProposals: Array<Record<string, unknown>> = [];

    // Upcoming Neshasst sessions strictly where this user is seller or property owner
    const neshasstSessions = await prisma.neshasstSession.findMany({
      where: {
        OR: [
          { sellerId: user.id },
          { property: { userId: user.id } }
        ]
      },
      include: {
        property: true
      },
      orderBy: { scheduledDate: "asc" }
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        contact: user.contact,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified
      },
      sellerProfile,
      ownedProperties,
      inboundProposals,
      neshasstSessions
    });
  } catch (error: unknown) {
    console.error("GET /api/profile/seller error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری اطلاعات مالک و سازنده" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      sellerType,
      companyName,
      nationalId,
      propertyType,
      district,
      isBarterAccepted,
      barterTargetDescription,
      builderResumeJson
    } = body;

    // Optional user name update with validation
    const trimmedFirst = typeof firstName === "string" ? firstName.trim() : undefined;
    const trimmedLast = typeof lastName === "string" ? lastName.trim() : undefined;

    if (trimmedFirst !== undefined || trimmedLast !== undefined) {
      const newFirst = trimmedFirst !== undefined ? trimmedFirst : user.firstName;
      const newLast = trimmedLast !== undefined ? trimmedLast : user.lastName;

      if (!newFirst || newFirst.length < 2) {
        return NextResponse.json({ error: "نام باید حداقل شامل ۲ کاراکتر باشد." }, { status: 400 });
      }
      if (!newLast || newLast.length < 2) {
        return NextResponse.json({ error: "نام خانوادگی باید حداقل شامل ۲ کاراکتر باشد." }, { status: 400 });
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          firstName: newFirst,
          lastName: newLast,
          fullName: `${newFirst} ${newLast}`
        }
      });
    }

    // Security check: nationalIdVerified and deedVerified are strictly excluded from client updates.
    // They can only be altered by authenticated administrative verification workflows.
    const updated = await prisma.sellerProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        sellerType: sellerType === "builder" ? "builder" : "owner",
        companyName: companyName ? String(companyName).trim() : null,
        nationalId: nationalId ? String(nationalId).trim() : null,
        nationalIdVerified: false,
        deedVerified: false,
        propertyType: propertyType ? String(propertyType).trim() : null,
        district: district ? String(district).trim() : null,
        isBarterAccepted: Boolean(isBarterAccepted),
        barterTargetDescription: barterTargetDescription ? String(barterTargetDescription).trim() : null,
        builderResumeJson: Array.isArray(builderResumeJson)
          ? JSON.stringify(builderResumeJson)
          : typeof builderResumeJson === "string"
          ? builderResumeJson
          : null
      },
      update: {
        sellerType: sellerType !== undefined ? (sellerType === "builder" ? "builder" : "owner") : undefined,
        companyName: companyName !== undefined ? (companyName ? String(companyName).trim() : null) : undefined,
        nationalId: nationalId !== undefined ? (nationalId ? String(nationalId).trim() : null) : undefined,
        propertyType: propertyType !== undefined ? (propertyType ? String(propertyType).trim() : null) : undefined,
        district: district !== undefined ? (district ? String(district).trim() : null) : undefined,
        isBarterAccepted: isBarterAccepted !== undefined ? Boolean(isBarterAccepted) : undefined,
        barterTargetDescription: barterTargetDescription !== undefined ? (barterTargetDescription ? String(barterTargetDescription).trim() : null) : undefined,
        builderResumeJson: builderResumeJson !== undefined
          ? Array.isArray(builderResumeJson)
            ? JSON.stringify(builderResumeJson)
            : builderResumeJson
          : undefined
      }
    });

    return NextResponse.json({
      success: true,
      message: "مشخصات مالک و سازنده با موفقیت ذخیره شد.",
      sellerProfile: updated
    });
  } catch (error: unknown) {
    console.error("PUT /api/profile/seller error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اطلاعات مالک" }, { status: 500 });
  }
}
