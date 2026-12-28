import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidIranMobile, normalizeIranMobile } from "@/data/iranLocations";

export async function POST(request: Request) {
  try {
    const agencyOwner = await getCurrentUser();
    if (!agencyOwner) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("agencies", {
      userRole: agencyOwner.role,
      write: true,
    });
    if (modBlock) return modBlock;

    if (agencyOwner.role !== "agency" || !agencyOwner.agencyId) {
      return NextResponse.json(
        { error: "تنها صاحب یا مدیر دپارتمان املاک مجاز به ثبت‌نام مستقیم مشاور است." },
        { status: 403 }
      );
    }

    // Rate limit direct agent creation: max 15 accounts per hour per agency
    const rateCheck = checkRateLimit(`agency-agent-create:${agencyOwner.agencyId}`, 15, 3600000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد ثبت‌نام مشاور بیش از سقف مجاز ساعتی است. لطفاً کمی بعد دوباره تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyOwner.agencyId },
      select: { id: true, name: true, province: true, city: true }
    });

    if (!agency) {
      return NextResponse.json({ error: "اطلاعات آژانس املاک یافت نشد." }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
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
        { error: "نام، نام خانوادگی، شماره موبایل و رمز عبور اولیه مشاور الزامی هستند." },
        { status: 400 }
      );
    }

    const rawPassword = String(password);
    if (rawPassword.length < 6 || rawPassword.length > 72) {
      return NextResponse.json(
        { error: "رمز عبور مشاور باید بین ۶ تا ۷۲ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const rawContact = String(contact).trim();
    if (rawContact.includes("@") || !isValidIranMobile(rawContact)) {
      return NextResponse.json(
        { error: "ثبت‌نام مشاور صرفاً با شماره تلفن همراه معتبر ایرانی (۱۱ رقم با شروع ۰۹) امکان‌پذیر است." },
        { status: 400 }
      );
    }

    const normalizedContact = normalizeIranMobile(rawContact);

    const existing = await prisma.user.findUnique({
      where: { contact: normalizedContact },
      select: { id: true }
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            "کاربری با این شماره موبایل قبلاً در سامانه ثبت‌نام کرده است. لطفاً از بخش صدور دعوت‌نامه رسمی برای پیوستن با رضایت مشاور استفاده کنید."
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(rawPassword);
    const fullName = `${String(firstName).trim().slice(0, 60)} ${String(lastName).trim().slice(0, 60)}`;

    const created = await prisma.user.create({
      data: {
        firstName: String(firstName).trim().slice(0, 60),
        lastName: String(lastName).trim().slice(0, 60),
        fullName,
        contact: normalizedContact,
        email: null,
        phone: normalizedContact,
        passwordHash,
        role: "agent",
        province: agency.province || "تهران",
        city: agency.city || "تهران",
        // Security invariant: unverified until the agent proves phone ownership via OTP login
        isVerified: false,
        agencyId: agency.id,
        agentProfile: {
          create: {
            agencyId: agency.id,
            agencyName: agency.name,
            affiliationType: "agency",
            nationalCode: nationalCode ? String(nationalCode).trim().slice(0, 20) : null,
            licenseCode: licenseCode ? String(licenseCode).trim().slice(0, 40) : null,
            specialtyDistrict: specialtyDistrict ? String(specialtyDistrict).trim().slice(0, 80) : `کل ${agency.city || "تهران"}`,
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
      message: `حساب کاربری مشاور «${fullName}» ایجاد و به کادر دپارتمان اضافه شد (تأیید هویت نهایی پس از اولین ورود پیامکی انجام می‌شود).`,
      agent: {
        id: created.agentProfile?.id || created.id,
        userId: created.id,
        name: created.fullName,
        phone: created.phone || created.contact,
        isVerified: created.isVerified
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/agency/agents/create error:", error);
    return NextResponse.json({ error: "خطا در ثبت‌نام مستقیم مشاور" }, { status: 500 });
  }
}
