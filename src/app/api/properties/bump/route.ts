import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const body = await request.json();
    const { propertyId } = body;

    const parsedId = Number(propertyId);
    if (!propertyId || isNaN(parsedId) || parsedId <= 0) {
      return NextResponse.json({ error: "شناسه ملک الزامی و معتبر است." }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: parsedId }
    });

    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    // Authorization check: User must be the owner, an assigned agent, the agency manager, or an admin
    const isOwner = Boolean(property.userId && property.userId === user.id);
    const isAssignedAgent = Boolean(
      user.role === "agent" &&
      (property.userId === user.id ||
       (user.phone && property.agentPhone === user.phone) ||
       (user.contact && property.agentPhone === user.contact))
    );
    const isAgencyManager = Boolean(
      user.role === "agency" && user.agencyId && property.agencyId === user.agencyId
    );
    const isAdmin = user.role === "admin";

    if (!isOwner && !isAssignedAgent && !isAgencyManager && !isAdmin) {
      return NextResponse.json(
        { error: "شما تنها مجاز به نردبان کردن فایل‌های ملکی اختصاصی خود یا دپارتمان تابعه هستید." },
        { status: 403 }
      );
    }

    const updated = await prisma.property.update({
      where: { id: parsedId },
      data: {
        lastAlgorithmicBump: "لحظاتی پیش",
        nextAlgorithmicBump: "۶ ساعت دیگر"
      }
    });

    return NextResponse.json({
      success: true,
      message: `ملک «${updated.title}» با موفقیت نردبان شد و در صدر نتایج قرار گرفت.`,
      property: updated
    });
  } catch (error: unknown) {
    console.error("Bump error:", error);
    return NextResponse.json({ error: "خطا در نردبان ملک" }, { status: 500 });
  }
}
