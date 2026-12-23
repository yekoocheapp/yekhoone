import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";
import { getPermissionsForAdminRole, resolveAdminRole } from "@/lib/cms/permissions";
import {
  getAgentAgencyApprovalState,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";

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

    const adminRole = resolveAdminRole(
      user.role,
      (user as { adminRole?: string | null }).adminRole
    );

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
        adminRole,
        adminPermissions: getPermissionsForAdminRole(adminRole),
        totpEnabled: Boolean((user as { totpEnabled?: boolean }).totpEnabled),
        province,
        city,
        isVerified: user.isVerified,
        hasPassword: Boolean((user as { hasPassword?: boolean }).hasPassword),
        agencyApprovalState: getAgentAgencyApprovalState(user),
        isRestrictedAsGuest: isAgentRestrictedAsGuest(user),
        createdAt: user.createdAt,
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        developerProfile: user.developerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency
      }
    });
  } catch {
    return NextResponse.json({ authenticated: false, error: "خطا در احراز هویت" }, { status: 500 });
  }
}
