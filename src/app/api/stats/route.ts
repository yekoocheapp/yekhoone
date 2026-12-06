import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const [activeProperties, totalUsers, totalNeshasst] = await Promise.all([
      prisma.property.count({
        where: { moderationStatus: "approved" }
      }),
      prisma.user.count(),
      prisma.neshasstSession.count()
    ]);

    return NextResponse.json({
      success: true,
      stats: {
        activeProperties,
        totalUsers,
        totalNeshasst
      }
    });
  } catch (error) {
    console.error("GET /api/stats error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در دریافت آمار سامانه" },
      { status: 500 }
    );
  }
}
