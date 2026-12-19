import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agency" && user.role !== "admin") {
      return NextResponse.json(
        { error: "این پنل تنها برای مدیران دپارتمان املاک قابل دسترس است." },
        { status: 403 }
      );
    }

    // Lookup agency only through authenticated ownership or explicit agency membership
    let agency = null;
    if (user.agencyId) {
      agency = await prisma.agency.findUnique({
        where: { id: user.agencyId },
        include: {
          agents: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  contact: true,
                  phone: true,
                  email: true
                }
              }
            }
          }
        }
      });
    }

    if (!agency) {
      agency = await prisma.agency.findFirst({
        where: {
          users: { some: { id: user.id } }
        },
        include: {
          agents: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  contact: true,
                  phone: true,
                  email: true
                }
              }
            }
          }
        }
      });
    }

    // Do NOT auto-create fake agencies or fabricate mock agent rosters.
    // If no agency is linked, return null so frontend renders genuine onboarding setup.
    if (!agency) {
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
        agency: null,
        agencyProperties: [],
        agentsList: [],
        neshasstSessions: [],
        metrics: {
          totalAgents: 0,
          totalListings: 0,
          saleCount: 0,
          rentCount: 0,
          barterCount: 0,
          partnershipCount: 0,
          totalSessions: 0,
          activeSessions: 0,
          concludedSessions: 0,
          pendingInvitationsCount: 0,
          acceptedInvitationsCount: 0
        }
      });
    }

    // Authentic master properties belonging to this agency
    const agencyProperties = await prisma.property.findMany({
      where: {
        agencyId: agency.id
      },
      include: {
        barterTerms: true,
        partnershipTerms: true
      },
      orderBy: { createdAt: "desc" }
    });

    // Real registered agents belonging to this agency (with computed active listings count)
    const agentsList = agency.agents
      ? agency.agents.map((a) => {
          const agentContact = a.user.contact;
          const agentPhone = a.user.phone;
          const agentUserId = a.user.id;

          const activeListingsCount = agencyProperties.filter((p) => {
            if (p.userId && p.userId === agentUserId) return true;
            if (agentPhone && p.agentPhone === agentPhone) return true;
            if (agentContact && p.agentPhone === agentContact) return true;
            return false;
          }).length;

          return {
            id: a.id,
            userId: a.user.id,
            name: a.user.fullName,
            phone: a.user.contact,
            email: a.user.email,
            role: a.dealTypesSpecialty ? "کارشناس ارشد معاملات" : "مشاور املاک",
            specialtyDistrict: a.specialtyDistrict || "سعادت‌آباد",
            rating: a.rating,
            dealsCount: a.dealsCount || 0,
            activeListingsCount,
            isVerifiedByAgency: a.isVerifiedByAgency
          };
        })
      : [];

    // Authentic Neshasst sessions under this agency, with sensitive contact masking
    const rawSessions = await prisma.neshasstSession.findMany({
      where: {
        property: { agencyId: agency.id }
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            district: true,
            address: true,
            agencyId: true
          }
        }
      },
      orderBy: { scheduledDate: "asc" }
    });

    const neshasstSessions = rawSessions.map((s) => ({
      id: s.id,
      title: s.title,
      propertyAddress: s.propertyAddress,
      status: s.status,
      scheduledDate: s.scheduledDate,
      scheduledTime: s.scheduledTime,
      hostAgentName: s.hostAgentName,
      hostAgencyName: s.hostAgencyName,
      buyerName: s.buyerName,
      sellerName: s.sellerName,
      contractDraft: s.contractDraft,
      property: s.property,
      createdAt: s.createdAt
    }));

    // Database-backed invitation metrics
    const pendingInvitationsCount = await prisma.agencyInvitation.count({
      where: { agencyId: agency.id, status: "pending" }
    });

    const acceptedInvitationsCount = await prisma.agencyInvitation.count({
      where: { agencyId: agency.id, status: "accepted" }
    });

    const pendingJoinRequests = await prisma.agentProfile.findMany({
      where: { requestedAgencyId: agency.id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            contact: true,
            phone: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // Real database KPIs
    const metrics = {
      totalAgents: agentsList.length,
      totalListings: agencyProperties.length,
      saleCount: agencyProperties.filter((p) => p.type === "sale").length,
      rentCount: agencyProperties.filter((p) => p.type === "rent").length,
      barterCount: agencyProperties.filter((p) => p.isBarter || p.type === "barter").length,
      partnershipCount: agencyProperties.filter((p) => p.isPartnership || p.type === "partnership").length,
      totalSessions: neshasstSessions.length,
      activeSessions: neshasstSessions.filter((s) => s.status === "live" || s.status === "scheduled").length,
      concludedSessions: neshasstSessions.filter((s) => s.status === "concluded").length,
      pendingInvitationsCount,
      acceptedInvitationsCount
    };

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
      agency,
      agencyProperties,
      agentsList,
      pendingJoinRequests,
      neshasstSessions,
      metrics
    });
  } catch (error: unknown) {
    console.error("GET /api/profile/agency error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری اطلاعات دپارتمان املاک" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agency" && user.role !== "admin") {
      return NextResponse.json(
        { error: "تنها کاربران با نقش مدیریت دپارتمان یا مدیر ارشد مجاز به ویرایش مشخصات دپارتمان هستند." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      name,
      licenseNumber,
      managerName,
      supervisorName,
      phone,
      officePhone,
      address,
      description,
      districtsCovered
    } = body;

    const trimmedName = typeof name === "string" ? name.trim() : "";
    if (name !== undefined && trimmedName.length < 2) {
      return NextResponse.json({ error: "نام رسمی دپارتمان املاک باید حداقل ۲ کاراکتر باشد." }, { status: 400 });
    }

    let agency = null;
    if (user.agencyId) {
      agency = await prisma.agency.findUnique({
        where: { id: user.agencyId }
      });
    }

    if (!agency) {
      // Create new agency - strictly with isVerified: false until verified by administrator
      agency = await prisma.agency.create({
        data: {
          name: trimmedName || "دپارتمان املاک",
          managerName: managerName ? String(managerName).trim() : user.fullName,
          phone: phone ? String(phone).trim() : user.contact,
          officePhone: officePhone ? String(officePhone).trim() : null,
          licenseNumber: licenseNumber ? String(licenseNumber).trim() : null,
          supervisorName: supervisorName ? String(supervisorName).trim() : null,
          address: address ? String(address).trim() : null,
          description: description ? String(description).trim() : null,
          districtsCovered: Array.isArray(districtsCovered)
            ? JSON.stringify(districtsCovered)
            : typeof districtsCovered === "string"
            ? districtsCovered
            : null,
          isVerified: false
        }
      });

      // Connect authenticated user to the agency as manager
      await prisma.user.update({
        where: { id: user.id },
        data: { agencyId: agency.id }
      });
    } else {
      // Strictly prevent client from modifying isVerified, id, role, or foreign keys
      agency = await prisma.agency.update({
        where: { id: agency.id },
        data: {
          name: name !== undefined ? String(name).trim() : undefined,
          licenseNumber: licenseNumber !== undefined ? (licenseNumber ? String(licenseNumber).trim() : null) : undefined,
          managerName: managerName !== undefined && String(managerName).trim() !== "" ? String(managerName).trim() : undefined,
          supervisorName: supervisorName !== undefined ? (supervisorName ? String(supervisorName).trim() : null) : undefined,
          phone: phone !== undefined ? String(phone).trim() : undefined,
          officePhone: officePhone !== undefined ? (officePhone ? String(officePhone).trim() : null) : undefined,
          address: address !== undefined ? (address ? String(address).trim() : null) : undefined,
          description: description !== undefined ? (description ? String(description).trim() : null) : undefined,
          districtsCovered: districtsCovered !== undefined
            ? Array.isArray(districtsCovered)
              ? JSON.stringify(districtsCovered)
              : districtsCovered
            : undefined
        }
      });
    }

    return NextResponse.json({
      success: true,
      message: "مشخصات حقوقی و اداری دپارتمان با موفقیت به‌روزرسانی شد.",
      agency
    });
  } catch (error: unknown) {
    console.error("PUT /api/profile/agency error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اطلاعات دپارتمان" }, { status: 500 });
  }
}
