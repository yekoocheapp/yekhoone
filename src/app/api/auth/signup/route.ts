import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword, signToken, COOKIE_NAME } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      firstName,
      lastName,
      contact,
      password,
      role = "buyer",
      // Agency fields
      agencyLegalName,
      agencyRegistrationNumber,
      agencyOwnerNationalCode,
      agencyLicenseNumber,
      agencyOfficePhone,
      agencyAddress,
      // Agent fields
      agentAffiliationType = "independent",
      selectedAgencyId,
      agentNationalCode,
      agentLicenseCode,
      agentSpecialtyDistrict
    } = body;

    const allowedRegistrationRoles = ["buyer", "seller", "agent", "agency"];
    const safeRole = allowedRegistrationRoles.includes(role) ? role : "buyer";

    if (!firstName || !lastName || !contact || !password) {
      return NextResponse.json(
        { error: "تمامی فیلدهای ستاره‌دار الزامی هستند." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "کلمه عبور باید حداقل ۶ کاراکتر باشد." },
        { status: 400 }
      );
    }

    // Role-specific validations
    if (safeRole === "agency") {
      if (!agencyLegalName || String(agencyLegalName).trim().length < 2) {
        return NextResponse.json(
          { error: "برای ثبت‌نام دپارتمان املاک، وارد کردن نام حقوقی / رسمی املاک الزامی است." },
          { status: 400 }
        );
      }
      if (!agencyOwnerNationalCode || String(agencyOwnerNationalCode).trim().length < 10) {
        return NextResponse.json(
          { error: "وارد کردن کد ملی ۱۰ رقمی صاحب املاک الزامی است." },
          { status: 400 }
        );
      }
    }

    let matchedAgency: { id: string; name: string } | null = null;
    if (safeRole === "agent" && agentAffiliationType === "agency") {
      if (!selectedAgencyId) {
        return NextResponse.json(
          { error: "لطفاً آژانس یا دپارتمان املاکی که از طرف آن ثبت‌نام می‌کنید را انتخاب نمایید." },
          { status: 400 }
        );
      }
      matchedAgency = await prisma.agency.findUnique({
        where: { id: String(selectedAgencyId) },
        select: { id: true, name: true }
      });
      if (!matchedAgency) {
        return NextResponse.json(
          { error: "آژانس املاک انتخاب‌شده در سامانه یافت نشد." },
          { status: 404 }
        );
      }
    }

    const normalizedContact = contact.trim().toLowerCase();
    const isEmail = normalizedContact.includes("@");

    const existing = await prisma.user.findUnique({
      where: { contact: normalizedContact }
    });

    if (existing) {
      return NextResponse.json(
        { error: "کاربری با این شماره یا ایمیل قبلاً در سامانه ثبت‌نام کرده است." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    const newUser = await prisma.$transaction(async (tx) => {
      let createdAgencyId: string | null = null;

      if (safeRole === "agency") {
        const createdAgency = await tx.agency.create({
          data: {
            name: String(agencyLegalName).trim(),
            legalEntityName: String(agencyLegalName).trim(),
            registrationNumber: agencyRegistrationNumber ? String(agencyRegistrationNumber).trim() : null,
            managerName: fullName,
            ownerNationalCode: String(agencyOwnerNationalCode).trim(),
            licenseNumber: agencyLicenseNumber ? String(agencyLicenseNumber).trim() : null,
            phone: normalizedContact,
            officePhone: agencyOfficePhone ? String(agencyOfficePhone).trim() : null,
            address: agencyAddress ? String(agencyAddress).trim() : null,
            city: "تهران",
            isVerified: false
          }
        });
        createdAgencyId = createdAgency.id;
      }

      return tx.user.create({
        data: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          fullName,
          contact: normalizedContact,
          email: isEmail ? normalizedContact : null,
          phone: !isEmail ? normalizedContact : null,
          passwordHash,
          role: safeRole,
          isVerified: false,
          agencyId: createdAgencyId,
          buyerProfile:
            safeRole === "buyer"
              ? {
                  create: {
                    demandType: "buy",
                    budgetLabel: "توافقی"
                  }
                }
              : undefined,
          sellerProfile:
            safeRole === "seller"
              ? {
                  create: {
                    nationalIdVerified: false
                  }
                }
              : undefined,
          agentProfile:
            safeRole === "agent"
              ? {
                  create: {
                    affiliationType: agentAffiliationType === "agency" ? "agency" : "independent",
                    requestedAgencyId: matchedAgency ? matchedAgency.id : null,
                    agencyName: matchedAgency ? matchedAgency.name : null,
                    nationalCode: agentNationalCode ? String(agentNationalCode).trim() : null,
                    licenseCode: agentLicenseCode ? String(agentLicenseCode).trim() : null,
                    specialtyDistrict: agentSpecialtyDistrict ? String(agentSpecialtyDistrict).trim() : "کل تهران",
                    isVerifiedByAgency: agentAffiliationType !== "agency",
                    rating: 5.0,
                    dealsCount: 0
                  }
                }
              : undefined
        },
        include: {
          buyerProfile: true,
          sellerProfile: true,
          agentProfile: true,
          agency: true
        }
      });
    });

    const token = signToken({
      userId: newUser.id,
      contact: newUser.contact,
      role: newUser.role,
      fullName: newUser.fullName
    });

    const response = NextResponse.json({
      success: true,
      message: `حساب کاربری «${fullName}» با موفقیت ایجاد شد.`,
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        contact: newUser.contact,
        role: newUser.role,
        buyerProfile: newUser.buyerProfile,
        sellerProfile: newUser.sellerProfile,
        agentProfile: newUser.agentProfile,
        agency: newUser.agency
      }
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
      path: "/"
    });

    return response;
  } catch (error: unknown) {
    console.error("SignUp API Error:", error);
    return NextResponse.json(
      { error: "خطای سرور هنگام ثبت‌نام رخ داد. لطفاً مجدداً تلاش فرمایید." },
      { status: 500 }
    );
  }
}
