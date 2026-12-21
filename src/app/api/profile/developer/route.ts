import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeSafeMediaOrWebUrl } from "@/lib/urlSafety";

function sanitizeDeveloperWebsite(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !trimmed.startsWith("/")
      ? `https://${trimmed}`
      : trimmed;
  // Require strict http(s):// URL (no relative paths, no javascript:/data:)
  const safe = sanitizeSafeMediaOrWebUrl(candidate);
  if (!safe || (!safe.startsWith("https://") && !safe.startsWith("http://"))) {
    return null;
  }
  return safe;
}

interface RawDeveloperProfile {
  id: string;
  userId: string;
  companyName: string;
  logo: string | null;
  legalEntityType: string | null;
  registrationNumber: string | null;
  nationalId: string | null;
  ceoName: string | null;
  constructionLicense: string | null;
  grade: string | null;
  officePhone: string | null;
  officeAddress: string | null;
  website: string | null;
  activeDistricts: string | null;
  completedUnitsCount: number;
  yearsExperience: number;
  aboutCompany: string | null;
  portfolioProjectsJson: string | null;
  isVerifiedDeveloper: number | boolean;
}

async function fetchDeveloperProfile(userId: string): Promise<RawDeveloperProfile | null> {
  const devDelegate = (
    prisma as unknown as {
      developerProfile?: {
        findUnique: (args: { where: { userId: string } }) => Promise<RawDeveloperProfile | null>;
      };
    }
  ).developerProfile;

  if (devDelegate && typeof devDelegate.findUnique === "function") {
    return devDelegate.findUnique({ where: { userId } });
  }
  const rows = await prisma.$queryRaw<RawDeveloperProfile[]>`
    SELECT * FROM DeveloperProfile WHERE userId = ${userId} LIMIT 1
  `;
  return rows[0] || null;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (user.role !== "developer" && user.role !== "admin") {
      return NextResponse.json(
        { error: "این پنل تنها برای سازندگان و انبوه‌سازان قابل دسترس است." },
        { status: 403 }
      );
    }

    const [developerProfile, ownedProperties] = await Promise.all([
      fetchDeveloperProfile(user.id),
      prisma.property.findMany({
        where: { userId: user.id },
        include: {
          barterTerms: true,
          partnershipTerms: true,
          _count: { select: { favorites: true } }
        },
        orderBy: { createdAt: "desc" }
      })
    ]);

    const formattedProperties = ownedProperties.map((p) => {
      let images: string[] = [];
      try {
        const parsed = p.images ? JSON.parse(p.images) : [];
        if (Array.isArray(parsed)) images = parsed;
      } catch {}

      return {
        ...p,
        images: images.length > 0 ? images : ["/property-default-cover.svg"],
        favoritesCount: p._count?.favorites || 0
      };
    });

    let portfolioProjects: unknown[] = [];
    if (developerProfile?.portfolioProjectsJson) {
      try {
        const parsed = JSON.parse(developerProfile.portfolioProjectsJson);
        if (Array.isArray(parsed)) portfolioProjects = parsed;
      } catch {}
    }

    let activeDistricts: string[] = [];
    if (developerProfile?.activeDistricts) {
      try {
        const parsed = JSON.parse(developerProfile.activeDistricts);
        if (Array.isArray(parsed)) activeDistricts = parsed;
      } catch {}
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        contact: user.contact,
        phone: user.phone,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified
      },
      developerProfile: developerProfile
        ? {
            ...developerProfile,
            isVerifiedDeveloper: Boolean(developerProfile.isVerifiedDeveloper),
            activeDistricts,
            portfolioProjects
          }
        : {
            companyName: user.fullName,
            logo: null,
            legalEntityType: "شرکت ساختمانی و انبوه‌سازی",
            registrationNumber: "",
            nationalId: "",
            ceoName: user.fullName,
            constructionLicense: "",
            grade: "پایه ۱ انبوه‌سازی",
            officePhone: user.phone || "",
            officeAddress: "",
            website: "",
            activeDistricts: [],
            completedUnitsCount: 0,
            yearsExperience: 0,
            aboutCompany: "",
            portfolioProjects: [],
            isVerifiedDeveloper: false
          },
      properties: formattedProperties
    });
  } catch (error) {
    console.error("GET /api/profile/developer error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اطلاعات پنل سازنده و انبوه‌ساز" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (user.role !== "developer" && user.role !== "admin") {
      return NextResponse.json(
        { error: "تنها حساب‌های سازنده و انبوه‌ساز مجاز به ویرایش این پروفایل هستند." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const companyName =
      typeof body?.companyName === "string" && body.companyName.trim().length >= 2
        ? body.companyName.trim()
        : user.fullName;

    const activeDistrictsJson = Array.isArray(body?.activeDistricts)
      ? JSON.stringify(body.activeDistricts)
      : undefined;
    const portfolioProjectsJson = Array.isArray(body?.portfolioProjects)
      ? JSON.stringify(body.portfolioProjects)
      : undefined;

    const legalEntityType =
      body?.legalEntityType !== undefined
        ? String(body.legalEntityType).trim()
        : "شرکت ساختمانی و انبوه‌سازی";
    const registrationNumber =
      body?.registrationNumber !== undefined
        ? String(body.registrationNumber).trim() || null
        : null;
    const nationalId =
      body?.nationalId !== undefined ? String(body.nationalId).trim() || null : null;
    const ceoName =
      body?.ceoName !== undefined ? String(body.ceoName).trim() || null : user.fullName;
    const constructionLicense =
      body?.constructionLicense !== undefined
        ? String(body.constructionLicense).trim() || null
        : null;
    const grade =
      body?.grade !== undefined ? String(body.grade).trim() || null : "پایه ۱ انبوه‌سازی";
    const officePhone =
      body?.officePhone !== undefined ? String(body.officePhone).trim() || null : null;
    const officeAddress =
      body?.officeAddress !== undefined ? String(body.officeAddress).trim() || null : null;
    const website =
      body?.website !== undefined ? sanitizeDeveloperWebsite(body.website) : null;
    if (body?.website !== undefined && typeof body.website === "string" && body.website.trim() && !website) {
      return NextResponse.json(
        { error: "آدرس وب‌سایت شرکت معتبر نیست (فقط پروتکل https:// یا http:// مجاز است)." },
        { status: 400 }
      );
    }
    const completedUnitsCount = Math.max(0, Math.round(Number(body?.completedUnitsCount) || 0));
    const yearsExperience = Math.max(0, Math.round(Number(body?.yearsExperience) || 0));
    let safeLogo: string | null | undefined = undefined;
    if (body?.logo !== undefined) {
      if (body.logo === null || body.logo === "") {
        safeLogo = null;
      } else if (typeof body.logo === "string") {
        const trimmedLogo = body.logo.trim();
        const sanitized = trimmedLogo ? sanitizeSafeMediaOrWebUrl(trimmedLogo) : null;
        if (trimmedLogo && !sanitized) {
          return NextResponse.json(
            { error: "آدرس تصویر لوگوی شرکت معتبر نیست." },
            { status: 400 }
          );
        }
        safeLogo = sanitized;
      }
    }

    const aboutCompany =
      body?.aboutCompany !== undefined ? String(body.aboutCompany).trim() || null : null;

    let updated: unknown;
    const devUpsertDelegate = (
      prisma as unknown as {
        developerProfile?: {
          upsert: (args: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).developerProfile;

    if (devUpsertDelegate && typeof devUpsertDelegate.upsert === "function") {
      updated = await devUpsertDelegate.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          companyName,
          logo: safeLogo ?? null,
          legalEntityType,
          registrationNumber,
          nationalId,
          ceoName,
          constructionLicense,
          grade,
          officePhone,
          officeAddress,
          website,
          activeDistricts: activeDistrictsJson || "[]",
          completedUnitsCount,
          yearsExperience,
          aboutCompany,
          portfolioProjectsJson: portfolioProjectsJson || "[]"
        },
        update: {
          companyName,
          logo: safeLogo,
          legalEntityType: body?.legalEntityType !== undefined ? legalEntityType : undefined,
          registrationNumber: body?.registrationNumber !== undefined ? registrationNumber : undefined,
          nationalId: body?.nationalId !== undefined ? nationalId : undefined,
          ceoName: body?.ceoName !== undefined ? ceoName : undefined,
          constructionLicense: body?.constructionLicense !== undefined ? constructionLicense : undefined,
          grade: body?.grade !== undefined ? grade : undefined,
          officePhone: body?.officePhone !== undefined ? officePhone : undefined,
          officeAddress: body?.officeAddress !== undefined ? officeAddress : undefined,
          website: body?.website !== undefined ? website : undefined,
          activeDistricts: activeDistrictsJson,
          completedUnitsCount: body?.completedUnitsCount !== undefined ? completedUnitsCount : undefined,
          yearsExperience: body?.yearsExperience !== undefined ? yearsExperience : undefined,
          aboutCompany: body?.aboutCompany !== undefined ? aboutCompany : undefined,
          portfolioProjectsJson
        }
      });
    } else {
      const existing = await fetchDeveloperProfile(user.id);
      const nowIso = new Date().toISOString();
      if (existing) {
        await prisma.$executeRaw`
          UPDATE DeveloperProfile SET
            companyName = ${companyName},
            logo = ${safeLogo !== undefined ? safeLogo : existing.logo},
            legalEntityType = ${body?.legalEntityType !== undefined ? legalEntityType : existing.legalEntityType},
            registrationNumber = ${body?.registrationNumber !== undefined ? registrationNumber : existing.registrationNumber},
            nationalId = ${body?.nationalId !== undefined ? nationalId : existing.nationalId},
            ceoName = ${body?.ceoName !== undefined ? ceoName : existing.ceoName},
            constructionLicense = ${body?.constructionLicense !== undefined ? constructionLicense : existing.constructionLicense},
            grade = ${body?.grade !== undefined ? grade : existing.grade},
            officePhone = ${body?.officePhone !== undefined ? officePhone : existing.officePhone},
            officeAddress = ${body?.officeAddress !== undefined ? officeAddress : existing.officeAddress},
            website = ${body?.website !== undefined ? website : existing.website},
            activeDistricts = ${activeDistrictsJson !== undefined ? activeDistrictsJson : existing.activeDistricts},
            completedUnitsCount = ${body?.completedUnitsCount !== undefined ? completedUnitsCount : existing.completedUnitsCount},
            yearsExperience = ${body?.yearsExperience !== undefined ? yearsExperience : existing.yearsExperience},
            aboutCompany = ${body?.aboutCompany !== undefined ? aboutCompany : existing.aboutCompany},
            portfolioProjectsJson = ${portfolioProjectsJson !== undefined ? portfolioProjectsJson : existing.portfolioProjectsJson},
            updatedAt = ${nowIso}
          WHERE userId = ${user.id}
        `;
      } else {
        await prisma.$executeRaw`
          INSERT INTO DeveloperProfile (
            id, userId, companyName, logo, legalEntityType, registrationNumber, nationalId,
            ceoName, constructionLicense, grade, officePhone, officeAddress, website,
            activeDistricts, completedUnitsCount, yearsExperience, aboutCompany,
            portfolioProjectsJson, isVerifiedDeveloper, createdAt, updatedAt
          ) VALUES (
            ${crypto.randomUUID()}, ${user.id}, ${companyName}, ${safeLogo ?? null}, ${legalEntityType}, ${registrationNumber}, ${nationalId},
            ${ceoName}, ${constructionLicense}, ${grade}, ${officePhone}, ${officeAddress}, ${website},
            ${activeDistrictsJson || "[]"}, ${completedUnitsCount}, ${yearsExperience}, ${aboutCompany},
            ${portfolioProjectsJson || "[]"}, 0, ${nowIso}, ${nowIso}
          )
        `;
      }
      updated = await fetchDeveloperProfile(user.id);
    }

    return NextResponse.json({
      success: true,
      message: "مشخصات حقوقی و پورتفولیوی سازنده با موفقیت ذخیره شد.",
      developerProfile: updated
    });
  } catch (error) {
    console.error("PUT /api/profile/developer error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیره اطلاعات سازنده و انبوه‌ساز" },
      { status: 500 }
    );
  }
}
