import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type AnalyticsRange = "24h" | "7d" | "30d";

function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatLocalHourKey(d: Date): string {
  return `${formatLocalDateKey(d)}-${String(d.getHours()).padStart(2, "0")}`;
}

function toPersianWeekdayDay(d: Date): { label: string; shortLabel: string } {
  try {
    const label = new Intl.DateTimeFormat("fa-IR", {
      weekday: "short",
      month: "short",
      day: "numeric"
    }).format(d);
    const shortLabel = new Intl.DateTimeFormat("fa-IR", {
      month: "numeric",
      day: "numeric"
    }).format(d);
    return { label, shortLabel };
  } catch {
    const fallback = `${d.getMonth() + 1}/${d.getDate()}`;
    return { label: fallback, shortLabel: fallback };
  }
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range");
    const range: AnalyticsRange =
      rawRange === "24h" || rawRange === "30d" ? rawRange : "7d";
    const propertyIdParam = searchParams.get("propertyId");
    const requestedPropId =
      propertyIdParam && propertyIdParam !== "all"
        ? parseInt(propertyIdParam, 10)
        : null;

    // Scope properties based on user role
    let whereClause: Record<string, unknown> = { userId: user.id };
    if (user.role === "admin") {
      whereClause = {};
    } else if (user.role === "agency" && user.agencyId) {
      whereClause = {
        OR: [{ userId: user.id }, { agencyId: user.agencyId }]
      };
    }

    const ownedProperties = await prisma.property.findMany({
      where: whereClause,
      select: {
        id: true,
        title: true,
        district: true,
        type: true,
        viewsCount: true,
        createdAt: true,
        _count: {
          select: { favorites: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const ownedIds = ownedProperties.map((p) => p.id);
    const selectedIds =
      requestedPropId && ownedIds.includes(requestedPropId)
        ? [requestedPropId]
        : ownedIds;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);

    // Fetch raw view events for the last 30 days (covers 24h, 7d, 30d + today/yesterday)
    const thirtyDaysAgo = new Date(startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000);
    let viewRows: Array<{ propertyId: number; createdAt: Date }> = [];

    if (ownedIds.length > 0) {
      if (prisma.propertyView) {
        viewRows = await prisma.propertyView.findMany({
          where: {
            propertyId: { in: ownedIds },
            createdAt: { gte: thirtyDaysAgo }
          },
          select: {
            propertyId: true,
            createdAt: true
          }
        });
      } else {
        const rawRows = await prisma.$queryRaw<
          Array<{ propertyId: number; createdAt: string }>
        >`
          SELECT propertyId, createdAt
          FROM PropertyView
          WHERE createdAt >= ${thirtyDaysAgo.toISOString()}
        `;
        const ownedSet = new Set(ownedIds);
        viewRows = rawRows
          .filter((r) => ownedSet.has(Number(r.propertyId)))
          .map((r) => ({
            propertyId: Number(r.propertyId),
            createdAt: new Date(r.createdAt)
          }));
      }
    }

    // Build per-property todayViews map
    const todayByProperty = new Map<number, number>();
    for (const row of viewRows) {
      if (row.createdAt >= startOfToday) {
        todayByProperty.set(
          row.propertyId,
          (todayByProperty.get(row.propertyId) || 0) + 1
        );
      }
    }

    // Filter view rows to selected properties
    const selectedSet = new Set(selectedIds);
    const filteredViews = viewRows.filter((v) => selectedSet.has(v.propertyId));

    let todayViews = 0;
    let yesterdayViews = 0;
    for (const v of filteredViews) {
      if (v.createdAt >= startOfToday) {
        todayViews += 1;
      } else if (v.createdAt >= startOfYesterday && v.createdAt < startOfToday) {
        yesterdayViews += 1;
      }
    }

    // Build continuous time series buckets
    const series: Array<{
      key: string;
      label: string;
      shortLabel: string;
      views: number;
    }> = [];

    if (range === "24h") {
      const countsByHour = new Map<string, number>();
      const start24h = new Date(now.getTime() - 23 * 60 * 60 * 1000);
      start24h.setMinutes(0, 0, 0);

      for (const v of filteredViews) {
        if (v.createdAt >= start24h) {
          const hk = formatLocalHourKey(v.createdAt);
          countsByHour.set(hk, (countsByHour.get(hk) || 0) + 1);
        }
      }

      for (let i = 0; i < 24; i++) {
        const slot = new Date(start24h.getTime() + i * 60 * 60 * 1000);
        const hk = formatLocalHourKey(slot);
        const hourFa = slot.getHours().toLocaleString("fa-IR").padStart(2, "۰");
        const isCurrent = i === 23;
        series.push({
          key: hk,
          label: isCurrent ? `ساعت ${hourFa}:۰۰ (اکنون)` : `ساعت ${hourFa}:۰۰`,
          shortLabel: `${hourFa}:۰۰`,
          views: countsByHour.get(hk) || 0
        });
      }
    } else {
      const days = range === "30d" ? 30 : 7;
      const countsByDay = new Map<string, number>();
      const startDay = new Date(startOfToday.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

      for (const v of filteredViews) {
        if (v.createdAt >= startDay) {
          const dk = formatLocalDateKey(v.createdAt);
          countsByDay.set(dk, (countsByDay.get(dk) || 0) + 1);
        }
      }

      for (let i = 0; i < days; i++) {
        const slot = new Date(startDay.getTime() + i * 24 * 60 * 60 * 1000);
        const dk = formatLocalDateKey(slot);
        const { label, shortLabel } = toPersianWeekdayDay(slot);
        const isToday = i === days - 1;
        series.push({
          key: dk,
          label: isToday ? `امروز (${label})` : label,
          shortLabel: isToday ? "امروز" : shortLabel,
          views: countsByDay.get(dk) || 0
        });
      }
    }

    const periodViews = series.reduce((acc, pt) => acc + pt.views, 0);
    const selectedProps = ownedProperties.filter((p) => selectedSet.has(p.id));
    const totalAllTimeViews = selectedProps.reduce((acc, p) => acc + (p.viewsCount || 0), 0);
    const totalBookmarks = selectedProps.reduce((acc, p) => acc + (p._count?.favorites || 0), 0);

    const propertiesSummary = ownedProperties
      .map((p) => ({
        id: p.id,
        title: p.title,
        district: p.district,
        type: p.type,
        viewsCount: p.viewsCount || 0,
        todayViews: todayByProperty.get(p.id) || 0,
        bookmarksCount: p._count?.favorites || 0
      }))
      .sort((a, b) => b.todayViews - a.todayViews || b.viewsCount - a.viewsCount);

    return NextResponse.json({
      success: true,
      range,
      selectedPropertyId:
        requestedPropId && ownedIds.includes(requestedPropId) ? requestedPropId : "all",
      summary: {
        todayViews,
        yesterdayViews,
        periodViews,
        totalAllTimeViews,
        totalBookmarks,
        postsCount: ownedProperties.length
      },
      series,
      properties: propertiesSummary
    });
  } catch (error) {
    console.error("GET /api/analytics/views error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت آمار بازدید آگهی‌ها" },
      { status: 500 }
    );
  }
}
