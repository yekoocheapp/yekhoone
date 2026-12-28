import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import { isAgentRestrictedAsGuest } from "@/lib/agentStatus";
import { toLatinDigits } from "@/lib/authValidation";

function maskPhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 10) {
    return `${digits.slice(0, 4)}***${digits.slice(-4)}`;
  }
  if (digits.length >= 6) {
    return `${digits.slice(0, 3)}***${digits.slice(-2)}`;
  }
  return "***";
}

export async function GET(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("agencies", {
      userRole: agencyOwner.role,
      write: false,
    });
    if (modBlock) return modBlock;

    if (agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json(
        { error: "تنها مدیریت دپارتمان املاک مجاز به جستجوی مشاوران است." },
        { status: 403 }
      );
    }

    // Rate limit live autocomplete searches: 60 per minute per agency manager
    const rate = checkRateLimit(`agency-agent-search:${agencyOwner.agencyId}`, 60, 60_000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های جستجو بیش از حد مجاز است. لطفاً کمی صبر کنید." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawQ = (searchParams.get("q") || "").trim();
    const normalizedQ = toLatinDigits(rawQ).replace(/\s+/g, " ");

    if (normalizedQ.length < 2) {
      return NextResponse.json({ success: true, agents: [] });
    }

    const digitsOnly = normalizedQ.replace(/\D/g, "");
    const orConditions: Array<Record<string, unknown>> = [
      { fullName: { contains: rawQ, mode: "insensitive" } },
      { firstName: { contains: rawQ, mode: "insensitive" } },
      { lastName: { contains: rawQ, mode: "insensitive" } }
    ];
    if (digitsOnly.length >= 3) {
      const mobileSearch = digitsOnly.startsWith("9") && digitsOnly.length >= 9
        ? `0${digitsOnly}`
        : digitsOnly;
      orConditions.push(
        { phone: { contains: mobileSearch, mode: "insensitive" } },
        { contact: { contains: mobileSearch, mode: "insensitive" } }
      );
    }

    const [candidates, pendingInvites] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: "agent",
          OR: orConditions
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          fullName: true,
          phone: true,
          contact: true,
          city: true,
          isVerified: true,
          agencyId: true,
          agentProfile: {
            select: {
              affiliationType: true,
              requestedAgencyId: true,
              agencyId: true,
              agencyName: true,
              specialtyDistrict: true,
              isVerifiedByAgency: true
            }
          }
        },
        orderBy: { createdAt: "desc" },
        take: 15
      }),
      prisma.agencyInvitation.findMany({
        where: {
          agencyId: agencyOwner.agencyId,
          status: "pending",
          expiresAt: { gt: new Date() }
        },
        select: { inviteePhone: true }
      })
    ]);

    const pendingPhones = new Set(pendingInvites.map((inv) => inv.inviteePhone));

    const results = candidates
      // Only return truly active agents (exclude signup-pending/rejected guest-restricted accounts)
      .filter((u) => !isAgentRestrictedAsGuest({ role: "agent", agencyId: u.agencyId, agentProfile: u.agentProfile }))
      .slice(0, 8)
      .map((u) => {
        const rawPhone = u.phone || u.contact;
        const isSameAgency = Boolean(u.agencyId && u.agencyId === agencyOwner.agencyId);
        const hasOtherAgency = Boolean(u.agencyId && u.agencyId !== agencyOwner.agencyId);
        return {
          id: u.id,
          fullName: u.fullName || `${u.firstName} ${u.lastName}`.trim(),
          city: u.city || "",
          specialtyDistrict: u.agentProfile?.specialtyDistrict || "",
          agencyName: u.agentProfile?.agencyName || null,
          maskedPhone: maskPhone(rawPhone),
          isVerified: Boolean(u.isVerified),
          isSameAgency,
          hasOtherAgency,
          hasPendingInvite: pendingPhones.has(rawPhone)
        };
      });

    return NextResponse.json({
      success: true,
      agents: results
    });
  } catch (error: unknown) {
    console.error("GET /api/agency/agents/search error:", error);
    return NextResponse.json(
      { error: "خطا در جستجوی مشاوران فعال سامانه" },
      { status: 500 }
    );
  }
}
