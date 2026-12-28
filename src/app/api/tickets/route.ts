import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseAttachmentList, sanitizeAttachmentList } from "@/lib/reportEvidence";

const VALID_CATEGORIES = [
  "appeal_property",
  "appeal_account",
  "payment_issue",
  "bug",
  "general_complaint",
];

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const modBlock = await requireModule("supportTickets", {
      userRole: user.role,
      write: false,
    });
    if (modBlock) return modBlock;

    const tickets = await prisma.supportTicket.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      success: true,
      tickets: tickets.map((t) => ({
        ...t,
        attachmentFiles: parseAttachmentList(t.attachmentFiles),
      })),
    });
  } catch (error) {
    console.error("GET /api/tickets error:", error);
    return NextResponse.json({ error: "خطا در واکشی تیکت‌ها و اعتراضات." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ثبت شکایت یا اعتراض لطفاً ابتدا وارد حساب شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("supportTickets", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const rate = checkRateLimit(`tickets:${user.id}`, 6, 60 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های ثبت‌شده شما به سقف مجاز رسیده است." },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      category?: string;
      targetType?: string;
      targetId?: string | number;
      subject?: string;
      description?: string;
      attachmentFiles?: unknown;
    };

    const category = body.category && VALID_CATEGORIES.includes(body.category)
      ? body.category
      : "general_complaint";
    const subject = String(body.subject || "").trim().slice(0, 160);
    const description = String(body.description || "").trim().slice(0, 2000);

    if (subject.length < 3) {
      return NextResponse.json({ error: "عنوان درخواست باید حداقل ۳ کاراکتر باشد." }, { status: 400 });
    }
    if (description.length < 10) {
      return NextResponse.json(
        { error: "توضیحات درخواست باید حداقل ۱۰ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const cleanTargetId = body.targetId !== undefined && body.targetId !== null
      ? String(body.targetId).trim().slice(0, 120)
      : null;
    const cleanTargetType =
      body.targetType && ["property", "account", "invoice", "other"].includes(body.targetType)
        ? body.targetType
        : category === "appeal_property"
        ? "property"
        : category === "appeal_account"
        ? "account"
        : category === "payment_issue"
        ? "invoice"
        : "other";

    // If appealing a specific property, verify ownership
    if (category === "appeal_property" && cleanTargetId) {
      const propId = Number(cleanTargetId);
      if (Number.isInteger(propId) && propId > 0) {
        const prop = await prisma.property.findUnique({
          where: { id: propId },
          select: { userId: true },
        });
        if (!prop || prop.userId !== user.id) {
          return NextResponse.json(
            { error: "شما فقط مجاز به ثبت اعتراض برای آگهی‌های متعلق به خودتان هستید." },
            { status: 403 }
          );
        }
      }
    }

    const cleanAttachments = sanitizeAttachmentList(body.attachmentFiles);

    const ticket = await prisma.supportTicket.create({
      data: {
        userId: user.id,
        category,
        targetType: cleanTargetType,
        targetId: cleanTargetId || null,
        subject,
        description,
        attachmentFiles: cleanAttachments.length > 0 ? JSON.stringify(cleanAttachments) : null,
        status: "open",
      },
    });

    return NextResponse.json(
      {
        success: true,
        ticket: { ...ticket, attachmentFiles: cleanAttachments },
        message: "درخواست شما با موفقیت ثبت شد و پس از بررسی، پاسخ از طریق پشتیبانی یه‌خونه ارسال می‌شود.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/tickets error:", error);
    return NextResponse.json({ error: "خطا در ثبت شکایت یا اعتراض." }, { status: 500 });
  }
}
