import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json(
        { error: "تنها صاحب یا مدیر دپارتمان املاک مجاز به افزودن مشاوران است." },
        { status: 403 }
      );
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "اطلاعات آژانس املاک یافت نشد." }, { status: 404 });
    }

    const body = await request.json();
    const { contact } = body;

    if (!contact || String(contact).trim().length < 5) {
      return NextResponse.json(
        { error: "لطفاً شماره موبایل یا ایمیل مشاور را وارد نمایید." },
        { status: 400 }
      );
    }

    const normalizedContact = String(contact).trim().toLowerCase();

    const targetUser = await prisma.user.findFirst({
      where: {
        OR: [{ contact: normalizedContact }, { phone: normalizedContact }]
      },
      include: { agentProfile: true }
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "مشاوری با این شماره تماس در سامانه یافت نشد. می‌توانید از گزینه «ثبت‌نام مشاور جدید» استفاده کنید." },
        { status: 404 }
      );
    }

    if (targetUser.role === "agency" || targetUser.role === "admin") {
      return NextResponse.json(
        { error: "این حساب کاربری متعلق به مدیر دپارتمان یا ادمین است و نمی‌تواند به عنوان مشاور اضافه شود." },
        { status: 400 }
      );
    }

    if (targetUser.agencyId === agency.id) {
      return NextResponse.json(
        { error: "این مشاور هم‌اکنون عضو دپارتمان شماست." },
        { status: 409 }
      );
    }

    if (targetUser.agencyId && targetUser.agencyId !== agency.id) {
      return NextResponse.json(
        { error: "این مشاور در حال حاضر عضو یک دپارتمان املاک دیگر است." },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetUser.id },
        data: {
          role: "agent",
          agencyId: agency.id
        }
      });

      await tx.agentProfile.upsert({
        where: { userId: targetUser.id },
        create: {
          userId: targetUser.id,
          agencyId: agency.id,
          agencyName: agency.name,
          affiliationType: "agency",
          isVerifiedByAgency: true,
          specialtyDistrict: "کل تهران",
          rating: 5.0,
          dealsCount: 0
        },
        update: {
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
      message: `مشاور «${targetUser.fullName}» با موفقیت به لیست مشاوران دپارتمان شما اضافه شد.`
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/agents/add-existing error:", error);
    return NextResponse.json({ error: "خطا در افزودن مشاور به دپارتمان" }, { status: 500 });
  }
}
