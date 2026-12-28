import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModuleForCurrentUser } from "@/lib/modules/moduleGuard";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 10) {
    return `${digits.slice(0, 4)}***${digits.slice(-4)}`;
  }
  return "***";
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const modBlock = await requireModuleForCurrentUser("agencies", { write: false });
    if (modBlock) return modBlock;

    const clientIp = getClientIp(request);
    const rate = checkRateLimit(`invite-lookup:${clientIp}`, 30, 60_000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی صبر کنید." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const { token } = await params;
    const trimmedToken = typeof token === "string" ? token.trim() : "";
    if (!trimmedToken || trimmedToken.length < 16 || trimmedToken.length > 200) {
      return NextResponse.json(
        { error: "لینک دعوت‌نامه نامعتبر است." },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash("sha256").update(trimmedToken).digest("hex");
    const invitation = await prisma.agencyInvitation.findFirst({
      where: {
        OR: [{ token: tokenHash }, { token: trimmedToken }]
      },
      select: {
        id: true,
        status: true,
        inviteePhone: true,
        expiresAt: true,
        agency: {
          select: {
            id: true,
            name: true,
            logo: true,
            city: true,
            isVerified: true
          }
        }
      }
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "دعوت‌نامه‌ای با این لینک یافت نشد یا حذف شده است." },
        { status: 404 }
      );
    }

    const isExpired = new Date() > invitation.expiresAt || invitation.status === "expired";
    const effectiveStatus =
      invitation.status === "pending" && isExpired ? "expired" : invitation.status;

    const currentUser = await getCurrentUser();
    const userPhone = currentUser ? currentUser.phone || currentUser.contact : null;

    return NextResponse.json({
      success: true,
      invitation: {
        status: effectiveStatus,
        expiresAt: invitation.expiresAt,
        maskedPhone: maskPhone(invitation.inviteePhone),
        agency: invitation.agency,
        isAuthenticated: Boolean(currentUser),
        currentUserRole: currentUser?.role || null,
        matchesCurrentUserPhone: Boolean(userPhone && userPhone === invitation.inviteePhone),
        alreadyInThisAgency: Boolean(currentUser?.agencyId && currentUser.agencyId === invitation.agency.id),
        inAnotherAgency: Boolean(currentUser?.agencyId && currentUser.agencyId !== invitation.agency.id)
      }
    });
  } catch (error: unknown) {
    console.error("GET /api/agency/invitations/[token] error:", error);
    return NextResponse.json(
      { error: "خطا در بررسی لینک دعوت‌نامه" },
      { status: 500 }
    );
  }
}
