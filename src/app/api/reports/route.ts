import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { evaluatePropertyReports } from "@/lib/aiModerationLite";

const VALID_TARGET_TYPES = ["property", "user", "agency"];
const VALID_REASONS = [
  "fraud",
  "incorrect_price",
  "duplicate",
  "inappropriate",
  "non_responsive",
  "other"
];

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ثبت گزارش تخلف، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    // Rate limiting: max 10 reports per 15 minutes per authenticated user
    const rateCheck = checkRateLimit(`reports:${user.id}`, 10, 900000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد گزارش‌های ثبت‌شده شما به سقف مجاز رسیده است. لطفاً ۱۵ دقیقه دیگر تلاش فرمایید." },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString(),
          },
        }
      );
    }

    const body = await request.json();
    const { targetType, targetId, reason, description } = body || {};

    if (!targetType || !VALID_TARGET_TYPES.includes(targetType)) {
      return NextResponse.json(
        { error: "نوع موجودیت مورد گزارش نامعتبر است (مقادیر مجاز: property, user, agency)." },
        { status: 400 }
      );
    }

    if (!targetId || typeof targetId !== "string" && typeof targetId !== "number") {
      return NextResponse.json({ error: "شناسه مورد گزارش الزامی است." }, { status: 400 });
    }

    const cleanTargetId = String(targetId).trim();

    if (!reason || !VALID_REASONS.includes(reason)) {
      return NextResponse.json(
        { error: "دلیل گزارش تخلف نامعتبر است." },
        { status: 400 }
      );
    }

    // Verify that target entity actually exists in the database
    if (targetType === "property") {
      const numId = Number(cleanTargetId);
      if (isNaN(numId)) {
        return NextResponse.json({ error: "شناسه فایل ملکی نامعتبر است." }, { status: 400 });
      }
      const propExists = await prisma.property.findUnique({ where: { id: numId } });
      if (!propExists) {
        return NextResponse.json({ error: "فایل ملکی مورد نظر در سامانه یافت نشد." }, { status: 404 });
      }
    } else if (targetType === "user") {
      const userExists = await prisma.user.findUnique({ where: { id: cleanTargetId } });
      if (!userExists) {
        return NextResponse.json({ error: "کاربر مورد نظر در سامانه یافت نشد." }, { status: 404 });
      }
    } else if (targetType === "agency") {
      const agencyExists = await prisma.agency.findUnique({ where: { id: cleanTargetId } });
      if (!agencyExists) {
        return NextResponse.json({ error: "دپارتمان املاک مورد نظر در سامانه یافت نشد." }, { status: 404 });
      }
    }

    // Anti-spam / duplicate prevention: single active pending report per user per target
    const existingPendingReport = await prisma.report.findFirst({
      where: {
        reporterId: user.id,
        targetType,
        targetId: cleanTargetId,
        status: { in: ["pending", "reviewing"] }
      }
    });

    if (existingPendingReport) {
      return NextResponse.json(
        { error: "گزارش پیشین شما برای این مورد در حال حاضر در دست بررسی توسط کارشناسان حقوقی است." },
        { status: 409 }
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType,
        targetId: cleanTargetId,
        reason,
        description: description ? String(description).trim().slice(0, 1000) : null,
        status: "pending"
      }
    });

    if (targetType === "property") {
      const propId = Number(cleanTargetId);
      if (!isNaN(propId)) {
        void evaluatePropertyReports(propId).catch((err) => {
          console.error("evaluatePropertyReports background error:", err);
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "گزارش شما با موفقیت ثبت شد و در صف ممیزی واحد حقوقی و نظارت قرار گرفت.",
      reportId: report.id
    }, { status: 201 });
  } catch (error: unknown) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json({ error: "خطایی هنگام ثبت گزارش رخ داد." }, { status: 500 });
  }
}
