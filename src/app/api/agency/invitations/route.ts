import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSiteUrl } from "@/lib/env";
import { sendAgencyInvitationSms } from "@/lib/sms";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("agencies", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    // Only agency managers can view invitations issued by their agency
    if (user.role !== "agency" || !user.agencyId) {
      return NextResponse.json(
        { error: "تنها مدیریت دپارتمان مجاز به مشاهده دعوت‌نامه‌های صادره است." },
        { status: 403 }
      );
    }

    // Security invariant: NEVER select or expose raw token or token hash in list endpoint
    const invitations = await prisma.agencyInvitation.findMany({
      where: { agencyId: user.agencyId },
      select: {
        id: true,
        agencyId: true,
        inviteePhone: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        createdAt: true,
        acceptedBy: {
          select: {
            id: true,
            fullName: true,
            phone: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      count: invitations.length,
      invitations
    });
  } catch (error: unknown) {
    console.error("GET /api/agency/invitations error:", error);
    return NextResponse.json({ error: "خطا در واکشی لیست دعوت‌نامه‌ها" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("agencies", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    // Authorization: strictly agency managers managing an established agency
    if (user.role !== "agency" || !user.agencyId) {
      return NextResponse.json(
        { error: "تنها حساب‌های کاربری با نقش مدیریت دپارتمان مجاز به صدور دعوت‌نامه برای مشاوران هستند." },
        { status: 403 }
      );
    }

    // Rate limiting: max 20 invitations per hour per agency
    const rateCheck = checkRateLimit(`agency-invitations:${user.agencyId}`, 20, 3600000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد دعوت‌نامه‌های ارسالی بیش از سقف مجاز است. لطفاً ساعتی دیگر تلاش فرمایید." },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString(),
          },
        }
      );
    }

    const agency = await prisma.agency.findUnique({
      where: { id: user.agencyId }
    });

    if (!agency) {
      return NextResponse.json(
        { error: "مشخصات دپارتمان املاک متناظر در پایگاه‌داده یافت نشد." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const { inviteePhone } = body;

    const trimmedPhone = typeof inviteePhone === "string" ? inviteePhone.trim() : "";
    const cleanPhone = trimmedPhone.replace(/[\s-]/g, "");

    // Validate Iranian mobile number format: e.g. 09123456789
    const mobileRegex = /^09\d{9}$/;
    if (!mobileRegex.test(cleanPhone)) {
      return NextResponse.json(
        { error: "شماره موبایل مشاور نامعتبر است. فرمت صحیح: ۰۹۱۲۳۴۵۶۷۸۹" },
        { status: 400 }
      );
    }

    // Check if the agent is already an active member of this agency
    const existingAgentUser = await prisma.user.findFirst({
      where: {
        OR: [{ phone: cleanPhone }, { contact: cleanPhone }],
        agencyId: user.agencyId
      }
    });

    if (existingAgentUser) {
      return NextResponse.json(
        { error: "این مشاور در حال حاضر عضو فعال دپارتمان شما است." },
        { status: 409 }
      );
    }

    // Token Security:
    // Generate 32 bytes of cryptographic randomness (64-char hex string)
    const rawToken = crypto.randomBytes(32).toString("hex");
    // Compute SHA-256 hash to store at rest in database
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // Atomic transaction: Prevent race condition on concurrent duplicate invitation creation
    let invitationRecord;
    try {
      invitationRecord = await prisma.$transaction(async (tx) => {
        const activeInvitation = await tx.agencyInvitation.findFirst({
          where: {
            agencyId: user.agencyId!,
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
            agencyId: user.agencyId!,
            inviterId: user.id,
            inviteePhone: cleanPhone,
            token: tokenHash, // Store SHA-256 hash at rest, NEVER the raw token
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

    const reqOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return "https://yekhoone.ir";
      }
    })();
    const inviteUrl = `${getSiteUrl(reqOrigin)}/invite/${rawToken}`;
    const smsResult = await sendAgencyInvitationSms({
      phone: cleanPhone,
      agencyName: agency.name,
      inviteUrl
    });

    // Raw token is returned ONLY ONCE in creation response so the manager can copy and deliver it.
    // It is NEVER saved to DB, NEVER logged, and NEVER returned again in any list or detail endpoint.
    return NextResponse.json({
      success: true,
      message: smsResult.delivered
        ? smsResult.provider === "dev"
          ? `دعوت‌نامه رسمی دپارتمان «${agency.name}» صادر و پیامک دارای لینک مستقیم در حالت آزمایشی (dev) ثبت شد.`
          : `دعوت‌نامه رسمی دپارتمان «${agency.name}» صادر و پیامک دارای لینک مستقیم ارسال شد.`
        : `دعوت‌نامه رسمی دپارتمان «${agency.name}» صادر شد (ارسال خودکار پیامک انجام نشد؛ لینک مستقیم را کپی کنید).`,
      inviteUrl,
      smsDelivery: {
        delivered: smsResult.delivered,
        provider: smsResult.provider
      },
      invitation: {
        ...invitationRecord,
        token: rawToken, // One-time delivery token
        inviteUrl
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/invitations error:", error);
    return NextResponse.json({ error: "خطایی هنگام صدور دعوت‌نامه رخ داد." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("agencies", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    if (user.role !== "agency" || !user.agencyId) {
      return NextResponse.json(
        { error: "تنها مدیریت دپارتمان مجاز به لغو دعوت‌نامه است." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id");

    if (!id) {
      try {
        const body = await request.json();
        id = body?.id || body?.invitationId;
      } catch {}
    }

    if (!id) {
      return NextResponse.json({ error: "شناسه دعوت‌نامه الزامی است." }, { status: 400 });
    }

    const invitation = await prisma.agencyInvitation.findUnique({
      where: { id }
    });

    if (!invitation) {
      return NextResponse.json({ error: "دعوت‌نامه مورد نظر یافت نشد." }, { status: 404 });
    }

    // Cross-agency isolation: manager can only revoke their own agency's invitations
    if (invitation.agencyId !== user.agencyId) {
      return NextResponse.json(
        { error: "شما مجاز به لغو دعوت‌نامه‌های سایر دپارتمان‌ها نیستید." },
        { status: 403 }
      );
    }

    if (invitation.status !== "pending") {
      return NextResponse.json(
        { error: "تنها دعوت‌نامه‌های در انتظار پاسخ قابل لغو هستند." },
        { status: 400 }
      );
    }

    const updated = await prisma.agencyInvitation.update({
      where: { id },
      data: {
        status: "revoked"
      },
      select: {
        id: true,
        agencyId: true,
        inviteePhone: true,
        status: true,
        expiresAt: true,
        updatedAt: true
      }
    });

    return NextResponse.json({
      success: true,
      message: "دعوت‌نامه با موفقیت لغو شد.",
      invitation: updated
    });
  } catch (error: unknown) {
    console.error("DELETE /api/agency/invitations error:", error);
    return NextResponse.json({ error: "خطا در لغو دعوت‌نامه" }, { status: 500 });
  }
}
