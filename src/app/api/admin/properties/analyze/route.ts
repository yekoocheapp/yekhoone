import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import { requireModule } from "@/lib/modules/moduleGuard";
import { runShadowModerationForProperty } from "@/lib/aiModerationLite";

/**
 * POST /api/admin/properties/analyze
 * Runs an experimental SHADOW-MODE scan across existing properties (or a single propertyId).
 * NEVER changes moderationStatus — only computes riskScore, verdict, and Persian reasons.
 */
export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const modBlock = await requireModule("aiModeration", {
      userRole: auth.user?.role ?? null,
      write: true,
    });
    if (modBlock) return modBlock;

    let singlePropertyId: number | null = null;
    try {
      const body = await request.json();
      if (body && body.propertyId !== undefined && body.propertyId !== null) {
        const parsed = Number(body.propertyId);
        if (Number.isFinite(parsed) && parsed > 0) {
          singlePropertyId = parsed;
        }
      }
    } catch {
      // Empty body => scan recent batch
    }

    if (singlePropertyId) {
      const analysis = await runShadowModerationForProperty(singlePropertyId);
      if (!analysis) {
        return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        scanned: 1,
        analysis
      });
    }

    const targets = await prisma.property.findMany({
      select: { id: true },
      orderBy: { createdAt: "desc" },
      take: 200
    });

    let scanned = 0;
    let flagged = 0;
    for (const item of targets) {
      const res = await runShadowModerationForProperty(item.id);
      if (res) {
        scanned++;
        if (res.verdict !== "approve") flagged++;
      }
    }

    return NextResponse.json({
      success: true,
      mode: "shadow",
      scanned,
      flagged,
      message: `${scanned} آگهی در حالت سایه (آزمایشی) بررسی شد؛ ${flagged} مورد دارای هشدار ریسک بود (هیچ آگهی‌ای تغییر وضعیت نداد).`
    });
  } catch (error) {
    console.error("POST /api/admin/properties/analyze error:", error);
    return NextResponse.json({ error: "خطا در اجرای اسکن آزمایشی آگهی‌ها" }, { status: 500 });
  }
}
