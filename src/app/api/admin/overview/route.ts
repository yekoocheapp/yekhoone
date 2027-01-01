import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";

function calcGrowthPercent(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current <= 0 ? 0 : null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

function getTehranDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function getTehranShortLabel(date: Date): string {
  return new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    month: "numeric",
    day: "numeric"
  }).format(date);
}

function normalizeDistrictLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

async function getPostgresDatabaseSizeBytes(): Promise<number> {
  try {
    const rows = await prisma.$queryRaw<Array<{ size: bigint | number | string }>>`
      SELECT pg_database_size(current_database()) AS size
    `;
    const raw = rows[0]?.size;
    const num = typeof raw === "bigint" ? Number(raw) : Number(raw || 0);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

async function getDirectorySizeBytes(dirPath: string, maxFiles = 10_000): Promise<number> {
  let total = 0;
  let seen = 0;

  async function walk(current: string) {
    if (seen >= maxFiles) return;
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (seen >= maxFiles) break;
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        seen += 1;
        try {
          const stat = await fs.stat(fullPath);
          total += stat.size;
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  await walk(dirPath);
  return total;
}


export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("admin:overview");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const url = new URL(request.url);
    const rangeParam = url.searchParams.get("range");
    const range: "7d" | "30d" = rangeParam === "30d" ? "30d" : "7d";
    const rangeDays = range === "30d" ? 30 : 7;

    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const oneDayAgo = new Date(now.getTime() - dayMs);
    const sevenDaysAgo = new Date(now.getTime() - 7 * dayMs);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * dayMs);
    const rangeStart = new Date(now.getTime() - rangeDays * dayMs);
    const prevRangeStart = new Date(now.getTime() - rangeDays * 2 * dayMs);

    const cwd = process.cwd();

    // Run independent Prisma aggregations and filesystem checks in parallel
    const [
      // Users
      totalUsers,
      verifiedUsers,
      usersNewInRange,
      usersNewPrevRange,
      dau,
      wau,
      mau,
      totpEnabledUsers,
      totpEnabledAdmins,
      usersByRoleRows,
      recentUserDates,
      refreshTokenPlatforms,
      pushTokenPlatforms,

      // Agencies & Invitations
      totalAgencies,
      verifiedAgencies,
      invitationsByStatus,
      agenciesWithStats,

      // Properties
      totalProperties,
      propertiesNewInRange,
      propertiesNewPrevRange,
      propertiesByModerationRows,
      propertiesByPostKindRows,
      propertiesByTypeRows,
      saleProperties,
      rentProperties,
      barterProperties,
      partnershipProperties,
      oldestPendingProperty,
      propertyQualityRows,
      recentPropertyDates,

      // Engagement & Conversion
      viewsTotal,
      viewsInRange,
      viewsPrevRange,
      recentViewDates,
      favoritesTotal,
      conversationsTotal,
      conversationsInRange,
      messagesTotal,
      messagesInRange,
      unreadMessages,
      approvedPropertiesWithFavs,
      approvedPropertiesWithChats,

      // Sessions & Reports
      sessionsByStatusRows,
      reportsByStatusRows,

      // Role Upgrade Requests
      pendingRoleRequests,

      // Security, Blacklist, Evidence & AI
      blacklistTotal,
      blacklistActive,
      blacklistSmsSent,
      evidenceByTypeRows,
      evidenceLegalHold,
      aiByVerdictRows,
      aiSuspectedRaidCount,
      moderationFeedbackRows,

      // Operations: SavedSearches, Messengers, Delivery Logs
      savedSearchesTotal,
      savedSearchesActiveRows,
      messengerConnectionsRows,
      alertDeliveryRows,

      // Audit Logs
      totalAuditLogs,
      recentAuditLogs,

      // Disk usage
      uploadsBytes,
      evidenceBytes,
      modelsBytes,
      dbBytes
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isVerified: true } }),
      prisma.user.count({ where: { createdAt: { gte: rangeStart } } }),
      prisma.user.count({ where: { createdAt: { gte: prevRangeStart, lt: rangeStart } } }),
      prisma.user.count({ where: { lastSeenAt: { gte: oneDayAgo } } }),
      prisma.user.count({ where: { lastSeenAt: { gte: sevenDaysAgo } } }),
      prisma.user.count({ where: { lastSeenAt: { gte: thirtyDaysAgo } } }),
      prisma.user.count({ where: { totpEnabled: true } }),
      prisma.user.count({ where: { role: "admin", totpEnabled: true } }),
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
      prisma.user.findMany({ where: { createdAt: { gte: rangeStart } }, select: { createdAt: true } }),
      prisma.refreshToken.findMany({
        where: { revokedAt: null, expiresAt: { gt: now }, platform: { not: null } },
        select: { userId: true, platform: true }
      }),
      prisma.devicePushToken.groupBy({
        by: ["platform"],
        where: { isActive: true },
        _count: { _all: true }
      }),

      prisma.agency.count(),
      prisma.agency.count({ where: { isVerified: true } }),
      prisma.agencyInvitation.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.agency.findMany({
        select: {
          id: true,
          name: true,
          isVerified: true,
          _count: { select: { agents: true, properties: true } },
          properties: { select: { moderationStatus: true } }
        }
      }),

      prisma.property.count(),
      prisma.property.count({ where: { createdAt: { gte: rangeStart } } }),
      prisma.property.count({ where: { createdAt: { gte: prevRangeStart, lt: rangeStart } } }),
      prisma.property.groupBy({ by: ["moderationStatus"], _count: { _all: true } }),
      prisma.property.groupBy({ by: ["postKind"], _count: { _all: true } }),
      prisma.property.groupBy({ by: ["propertyType"], _count: { _all: true } }),
      prisma.property.count({ where: { type: "sale" } }),
      prisma.property.count({ where: { type: "rent" } }),
      prisma.property.count({ where: { OR: [{ isBarter: true }, { type: "barter" }] } }),
      prisma.property.count({ where: { OR: [{ isPartnership: true }, { type: "partnership" }] } }),
      prisma.property.findFirst({
        where: { moderationStatus: "pending" },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true }
      }),
      prisma.property.findMany({
        select: {
          moderationStatus: true,
          city: true,
          district: true,
          images: true,
          videoTourUrl: true,
          hasVirtualTour: true,
          locationVisibility: true,
          viewsCount: true
        }
      }),
      prisma.property.findMany({
        where: { createdAt: { gte: rangeStart } },
        select: { createdAt: true }
      }),

      prisma.propertyView.count(),
      prisma.propertyView.count({ where: { createdAt: { gte: rangeStart } } }),
      prisma.propertyView.count({ where: { createdAt: { gte: prevRangeStart, lt: rangeStart } } }),
      prisma.propertyView.findMany({
        where: { createdAt: { gte: rangeStart } },
        select: { createdAt: true }
      }),
      prisma.favorite.count(),
      prisma.chatConversation.count(),
      prisma.chatConversation.count({ where: { createdAt: { gte: rangeStart } } }),
      prisma.chatMessage.count({ where: { deletedForAll: false } }),
      prisma.chatMessage.count({ where: { createdAt: { gte: rangeStart }, deletedForAll: false } }),
      prisma.chatMessage.count({ where: { isRead: false, deletedForAll: false } }),
      prisma.property.count({
        where: { moderationStatus: "approved", favorites: { some: {} } }
      }),
      prisma.property.count({
        where: { moderationStatus: "approved", conversations: { some: {} } }
      }),

      prisma.neshasstSession.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.report.groupBy({ by: ["status"], _count: { _all: true } }),

      prisma.roleUpgradeRequest.count({ where: { status: "pending" } }),

      prisma.blacklistedIdentifier.count(),
      prisma.blacklistedIdentifier.count({ where: { isActive: true } }),
      prisma.blacklistedIdentifier.count({ where: { smsSent: true } }),
      prisma.evidenceRecord.groupBy({ by: ["violationType"], _count: { _all: true } }),
      prisma.evidenceRecord.count({ where: { status: "legal_hold" } }),
      prisma.moderationAnalysis.groupBy({ by: ["verdict"], _count: { _all: true } }),
      prisma.moderationAnalysis.count({ where: { suspectedRaid: true } }),
      prisma.moderationFeedback.findMany({
        select: { aiVerdict: true, humanStatus: true }
      }),

      prisma.savedSearch.count(),
      prisma.savedSearch.findMany({
        where: { isAlertEnabled: true },
        select: { filtersJson: true }
      }),
      prisma.messengerConnection.findMany({
        select: { platform: true, isActive: true }
      }),
      prisma.alertDeliveryLog.groupBy({ by: ["status"], _count: { _all: true } }),

      prisma.auditLog.count(),
      prisma.auditLog.findMany({ take: 10, orderBy: { createdAt: "desc" } }),

      getDirectorySizeBytes(path.join(cwd, "public", "uploads")),
      getDirectorySizeBytes(path.join(cwd, "storage", "evidence")),
      getDirectorySizeBytes(path.join(cwd, "models", "hf-cache")),
      getPostgresDatabaseSizeBytes()
    ]);

    // Users by role (ensure all canonical keys exist)
    const byRole: Record<string, number> = {
      buyer: 0,
      seller: 0,
      developer: 0,
      agent: 0,
      agency: 0,
      admin: 0
    };
    for (const row of usersByRoleRows) {
      byRole[row.role] = row._count._all;
    }

    // Distinct active mobile users by platform
    const androidUsers = new Set<string>();
    const iosUsers = new Set<string>();
    for (const tok of refreshTokenPlatforms) {
      const p = (tok.platform || "").toLowerCase();
      if (p === "android") androidUsers.add(tok.userId);
      else if (p === "ios") iosUsers.add(tok.userId);
    }

    let activePushAndroid = 0;
    let activePushIos = 0;
    let activePushWeb = 0;
    for (const row of pushTokenPlatforms) {
      const p = row.platform.toLowerCase();
      if (p === "android") activePushAndroid += row._count._all;
      else if (p === "ios") activePushIos += row._count._all;
      else activePushWeb += row._count._all;
    }

    // Invitations breakdown
    const invMap: Record<string, number> = {};
    for (const row of invitationsByStatus) {
      invMap[row.status] = row._count._all;
    }

    // Property moderation & postKind breakdown
    const modMap: Record<string, number> = {};
    for (const row of propertiesByModerationRows) {
      modMap[row.moderationStatus] = row._count._all;
    }
    const approvedProperties = modMap.approved || 0;
    const pendingProperties = modMap.pending || 0;
    const rejectedProperties = modMap.rejected || 0;
    const suspendedProperties = modMap.suspended || 0;

    let propertyListingCount = 0;
    let buyerRequestCount = 0;
    for (const row of propertiesByPostKindRows) {
      if (row.postKind === "buyer_request") buyerRequestCount += row._count._all;
      else propertyListingCount += row._count._all;
    }

    const byPropertyType = propertiesByTypeRows
      .map((r) => ({ label: r.propertyType || "سایر", count: r._count._all }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Property quality, geography & supply counts
    let withoutImages = 0;
    let withVideoOrTour = 0;
    let exactLocation = 0;
    let approximateLocation = 0;
    let hiddenLocation = 0;
    let approvedWithViews = 0;

    const districtSupplyMap = new Map<string, { city: string; count: number }>();
    const districtSupplyOnlyMap = new Map<string, number>();
    const citySupplyMap = new Map<string, number>();

    for (const p of propertyQualityRows) {
      let hasImg = false;
      try {
        const parsed = JSON.parse(p.images || "[]");
        hasImg = Array.isArray(parsed) && parsed.length > 0;
      } catch {
        hasImg = false;
      }
      if (!hasImg) withoutImages += 1;
      if (p.hasVirtualTour || Boolean(p.videoTourUrl)) withVideoOrTour += 1;

      if (p.locationVisibility === "exact") exactLocation += 1;
      else if (p.locationVisibility === "hidden") hiddenLocation += 1;
      else approximateLocation += 1;

      if (p.moderationStatus === "approved") {
        if (p.viewsCount > 0) approvedWithViews += 1;

        const city = (p.city || "نامشخص").trim();
        citySupplyMap.set(city, (citySupplyMap.get(city) || 0) + 1);

        const district = normalizeDistrictLabel(p.district || "نامشخص");
        const key = `${city}::${district}`;
        const existing = districtSupplyMap.get(key);
        if (existing) existing.count += 1;
        else districtSupplyMap.set(key, { city, count: 1 });

        districtSupplyOnlyMap.set(district, (districtSupplyOnlyMap.get(district) || 0) + 1);
      }
    }

    const topDistricts = Array.from(districtSupplyMap.entries())
      .map(([key, val]) => ({
        district: key.split("::")[1] || "نامشخص",
        city: val.city,
        count: val.count
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const topCities = Array.from(citySupplyMap.entries())
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Supply vs Demand Gap (from active SavedSearches)
    const demandByDistrict = new Map<string, number>();
    for (const s of savedSearchesActiveRows) {
      try {
        const parsed = JSON.parse(s.filtersJson || "{}") as Record<string, unknown>;
        const rawDistricts: string[] = [];
        if (typeof parsed.district === "string" && parsed.district.trim()) {
          rawDistricts.push(parsed.district);
        }
        if (typeof parsed.q === "string" && parsed.q.trim() && rawDistricts.length === 0) {
          rawDistricts.push(parsed.q);
        }
        if (Array.isArray(parsed.districts)) {
          for (const d of parsed.districts) {
            if (typeof d === "string" && d.trim()) rawDistricts.push(d);
          }
        }
        for (const d of rawDistricts) {
          const norm = normalizeDistrictLabel(d);
          if (norm.length >= 2 && norm.length <= 40) {
            demandByDistrict.set(norm, (demandByDistrict.get(norm) || 0) + 1);
          }
        }
      } catch {
        // ignore malformed saved search filter
      }
    }

    const supplyDemandGap = Array.from(demandByDistrict.entries())
      .map(([district, demandCount]) => {
        const supplyCount = districtSupplyOnlyMap.get(district) || 0;
        const gapScore = Number((demandCount / Math.max(supplyCount, 1)).toFixed(2));
        return { district, demandCount, supplyCount, gapScore };
      })
      .sort((a, b) => b.gapScore - a.gapScore || b.demandCount - a.demandCount)
      .slice(0, 5);

    // Top Agencies Leaderboard
    const topAgencies = agenciesWithStats
      .map((ag) => {
        let approved = 0;
        let rejected = 0;
        for (const pr of ag.properties) {
          if (pr.moderationStatus === "approved") approved += 1;
          else if (pr.moderationStatus === "rejected" || pr.moderationStatus === "suspended") {
            rejected += 1;
          }
        }
        const total = ag._count.properties;
        const rejectionRate = total > 0 ? Math.round((rejected / total) * 100) : 0;
        return {
          id: ag.id,
          name: ag.name,
          isVerified: ag.isVerified,
          agentsCount: ag._count.agents,
          approvedProperties: approved,
          rejectedProperties: rejected,
          totalProperties: total,
          rejectionRate
        };
      })
      .sort((a, b) => b.approvedProperties - a.approvedProperties || b.agentsCount - a.agentsCount)
      .slice(0, 5);

    // Sessions & Reports
    const sessionMap: Record<string, number> = {};
    let totalNeshasstSessions = 0;
    for (const row of sessionsByStatusRows) {
      sessionMap[row.status] = row._count._all;
      totalNeshasstSessions += row._count._all;
    }

    const reportMap: Record<string, number> = {};
    let totalReports = 0;
    for (const row of reportsByStatusRows) {
      reportMap[row.status] = row._count._all;
      totalReports += row._count._all;
    }

    // Evidence breakdown
    const evidenceMap: Record<string, number> = {};
    let totalEvidence = 0;
    for (const row of evidenceByTypeRows) {
      evidenceMap[row.violationType] = row._count._all;
      totalEvidence += row._count._all;
    }

    // AI Risk Distribution
    const aiMap: Record<string, number> = {};
    let totalAnalyzed = 0;
    for (const row of aiByVerdictRows) {
      aiMap[row.verdict] = row._count._all;
      totalAnalyzed += row._count._all;
    }

    // AI vs Human Agreement Rate
    let comparedCount = 0;
    let agreementCount = 0;
    let falsePositives = 0;
    let falseNegatives = 0;
    for (const fb of moderationFeedbackRows) {
      if (!fb.aiVerdict) continue;
      if (fb.humanStatus !== "approved" && fb.humanStatus !== "rejected" && fb.humanStatus !== "suspended") {
        continue;
      }
      comparedCount += 1;
      const aiRisky = fb.aiVerdict === "hold_soft" || fb.aiVerdict === "block_pending_review";
      const humanRejected = fb.humanStatus === "rejected" || fb.humanStatus === "suspended";
      if (aiRisky === humanRejected) agreementCount += 1;
      else if (aiRisky && !humanRejected) falsePositives += 1;
      else if (!aiRisky && humanRejected) falseNegatives += 1;
    }
    const agreementRate =
      comparedCount > 0 ? Math.round((agreementCount / comparedCount) * 100) : null;

    // Messenger connections & Alert delivery health
    let connActive = 0;
    let connTelegram = 0;
    let connBale = 0;
    let connWhatsapp = 0;
    let connEitaa = 0;
    for (const c of messengerConnectionsRows) {
      if (!c.isActive) continue;
      connActive += 1;
      const p = c.platform.toLowerCase();
      if (p === "telegram") connTelegram += 1;
      else if (p === "bale") connBale += 1;
      else if (p === "whatsapp") connWhatsapp += 1;
      else if (p === "eitaa") connEitaa += 1;
    }

    const delMap: Record<string, number> = {};
    let delTotal = 0;
    for (const row of alertDeliveryRows) {
      delMap[row.status] = row._count._all;
      delTotal += row._count._all;
    }
    const delSent = delMap.sent || 0;
    const delFailed = delMap.failed || 0;
    const delSkipped = delMap.skipped || 0;
    const attemptedCount = delSent + delFailed;
    const failureRate = attemptedCount > 0 ? Math.round((delFailed / attemptedCount) * 100) : 0;

    // Daily Time Series (oldest -> today in Tehran timezone)
    const buckets = new Map<
      string,
      { dateKey: string; label: string; users: number; properties: number; views: number }
    >();
    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * dayMs);
      const key = getTehranDateKey(d);
      buckets.set(key, {
        dateKey: key,
        label: getTehranShortLabel(d),
        users: 0,
        properties: 0,
        views: 0
      });
    }
    for (const u of recentUserDates) {
      const b = buckets.get(getTehranDateKey(u.createdAt));
      if (b) b.users += 1;
    }
    for (const p of recentPropertyDates) {
      const b = buckets.get(getTehranDateKey(p.createdAt));
      if (b) b.properties += 1;
    }
    for (const v of recentViewDates) {
      const b = buckets.get(getTehranDateKey(v.createdAt));
      if (b) b.views += 1;
    }
    const timeSeries = Array.from(buckets.values());

    // Oldest pending moderation age (SLA indicator)
    const oldestPendingHours = oldestPendingProperty
      ? Math.max(0, Math.round((now.getTime() - oldestPendingProperty.createdAt.getTime()) / (60 * 60 * 1000)))
      : null;

    // Smart Anomalies Banner
    const anomalies: Array<{
      id: string;
      severity: "critical" | "warning" | "info";
      title: string;
      detail: string;
      targetTab: string;
    }> = [];

    if (aiSuspectedRaidCount > 0) {
      anomalies.push({
        id: "suspected_raid",
        severity: "critical",
        title: `هشدار خرابکاری احتمالی (${aiSuspectedRaidCount} مورد)`,
        detail: "گزارش‌های هماهنگ از حساب‌های تازه‌ساخته شناسایی شده است.",
        targetTab: "properties"
      });
    }
    if ((aiMap.block_pending_review || 0) > 0) {
      anomalies.push({
        id: "ai_high_risk",
        severity: "critical",
        title: `${aiMap.block_pending_review} آگهی پرریسک در انتظار بررسی فوری`,
        detail: "سیستم ممیزی هوشمند ریسک بالا ثبت کرده است.",
        targetTab: "properties"
      });
    }
    if (failureRate >= 10 && delFailed >= 3) {
      anomalies.push({
        id: "alert_delivery_failure",
        severity: "warning",
        title: `نرخ خطای بالای ارسال ربات‌ها (${failureRate}٪)`,
        detail: `${delFailed} اعلان ناموفق ثبت شده؛ توکن پیام‌رسان‌ها را بررسی کنید.`,
        targetTab: "alerts"
      });
    }
    if (pendingProperties >= 5 || (oldestPendingHours !== null && oldestPendingHours >= 24)) {
      anomalies.push({
        id: "moderation_sla",
        severity: "warning",
        title: "تجمع یا تأخیر در صف ممیزی املاک",
        detail:
          oldestPendingHours !== null && oldestPendingHours >= 24
            ? `${pendingProperties} آگهی معلق — قدیمی‌ترین مورد ${oldestPendingHours} ساعت در صف است.`
            : `${pendingProperties} آگهی منتظر بررسی دستی است.`,
        targetTab: "properties"
      });
    }
    if (pendingRoleRequests > 0) {
      anomalies.push({
        id: "pending_role_requests",
        severity: "info",
        title: `${pendingRoleRequests} درخواست ارتقای رسته منتظر تأیید`,
        detail: "کاربران منتظر بررسی مدارک مشاور/املاک هستند.",
        targetTab: "role_requests"
      });
    }

    const totalDiskBytes = uploadsBytes + evidenceBytes + modelsBytes + dbBytes;

    return NextResponse.json({
      success: true,
      metrics: {
        range,
        rangeDays,
        generatedAt: now.toISOString(),
        anomalies,
        actionRequired: {
          pendingProperties,
          oldestPendingHours,
          pendingReports: reportMap.pending || 0,
          reviewingReports: reportMap.reviewing || 0,
          pendingRoleRequests,
          highRiskAiProperties: aiMap.block_pending_review || 0,
          suspectedRaidCount: aiSuspectedRaidCount,
          pendingAgencyInvitations: invMap.pending || 0
        },
        users: {
          total: totalUsers,
          verified: verifiedUsers,
          unverified: totalUsers - verifiedUsers,
          newInRange: usersNewInRange,
          newPrevRange: usersNewPrevRange,
          growthPercent: calcGrowthPercent(usersNewInRange, usersNewPrevRange),
          dau,
          wau,
          mau,
          totpEnabledUsers,
          totpEnabledAdmins,
          byRole,
          platforms: {
            android: androidUsers.size,
            ios: iosUsers.size,
            activePushAndroid,
            activePushIos,
            activePushWeb
          }
        },
        agencies: {
          total: totalAgencies,
          verified: verifiedAgencies,
          unverified: totalAgencies - verifiedAgencies,
          invitations: {
            pending: invMap.pending || 0,
            accepted: invMap.accepted || 0,
            expired: invMap.expired || 0,
            revoked: invMap.revoked || 0
          }
        },
        properties: {
          total: totalProperties,
          newInRange: propertiesNewInRange,
          newPrevRange: propertiesNewPrevRange,
          growthPercent: calcGrowthPercent(propertiesNewInRange, propertiesNewPrevRange),
          byModeration: {
            approved: approvedProperties,
            pending: pendingProperties,
            rejected: rejectedProperties,
            suspended: suspendedProperties
          },
          byDealType: {
            sale: saleProperties,
            rent: rentProperties,
            barter: barterProperties,
            partnership: partnershipProperties
          },
          byPostKind: {
            propertyListing: propertyListingCount,
            buyerRequest: buyerRequestCount
          },
          byPropertyType,
          quality: {
            withoutImages,
            withVideoOrTour,
            exactLocation,
            approximateLocation,
            hiddenLocation
          },
          conversion: {
            approvedCount: approvedProperties,
            withViews: approvedWithViews,
            withFavorites: approvedPropertiesWithFavs,
            withChats: approvedPropertiesWithChats,
            viewsRate:
              approvedProperties > 0
                ? Math.round((approvedWithViews / approvedProperties) * 100)
                : 0,
            favoritesRate:
              approvedProperties > 0
                ? Math.round((approvedPropertiesWithFavs / approvedProperties) * 100)
                : 0,
            chatsRate:
              approvedProperties > 0
                ? Math.round((approvedPropertiesWithChats / approvedProperties) * 100)
                : 0
          },
          topDistricts,
          topCities
        },
        supplyDemandGap,
        topAgencies,
        engagement: {
          viewsTotal,
          viewsInRange,
          viewsPrevRange,
          viewsGrowthPercent: calcGrowthPercent(viewsInRange, viewsPrevRange),
          favoritesTotal,
          conversationsTotal,
          conversationsInRange,
          messagesTotal,
          messagesInRange,
          unreadMessages
        },
        sessions: {
          total: totalNeshasstSessions,
          live: sessionMap.live || 0,
          scheduled: sessionMap.scheduled || 0,
          concluded: sessionMap.concluded || 0,
          cancelled: sessionMap.cancelled || 0
        },
        reports: {
          total: totalReports,
          pending: reportMap.pending || 0,
          reviewing: reportMap.reviewing || 0,
          resolved: reportMap.resolved || 0,
          dismissed: reportMap.dismissed || 0
        },
        securityAndAi: {
          blacklistActive,
          blacklistTotal,
          blacklistSmsSent,
          evidence: {
            total: totalEvidence,
            nsfwImage: evidenceMap.nsfw_image || 0,
            abusiveText: evidenceMap.abusive_text || 0,
            both: evidenceMap.both || 0,
            fraud: evidenceMap.fraud || 0,
            legalHold: evidenceLegalHold
          },
          aiDistribution: {
            totalAnalyzed,
            approve: aiMap.approve || 0,
            review: aiMap.review || 0,
            holdSoft: aiMap.hold_soft || 0,
            blockPendingReview: aiMap.block_pending_review || 0,
            suspectedRaid: aiSuspectedRaidCount
          },
          aiAccuracy: {
            totalFeedback: moderationFeedbackRows.length,
            comparedCount,
            agreementCount,
            agreementRate,
            falsePositives,
            falseNegatives
          }
        },
        operations: {
          savedSearchesTotal,
          savedSearchesActive: savedSearchesActiveRows.length,
          messengerConnections: {
            total: messengerConnectionsRows.length,
            active: connActive,
            telegram: connTelegram,
            bale: connBale,
            whatsapp: connWhatsapp,
            eitaa: connEitaa
          },
          alertDelivery: {
            total: delTotal,
            sent: delSent,
            failed: delFailed,
            skipped: delSkipped,
            failureRate
          },
          diskUsageBytes: {
            uploads: uploadsBytes,
            evidence: evidenceBytes,
            models: modelsBytes,
            database: dbBytes,
            total: totalDiskBytes
          }
        },
        timeSeries,
        auditLogs: {
          total: totalAuditLogs
        },
        unsupported: [
          {
            key: "acquisitionSources",
            label: "منبع ورودی کاربران (UTM / Referrer)",
            status: "unavailable",
            reason: "نیازمند ثبت UTM هنگام ورود و ثبت‌نام"
          },
          {
            key: "phoneCallLeadClicks",
            label: "آمار کلیک روی «تماس با آگهی‌دهنده»",
            status: "unavailable",
            reason: "نیازمند افزودن شمارنده رویداد کلیک تماس"
          },
          {
            key: "serverInfrastructureTelemetry",
            label: "پایش بلادرنگ CPU و RAM سرور",
            status: "unavailable",
            reason: "نیازمند ابزار پایش زیرساخت بیرونی"
          }
        ]
      },
      recentAuditLogs
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json({ error: "خطا در بارگذاری آمار کلان سامانه" }, { status: 500 });
  }
}
