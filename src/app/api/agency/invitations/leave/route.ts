import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role !== "agent") {
      return NextResponse.json(
        { error: "تنها مشاوران املاک مجاز به لغو وابستگی سازمانی به دپارتمان هستند." },
        { status: 403 }
      );
    }

    if (!user.agencyId) {
      return NextResponse.json(
        { error: "حساب کاربری شما در حال حاضر به هیچ دپارتمانی متصل نیست." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { agencyId: null }
      });

      await tx.agentProfile.updateMany({
        where: { userId: user.id },
        data: {
          agencyId: null,
          agencyName: null,
          isVerifiedByAgency: false
        }
      });
    });

    return NextResponse.json({
      success: true,
      message: "عضویت شما در دپارتمان با موفقیت لغو شد و اکنون به عنوان مشاور مستقل در سامانه فعالیت می‌کنید."
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/invitations/leave error:", error);
    return NextResponse.json({ error: "خطایی هنگام لغو عضویت در دپارتمان رخ داد." }, { status: 500 });
  }
}
