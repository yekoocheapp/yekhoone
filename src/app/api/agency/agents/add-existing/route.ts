import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidIranMobile, normalizeIranMobile } from "@/data/iranLocations";

/**
 * Security Hardened Endpoint:
 * Previously mutated any user's role & agencyId directly without consent (role hijacking + admin enumeration).
 * Now strictly issues a consent-based SHA-256-hashed AgencyInvitation token that the target agent
 * must explicitly accept via POST /api/agency/invitations/accept.
 */
export async function POST(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json(
        { error: "تنها صاحب یا مدیر دپارتمان املاک مجاز به دعوت مشاوران است." },
        { status: 403 }
      );
    }

    // Shared rate limit with official agency invitations: max 20 per hour per agency
    const rateCheck = checkRateLimit(`agency-invitations:${agencyOwner.agencyId}`, 20, 3600000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد دعوت‌نامه‌های ارسالی بیش از سقف مجاز است. لطفاً ساعتی دیگر تلاش فرمایید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "اطلاعات آژانس املاک یافت نشد." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const rawContact = typeof body?.contact === "string" ? body.contact.trim() : "";

    if (!rawContact || !isValidIranMobile(rawContact)) {
      return NextResponse.json(
        { error: "لطفاً شماره موبایل معتبر ایرانی مشاور (۱۱ رقم با شروع ۰۹) را وارد نمایید." },
        { status: 400 }
      );
    }

    const cleanPhone = normalizeIranMobile(rawContact);

    // Check only membership within THIS manager's own agency (never enumerate other users' roles/admins)
    const alreadyMember = await prisma.user.findFirst({
      where: {
        agencyId: agency.id,
        OR: [{ contact: cleanPhone }, { phone: cleanPhone }]
      },
      select: { id: true }
    });

    if (alreadyMember) {
      return NextResponse.json(
        { error: "این مشاور هم‌اکنون عضو فعال دپارتمان شماست." },
        { status: 409 }
      );
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    let invitationRecord;
    try {
      invitationRecord = await prisma.$transaction(async (tx) => {
        const activeInvitation = await tx.agencyInvitation.findFirst({
          where: {
            agencyId: agency.id,
            inviteePhone: cleanPhone,
            status: "pending",
            expiresAt: { gt: new Date() }
          }
        });

        if (activeInvitation) {
          throw new Error("DUPLICATE_INVITATION");
        }

        return await tx.agencyInvitation.create({
          data: {
            agencyId: agency.id,
            inviterId: agencyOwner.id,
            inviteePhone: cleanPhone,
            token: tokenHash,
            status: "pending",
            expiresAt
          },
          select: {
            id: true,
            agencyId: true,
            inviteePhone: true,
            status: true,
            expiresAt: true,
            createdAt: true
          }
        });
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "DUPLICATE_INVITATION") {
        return NextResponse.json(
          { error: "یک دعوت‌نامه معلق و معتبر قبلاً برای این شماره صادر شده است." },
          { status: 409 }
        );
      }
      throw err;
    }

    return NextResponse.json({
      success: true,
      requiresConsent: true,
      message: `برای حفظ امنیت، عضویت مشاور صرفاً با رضایت خود او انجام می‌شود. دعوت‌نامه رسمی دپارتمان «${agency.name}» صادر شد؛ کد امنیتی را در اختیار مشاور قرار دهید.`,
      invitation: {
        ...invitationRecord,
        token: rawToken
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/agents/add-existing error:", error);
    return NextResponse.json({ error: "خطا در صدور دعوت‌نامه مشاور برای دپارتمان" }, { status: 500 });
  }
}
