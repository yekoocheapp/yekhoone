import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import { parseAttachmentList } from "@/lib/reportEvidence";

function computePriority(input: {
  explicitPriority?: string | null;
  reason: string;
  openCountOnTarget: number;
  aiRiskScore?: number | null;
  suspectedRaid?: boolean;
}): "critical" | "high" | "normal" {
  if (
    input.reason === "fraud" ||
    input.reason === "inappropriate" ||
    input.reason === "phishing" ||
    input.openCountOnTarget >= 3 ||
    (typeof input.aiRiskScore === "number" && input.aiRiskScore >= 70)
  ) {
    return "critical";
  }
  if (
    input.explicitPriority === "critical" ||
    input.explicitPriority === "high" ||
    input.openCountOnTarget >= 2 ||
    input.suspectedRaid ||
    input.reason === "incorrect_price" ||
    input.reason === "harassment" ||
    input.reason === "misleading_cover" ||
    input.reason === "clickbait_title"
  ) {
    return input.explicitPriority === "critical" ? "critical" : "high";
  }
  return "normal";
}

function parseFirstImage(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && typeof arr[0] === "string" && arr[0].trim()) {
      return arr[0].trim();
    }
  } catch {}
  return null;
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";
    const targetType = searchParams.get("targetType")?.trim() || "";
    const reason = searchParams.get("reason")?.trim() || "";
    const priorityFilter = searchParams.get("priority")?.trim() || "";
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const whereClause: Record<string, unknown> = {};
    if (status && ["pending", "reviewing", "resolved", "dismissed"].includes(status)) {
      whereClause.status = status;
    }
    if (targetType && ["property", "user", "agency", "chat_message"].includes(targetType)) {
      whereClause.targetType = targetType;
    }
    if (reason) {
      whereClause.reason = reason;
    }

    const [reports, allOpenReports, allReporterStats] = await Promise.all([
      prisma.report.findMany({
        where: whereClause,
        include: {
          reporter: {
            select: {
              id: true,
              fullName: true,
              contact: true,
              role: true,
              createdAt: true,
              isVerified: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 250,
      }),
      prisma.report.findMany({
        where: { status: { in: ["pending", "reviewing"] } },
        select: { id: true, targetType: true, targetId: true, reason: true },
      }),
      prisma.report.groupBy({
        by: ["reporterId", "status"],
        _count: { _all: true },
      }),
    ]);

    // Open reports count per target case
    const openCountByTarget = new Map<string, number>();
    for (const r of allOpenReports) {
      const key = `${r.targetType}:${r.targetId}`;
      openCountByTarget.set(key, (openCountByTarget.get(key) || 0) + 1);
    }

    // Reporter trust stats
    const reporterStatMap = new Map<string, { resolved: number; dismissed: number; total: number }>();
    for (const row of allReporterStats) {
      const cur = reporterStatMap.get(row.reporterId) || { resolved: 0, dismissed: 0, total: 0 };
      cur.total += row._count._all;
      if (row.status === "resolved") cur.resolved += row._count._all;
      if (row.status === "dismissed") cur.dismissed += row._count._all;
      reporterStatMap.set(row.reporterId, cur);
    }

    // Batch-load real target previews
    const propertyIds = Array.from(
      new Set(
        reports
          .filter((r) => r.targetType === "property")
          .map((r) => Number(r.targetId))
          .filter((n) => Number.isInteger(n) && n > 0)
      )
    );
    const userIds = Array.from(
      new Set(reports.filter((r) => r.targetType === "user").map((r) => r.targetId))
    );
    const agencyIds = Array.from(
      new Set(reports.filter((r) => r.targetType === "agency").map((r) => r.targetId))
    );

    const [properties, users, agencies, activeBlacklists] = await Promise.all([
      propertyIds.length > 0
        ? prisma.property.findMany({
            where: { id: { in: propertyIds } },
            select: {
              id: true,
              title: true,
              district: true,
              type: true,
              totalPrice: true,
              rent: true,
              images: true,
              moderationStatus: true,
              userId: true,
              user: { select: { id: true, fullName: true, contact: true, role: true } },
              moderationAnalysis: {
                select: { riskScore: true, verdict: true, suspectedRaid: true, adminSummaryFa: true },
              },
            },
          })
        : Promise.resolve([]),
      userIds.length > 0
        ? prisma.user.findMany({
            where: { id: { in: userIds } },
            select: {
              id: true,
              fullName: true,
              contact: true,
              role: true,
              isVerified: true,
              _count: { select: { properties: true } },
            },
          })
        : Promise.resolve([]),
      agencyIds.length > 0
        ? prisma.agency.findMany({
            where: { id: { in: agencyIds } },
            select: {
              id: true,
              name: true,
              managerName: true,
              phone: true,
              isVerified: true,
              _count: { select: { agents: true, properties: true } },
            },
          })
        : Promise.resolve([]),
      prisma.blacklistedIdentifier.findMany({
        where: { isActive: true },
        select: { userId: true },
      }),
    ]);

    const propMap = new Map(properties.map((p) => [String(p.id), p]));
    const userMap = new Map(users.map((u) => [u.id, u]));
    const agencyMap = new Map(agencies.map((a) => [a.id, a]));
    const bannedUserIds = new Set(
      activeBlacklists.map((b) => b.userId).filter((x): x is string => Boolean(x))
    );

    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    let enriched = reports.map((r) => {
      const caseKey = `${r.targetType}:${r.targetId}`;
      const openCountOnTarget = openCountByTarget.get(caseKey) || 0;

      let targetPreview: Record<string, unknown> | null = null;
      let aiRiskScore: number | null = null;
      let suspectedRaid = false;

      if (r.targetType === "property") {
        const p = propMap.get(r.targetId);
        if (p) {
          aiRiskScore = p.moderationAnalysis?.riskScore ?? null;
          suspectedRaid = Boolean(p.moderationAnalysis?.suspectedRaid);
          targetPreview = {
            kind: "property",
            id: p.id,
            title: p.title,
            district: p.district,
            type: p.type,
            priceLabel: p.totalPrice || p.rent || "توافقی",
            coverImage: parseFirstImage(p.images),
            moderationStatus: p.moderationStatus,
            ownerId: p.userId,
            ownerName: p.user?.fullName || null,
            ownerContact: p.user?.contact || null,
            ownerIsBlacklisted: p.userId ? bannedUserIds.has(p.userId) : false,
            aiRiskScore,
            aiVerdict: p.moderationAnalysis?.verdict || null,
            suspectedRaid,
            aiSummary: p.moderationAnalysis?.adminSummaryFa || null,
          };
        }
      } else if (r.targetType === "user") {
        const u = userMap.get(r.targetId);
        if (u) {
          targetPreview = {
            kind: "user",
            id: u.id,
            fullName: u.fullName,
            contact: u.contact,
            role: u.role,
            isVerified: u.isVerified,
            isBlacklisted: bannedUserIds.has(u.id),
            propertiesCount: u._count.properties,
          };
        }
      } else if (r.targetType === "agency") {
        const a = agencyMap.get(r.targetId);
        if (a) {
          targetPreview = {
            kind: "agency",
            id: a.id,
            name: a.name,
            managerName: a.managerName,
            phone: a.phone,
            isVerified: a.isVerified,
            agentsCount: a._count.agents,
            propertiesCount: a._count.properties,
          };
        }
      } else if (r.targetType === "chat_message") {
        try {
          const snap = r.snapshotJson ? JSON.parse(r.snapshotJson) : null;
          if (snap) {
            targetPreview = {
              kind: "chat_message",
              messageId: snap.messageId || r.targetId,
              conversationId: snap.conversationId || r.conversationId || null,
              propertyId: snap.propertyId || null,
              propertyTitle: snap.propertyTitle || null,
              propertyDistrict: snap.propertyDistrict || null,
              senderId: snap.senderId || null,
              senderName: snap.senderName || "کاربر",
              senderContact: snap.senderContact || null,
              senderRole: snap.senderRole || null,
              senderIsBlacklisted: snap.senderId ? bannedUserIds.has(String(snap.senderId)) : false,
              messageType: snap.messageType || "text",
              body: snap.body || "",
              attachmentUrl: snap.attachmentUrl || null,
              attachmentName: snap.attachmentName || null,
              locationLabel: snap.locationLabel || null,
              createdAt: snap.createdAt || r.createdAt.toISOString(),
            };
          }
        } catch {
          targetPreview = null;
        }
      }

      const computedPriority = computePriority({
        explicitPriority: r.priority,
        reason: r.reason,
        openCountOnTarget,
        aiRiskScore,
        suspectedRaid,
      });

      const rStats = reporterStatMap.get(r.reporterId) || { resolved: 0, dismissed: 0, total: 0 };
      const accountAgeDays = r.reporter
        ? Math.max(0, Math.floor((nowMs - r.reporter.createdAt.getTime()) / (24 * 60 * 60 * 1000)))
        : 0;
      const waitHours =
        r.status === "pending" || r.status === "reviewing"
          ? Math.max(0, Math.round((nowMs - r.createdAt.getTime()) / (60 * 60 * 1000)))
          : 0;

      let reportSource: string | null = null;
      if (r.snapshotJson) {
        try {
          const parsedSnap = JSON.parse(r.snapshotJson) as { source?: string };
          if (typeof parsedSnap?.source === "string") reportSource = parsedSnap.source;
        } catch {}
      }

      return {
        ...r,
        reportSource,
        attachmentFiles: parseAttachmentList(r.attachmentFiles),
        caseKey,
        openCountOnTarget,
        effectivePriority: computedPriority,
        waitHours,
        targetPreview,
        reporterTrust: {
          accountAgeDays,
          totalReports: rStats.total,
          resolvedReports: rStats.resolved,
          dismissedReports: rStats.dismissed,
          isSuspiciousReporter: rStats.dismissed >= 3 && rStats.resolved === 0,
        },
      };
    });

    if (priorityFilter && ["critical", "high", "normal"].includes(priorityFilter)) {
      enriched = enriched.filter((r) => r.effectivePriority === priorityFilter);
    }
    if (q) {
      enriched = enriched.filter((r) => {
        const targetText = JSON.stringify(r.targetPreview || "").toLowerCase();
        return (
          r.targetId.toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q) ||
          (r.reporter?.fullName || "").toLowerCase().includes(q) ||
          (r.reporter?.contact || "").toLowerCase().includes(q) ||
          targetText.includes(q)
        );
      });
    }

    // Sort open critical/high first, then newest
    const priorityRank = { critical: 0, high: 1, normal: 2 };
    enriched.sort((a, b) => {
      const aOpen = a.status === "pending" || a.status === "reviewing" ? 0 : 1;
      const bOpen = b.status === "pending" || b.status === "reviewing" ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      if (aOpen === 0 && priorityRank[a.effectivePriority] !== priorityRank[b.effectivePriority]) {
        return priorityRank[a.effectivePriority] - priorityRank[b.effectivePriority];
      }
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const summary = {
      total: enriched.length,
      open: enriched.filter((r) => r.status === "pending" || r.status === "reviewing").length,
      critical: enriched.filter(
        (r) =>
          (r.status === "pending" || r.status === "reviewing") &&
          r.effectivePriority === "critical"
      ).length,
      reviewing: enriched.filter((r) => r.status === "reviewing").length,
      resolvedToday: enriched.filter(
        (r) =>
          (r.status === "resolved" || r.status === "dismissed") &&
          r.resolvedAt &&
          r.resolvedAt >= startOfToday
      ).length,
      uniqueOpenCases: new Set(
        enriched
          .filter((r) => r.status === "pending" || r.status === "reviewing")
          .map((r) => r.caseKey)
      ).size,
    };

    return NextResponse.json({
      success: true,
      count: enriched.length,
      summary,
      reports: enriched,
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/reports error:", error);
    return NextResponse.json({ error: "خطا در واکشی صف گزارش‌های تخلف" }, { status: 500 });
  }
}
