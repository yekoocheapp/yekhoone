import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { prisma } from "../src/lib/prisma";
import {
  getPrivateReportImageFullPath,
  isValidReportAttachmentName,
  readPrivateReportImage,
  savePrivateReportImage,
} from "../src/lib/reportEvidence";

async function main() {
  const results: string[] = [];
  let createdFileName = "";
  let createdReportId = "";
  let createdAvailId = "";
  let createdTicketId = "";

  try {
    // 1. Filename traversal protection
    assert.equal(isValidReportAttachmentName("../secret.png"), false);
    assert.equal(isValidReportAttachmentName("foo/bar.jpg"), false);
    assert.equal(isValidReportAttachmentName("rpt_1234567890_abcdef.png"), true);
    results.push("PASS 1/5: Path traversal validation");

    // 2. Reject fake JPG containing HTML/script payload (Magic Bytes check)
    const fakeScript = new File([Buffer.from("<script>alert(1)</script>")], "evil.jpg", {
      type: "image/jpeg",
    });
    let rejected = false;
    try {
      await savePrivateReportImage(fakeScript);
    } catch {
      rejected = true;
    }
    assert.equal(rejected, true, "Fake JPG script payload must be rejected");
    results.push("PASS 2/5: Magic-bytes rejects spoofed script image");

    // 3. Save valid 1x1 PNG to private storage/report-evidence/
    const tinyPng = Buffer.from(
      "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
      "hex"
    );
    const validFile = new File([tinyPng], "proof.png", { type: "image/png" });
    const saved = await savePrivateReportImage(validFile);
    createdFileName = saved.fileName;
    assert.equal(saved.mime, "image/png");
    const readBack = await readPrivateReportImage(saved.fileName);
    assert.ok(readBack && readBack.buffer.length === tinyPng.length);
    results.push("PASS 3/5: Private report evidence upload & read");

    // 4. DB round-trip for Report (chat_message + snapshotJson + attachmentFiles)
    const anyUser = await prisma.user.findFirst({ select: { id: true } });
    const anyProp = await prisma.property.findFirst({ select: { id: true } });
    assert.ok(anyUser, "Need at least 1 user in DB");
    const rpt = await prisma.report.create({
      data: {
        reporterId: anyUser.id,
        targetType: "chat_message",
        targetId: "test_msg_id_verify",
        conversationId: "test_conv_id_verify",
        snapshotJson: JSON.stringify({
          kind: "chat_message",
          messageId: "test_msg_id_verify",
          body: "تست اسنپ‌شات پیام",
          senderName: "تست",
        }),
        attachmentFiles: JSON.stringify([saved.fileName]),
        reason: "fraud",
        description: "تست خودکار اسنپ‌شات",
        status: "pending",
        priority: "critical",
      },
    });
    createdReportId = rpt.id;
    assert.ok(rpt.snapshotJson?.includes("تست اسنپ‌شات پیام"));
    results.push("PASS 4/5: Report chat_message snapshot & attachments DB persistence");

    // 5. Availability Report & SupportTicket round-trip
    if (anyProp) {
      const avail = await prisma.propertyAvailabilityReport.create({
        data: {
          propertyId: anyProp.id,
          reporterId: anyUser.id,
          reason: "sold_or_rented",
          note: "تست خودکار موجودیت",
          status: "open",
        },
      });
      createdAvailId = avail.id;
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        userId: anyUser.id,
        category: "appeal_property",
        targetType: "property",
        targetId: anyProp ? String(anyProp.id) : null,
        subject: "تست خودکار اعتراض",
        description: "این یک رکورد تست است و بلافاصله حذف می‌شود.",
        attachmentFiles: JSON.stringify([saved.fileName]),
        status: "open",
      },
    });
    createdTicketId = ticket.id;
    assert.equal(ticket.status, "open");
    results.push("PASS 5/5: AvailabilityReport & SupportTicket DB persistence");

    for (const line of results) console.log(line);
    console.log("ALL 5/5 TESTS PASSED!");
  } finally {
    if (createdReportId) await prisma.report.delete({ where: { id: createdReportId } }).catch(() => {});
    if (createdAvailId) {
      await prisma.propertyAvailabilityReport.delete({ where: { id: createdAvailId } }).catch(() => {});
    }
    if (createdTicketId) {
      await prisma.supportTicket.delete({ where: { id: createdTicketId } }).catch(() => {});
    }
    if (createdFileName) {
      const fullPath = getPrivateReportImageFullPath(createdFileName);
      if (fullPath) await fs.unlink(fullPath).catch(() => {});
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
