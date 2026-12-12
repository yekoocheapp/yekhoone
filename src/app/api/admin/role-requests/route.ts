import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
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
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
    }

    const body = await request.json();
    const { id, action, adminComment } = body;

    if (!id || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "پارامترهای درخواست نامعتبر است." }, { status: 400 });
    }

    const existing = await prisma.roleUpgradeRequest.findUnique({
      where: { id },
      include: { user: { include: { agentProfile: true } } }
    });

    if (!existing) {
      return NextResponse.json({ error: "درخواست موردنظر یافت نشد." }, { status: 404 });
    }

    if (action === "reject") {
      const updated = await prisma.roleUpgradeRequest.update({
        where: { id },
        data: {
          status: "rejected",
          adminComment: typeof adminComment === "string" ? adminComment.trim() || null : null
        }
      });

      return NextResponse.json({
        success: true,
        message: "درخواست ارتقای رسته رد شد.",
        request: updated
      });
    }

    // Approve & promote user
    const result = await prisma.$transaction(async (tx) => {
      const updatedReq = await tx.roleUpgradeRequest.update({
        where: { id },
        data: {
          status: "approved",
          adminComment: typeof adminComment === "string" ? adminComment.trim() || null : null
        }
      });

      await tx.user.update({
        where: { id: existing.userId },
        data: { role: existing.requestedRole }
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
        if ("developerProfile" in tx && typeof (tx as any).developerProfile?.upsert === "function") {
          await (tx as any).developerProfile.upsert({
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
            requestId: existing.id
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
    console.error("PATCH /api/admin/role-requests error:", error);
    return NextResponse.json({ error: "خطا در بررسی درخواست ارتقای رسته" }, { status: 500 });
  }
}
