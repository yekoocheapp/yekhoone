import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const agencies = await prisma.agency.findMany({
      select: {
        id: true,
        name: true,
        legalEntityName: true,
        logo: true,
        city: true,
        isVerified: true
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({ success: true, agencies });
  } catch (error: unknown) {
    console.error("GET /api/agencies/public error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست دپارتمان‌های املاک" }, { status: 500 });
  }
}
