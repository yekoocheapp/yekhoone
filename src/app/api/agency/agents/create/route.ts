import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser, hashPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json(
        { error: "تنها صاحب یا مدیر دپارتمان املاک مجاز به ثبت‌نام مستقیم مشاور است." },
        { status: 403 }
      );
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "اطلاعات آژانس املاک یافت نشد." }, { status: 404 });
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      contact,
      password,
      nationalCode,
      licenseCode,
      specialtyDistrict
    } = body;

    if (!firstName?.trim() || !lastName?.trim() || !contact?.trim() || !password) {
      return NextResponse.json(
        { error: "نام، نام خانوادگی، شماره تماس و رمز عبور اولیه مشاور الزامی هستند." },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "رمز عبور مشاور باید حداقل ۶ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const normalizedContact = String(contact).trim().toLowerCase();
    const isEmail = normalizedContact.includes("@");

    const existing = await prisma.user.findUnique({
      where: { contact: normalizedContact }
    });

    if (existing) {
      return NextResponse.json(
        { error: "کاربری با این شماره تماس یا ایمیل قبلاً ثبت‌نام کرده است. می‌توانید از بخش «افزودن مشاور قبلی» او را به تیم خود اضافه کنید." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(String(password));
    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    const created = await prisma.user.create({
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName,
        contact: normalizedContact,
        email: isEmail ? normalizedContact : null,
        phone: !isEmail ? normalizedContact : null,
        passwordHash,
        role: "agent",
        isVerified: true,
        agencyId: agency.id,
        agentProfile: {
          create: {
            agencyId: agency.id,
            agencyName: agency.name,
            affiliationType: "agency",
            nationalCode: nationalCode ? String(nationalCode).trim() : null,
            licenseCode: licenseCode ? String(licenseCode).trim() : null,
            specialtyDistrict: specialtyDistrict ? String(specialtyDistrict).trim() : "کل تهران",
            isVerifiedByAgency: true,
            rating: 5.0,
            dealsCount: 0
          }
        }
      },
      include: {
        agentProfile: true
      }
    });

    return NextResponse.json({
      success: true,
      message: `مشاور «${fullName}» با موفقیت ثبت‌نام و به کادر دپارتمان اضافه شد.`,
      agent: {
        id: created.agentProfile?.id || created.id,
        userId: created.id,
        name: created.fullName,
        phone: created.phone || created.contact
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/agents/create error:", error);
    return NextResponse.json({ error: "خطا در ثبت‌نام مستقیم مشاور" }, { status: 500 });
  }
}
