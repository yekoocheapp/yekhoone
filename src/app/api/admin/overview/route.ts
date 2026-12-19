import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";

export async function GET() {
  try {
    const auth = await requireAdminPermission("admin:overview");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    // 1. User Metrics
    const totalUsers = await prisma.user.count();
    const verifiedUsers = await prisma.user.count({ where: { isVerified: true } });
    const buyerCount = await prisma.user.count({ where: { role: "buyer" } });
    const sellerCount = await prisma.user.count({ where: { role: "seller" } });
    const developerCount = await prisma.user.count({ where: { role: "developer" } });
    const agentCount = await prisma.user.count({ where: { role: "agent" } });
    const agencyUserCount = await prisma.user.count({ where: { role: "agency" } });
    const adminCount = await prisma.user.count({ where: { role: "admin" } });

    // 2. Agency Metrics
    const totalAgencies = await prisma.agency.count();
    const verifiedAgencies = await prisma.agency.count({ where: { isVerified: true } });
    const unverifiedAgencies = totalAgencies - verifiedAgencies;

    // 3. Property & Moderation Metrics
    const totalProperties = await prisma.property.count();
    const approvedProperties = await prisma.property.count({ where: { moderationStatus: "approved" } });
    const pendingProperties = await prisma.property.count({ where: { moderationStatus: "pending" } });
    const rejectedProperties = await prisma.property.count({ where: { moderationStatus: "rejected" } });
    const suspendedProperties = await prisma.property.count({ where: { moderationStatus: "suspended" } });

    const saleProperties = await prisma.property.count({ where: { type: "sale" } });
    const rentProperties = await prisma.property.count({ where: { type: "rent" } });
    const barterProperties = await prisma.property.count({ where: { OR: [{ isBarter: true }, { type: "barter" }] } });
    const partnershipProperties = await prisma.property.count({ where: { OR: [{ isPartnership: true }, { type: "partnership" }] } });

    // 4. Reports Queue Metrics
    const totalReports = await prisma.report.count();
    const pendingReports = await prisma.report.count({ where: { status: "pending" } });
    const reviewingReports = await prisma.report.count({ where: { status: "reviewing" } });
    const resolvedReports = await prisma.report.count({ where: { status: "resolved" } });
    const dismissedReports = await prisma.report.count({ where: { status: "dismissed" } });

    // 5. Audit Trail & Contract Sessions
    const totalAuditLogs = await prisma.auditLog.count();
    const totalNeshasstSessions = await prisma.neshasstSession.count();
    const liveSessions = await prisma.neshasstSession.count({ where: { status: "live" } });
    const scheduledSessions = await prisma.neshasstSession.count({ where: { status: "scheduled" } });

    // Recent Audit Logs
    const recentAuditLogs = await prisma.auditLog.findMany({
      take: 10,
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      metrics: {
        users: {
          total: totalUsers,
          verified: verifiedUsers,
          unverified: totalUsers - verifiedUsers,
          byRole: {
            buyer: buyerCount,
            seller: sellerCount,
            developer: developerCount,
            agent: agentCount,
            agency: agencyUserCount,
            admin: adminCount
          }
        },
        agencies: {
          total: totalAgencies,
          verified: verifiedAgencies,
          unverified: unverifiedAgencies
        },
        properties: {
          total: totalProperties,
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
          }
        },
        reports: {
          total: totalReports,
          pending: pendingReports,
          reviewing: reviewingReports,
          resolved: resolvedReports,
          dismissed: dismissedReports
        },
        sessions: {
          total: totalNeshasstSessions,
          live: liveSessions,
          scheduled: scheduledSessions
        },
        auditLogs: {
          total: totalAuditLogs
        },
        unsupported: [
          {
            key: "gatewaySettlementTotals",
            label: "تراکنش‌های ریالی درگاه بانکی",
            status: "unavailable",
            reason: "سامانه تسویه بانکی در فاز ۵ فعال نیست"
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
