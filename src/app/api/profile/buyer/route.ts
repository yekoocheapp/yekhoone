import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const ALLOWED_DEMAND_TYPES = ["buy", "rent", "barter"];
const ALLOWED_URGENCIES = ["immediate", "1month", "3months", "flexible"];

function toPersianDigits(str: string): string {
  const p = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return str.replace(/[0-9]/g, (w) => p[+w]);
}

function toEnglishDigits(str: string): string {
  const p = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return str.replace(/[۰-۹]/g, (w) => String(p.indexOf(w)));
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    let buyerProfile = await prisma.buyerProfile.findUnique({
      where: { userId: user.id }
    });

    if (!buyerProfile) {
      buyerProfile = await prisma.buyerProfile.create({
        data: {
          userId: user.id,
          demandType: "buy",
          budgetLabel: "توافقی"
        }
      });
    }

    // Get user favorites (real database records)
    const favorites = await prisma.favorite.findMany({
      where: { userId: user.id },
      include: {
        property: {
          include: {
            barterTerms: true,
            partnershipTerms: true,
            agency: {
              select: { id: true, name: true, phone: true, isVerified: true }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // Get saved searches
    const savedSearches = await prisma.savedSearch.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });

    const parsedSearches = savedSearches.map((s) => {
      let filters = {};
      try {
        filters = JSON.parse(s.filtersJson);
      } catch {
        filters = {};
      }
      return {
        id: s.id,
        title: s.title,
        filters,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt
      };
    });

    // Get upcoming neshasst sessions genuinely associated with this authenticated buyer
    // Strictly matching by buyerId or authenticated user's contact/phone (matching Persian & English digits)
    const rawContacts = [user.contact, user.phone].filter(Boolean) as string[];
    const userContactsSet = new Set<string>();
    for (const c of rawContacts) {
      userContactsSet.add(c);
      userContactsSet.add(toPersianDigits(c));
      userContactsSet.add(toEnglishDigits(c));
    }
    const userContacts = Array.from(userContactsSet);

    const neshasstSessions = await prisma.neshasstSession.findMany({
      where: {
        OR: [
          { buyerId: user.id },
          { buyerPhone: { in: userContacts } }
        ]
      },
      include: {
        property: {
          include: {
            agency: true
          }
        }
      },
      orderBy: { scheduledDate: "asc" }
    });

    const buyerRequests = await prisma.property.findMany({
      where: { userId: user.id },
      include: {
        barterTerms: true,
        partnershipTerms: true
      },
      orderBy: { createdAt: "desc" }
    });

    // Calculate genuine criteria completeness from actual database fields
    let filledCount = 0;
    const totalFields = 7;

    if (buyerProfile.demandType) filledCount++;
    if (buyerProfile.minBudgetTomans || buyerProfile.maxBudgetTomans) filledCount++;
    try {
      const districts = buyerProfile.desiredDistricts ? JSON.parse(buyerProfile.desiredDistricts) : [];
      if (Array.isArray(districts) && districts.length > 0) filledCount++;
    } catch {}
    if (buyerProfile.minMeters && buyerProfile.minMeters > 0) filledCount++;
    if (buyerProfile.minBedrooms && buyerProfile.minBedrooms > 0) filledCount++;
    try {
      const types = buyerProfile.propertyTypes ? JSON.parse(buyerProfile.propertyTypes) : [];
      if (Array.isArray(types) && types.length > 0) filledCount++;
    } catch {}
    if (buyerProfile.urgency) filledCount++;

    const criteriaCompleteness = Math.round((filledCount / totalFields) * 100);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        contact: user.contact,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
        createdAt: user.createdAt
      },
      buyerProfile,
      criteriaCompleteness,
      favorites: favorites.map((f) => f.property),
      savedSearches: parsedSearches,
      neshasstSessions,
      buyerRequests
    });
  } catch (error) {
    console.error("GET /api/profile/buyer error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات پروفایل متقاضی" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const body = await request.json();
    const {
      demandType,
      budgetLabel,
      minBudgetTomans,
      maxBudgetTomans,
      desiredDistricts,
      minMeters,
      minBedrooms,
      propertyTypes,
      demandItemsJson,
      amenities,
      urgency,
      additionalNotes,
      barterAssetsJson,
      firstName,
      lastName
    } = body;

    // 1. Validation for demandType
    if (demandType !== undefined && !ALLOWED_DEMAND_TYPES.includes(demandType)) {
      return NextResponse.json({ error: "نوع معامله انتخاب‌شده نامعتبر است." }, { status: 400 });
    }

    // 2. Validation for urgency
    if (urgency !== undefined && !ALLOWED_URGENCIES.includes(urgency)) {
      return NextResponse.json({ error: "بازه زمانی و فوریت انتخاب‌شده نامعتبر است." }, { status: 400 });
    }

    // 3. Validation for Budget (numeric & logical or "توافقی")
    let parsedMinBudget: number | null = null;
    let parsedMaxBudget: number | null = null;
    const isMinAgreement = minBudgetTomans !== undefined && minBudgetTomans !== null && String(minBudgetTomans).trim() === "توافقی";
    const isMaxAgreement = maxBudgetTomans !== undefined && maxBudgetTomans !== null && String(maxBudgetTomans).trim() === "توافقی";

    if (!isMinAgreement && minBudgetTomans !== undefined && minBudgetTomans !== null && String(minBudgetTomans).trim() !== "") {
      const cleanMin = String(minBudgetTomans).replace(/[,_\s]/g, "");
      parsedMinBudget = parseFloat(cleanMin);
      if (isNaN(parsedMinBudget) || parsedMinBudget < 0) {
        return NextResponse.json({ error: "حداقل بودجه باید یک مقدار عددی معتبر و مثبت باشد." }, { status: 400 });
      }
    }

    if (!isMaxAgreement && maxBudgetTomans !== undefined && maxBudgetTomans !== null && String(maxBudgetTomans).trim() !== "") {
      const cleanMax = String(maxBudgetTomans).replace(/[,_\s]/g, "");
      parsedMaxBudget = parseFloat(cleanMax);
      if (isNaN(parsedMaxBudget) || parsedMaxBudget < 0) {
        return NextResponse.json({ error: "سقف بودجه باید یک مقدار عددی معتبر و مثبت باشد." }, { status: 400 });
      }
    }

    if (parsedMinBudget !== null && parsedMaxBudget !== null && parsedMinBudget > parsedMaxBudget) {
      return NextResponse.json({ error: "حداقل بودجه نمی‌تواند بیشتر از سقف بودجه باشد." }, { status: 400 });
    }

    // 4. Validation for minMeters & minBedrooms
    let parsedMeters: number | null = null;
    if (minMeters !== undefined && minMeters !== null && String(minMeters).trim() !== "") {
      parsedMeters = parseFloat(String(minMeters));
      if (isNaN(parsedMeters) || parsedMeters < 0) {
        return NextResponse.json({ error: "حداقل متراژ باید عددی معتبر و مثبت باشد." }, { status: 400 });
      }
    }

    let parsedBedrooms: number | null = null;
    if (minBedrooms !== undefined && minBedrooms !== null && String(minBedrooms).trim() !== "") {
      parsedBedrooms = parseInt(String(minBedrooms), 10);
      if (isNaN(parsedBedrooms) || parsedBedrooms < 0) {
        return NextResponse.json({ error: "تعداد خواب باید عددی صحیح و مثبت باشد." }, { status: 400 });
      }
    }

    // 5. User Personal Information Update
    let updatedUser = user;
    const trimmedFirst = typeof firstName === "string" ? firstName.trim() : undefined;
    const trimmedLast = typeof lastName === "string" ? lastName.trim() : undefined;

    if (trimmedFirst !== undefined || trimmedLast !== undefined) {
      const newFirst = trimmedFirst !== undefined ? trimmedFirst : user.firstName;
      const newLast = trimmedLast !== undefined ? trimmedLast : user.lastName;

      if (!newFirst || newFirst.length < 2) {
        return NextResponse.json({ error: "نام باید حداقل شامل ۲ کاراکتر باشد." }, { status: 400 });
      }
      if (!newLast || newLast.length < 2) {
        return NextResponse.json({ error: "نام خانوادگی باید حداقل شامل ۲ کاراکتر باشد." }, { status: 400 });
      }

      updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: {
          firstName: newFirst,
          lastName: newLast,
          fullName: `${newFirst} ${newLast}`
        },
        include: {
          buyerProfile: true,
          sellerProfile: true,
          developerProfile: true,
          agentProfile: true,
          agency: true
        }
      });
    }

    // Safe stringification of arrays
    const districtsValue = Array.isArray(desiredDistricts)
      ? JSON.stringify(desiredDistricts)
      : desiredDistricts !== undefined
      ? desiredDistricts
      : undefined;

    const propertyTypesValue = Array.isArray(propertyTypes)
      ? JSON.stringify(propertyTypes)
      : propertyTypes !== undefined
      ? propertyTypes
      : undefined;

    const demandItemsValue = Array.isArray(demandItemsJson)
      ? JSON.stringify(demandItemsJson)
      : demandItemsJson !== undefined
      ? demandItemsJson
      : undefined;

    const amenitiesValue = Array.isArray(amenities)
      ? JSON.stringify(amenities)
      : amenities !== undefined
      ? amenities
      : undefined;

    const barterAssetsValue = Array.isArray(barterAssetsJson)
      ? JSON.stringify(barterAssetsJson)
      : barterAssetsJson !== undefined
      ? barterAssetsJson
      : undefined;

    let finalBudgetLabel = budgetLabel;
    if (!finalBudgetLabel && (isMinAgreement || isMaxAgreement || parsedMinBudget !== null || parsedMaxBudget !== null)) {
      if (isMinAgreement && isMaxAgreement) {
        finalBudgetLabel = "توافقی";
      } else if (isMinAgreement && parsedMaxBudget !== null) {
        finalBudgetLabel = `توافقی تا سقف ${parsedMaxBudget.toLocaleString("en-US")} تومان`;
      } else if (parsedMinBudget !== null && isMaxAgreement) {
        finalBudgetLabel = `حداقل ${parsedMinBudget.toLocaleString("en-US")} تومان (سقف توافقی)`;
      } else if (parsedMinBudget !== null && parsedMaxBudget !== null) {
        finalBudgetLabel = `${parsedMinBudget.toLocaleString("en-US")} تا ${parsedMaxBudget.toLocaleString("en-US")} تومان`;
      } else if (parsedMinBudget !== null) {
        finalBudgetLabel = `حداقل ${parsedMinBudget.toLocaleString("en-US")} تومان`;
      } else if (parsedMaxBudget !== null) {
        finalBudgetLabel = `تا سقف ${parsedMaxBudget.toLocaleString("en-US")} تومان`;
      } else {
        finalBudgetLabel = "توافقی";
      }
    }

    const normalizedMinStr = isMinAgreement ? "توافقی" : parsedMinBudget !== null ? String(parsedMinBudget) : null;
    const normalizedMaxStr = isMaxAgreement ? "توافقی" : parsedMaxBudget !== null ? String(parsedMaxBudget) : null;
    const normalizedNotes = typeof additionalNotes === "string" ? additionalNotes.trim() || null : undefined;

    // Upsert buyer profile
    const updated = await prisma.buyerProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        demandType: demandType || "buy",
        budgetLabel: finalBudgetLabel || "توافقی",
        minBudgetTomans: normalizedMinStr,
        maxBudgetTomans: normalizedMaxStr,
        desiredDistricts: districtsValue || null,
        minMeters: parsedMeters,
        minBedrooms: parsedBedrooms,
        propertyTypes: propertyTypesValue || null,
        demandItemsJson: demandItemsValue || null,
        amenities: amenitiesValue || null,
        urgency: urgency || "1month",
        additionalNotes: normalizedNotes ?? null,
        barterAssetsJson: barterAssetsValue || null
      },
      update: {
        demandType: demandType !== undefined ? demandType : undefined,
        budgetLabel: finalBudgetLabel !== undefined ? finalBudgetLabel : undefined,
        minBudgetTomans: minBudgetTomans !== undefined ? normalizedMinStr : undefined,
        maxBudgetTomans: maxBudgetTomans !== undefined ? normalizedMaxStr : undefined,
        desiredDistricts: districtsValue !== undefined ? districtsValue : undefined,
        minMeters: minMeters !== undefined ? parsedMeters : undefined,
        minBedrooms: minBedrooms !== undefined ? parsedBedrooms : undefined,
        propertyTypes: propertyTypesValue !== undefined ? propertyTypesValue : undefined,
        demandItemsJson: demandItemsValue !== undefined ? demandItemsValue : undefined,
        amenities: amenitiesValue !== undefined ? amenitiesValue : undefined,
        urgency: urgency !== undefined ? urgency : undefined,
        additionalNotes: additionalNotes !== undefined ? normalizedNotes : undefined,
        barterAssetsJson: barterAssetsValue !== undefined ? barterAssetsValue : undefined
      }
    });

    return NextResponse.json({
      success: true,
      message: "معیارها و مشخصات تقاضا با موفقیت ذخیره شد.",
      buyerProfile: updated,
      user: {
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        contact: updatedUser.contact,
        email: updatedUser.email,
        phone: updatedUser.phone,
        role: updatedUser.role,
        isVerified: updatedUser.isVerified
      }
    });
  } catch (error) {
    console.error("PUT /api/profile/buyer error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی پروفایل متقاضی" }, { status: 500 });
  }
}
