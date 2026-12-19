import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";

export async function GET() {
  try {
    const auth = await requireAdminPermission("moderation:role_requests");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const requests = await prisma.roleUpgradeRequest.findMany({
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            contact: true,
            phone: true,
            role: true,
            isVerified: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({ success: true, requests });
  } catch (error: unknown) {
    console.error("GET /api/admin/role-requests error:", error);
    return NextResponse.json({ error: "خطا در دریافت درخواست‌های ارتقای رسته" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:role_requests");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || "دسترسی غیرمجاز" }, { status: auth.status });
    }
    const admin = auth.user;

    const body = await request.json();
    const { id, action, adminComment } = body;

    if (!id || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "پارامترهای درخواست نامعتبر است." }, { status: 400 });
    }

    const existing = await prisma.roleUpgradeRequest.findUnique({
      where: { id },
      include: { user: { include: { agentProfile: true, agency: true } } }
    });

    if (!existing) {
      return NextResponse.json({ error: "درخواست موردنظر یافت نشد." }, { status: 404 });
    }

    if (existing.status !== "pending") {
      return NextResponse.json(
        { error: "این درخواست قبلاً بررسی شده و دیگر در وضعیت انتظار نیست." },
        { status: 409 }
      );
    }

    if (action === "reject") {
      const claim = await prisma.roleUpgradeRequest.updateMany({
        where: { id, status: "pending" },
        data: {
          status: "rejected",
          adminComment: typeof adminComment === "string" ? adminComment.trim() || null : null
        }
      });

      if (claim.count !== 1) {
        return NextResponse.json(
          { error: "این درخواست قبلاً توسط مدیر دیگری بررسی شده است." },
          { status: 409 }
        );
      }

      const updated = await prisma.roleUpgradeRequest.findUnique({ where: { id } });

      return NextResponse.json({
        success: true,
        message: "درخواست ارتقای رسته رد شد.",
        request: updated
      });
    }

    // Approve & promote user atomically
    const result = await prisma.$transaction(async (tx) => {
      const claim = await tx.roleUpgradeRequest.updateMany({
        where: { id, status: "pending" },
        data: {
          status: "approved",
          adminComment: typeof adminComment === "string" ? adminComment.trim() || null : null
        }
      });

      if (claim.count !== 1) {
        throw new Error("ALREADY_PROCESSED");
      }

      const updatedReq = await tx.roleUpgradeRequest.findUnique({ where: { id } });

      let linkedAgencyId = existing.user.agencyId || null;

      if (existing.requestedRole === "agency" && !linkedAgencyId) {
        const createdAgency = await tx.agency.create({
          data: {
            name: existing.agencyName?.trim() || `دپارتمان املاک ${existing.user.fullName}`,
            legalEntityName: existing.agencyName?.trim() || null,
            managerName: existing.user.fullName,
            ownerNationalCode: existing.nationalCode || null,
            licenseNumber: existing.licenseCode || null,
            phone: existing.user.phone || existing.user.contact,
            province: existing.user.province || "تهران",
            city: existing.user.city || "تهران",
            isVerified: true
          }
        });
        linkedAgencyId = createdAgency.id;
      }

      await tx.user.update({
        where: { id: existing.userId },
        data: {
          role: existing.requestedRole,
          ...(linkedAgencyId ? { agencyId: linkedAgencyId } : {})
        }
      });

      if (existing.requestedRole === "agent") {
        if (!existing.user.agentProfile) {
          await tx.agentProfile.create({
            data: {
              userId: existing.userId,
              nationalCode: existing.nationalCode || null,
              licenseCode: existing.licenseCode || null,
              agencyName: existing.agencyName || null,
              specialtyDistrict: "کل تهران",
              rating: 5.0,
              dealsCount: 0
            }
          });
        } else {
          await tx.agentProfile.update({
            where: { userId: existing.userId },
            data: {
              nationalCode: existing.nationalCode || existing.user.agentProfile.nationalCode,
              licenseCode: existing.licenseCode || existing.user.agentProfile.licenseCode,
              agencyName: existing.agencyName || existing.user.agentProfile.agencyName
            }
          });
        }
      } else if (existing.requestedRole === "developer") {
        const devCompany = existing.agencyName || existing.user.fullName;
        const devLic = existing.licenseCode || null;
        const devDelegate = (
          tx as unknown as {
            developerProfile?: {
              upsert: (args: Record<string, unknown>) => Promise<unknown>;
            };
          }
        ).developerProfile;

        if (devDelegate && typeof devDelegate.upsert === "function") {
          await devDelegate.upsert({
            where: { userId: existing.userId },
            create: {
              userId: existing.userId,
              companyName: devCompany,
              ceoName: existing.user.fullName,
              constructionLicense: devLic,
              isVerifiedDeveloper: true
            },
            update: {
              companyName: devCompany,
              constructionLicense: devLic || undefined,
              isVerifiedDeveloper: true
            }
          });
        } else {
          const nowIso = new Date().toISOString();
          const existingDev = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM DeveloperProfile WHERE userId = ${existing.userId} LIMIT 1
          `;
          if (existingDev.length > 0) {
            await tx.$executeRaw`
              UPDATE DeveloperProfile SET
                companyName = ${devCompany},
                constructionLicense = COALESCE(${devLic}, constructionLicense),
                isVerifiedDeveloper = 1,
                updatedAt = ${nowIso}
              WHERE userId = ${existing.userId}
            `;
          } else {
            await tx.$executeRaw`
              INSERT INTO DeveloperProfile (
                id, userId, companyName, ceoName, constructionLicense,
                completedUnitsCount, yearsExperience, isVerifiedDeveloper, createdAt, updatedAt
              ) VALUES (
                ${crypto.randomUUID()}, ${existing.userId}, ${devCompany}, ${existing.user.fullName}, ${devLic},
                0, 0, 1, ${nowIso}, ${nowIso}
              )
            `;
          }
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          actorName: admin.fullName,
          actorRole: admin.role,
          action: "USER_ROLE_UPDATE",
          targetType: "User",
          targetId: existing.userId,
          details: JSON.stringify({
            from: existing.currentRole,
            to: existing.requestedRole,
            requestId: existing.id,
            ...(linkedAgencyId ? { agencyId: linkedAgencyId } : {})
          })
        }
      });

      return updatedReq;
    });

    return NextResponse.json({
      success: true,
      message: "درخواست تأیید و نقش کاربری با موفقیت ارتقا یافت.",
      request: result
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "ALREADY_PROCESSED") {
      return NextResponse.json(
        { error: "این درخواست قبلاً بررسی شده است." },
        { status: 409 }
      );
    }
    console.error("PATCH /api/admin/role-requests error:", error);
    return NextResponse.json({ error: "خطا در بررسی درخواست ارتقای رسته" }, { status: 500 });
  }
}
