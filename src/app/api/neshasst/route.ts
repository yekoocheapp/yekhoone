import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isCmsFeatureEnabled } from "@/lib/cms/siteConfigService";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";
import {
  canUserCreateNeshasst,
  maskParticipantNameForViewer,
  normalizePrivacyMode,
  parseApprovalsJson,
  parseMinutesJson,
  type NeshasstPrivacyMode,
  type NeshasstRoleSlot,
  type NeshasstRoomMode
} from "@/lib/neshasstAuth";
import { normalizeIranMobile } from "@/data/iranLocations";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده جلسات نشست، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const orConditions: Array<Record<string, unknown>> = [
      { buyerId: user.id },
      { sellerId: user.id },
      { hostUserId: user.id },
      { property: { userId: user.id } }
    ];

    if (user.role === "agency" && user.agencyId) {
      orConditions.push({ property: { agencyId: user.agencyId } });
    }

    if (user.role === "agent") {
      const phone = user.phone || user.contact;
      if (phone) orConditions.push({ property: { agentPhone: phone } });
      if (user.contact && user.contact !== phone) {
        orConditions.push({ property: { agentPhone: user.contact } });
      }
    }

    const sessions = await prisma.neshasstSession.findMany({
      where: user.role === "admin" ? {} : { OR: orConditions },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            district: true,
            images: true,
            type: true,
            userId: true,
            agencyId: true,
            agentPhone: true,
            contactPreference: true,
            callHoursAllDay: true,
            callStartHour: true,
            callEndHour: true
          }
        },
        participants: {
          where: { isOnline: true },
          select: { userId: true, roleSlot: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const sanitizedSessions = sessions.map((s) => {
      const isBuyer = s.buyerId === user.id;
      const isSeller =
        s.sellerId === user.id ||
        (s.property.userId === user.id &&
          (user.role === "seller" || user.role === "developer"));
      const isAssignedAgent =
        user.role === "agent" &&
        (s.hostUserId === user.id ||
          s.property.userId === user.id ||
          (Boolean(user.phone) && s.property.agentPhone === user.phone) ||
          (Boolean(user.contact) && s.property.agentPhone === user.contact));
      const isAgencyManager =
        user.role === "agency" &&
        Boolean(user.agencyId && s.property.agencyId === user.agencyId);
      const isAdmin = user.role === "admin";
      const isPrivilegedHost = isAssignedAgent || isAgencyManager || isAdmin;

      let viewerSlot: NeshasstRoleSlot = "buyer";
      if (isAdmin) viewerSlot = "admin";
      else if (isAgencyManager) viewerSlot = "supervisor";
      else if (isAssignedAgent) viewerSlot = "agent";
      else if (isSeller) viewerSlot = "seller";

      const effectivePrivacy: NeshasstPrivacyMode =
        s.roomMode === "direct_2p" ? "full_av" : normalizePrivacyMode(s.privacyMode);

      const canBuyerSeeSellerPhone =
        isBuyer &&
        effectivePrivacy === "full_av" &&
        isPhoneAllowedByPreference(normalizeContactPreference(s.property.contactPreference)) &&
        isWithinAllowedHours(
          s.property.callHoursAllDay,
          s.property.callStartHour,
          s.property.callEndHour
        );

      return {
        id: s.id,
        propertyId: s.propertyId,
        title: s.title,
        propertyAddress: s.propertyAddress,
        status: s.status,
        roomMode: s.roomMode,
        privacyMode: effectivePrivacy,
        hostUserId: s.hostUserId,
        isLocked: s.isLocked,
        scheduledDate: s.scheduledDate,
        scheduledTime: s.scheduledTime,
        hostAgentName: s.hostAgentName,
        hostAgencyName: s.hostAgencyName,
        buyerName: maskParticipantNameForViewer(
          s.buyerName,
          "buyer",
          viewerSlot,
          effectivePrivacy
        ),
        buyerPhone: isBuyer || isPrivilegedHost ? s.buyerPhone : undefined,
        sellerName: maskParticipantNameForViewer(
          s.sellerName,
          "seller",
          viewerSlot,
          effectivePrivacy
        ),
        sellerPhone:
          isSeller || isPrivilegedHost || canBuyerSeeSellerPhone
            ? s.sellerPhone
            : undefined,
        contractDraft: s.contractDraft,
        minutesVersion: parseMinutesJson(s.minutesJson).version,
        approvalsCount: Object.keys(parseApprovalsJson(s.approvalsJson)).length,
        onlineCount: s.participants.length,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        property: {
          id: s.property.id,
          title: s.property.title,
          district: s.property.district,
          images: s.property.images,
          type: s.property.type,
          userId: s.property.userId,
          agencyId: s.property.agencyId
        },
        createdAt: s.createdAt
      };
    });

    return NextResponse.json({
      success: true,
      count: sanitizedSessions.length,
      sessions: sanitizedSessions
    });
  } catch (error: unknown) {
    console.error("GET /api/neshasst error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست نشست‌های آنلاین" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ایجاد اتاق نشست، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    // STRICT BUSINESS RULE: Buyers CANNOT create Neshasst sessions with anyone.
    if (!canUserCreateNeshasst(user.role)) {
      return NextResponse.json(
        {
          error:
            "متقاضیان مجاز به ایجاد اتاق نشست نیستند. لطفاً از طریق چت با مالک، مشاور یا دپارتمان املاک، درخواست تنظیم نشست دهید."
        },
        { status: 403 }
      );
    }

    if (user.role !== "admin") {
      const neshasstEnabled = await isCmsFeatureEnabled("enableNeshasst");
      if (!neshasstEnabled) {
        return NextResponse.json(
          { error: "سرویس اتاق نشست آنلاین قرارداد به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است." },
          { status: 503 }
        );
      }
    }

    const rateCheck = checkRateLimit(`neshasst-create:${user.id}`, 12, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های ایجاد نشست بیش از سقف مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      propertyId?: number | string;
      scheduledDate?: string;
      scheduledTime?: string;
      buyerId?: string;
      buyerContact?: string;
      privacyMode?: string;
      contractDraft?: string;
    };

    const parsedPropertyId =
      typeof body.propertyId === "number"
        ? body.propertyId
        : parseInt(String(body.propertyId || ""), 10);
    if (isNaN(parsedPropertyId) || parsedPropertyId <= 0 || !body.scheduledDate || !body.scheduledTime) {
      return NextResponse.json(
        { error: "انتخاب فایل ملکی و تعیین تاریخ و ساعت نشست الزامی است." },
        { status: 400 }
      );
    }

    const prop = await prisma.property.findUnique({
      where: { id: parsedPropertyId },
      include: {
        user: { select: { id: true, fullName: true, phone: true, contact: true, role: true } }
      }
    });

    if (!prop) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    // Strict ownership/management authorization on the property
    const isAdmin = user.role === "admin";
    const isOwnerSeller =
      (user.role === "seller" || user.role === "developer") &&
      Boolean(prop.userId && prop.userId === user.id);
    const isAssignedAgent =
      user.role === "agent" &&
      (prop.userId === user.id ||
        (Boolean(user.phone) && prop.agentPhone === user.phone) ||
        (Boolean(user.contact) && prop.agentPhone === user.contact));
    const isAgencyManager =
      user.role === "agency" && Boolean(user.agencyId && prop.agencyId === user.agencyId);

    if (!isAdmin && !isOwnerSeller && !isAssignedAgent && !isAgencyManager) {
      return NextResponse.json(
        { error: "شما تنها برای فایل‌های ملکی متعلق به خود یا تحت مدیریتتان مجاز به تنظیم نشست هستید." },
        { status: 403 }
      );
    }

    // Resolve invited buyer
    let buyerUser: {
      id: string;
      fullName: string;
      phone: string | null;
      contact: string;
    } | null = null;

    if (body.buyerId && String(body.buyerId).trim()) {
      buyerUser = await prisma.user.findUnique({
        where: { id: String(body.buyerId).trim() },
        select: { id: true, fullName: true, phone: true, contact: true }
      });
    } else if (body.buyerContact && String(body.buyerContact).trim()) {
      const raw = String(body.buyerContact).trim();
      const norm = raw.includes("@") ? raw.toLowerCase() : normalizeIranMobile(raw);
      buyerUser = await prisma.user.findFirst({
        where: {
          OR: [{ contact: norm }, { phone: norm }, { email: norm }]
        },
        select: { id: true, fullName: true, phone: true, contact: true }
      });
    }

    if (!buyerUser) {
      return NextResponse.json(
        {
          error:
            "خریدار / متقاضی با این مشخصات در سامانه یه‌خونه یافت نشد. لطفاً یکی از متقاضیان چت یا شماره تماس ثبت‌نام‌شده را وارد کنید."
        },
        { status: 404 }
      );
    }

    if (buyerUser.id === user.id && !isAdmin) {
      return NextResponse.json(
        { error: "امکان تنظیم نشست با حساب کاربری خودتان وجود ندارد." },
        { status: 400 }
      );
    }

    // Determine roomMode & privacyMode strictly by creator role
    let roomMode: NeshasstRoomMode = "agency_4p";
    let privacyMode: NeshasstPrivacyMode = "full_av";
    let hostAgentName = user.fullName;
    let hostAgencyName = prop.agencyName || "دپارتمان املاک";
    let sellerId: string | null = prop.userId || null;
    let sellerName = prop.user?.fullName || prop.agentName || "مالک / سازنده";
    let sellerPhone = prop.user?.phone || prop.user?.contact || prop.agentPhone || "ثبت‌نشده";

    if (user.role === "seller" || user.role === "developer") {
      // Direct 2-party Owner/Developer ↔ Buyer session (no intermediary, always full_av)
      roomMode = "direct_2p";
      privacyMode = "full_av";
      hostAgentName = "نشست مستقیم بدون واسطه";
      hostAgencyName = "معامله مستقیم مالک و متقاضی";
      sellerId = user.id;
      sellerName = user.fullName;
      sellerPhone = user.phone || user.contact;
    } else {
      // Brokerage session (Agent / Agency Manager / Admin): supports all 3 privacy modes!
      roomMode = "agency_4p";
      privacyMode = normalizePrivacyMode(body.privacyMode);
      hostAgentName = user.role === "agent" ? user.fullName : prop.agentName || user.fullName;
      hostAgencyName =
        user.role === "agency"
          ? prop.agencyName || user.fullName
          : prop.agencyName || "دپارتمان املاک";
      // Keep seller/owner distinction clean — agent/agency are NOT renamed as "مالک"
      if (prop.user && (prop.user.role === "seller" || prop.user.role === "developer")) {
        sellerId = prop.user.id;
        sellerName = prop.user.fullName;
        sellerPhone = prop.user.phone || prop.user.contact;
      } else {
        sellerId = null;
        sellerName = "فروشنده / مالک معرفی‌شده";
        sellerPhone = "ثبت‌نشده";
      }
    }

    const scheduledDate = String(body.scheduledDate).trim().slice(0, 40);
    const scheduledTime = String(body.scheduledTime).trim().slice(0, 20);

    const session = await prisma.neshasstSession.create({
      data: {
        propertyId: prop.id,
        title: `نشست بررسی قرارداد ${prop.title}`,
        propertyAddress: prop.address,
        scheduledDate,
        scheduledTime,
        status: "scheduled",
        roomMode,
        privacyMode,
        hostUserId: user.id,
        isLocked: false,
        hostAgentName,
        hostAgencyName,
        buyerName: buyerUser.fullName,
        buyerPhone: buyerUser.phone || buyerUser.contact,
        buyerId: buyerUser.id,
        sellerName,
        sellerPhone,
        sellerId,
        contractDraft: body.contractDraft
          ? String(body.contractDraft).trim().slice(0, 4000)
          : `پیش‌نویس قرارداد ${prop.type} با شروط مرضی‌الطرفین`
      }
    });

    // Notify invited buyer & (for agency sessions) the seller if different from creator
    const modeNote =
      privacyMode === "audio_only_disguised"
        ? " (حالت صوتی ناشناس با قطع تصویر و تغییر صدای طرفین)"
        : privacyMode === "audio_only_clear"
        ? " (حالت صوتی بدون تصویر برای خریدار و فروشنده)"
        : "";

    const notifications: Array<{
      userId: string;
      type: string;
      title: string;
      message: string;
      propertyId: number;
    }> = [
      {
        userId: buyerUser.id,
        type: "neshasst_scheduled",
        title: "دعوت به اتاق نشست آنلاین قرارداد",
        message: `برای فایل «${prop.title}» در تاریخ ${scheduledDate} ساعت ${scheduledTime} یک اتاق نشست آنلاین تنظیم شد${modeNote}.`,
        propertyId: prop.id
      }
    ];

    if (sellerId && sellerId !== user.id && sellerId !== buyerUser.id) {
      notifications.push({
        userId: sellerId,
        type: "neshasst_scheduled",
        title: "دعوت به اتاق نشست آنلاین قرارداد",
        message: `توسط ${hostAgencyName} برای فایل «${prop.title}» در تاریخ ${scheduledDate} ساعت ${scheduledTime} یک اتاق نشست آنلاین تنظیم شد${modeNote}.`,
        propertyId: prop.id
      });
    }

    await prisma.notification.createMany({ data: notifications }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "اتاق نشست آنلاین با موفقیت ایجاد شد و اعلان دعوت برای طرفین ارسال گردید.",
      session: {
        ...session,
        sellerPhone: user.role === "buyer" ? undefined : session.sellerPhone
      }
    });
  } catch (error: unknown) {
    console.error("POST /api/neshasst error:", error);
    return NextResponse.json({ error: "خطا در ایجاد اتاق نشست آنلاین" }, { status: 500 });
  }
}
