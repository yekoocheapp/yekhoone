import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isValidIranProvinceCity } from "@/data/iranLocations";

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای تغییر استان و شهر حساب کاربری، لطفاً ابتدا وارد شوید." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const province = typeof body?.province === "string" ? body.province.trim() : "";
    const city = typeof body?.city === "string" ? body.city.trim() : "";

    if (!province || !city || !isValidIranProvinceCity(province, city)) {
      return NextResponse.json(
        { error: "استان یا شهر انتخاب‌شده معتبر نیست." },
        { status: 400 }
      );
    }

    await prisma.$executeRaw`
      UPDATE User SET province = ${province}, city = ${city}, updatedAt = ${new Date().toISOString()}
      WHERE id = ${user.id}
    `;

    return NextResponse.json({
      success: true,
      province,
      city,
      message: `استان و شهر فعال شما با موفقیت به «${province}، ${city}» تغییر یافت.`
    });
  } catch (error) {
    console.error("PUT /api/profile/location error:", error);
    return NextResponse.json(
      { error: "خطا در تغییر استان و شهر حساب کاربری" },
      { status: 500 }
    );
  }
}
