import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import { revalidateSeoRoutes } from "@/lib/seo/indexNow";
import { validateIranLandlinePhones } from "@/lib/authValidation";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:agencies");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const verified = searchParams.get("verified");

    const whereClause: Record<string, unknown> = {};

    if (q) {
      whereClause.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { managerName: { contains: q, mode: "insensitive" } },
        { supervisorName: { contains: q, mode: "insensitive" } },
        { licenseNumber: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { officePhone: { contains: q, mode: "insensitive" } }
      ];
    }

    if (verified === "true") {
      whereClause.isVerified = true;
    } else if (verified === "false") {
      whereClause.isVerified = false;
    }

    const agencies = await prisma.agency.findMany({
      where: whereClause,
      include: {
        _count: {
          select: {
            agents: true,
            properties: true,
            users: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      count: agencies.length,
      agencies
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/agencies error:", error);
    return NextResponse.json({ error: "خطا در واکشی لیست دپارتمان‌های املاک" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:agencies");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const {
      agencyId,
      isVerified,
      name,
      managerName,
      supervisorName,
      licenseNumber,
      phone,
      officePhone,
      address,
      description
    } = body || {};

    if (!agencyId || typeof agencyId !== "string") {
      return NextResponse.json({ error: "شناسه دپارتمان املاک الزامی است." }, { status: 400 });
    }

    const targetAgency = await prisma.agency.findUnique({
      where: { id: agencyId }
    });

    if (!targetAgency) {
      return NextResponse.json({ error: "دپارتمان املاک مورد نظر یافت نشد." }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    const auditChanges: Record<string, unknown> = {
      agencyId,
      agencyName: targetAgency.name,
      before: {
        isVerified: targetAgency.isVerified,
        name: targetAgency.name,
        managerName: targetAgency.managerName,
        licenseNumber: targetAgency.licenseNumber
      }
    };

    if (typeof isVerified === "boolean") {
      if (isVerified !== targetAgency.isVerified && auth.user.adminRole !== "super_admin") {
        return NextResponse.json(
          { error: "اعطا یا لغو تیک آبی و تأیید رسمی فقط توسط مدیریت ارشد کل مجاز است." },
          { status: 403 }
        );
      }
      updateData.isVerified = isVerified;
    }

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (trimmed.length < 2) {
        return NextResponse.json({ error: "نام دپارتمان باید حداقل ۲ کاراکتر باشد." }, { status: 400 });
      }
      updateData.name = trimmed;
    }

    if (managerName !== undefined) updateData.managerName = String(managerName).trim();
    if (supervisorName !== undefined) updateData.supervisorName = supervisorName ? String(supervisorName).trim() : null;
    if (licenseNumber !== undefined) updateData.licenseNumber = licenseNumber ? String(licenseNumber).trim() : null;
    if (phone !== undefined) updateData.phone = String(phone).trim();
    if (officePhone !== undefined) {
      const rawOfficePhone = officePhone ? String(officePhone).trim() : "";
      if (!rawOfficePhone) {
        updateData.officePhone = null;
      } else {
        const landCheck = validateIranLandlinePhones(rawOfficePhone, false);
        if (!landCheck.valid) {
          return NextResponse.json(
            { error: landCheck.error || "شماره تلفن ثابت دفتر معتبر نیست." },
            { status: 400 }
          );
        }
        updateData.officePhone = landCheck.normalized || null;
      }
    }
    if (address !== undefined) updateData.address = address ? String(address).trim() : null;
    if (description !== undefined) updateData.description = description ? String(description).trim() : null;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "هیچ تغییری برای اعمال ارسال نشده است." }, { status: 400 });
    }

    const updatedAgency = await prisma.agency.update({
      where: { id: agencyId },
      data: updateData
    });

    revalidateSeoRoutes([`/agencies/${agencyId}`, "/agencies"]);

    auditChanges.after = {
      isVerified: updatedAgency.isVerified,
      name: updatedAgency.name,
      managerName: updatedAgency.managerName,
      licenseNumber: updatedAgency.licenseNumber
    };

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: isVerified !== undefined ? "AGENCY_VERIFY_TOGGLE" : "AGENCY_PROFILE_UPDATE",
      targetType: "Agency",
      targetId: agencyId,
      details: auditChanges
    });

    return NextResponse.json({
      success: true,
      message: "مشخصات و وضعیت احراز دپارتمان با موفقیت به‌روزرسانی شد.",
      agency: updatedAgency
    });
  } catch (error: unknown) {
    console.error("PUT /api/admin/agencies error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی اطلاعات دپارتمان" }, { status: 500 });
  }
}
