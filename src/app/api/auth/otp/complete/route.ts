import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  COOKIE_NAME,
  hashPassword,
  issueMobileTokenPair,
  signToken,
  verifyOnboardingToken,
} from "@/lib/auth";
import {
  DEFAULT_CITY,
  DEFAULT_PROVINCE,
  isValidIranProvinceCity,
} from "@/data/iranLocations";
import {
  getAgentAgencyApprovalState,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { validateDisplayName } from "@yekhoone/shared";

const ALLOWED_ROLES = new Set(["buyer", "seller", "developer", "agent", "agency"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const onboardingToken = typeof body.onboardingToken === "string" ? body.onboardingToken.trim() : "";

    const verifiedToken = verifyOnboardingToken(onboardingToken);
    if (!verifiedToken) {
      return NextResponse.json(
        { error: "نشست تأیید شماره منقضی شده است. لطفاً دوباره کد تأیید بگیرید." },
        { status: 401 }
      );
    }

    const nameCheck = validateDisplayName(String(body.displayName || ""));
    if (!nameCheck.valid) {
      return NextResponse.json(
        { error: nameCheck.error || "نام کاربری معتبر نیست." },
        { status: 400 }
      );
    }

    const rawRole = typeof body.role === "string" ? body.role.trim() : "buyer";
    const safeRole = ALLOWED_ROLES.has(rawRole) ? rawRole : "buyer";

    const companyName = typeof body.companyName === "string" ? body.companyName.trim() : "";
    if (safeRole === "developer" && companyName.length < 2) {
      return NextResponse.json(
        { error: "برای ثبت‌نام سازنده، وارد کردن نام شرکت یا گروه ساختمانی الزامی است." },
        { status: 400 }
      );
    }
    if (safeRole === "agency" && companyName.length < 2) {
      return NextResponse.json(
        { error: "برای ثبت‌نام دپارتمان املاک، وارد کردن نام آژانس الزامی است." },
        { status: 400 }
      );
    }
    if (companyName.length > 60) {
      return NextResponse.json(
        { error: "نام شرکت یا آژانس نباید بیش از ۶۰ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const rawProvince = typeof body.province === "string" ? body.province.trim() : "";
    const rawCity = typeof body.city === "string" ? body.city.trim() : "";
    const locationValid = rawProvince && rawCity && isValidIranProvinceCity(rawProvince, rawCity);
    const province = locationValid ? rawProvince : DEFAULT_PROVINCE;
    const city = locationValid ? rawCity : DEFAULT_CITY;

    const existing = await prisma.user.findUnique({
      where: { contact: verifiedToken.phone },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "حساب کاربری با این شماره قبلاً ثبت شده است. لطفاً مجدداً کد بگیرید." },
        { status: 409 }
      );
    }

    const randomPasswordHash = await hashPassword(crypto.randomBytes(32).toString("hex"));
    const displayName = nameCheck.normalized;

    const newUser = await prisma.$transaction(async (tx) => {
      let createdAgencyId: string | null = null;
      if (safeRole === "agency") {
        const createdAgency = await tx.agency.create({
          data: {
            name: companyName,
            legalEntityName: companyName,
            managerName: displayName,
            phone: verifiedToken.phone,
            province,
            city,
            isVerified: false,
          },
        });
        createdAgencyId = createdAgency.id;
      }

      const createdUser = await tx.user.create({
        data: {
          firstName: displayName,
          lastName: "",
          fullName: displayName,
          contact: verifiedToken.phone,
          phone: verifiedToken.phone,
          email: null,
          passwordHash: randomPasswordHash,
          hasPassword: false,
          role: safeRole,
          province,
          city,
          isVerified: false,
          agencyId: createdAgencyId,
          buyerProfile:
            safeRole === "buyer"
              ? { create: { demandType: "buy", budgetLabel: "توافقی" } }
              : undefined,
          sellerProfile:
            safeRole === "seller"
              ? { create: { sellerType: "owner", nationalIdVerified: false } }
              : undefined,
          agentProfile:
            safeRole === "agent"
              ? {
                  create: {
                    affiliationType: "independent",
                    specialtyDistrict: `کل ${city}`,
                    isVerifiedByAgency: true,
                    rating: 5.0,
                    dealsCount: 0,
                  },
                }
              : undefined,
          developerProfile:
            safeRole === "developer"
              ? {
                  create: {
                    companyName,
                    legalEntityType: "شرکت ساختمانی و انبوه‌سازی",
                    ceoName: displayName,
                    grade: "پایه ۱ انبوه‌سازی",
                    isVerifiedDeveloper: false,
                  },
                }
              : undefined,
        },
        include: {
          buyerProfile: true,
          sellerProfile: true,
          developerProfile: true,
          agentProfile: true,
          agency: true,
        },
      });

      return createdUser;
    });

    const webToken = signToken({
      userId: newUser.id,
      contact: newUser.contact,
      role: newUser.role,
      fullName: newUser.fullName,
    });

    const mobileTokens = await issueMobileTokenPair(newUser, request, body);

    const response = NextResponse.json({
      success: true,
      message: `حساب کاربری «${displayName}» با موفقیت ایجاد شد.`,
      ...(mobileTokens ? mobileTokens : {}),
      user: {
        id: newUser.id,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        fullName: newUser.fullName,
        contact: newUser.contact,
        phone: newUser.phone,
        role: newUser.role,
        province: newUser.province,
        city: newUser.city,
        isVerified: newUser.isVerified,
        hasPassword: false,
        agencyApprovalState: getAgentAgencyApprovalState(newUser),
        isRestrictedAsGuest: isAgentRestrictedAsGuest(newUser),
        buyerProfile: newUser.buyerProfile,
        sellerProfile: newUser.sellerProfile,
        developerProfile: newUser.developerProfile,
        agentProfile: newUser.agentProfile,
        agency: newUser.agency,
      },
    });

    response.cookies.set(COOKIE_NAME, webToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    console.error("OTP Complete Signup Error:", error);
    return NextResponse.json(
      { error: "خطا در تکمیل ثبت‌نام. لطفاً مجدداً تلاش کنید." },
      { status: 500 }
    );
  }
}
