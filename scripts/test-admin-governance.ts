import assert from "node:assert/strict";
import prisma from "../src/lib/prisma";
import { banAndBlacklistUser } from "../src/lib/evidenceBlacklist";

async function main() {
  console.log("=== YeKhoone Admin Governance, Users & Reports Test Suite ===\n");

  const tag = Date.now().toString(36);
  const createdUserIds: string[] = [];
  const createdReportIds: string[] = [];
  const createdPropIds: number[] = [];

  try {
    // 1. Create ephemeral test buyer & seller & admin
    const seller = await prisma.user.create({
      data: {
        firstName: "مالک",
        lastName: "تست",
        fullName: `مالک تست ${tag}`,
        contact: `0998${String(Date.now()).slice(-7)}`,
        phone: `0998${String(Date.now()).slice(-7)}`,
        passwordHash: "hash",
        role: "seller",
      },
    });
    createdUserIds.push(seller.id);

    const reporter = await prisma.user.create({
      data: {
        firstName: "گزارش",
        lastName: "تست",
        fullName: `گزارش‌دهنده ${tag}`,
        contact: `0997${String(Date.now()).slice(-7)}`,
        phone: `0997${String(Date.now()).slice(-7)}`,
        passwordHash: "hash",
        role: "buyer",
      },
    });
    createdUserIds.push(reporter.id);

    const fakeAdmin = await prisma.user.create({
      data: {
        firstName: "ادمین",
        lastName: "تست",
        fullName: `ادمین تست ${tag}`,
        contact: `gov-admin-${tag}@example.com`,
        passwordHash: "hash",
        role: "admin",
        adminRole: "moderator",
      },
    });
    createdUserIds.push(fakeAdmin.id);

    // 2. Test AdminUserNote creation & cascade relation
    const note = await prisma.adminUserNote.create({
      data: {
        userId: seller.id,
        authorId: fakeAdmin.id,
        authorName: fakeAdmin.fullName,
        note: "یادداشت آزمایشی بررسی هویت",
      },
    });
    const notesCount = await prisma.adminUserNote.count({ where: { userId: seller.id } });
    assert.equal(notesCount, 1);
    assert.equal(note.userId, seller.id);
    console.log("[PASS] 1. AdminUserNote persistence & User relation");

    // 3. Verify banAndBlacklistUser strictly refuses admin accounts
    await assert.rejects(
      () =>
        banAndBlacklistUser({
          userId: fakeAdmin.id,
          reason: "test",
          adminUser: { id: fakeAdmin.id, fullName: fakeAdmin.fullName, role: "admin" },
        }),
      /CANNOT_BAN_ADMIN/
    );
    console.log("[PASS] 2. banAndBlacklistUser strictly protects admin accounts");

    // 4. Test property + multiple reports + priority/actionTaken/reporterNotified columns
    const prop = await prisma.property.create({
      data: {
        title: `آگهی تست گزارش ${tag}`,
        slug: `gov-test-${tag}`,
        district: "پونک",
        address: "پونک",
        type: "sale",
        propertyType: "آپارتمان",
        meters: 100,
        images: "[]",
        tags: "[]",
        description: "تست",
        lat: 35.7,
        lng: 51.4,
        userId: seller.id,
      },
    });
    createdPropIds.push(prop.id);

    const r1 = await prisma.report.create({
      data: {
        reporterId: reporter.id,
        targetType: "property",
        targetId: String(prop.id),
        reason: "fraud",
        description: "تست گزارش اول",
        priority: "critical",
        status: "pending",
      },
    });
    const r2 = await prisma.report.create({
      data: {
        reporterId: reporter.id,
        targetType: "property",
        targetId: String(prop.id),
        reason: "incorrect_price",
        description: "تست گزارش دوم",
        priority: "high",
        status: "pending",
      },
    });
    createdReportIds.push(r1.id, r2.id);

    // Bulk resolve simulation
    const upd = await prisma.report.updateMany({
      where: {
        targetType: "property",
        targetId: String(prop.id),
        status: { in: ["pending", "reviewing"] },
      },
      data: {
        status: "resolved",
        actionTaken: "property_suspended",
        reporterNotified: true,
        resolvedBy: fakeAdmin.fullName,
        resolvedAt: new Date(),
      },
    });
    assert.equal(upd.count, 2);
    console.log("[PASS] 3. Report priority/actionTaken/reporterNotified & bulk resolution");

    // 5. Verify hard delete of non-admin user cascades notes cleanly while preserving property as suspended/null
    await prisma.property.updateMany({
      where: { userId: seller.id },
      data: { userId: null, moderationStatus: "suspended" },
    });
    await prisma.user.delete({ where: { id: seller.id } });
    createdUserIds.splice(createdUserIds.indexOf(seller.id), 1);
    const orphanNotes = await prisma.adminUserNote.count({ where: { userId: seller.id } });
    assert.equal(orphanNotes, 0);
    console.log("[PASS] 4. Safe user deletion preserves properties & cascades adminNotes");
  } finally {
    if (createdReportIds.length > 0) {
      await prisma.report.deleteMany({ where: { id: { in: createdReportIds } } });
    }
    if (createdPropIds.length > 0) {
      await prisma.property.deleteMany({ where: { id: { in: createdPropIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  }

  console.log("\nALL 4 GOVERNANCE TEST SUITES PASSED!");
}

main().catch((err) => {
  console.error("GOVERNANCE TEST FAILED:", err);
  process.exit(1);
});
