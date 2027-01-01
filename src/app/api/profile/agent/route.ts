import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { validateIranLandlinePhones } from "@/lib/authValidation";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  getAgentAgencyApprovalState,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agent" && user.role !== "admin") {
      return NextResponse.json(
        { error: "این میز کار تنها برای مشاوران رسمی املاک قابل دسترس است." },
        { status: 403 }
      );
    }

    // Read-only lookup without mutating database on GET (SEC-MED-03)
    const existingAgentProfile = await prisma.agentProfile.findUnique({
      where: { userId: user.id }
    });

    const agentProfile = existingAgentProfile ?? {
      id: "",
      userId: user.id,
      licenseCode: null,
      nationalCode: null,
      agencyName: user.agency?.name || null,
      agencyId: user.agencyId || null,
      affiliationType: user.agencyId ? "agency" : "independent",
      requestedAgencyId: null,
      specialtyDistrict: "کل تهران",
      specialtyDistricts: JSON.stringify([]),
      dealTypesSpecialty: JSON.stringify(["sale", "barter", "partnership"]),
      bio: null,
      officePhone: null,
      rating: 5.0,
      dealsCount: 0,
      isVerifiedByAgency: Boolean(user.agencyId)
    };

    // Load authentic agency affiliation if user is affiliated with an agency
    let agency = null;
    if (user.agencyId) {
      agency = await prisma.agency.findUnique({
        where: { id: user.agencyId },
        select: {
          id: true,
          name: true,
          managerName: true,
          supervisorName: true,
          licenseNumber: true,
          phone: true,
          officePhone: true,
          address: true,
          logo: true,
          city: true,
          isVerified: true
        }
      });
    }

    // Load authentic pending requested agency (for independent agents awaiting agency approval)
    let requestedAgency = null;
    if (agentProfile.requestedAgencyId) {
      requestedAgency = await prisma.agency.findUnique({
        where: { id: agentProfile.requestedAgencyId },
        select: {
          id: true,
          name: true,
          city: true,
          logo: true,
          isVerified: true
        }
      });
    }

    // Query ONLY listings the agent is explicitly authorized to manage:
    // 1. Properties created by this agent (userId === user.id)
    // 2. Properties explicitly assigned to this agent (agentPhone matches user phone or contact)
    const phone = user.phone || user.contact;
    const agentWhereConditions: Array<Record<string, unknown>> = [
      { userId: user.id }
    ];

    if (phone) {
      agentWhereConditions.push({ agentPhone: phone });
    }
    if (user.contact && user.contact !== phone) {
      agentWhereConditions.push({ agentPhone: user.contact });
    }

    const managedProperties = await prisma.property.findMany({
      where: {
        OR: agentWhereConditions
      },
      include: {
        barterTerms: true,
        partnershipTerms: true,
        agency: {
          select: { id: true, name: true, isVerified: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // Parse JSON fields on properties & strictly separate managed listings from demand requests
    const allFormatted = managedProperties.map((p) => {
      let images: string[] = [];
      try { images = p.images ? JSON.parse(p.images) : []; } catch { images = []; }
      let tags: string[] = [];
      try { tags = p.tags ? JSON.parse(p.tags) : []; } catch { tags = []; }
      return {
        ...p,
        images,
        tags
      };
    });

    const isDemandPost = (p: (typeof allFormatted)[number]) =>
      p.postKind === "buyer_request" ||
      p.agentRole === "متقاضی" ||
      p.agencyName === "درخواست متقاضی" ||
      p.tags.includes("درخواست متقاضی");

    const formattedProperties = allFormatted.filter((p) => !isDemandPost(p));
    const agentRequests = allFormatted.filter((p) => isDemandPost(p));

    // Privacy Protection: Do not leak unrelated buyers' private phone numbers.
    const buyerLeads: Array<Record<string, unknown>> = [];

    // Authentic Neshasst sessions: strictly where the agent owns or is explicitly assigned to the property.
    // NEVER match by free-text hostAgentName (prevents name-collision IDOR).
    const neshasstOrConditions: Array<Record<string, unknown>> = [
      { property: { userId: user.id } }
    ];
    if (phone) {
      neshasstOrConditions.push({ property: { agentPhone: phone } });
    }
    if (user.contact && user.contact !== phone) {
      neshasstOrConditions.push({ property: { agentPhone: user.contact } });
    }

    const neshasstSessions = await prisma.neshasstSession.findMany({
      where: {
        OR: neshasstOrConditions
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            district: true,
            images: true,
            type: true
          }
        }
      },
      orderBy: { scheduledDate: "asc" }
    });

    // Fetch pending invitations sent to this agent's phone (Strict security: Never expose token/hash)
    const pendingInvitations = phone
      ? await prisma.agencyInvitation.findMany({
          where: {
            inviteePhone: phone,
            status: "pending",
            expiresAt: { gt: new Date() }
          },
          select: {
            id: true,
            agencyId: true,
            inviteePhone: true,
            status: true,
            expiresAt: true,
            createdAt: true,
            agency: {
              select: {
                id: true,
                name: true,
                managerName: true,
                phone: true,
                address: true,
                isVerified: true
              }
            }
          },
          orderBy: { createdAt: "desc" }
        })
      : [];

    // Calculate real database KPIs
    const stats = {
      totalManagedListings: formattedProperties.length,
      saleCount: formattedProperties.filter((p) => p.type === "sale").length,
      rentCount: formattedProperties.filter((p) => p.type === "rent").length,
      barterCount: formattedProperties.filter((p) => p.isBarter || p.type === "barter").length,
      partnershipCount: formattedProperties.filter((p) => p.isPartnership || p.type === "partnership").length,
      activeSessionsCount: neshasstSessions.length,
      pendingInvitationsCount: pendingInvitations.length
    };

    return NextResponse.json({
      success: true,
      agencyApprovalState: getAgentAgencyApprovalState(user),
      isRestrictedAsGuest: isAgentRestrictedAsGuest(user),
      user: {
        id: user.id,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        contact: user.contact,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
        agencyId: user.agencyId
      },
      agentProfile,
      agency,
      requestedAgency,
      stats,
      managedProperties: formattedProperties,
      agentRequests,
      buyerLeads,
      neshasstSessions,
      pendingInvitations
    });
  } catch (error: unknown) {
    console.error("GET /api/profile/agent error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری اطلاعات میز کار مشاور املاک" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agent" && user.role !== "admin") {
      return NextResponse.json(
        { error: "تنها مشاوران املاک مجاز به ویرایش مشخصات صنفی مشاور هستند." },
        { status: 403 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json(
        { error: AGENT_GUEST_RESTRICTION_MESSAGE },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      licenseCode,
      nationalCode,
      specialtyDistrict,
      specialtyDistricts,
      dealTypesSpecialty,
      bio,
      officePhone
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

    // Security check: agencyId, agencyName, isVerifiedByAgency, rating, and dealsCount are never client-updatable!
    // They are controlled exclusively through official agency invitation workflows and system records.
    const activeAgency = user.agencyId
      ? await prisma.agency.findUnique({ where: { id: user.agencyId }, select: { name: true } })
      : null;

    let validatedOfficePhone: string | null | undefined = undefined;
    if (officePhone !== undefined) {
      const rawOfficePhone = officePhone ? String(officePhone).trim() : "";
      if (!rawOfficePhone) {
        validatedOfficePhone = null;
      } else {
        const landCheck = validateIranLandlinePhones(rawOfficePhone, false);
        if (!landCheck.valid) {
          return NextResponse.json(
            { error: landCheck.error || "شماره تلفن ثابت دفتر معتبر نیست." },
            { status: 400 }
          );
        }
        validatedOfficePhone = landCheck.normalized || null;
      }
    }

    const updated = await prisma.agentProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        licenseCode: licenseCode ? String(licenseCode).trim() : null,
        nationalCode: nationalCode ? String(nationalCode).trim() : null,
        agencyName: activeAgency?.name || null,
        agencyId: user.agencyId || null,
        specialtyDistrict: specialtyDistrict ? String(specialtyDistrict).trim() : null,
        specialtyDistricts: Array.isArray(specialtyDistricts)
          ? JSON.stringify(specialtyDistricts)
          : typeof specialtyDistricts === "string"
          ? specialtyDistricts
          : null,
        dealTypesSpecialty: Array.isArray(dealTypesSpecialty)
          ? JSON.stringify(dealTypesSpecialty)
          : typeof dealTypesSpecialty === "string"
          ? dealTypesSpecialty
          : null,
        bio: bio ? String(bio).trim() : null,
        officePhone: validatedOfficePhone ?? null,
        isVerifiedByAgency: Boolean(user.agencyId),
        rating: 5.0,
        dealsCount: 0
      },
      update: {
        licenseCode: licenseCode !== undefined ? (licenseCode ? String(licenseCode).trim() : null) : undefined,
        nationalCode: nationalCode !== undefined ? (nationalCode ? String(nationalCode).trim() : null) : undefined,
        agencyName: activeAgency?.name || undefined,
        agencyId: user.agencyId || undefined,
        specialtyDistrict: specialtyDistrict !== undefined ? (specialtyDistrict ? String(specialtyDistrict).trim() : null) : undefined,
        specialtyDistricts: specialtyDistricts !== undefined
          ? Array.isArray(specialtyDistricts)
            ? JSON.stringify(specialtyDistricts)
            : specialtyDistricts
          : undefined,
        dealTypesSpecialty: dealTypesSpecialty !== undefined
          ? Array.isArray(dealTypesSpecialty)
            ? JSON.stringify(dealTypesSpecialty)
            : dealTypesSpecialty
          : undefined,
        bio: bio !== undefined ? (bio ? String(bio).trim() : null) : undefined,
        officePhone: validatedOfficePhone
      }
    });

    return NextResponse.json({
      success: true,
      message: "مشخصات و مجوز کارشناسی با موفقیت ذخیره شد.",
      agentProfile: updated
    });
  } catch (error: unknown) {
    console.error("PUT /api/profile/agent error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اطلاعات مشاور املاک" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agent") {
      return NextResponse.json(
        { error: "این عملیات فقط برای حساب‌های کاربری مشاور املاک در دسترس است." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = typeof body?.action === "string" ? body.action : "";

    if (action === "switch_to_independent") {
      const existing = await prisma.agentProfile.findUnique({
        where: { userId: user.id }
      });

      if (!existing) {
        return NextResponse.json({ error: "پروفایل مشاور یافت نشد." }, { status: 404 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { agencyId: null }
        });

        return tx.agentProfile.update({
          where: { id: existing.id },
          data: {
            affiliationType: "independent",
            requestedAgencyId: null,
            agencyId: null,
            agencyName: null,
            isVerifiedByAgency: true
          }
        });
      });

      return NextResponse.json({
        success: true,
        message: "حساب کاربری شما با موفقیت به‌عنوان «مشاور شخصی مستقل» فعال شد. اکنون دسترسی کامل به امکانات سامانه دارید.",
        agencyApprovalState: "none",
        isRestrictedAsGuest: false,
        agentProfile: updated,
        requestedAgency: null
      });
    }

    if (action === "request_agency_join") {
      if (user.agencyId) {
        return NextResponse.json(
          { error: "شما هم‌اکنون عضو یک دپارتمان املاک هستید. ابتدا از دپارتمان فعلی خارج شوید." },
          { status: 400 }
        );
      }

      const targetAgencyId = typeof body?.agencyId === "string" ? body.agencyId.trim() : "";
      if (!targetAgencyId) {
        return NextResponse.json({ error: "لطفاً دپارتمان املاک مورد نظر را انتخاب نمایید." }, { status: 400 });
      }

      const targetAgency = await prisma.agency.findUnique({
        where: { id: targetAgencyId },
        select: { id: true, name: true, city: true, logo: true, isVerified: true }
      });

      if (!targetAgency) {
        return NextResponse.json({ error: "دپارتمان املاک انتخاب‌شده یافت نشد." }, { status: 404 });
      }

      const currentlyRestricted = isAgentRestrictedAsGuest(user);
      const updated = await prisma.$transaction(async (tx) => {
        const upserted = await tx.agentProfile.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            affiliationType: "independent",
            requestedAgencyId: targetAgency.id,
            agencyName: targetAgency.name,
            isVerifiedByAgency: true,
            rating: 5.0,
            dealsCount: 0
          },
          update: {
            requestedAgencyId: targetAgency.id,
            agencyName: targetAgency.name,
            // Preserve active independent status if already independent; stay restricted if signup-pending
            ...(currentlyRestricted
              ? { affiliationType: "agency", isVerifiedByAgency: false }
              : { affiliationType: "independent", isVerifiedByAgency: true })
          }
        });

        const agencyManagers = await tx.user.findMany({
          where: { agencyId: targetAgency.id, role: "agency" },
          select: { id: true }
        });

        if (agencyManagers.length > 0) {
          const notifTitle = "درخواست پیوستن مشاور شخصی";
          const notifMessage = currentlyRestricted
            ? `«${user.fullName}» درخواست عضویت در «${targetAgency.name}» را ارسال کرده است. تا زمان تأیید شما، دسترسی ایشان محدود به کاربر مهمان است.`
            : `مشاور شخصی «${user.fullName}» درخواست پیوستن به «${targetAgency.name}» را ارسال کرده است. با تأیید شما ایشان به کادر مشاوران دپارتمان اضافه می‌شوند.`;
          await tx.notification.createMany({
            data: agencyManagers.map((mgr) => ({
              userId: mgr.id,
              type: "agency_agent_request",
              title: notifTitle,
              message: notifMessage
            }))
          });
        }

        return upserted;
      });

      return NextResponse.json({
        success: true,
        message: currentlyRestricted
          ? `درخواست عضویت برای «${targetAgency.name}» ارسال شد. تا زمان تأیید مدیریت، حساب شما در حالت کاربر مهمان باقی می‌ماند.`
          : `درخواست عضویت برای «${targetAgency.name}» ارسال شد. تا زمان تأیید مدیریت، دسترسی مشاور شخصی مستقل شما فعال است.`,
        agentProfile: updated,
        requestedAgency: targetAgency
      });
    }

    if (action === "cancel_agency_request") {
      const existing = await prisma.agentProfile.findUnique({
        where: { userId: user.id }
      });

      if (!existing) {
        return NextResponse.json({ error: "پروفایل مشاور یافت نشد." }, { status: 404 });
      }

      const wasSignupRestricted = existing.affiliationType === "agency" && !existing.isVerifiedByAgency;
      const updated = await prisma.agentProfile.update({
        where: { id: existing.id },
        data: {
          requestedAgencyId: null,
          agencyName: null,
          affiliationType: "independent",
          agencyId: null,
          isVerifiedByAgency: true
        }
      });

      return NextResponse.json({
        success: true,
        message: wasSignupRestricted
          ? "درخواست لغو شد و حساب شما به‌عنوان مشاور شخصی مستقل فعال گردید."
          : "درخواست عضویت در دپارتمان با موفقیت لغو شد.",
        agencyApprovalState: "none",
        isRestrictedAsGuest: false,
        agentProfile: updated,
        requestedAgency: null
      });
    }

    return NextResponse.json({ error: "عملیات درخواستی نامعتبر است." }, { status: 400 });
  } catch (error: unknown) {
    console.error("PATCH /api/profile/agent error:", error);
    return NextResponse.json({ error: "خطا در تبدیل حساب به مشاور شخصی مستقل" }, { status: 500 });
  }
}
