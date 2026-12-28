import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { canUserCreateNeshasst } from "@/lib/neshasstAuth";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }
    const modBlock = await requireModule("neshasst", { userRole: user.role, write: true });
    if (modBlock) return modBlock;
    if (!canUserCreateNeshasst(user.role)) {
      return NextResponse.json(
        { error: "متقاضیان مجاز به ایجاد اتاق نشست نیستند." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const propertyIdParam = searchParams.get("propertyId");

    if (!propertyIdParam) {
      // Return properties this host is allowed to schedule a Neshasst on
      const whereClause: Record<string, unknown> = {};
      if (user.role === "admin") {
        // all properties
      } else if (user.role === "agency" && user.agencyId) {
        whereClause.OR = [{ agencyId: user.agencyId }, { userId: user.id }];
      } else if (user.role === "agent") {
        const ors: Array<Record<string, unknown>> = [{ userId: user.id }];
        if (user.phone) ors.push({ agentPhone: user.phone });
        if (user.contact) ors.push({ agentPhone: user.contact });
        whereClause.OR = ors;
      } else {
        whereClause.userId = user.id;
      }

      const properties = await prisma.property.findMany({
        where: whereClause,
        select: { id: true, title: true, district: true, type: true },
        orderBy: { createdAt: "desc" },
        take: 100
      });

      return NextResponse.json({ success: true, properties });
    }

    const propId = Number(propertyIdParam);
    if (!Number.isInteger(propId) || propId <= 0) {
      return NextResponse.json({ error: "شناسه آگهی نامعتبر است." }, { status: 400 });
    }

    const prop = await prisma.property.findUnique({
      where: { id: propId },
      select: { id: true, userId: true, agencyId: true, agentPhone: true }
    });
    if (!prop) {
      return NextResponse.json({ error: "آگهی یافت نشد." }, { status: 404 });
    }

    const allowed =
      user.role === "admin" ||
      prop.userId === user.id ||
      (user.role === "agency" && Boolean(user.agencyId && prop.agencyId === user.agencyId)) ||
      (user.role === "agent" &&
        ((Boolean(user.phone) && prop.agentPhone === user.phone) ||
          (Boolean(user.contact) && prop.agentPhone === user.contact)));
    if (!allowed) {
      return NextResponse.json({ error: "دسترسی غیرمجاز به مخاطبین این آگهی." }, { status: 403 });
    }

    const convs = await prisma.chatConversation.findMany({
      where: { propertyId: propId },
      include: {
        buyer: { select: { id: true, fullName: true, contact: true, phone: true } }
      },
      orderBy: { updatedAt: "desc" },
      take: 40
    });

    const seen = new Set<string>();
    const buyers: Array<{ id: string; fullName: string; contact: string }> = [];
    for (const c of convs) {
      if (!c.buyer || seen.has(c.buyer.id) || c.buyer.id === user.id) continue;
      seen.add(c.buyer.id);
      buyers.push({
        id: c.buyer.id,
        fullName: c.buyer.fullName,
        contact: c.buyer.phone || c.buyer.contact
      });
    }

    return NextResponse.json({ success: true, buyers });
  } catch (error) {
    console.error("GET /api/neshasst/candidates error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست گزینه‌ها." }, { status: 500 });
  }
}
