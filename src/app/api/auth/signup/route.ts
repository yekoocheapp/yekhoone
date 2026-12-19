import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  COOKIE_NAME,
  createRefreshToken,
  hashPassword,
  isMobileAuthRequest,
  signAccessToken,
  signToken,
} from "@/lib/auth";
import {
  DEFAULT_CITY,
  DEFAULT_PROVINCE,
  isValidIranMobile,
  isValidIranProvinceCity,
  normalizeIranMobile
} from "@/data/iranLocations";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyAndConsumeCaptcha } from "@/lib/captcha";
import { isCmsFeatureEnabled } from "@/lib/cms/siteConfigService";

export async function POST(request: Request) {
  try {
    const classicAuthEnabled = await isCmsFeatureEnabled("enableClassicAuth");
    if (!classicAuthEnabled) {
      return NextResponse.json(
        { error: "ثبت‌نام کلاسیک با کلمه عبور موقتاً غیرفعال است. لطفاً از ورود پیامکی (OTP) استفاده فرمایید." },
        { status: 503 }
      );
    }

    // Strict IP sliding-window rate limit: max 8 classic signups per 15 minutes per IP
    const clientIp = getClientIp(request);
    const ipRateCheck = checkRateLimit(`signup-ip:${clientIp}`, 8, 15 * 60 * 1000);
    if (!ipRateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های ثبت‌نام بیش از سقف مجاز است. لطفاً ۱۵ دقیقه دیگر تلاش فرمایید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(ipRateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      contact,
      password,
      captchaToken,
      captchaAnswer,
      role = "buyer",
      province: rawProvince,
      city: rawCity,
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
      agentSpecialtyDistrict,
      // Corporate Developer / Mass Builder fields
      developerCompanyName,
      developerLegalEntityType,
      developerRegistrationNumber,
      developerNationalId,
      developerCeoName,
      developerConstructionLicense,
      developerGrade,
      developerOfficePhone,
      developerOfficeAddress
    } = body;

    const allowedRegistrationRoles = ["buyer", "seller", "developer", "agent", "agency"];
    const safeRole = allowedRegistrationRoles.includes(role) ? role : "buyer";

    if (!firstName || !lastName || !contact || !password) {
      return NextResponse.json(
        { error: "تمامی فیلدهای ستاره‌دار الزامی هستند." },
        { status: 400 }
      );
    }

    // Mandatory server-signed one-time HMAC CAPTCHA verification
    const captchaCheck = verifyAndConsumeCaptcha(captchaToken, captchaAnswer);
    if (!captchaCheck.valid) {
      return NextResponse.json(
        { error: captchaCheck.error || "کد امنیتی ضد ربات معتبر نیست." },
        { status: 400 }
      );
    }

    const rawPassword = typeof password === "string" ? password : "";
    if (rawPassword.length < 6 || rawPassword.length > 72) {
      return NextResponse.json(
        { error: "کلمه عبور باید بین ۶ تا ۷۲ کاراکتر باشد." },
        { status: 400 }
      );
    }

    // Role-specific validations
    if (safeRole === "developer") {
      if (!developerCompanyName || String(developerCompanyName).trim().length < 2) {
        return NextResponse.json(
          { error: "برای ثبت‌نام سازنده و انبوه‌ساز شرکتی، وارد کردن نام شرکت یا گروه ساختمانی الزامی است." },
          { status: 400 }
        );
      }
    }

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

    const province = typeof rawProvince === "string" ? rawProvince.trim() : "";
    const city = typeof rawCity === "string" ? rawCity.trim() : "";

    if (!province || !city || !isValidIranProvinceCity(province, city)) {
      return NextResponse.json(
        { error: "لطفاً ابتدا استان و شهر (یا شهرستان) محل سکونت/فعالیت خود را به‌درستی انتخاب نمایید." },
        { status: 400 }
      );
    }

    if (String(contact).includes("@") || !isValidIranMobile(String(contact))) {
      return NextResponse.json(
        { error: "ثبت‌نام در «یه خونه» صرفاً با شماره تلفن همراه معتبر ایرانی (۱۱ رقم با شروع ۰۹) امکان‌پذیر است و ایمیل پذیرفته نمی‌شود." },
        { status: 400 }
      );
    }

    const normalizedContact = normalizeIranMobile(String(contact));
    const isEmail = false;

    // Per-phone sliding-window rate limit: max 3 registration attempts per hour per phone number
    const phoneRateCheck = checkRateLimit(`signup-phone:${normalizedContact}`, 3, 60 * 60 * 1000);
    if (!phoneRateCheck.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های ثبت‌نام برای این شماره موبایل بیش از سقف مجاز است. لطفاً ساعتی دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(phoneRateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { contact: normalizedContact }
    });

    if (existing) {
      return NextResponse.json(
        { error: "کاربری با این شماره تلفن همراه قبلاً در سامانه ثبت‌نام کرده است." },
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
            city: city || DEFAULT_CITY,
            isVerified: false
          }
        });
        createdAgencyId = createdAgency.id;
        await tx.$executeRaw`
          UPDATE Agency SET province = ${province || DEFAULT_PROVINCE}, city = ${city || DEFAULT_CITY} WHERE id = ${createdAgency.id}
        `;
      }

      const createdUser = await tx.user.create({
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
                    sellerType: "owner",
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

      if (safeRole === "developer") {
        const devCompany = String(developerCompanyName || fullName).trim();
        const devLegal = developerLegalEntityType ? String(developerLegalEntityType).trim() : "شرکت ساختمانی و انبوه‌سازی";
        const devReg = developerRegistrationNumber ? String(developerRegistrationNumber).trim() : null;
        const devNat = developerNationalId ? String(developerNationalId).trim() : null;
        const devCeo = developerCeoName ? String(developerCeoName).trim() : fullName;
        const devLic = developerConstructionLicense ? String(developerConstructionLicense).trim() : null;
        const devGrade = developerGrade ? String(developerGrade).trim() : "پایه ۱ انبوه‌سازی";
        const devPhone = developerOfficePhone ? String(developerOfficePhone).trim() : null;
        const devAddr = developerOfficeAddress ? String(developerOfficeAddress).trim() : null;

        const devProfileDelegate = (
          tx as unknown as {
            developerProfile?: {
              create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
            };
          }
        ).developerProfile;

        if (devProfileDelegate && typeof devProfileDelegate.create === "function") {
          await devProfileDelegate.create({
            data: {
              userId: createdUser.id,
              companyName: devCompany,
              legalEntityType: devLegal,
              registrationNumber: devReg,
              nationalId: devNat,
              ceoName: devCeo,
              constructionLicense: devLic,
              grade: devGrade,
              officePhone: devPhone,
              officeAddress: devAddr,
              isVerifiedDeveloper: false
            }
          });
        } else {
          const nowIso = new Date().toISOString();
          await tx.$executeRaw`
            INSERT INTO DeveloperProfile (
              id, userId, companyName, legalEntityType, registrationNumber, nationalId,
              ceoName, constructionLicense, grade, officePhone, officeAddress,
              completedUnitsCount, yearsExperience, isVerifiedDeveloper, createdAt, updatedAt
            ) VALUES (
              ${crypto.randomUUID()}, ${createdUser.id}, ${devCompany}, ${devLegal}, ${devReg}, ${devNat},
              ${devCeo}, ${devLic}, ${devGrade}, ${devPhone}, ${devAddr},
              0, 0, 0, ${nowIso}, ${nowIso}
            )
          `;
        }
      }

      await tx.$executeRaw`
        UPDATE User SET province = ${province}, city = ${city} WHERE id = ${createdUser.id}
      `;

      return createdUser;
    });

    const token = signToken({
      userId: newUser.id,
      contact: newUser.contact,
      role: newUser.role,
      fullName: newUser.fullName
    });

    const wantsMobileTokens = isMobileAuthRequest(request, body);
    let mobileTokens:
      | { accessToken: string; refreshToken: string; expiresIn: number; refreshExpiresAt: string }
      | undefined;

    if (wantsMobileTokens) {
      const accessToken = signAccessToken({
        userId: newUser.id,
        contact: newUser.contact,
        role: newUser.role,
        fullName: newUser.fullName,
      });
      const { refreshToken, expiresAt } = await createRefreshToken({
        userId: newUser.id,
        deviceName: typeof body.deviceName === "string" ? body.deviceName : request.headers.get("x-device-name"),
        platform: typeof body.platform === "string" ? body.platform : request.headers.get("x-client-platform"),
      });
      mobileTokens = {
        accessToken,
        refreshToken,
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        refreshExpiresAt: expiresAt.toISOString(),
      };
    }

    const response = NextResponse.json({
      success: true,
      message: `حساب کاربری «${fullName}» با موفقیت ایجاد شد.`,
      ...(mobileTokens ? mobileTokens : {}),
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        contact: newUser.contact,
        phone: newUser.phone,
        role: newUser.role,
        province,
        city,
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
