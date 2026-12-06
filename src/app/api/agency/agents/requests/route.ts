import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner || agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "آژانس یافت نشد" }, { status: 404 });
    }

    const body = await request.json();
    const { agentUserId, action } = body;

    if (!agentUserId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
    }

    const agentProfile = await prisma.agentProfile.findUnique({
      where: { userId: String(agentUserId) },
      include: { user: true }
    });

    if (!agentProfile || agentProfile.requestedAgencyId !== agency.id) {
      return NextResponse.json({ error: "درخواست پیوستن برای این آژانس یافت نشد." }, { status: 404 });
    }

    if (action === "reject") {
      await prisma.agentProfile.update({
        where: { id: agentProfile.id },
        data: {
          requestedAgencyId: null,
          affiliationType: "independent",
          agencyName: null
        }
      });

      return NextResponse.json({
        success: true,
        message: `درخواست عضویت «${agentProfile.user.fullName}» رد شد.`
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: agentProfile.userId },
        data: {
          agencyId: agency.id,
          isVerified: true
        }
      });

      await tx.agentProfile.update({
        where: { id: agentProfile.id },
        data: {
          agencyId: agency.id,
          agencyName: agency.name,
          affiliationType: "agency",
          requestedAgencyId: null,
          isVerifiedByAgency: true
        }
      });
    });

    return NextResponse.json({
      success: true,
      message: `مشاور «${agentProfile.user.fullName}» تأیید و به تیم دپارتمان اضافه شد.`
    });
  } catch (error: unknown) {
    console.error("PATCH /api/agency/agents/requests error:", error);
    return NextResponse.json({ error: "خطا در بررسی درخواست عضویت مشاور" }, { status: 500 });
  }
}
