import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    let province = (user as unknown as { province?: string }).province;
    let city = (user as unknown as { city?: string }).city;
    if (!province || !city) {
      try {
        const rows = await prisma.$queryRaw<Array<{ province: string | null; city: string | null }>>`
          SELECT province, city FROM User WHERE id = ${user.id} LIMIT 1
        `;
        province = rows[0]?.province || DEFAULT_PROVINCE;
        city = rows[0]?.city || DEFAULT_CITY;
      } catch {
        province = DEFAULT_PROVINCE;
        city = DEFAULT_CITY;
      }
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        contact: user.contact,
        email: user.email,
        phone: user.phone,
        role: user.role,
        province,
        city,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency
      }
    });
  } catch (error) {
    return NextResponse.json({ authenticated: false, error: "خطا در احراز هویت" }, { status: 500 });
  }
}
