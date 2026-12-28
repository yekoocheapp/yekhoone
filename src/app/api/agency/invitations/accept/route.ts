import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("agencies", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    // Only accounts with role 'agent' may join an agency as a licensed agent
    if (user.role !== "agent") {
      return NextResponse.json(
        { error: "تنها حساب‌های کاربری با نقش مشاور املاک مجاز به پذیرش دعوت‌نامه دپارتمان هستند." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { token } = body;

    const trimmedToken = typeof token === "string" ? token.trim() : "";
    if (!trimmedToken) {
      return NextResponse.json({ error: "کد توکن دعوت‌نامه الزامی است." }, { status: 400 });
    }

    // Token Security:
    // Hash the submitted token with SHA-256 to compare against the stored hash in DB.
    // Also support fallback raw match for backward-compatibility with any pre-migration invitations.
    const tokenHash = crypto.createHash("sha256").update(trimmedToken).digest("hex");

    const invitation = await prisma.agencyInvitation.findFirst({
      where: {
        OR: [
          { token: tokenHash },
          { token: trimmedToken }
        ]
      },
      include: {
        agency: true
      }
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "دعوت‌نامه‌ای با این کد اختصاصی یافت نشد." },
        { status: 404 }
      );
    }

    // Check status
    if (invitation.status === "accepted") {
      return NextResponse.json(
        { error: "این دعوت‌نامه قبلاً پذیرفته شده و مورد استفاده قرار گرفته است." },
        { status: 409 }
      );
    }

    if (invitation.status === "revoked") {
      return NextResponse.json(
        { error: "این دعوت‌نامه توسط مدیریت دپارتمان لغو شده است." },
        { status: 403 }
      );
    }

    if (new Date() > invitation.expiresAt || invitation.status === "expired") {
      return NextResponse.json(
        { error: "مهلت زمانی استفاده از این دعوت‌نامه (۷ روز) منقضی شده است." },
        { status: 410 }
      );
    }

    // Validate intended recipient (must match authenticated agent's phone or contact)
    const userPhone = user.phone || user.contact;
    if (!userPhone || invitation.inviteePhone !== userPhone) {
      return NextResponse.json(
        { error: "این دعوت‌نامه برای شماره تماس دیگری صادر شده است و با حساب کاربری فعلی شما مطابقت ندارد." },
        { status: 403 }
      );
    }

    // Check if the agent is already assigned to a different agency
    if (user.agencyId && user.agencyId !== invitation.agencyId) {
      return NextResponse.json(
        { error: "شما در حال حاضر عضو دپارتمان دیگری هستید. لطفاً ابتدا از دپارتمان فعلی خارج شوید." },
        { status: 409 }
      );
    }

    // Concurrency & Invariant Protection:
    // Use an atomic transaction with a conditional update (CAS) on `status: "pending"`
    // to guarantee simultaneous acceptance requests can NEVER accept a token twice.
    let result;
    try {
      result = await prisma.$transaction(async (tx) => {
        // 1. Atomic Compare-And-Swap: Only succeeds if status is still 'pending'
        const updatedCount = await tx.agencyInvitation.updateMany({
          where: {
            id: invitation.id,
            status: "pending"
          },
          data: {
            status: "accepted",
            acceptedAt: new Date(),
            acceptedById: user.id
          }
        });

        if (updatedCount.count === 0) {
          throw new Error("ALREADY_CONSUMED");
        }

        // 2. Associate user with agency
        const updatedUser = await tx.user.update({
          where: { id: user.id },
          data: {
            agencyId: invitation.agencyId
          }
        });

        // 3. Upsert agent profile
        const updatedProfile = await tx.agentProfile.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            agencyId: invitation.agencyId,
            agencyName: invitation.agency.name,
            isVerifiedByAgency: true,
            rating: 5.0,
            dealsCount: 0
          },
          update: {
            agencyId: invitation.agencyId,
            agencyName: invitation.agency.name,
            isVerifiedByAgency: true
          }
        });

        return {
          user: updatedUser,
          agentProfile: updatedProfile,
          agency: invitation.agency
        };
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "ALREADY_CONSUMED") {
        return NextResponse.json(
          { error: "این دعوت‌نامه قبلاً پذیرفته شده و مورد استفاده قرار گرفته است." },
          { status: 409 }
        );
      }
      throw err;
    }

    return NextResponse.json({
      success: true,
      message: `تبریک! شما با موفقیت به عنوان مشاور رسمی به دپارتمان «${result.agency.name}» پیوستید.`,
      agency: result.agency,
      agentProfile: result.agentProfile
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/invitations/accept error:", error);
    return NextResponse.json({ error: "خطایی هنگام پذیرش دعوت‌نامه رخ داد." }, { status: 500 });
  }
}
