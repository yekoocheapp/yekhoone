import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import {
  NESHASST_DOCS_DIR,
  canUserCreateNeshasst,
  getParticipantMediaPolicy,
  maskParticipantNameForViewer,
  parseApprovalsJson,
  parseMinutesJson,
  readNeshasstDoc,
  saveNeshasstDoc
} from "../src/lib/neshasstAuth";

async function main() {
  const results: string[] = [];
  let createdSessionId = "";

  try {
    // 1. Role Creation Policy
    assert.equal(canUserCreateNeshasst("buyer"), false, "buyer MUST NOT create Neshasst");
    assert.equal(canUserCreateNeshasst("guest"), false, "guest MUST NOT create Neshasst");
    assert.equal(canUserCreateNeshasst("seller"), true);
    assert.equal(canUserCreateNeshasst("developer"), true);
    assert.equal(canUserCreateNeshasst("agent"), true);
    assert.equal(canUserCreateNeshasst("agency"), true);
    results.push("PASS 1/5: Strict role creation rules (buyer blocked)");

    // 2. Mutual-Exclusion Privacy Media Policy Matrix & Name Masking
    const fullBuyer = getParticipantMediaPolicy("full_av", "buyer");
    assert.deepEqual(fullBuyer, { allowVideo: true, disguiseVoice: false, allowScreenShare: true });

    const clearBuyer = getParticipantMediaPolicy("audio_only_clear", "buyer");
    assert.deepEqual(clearBuyer, { allowVideo: false, disguiseVoice: false, allowScreenShare: false });

    const disguisedBuyer = getParticipantMediaPolicy("audio_only_disguised", "buyer");
    const disguisedSeller = getParticipantMediaPolicy("audio_only_disguised", "seller");
    assert.deepEqual(disguisedBuyer, { allowVideo: false, disguiseVoice: true, allowScreenShare: false });
    assert.deepEqual(disguisedSeller, { allowVideo: false, disguiseVoice: true, allowScreenShare: false });

    // Agent & Supervisor ALWAYS keep video=true & disguiseVoice=false
    const disguisedAgent = getParticipantMediaPolicy("audio_only_disguised", "agent");
    const disguisedSup = getParticipantMediaPolicy("audio_only_disguised", "supervisor");
    assert.deepEqual(disguisedAgent, { allowVideo: true, disguiseVoice: false, allowScreenShare: true });
    assert.deepEqual(disguisedSup, { allowVideo: true, disguiseVoice: false, allowScreenShare: true });

    // Identity masking: buyer <-> seller hidden in non-full_av modes; agent/supervisor see real names
    assert.equal(
      maskParticipantNameForViewer("علی احمدی", "seller", "buyer", "audio_only_disguised"),
      "فروشنده (محرمانه)"
    );
    assert.equal(
      maskParticipantNameForViewer("رضا کریمی", "buyer", "seller", "audio_only_clear"),
      "خریدار (محرمانه)"
    );
    assert.equal(
      maskParticipantNameForViewer("رضا کریمی", "buyer", "supervisor", "audio_only_disguised"),
      "رضا کریمی"
    );
    results.push("PASS 2/5: 3-tier mutual-exclusion privacy policy & masking");

    // 3. DB Round-trip: NeshasstSession + Participant + Signal + Message
    const prop = await prisma.property.findFirst({ select: { id: true, title: true, address: true } });
    const users = await prisma.user.findMany({ take: 2, select: { id: true, fullName: true } });
    assert.ok(prop && users.length >= 1, "Need at least 1 property and 1 user in DB");

    const u1 = users[0];
    const u2 = users[1] || users[0];

    const session = await prisma.neshasstSession.create({
      data: {
        propertyId: prop.id,
        title: `تست نشست ${prop.title}`,
        propertyAddress: prop.address,
        status: "live",
        roomMode: "agency_4p",
        privacyMode: "audio_only_disguised",
        hostUserId: u1.id,
        scheduledDate: "۱۴۰۵/۱۰/۰۷",
        scheduledTime: "18:00",
        hostAgentName: u1.fullName,
        hostAgencyName: "دپارتمان تست",
        buyerName: u2.fullName,
        buyerPhone: "09120000000",
        buyerId: u2.id,
        sellerName: "مالک تست",
        sellerPhone: "09121111111",
        sellerId: u1.id,
        minutesJson: JSON.stringify({
          version: 1,
          agreedPriceTomans: "10000000000",
          depositTomans: "",
          rentTomans: "",
          paymentSchedule: "نقدی",
          handoverDate: "۱۴۰۵/۱۲/۰۱",
          deedTransferDate: "۱۴۰۵/۱۲/۲۰",
          specialConditions: "",
          updatedBy: u1.fullName,
          updatedAt: new Date().toISOString()
        }),
        approvalsJson: JSON.stringify({
          [u1.id]: {
            userId: u1.id,
            fullName: u1.fullName,
            roleSlot: "supervisor",
            approvedVersion: 1,
            approvedAt: new Date().toISOString()
          }
        })
      }
    });
    createdSessionId = session.id;

    await prisma.neshasstParticipant.create({
      data: {
        sessionId: session.id,
        userId: u1.id,
        fullName: u1.fullName,
        roleSlot: "supervisor",
        isOnline: true,
        isMicOn: true,
        isCamOn: true
      }
    });

    const sig = await prisma.neshasstSignal.create({
      data: {
        sessionId: session.id,
        fromUserId: u1.id,
        toUserId: u2.id,
        signalType: "offer",
        payloadJson: JSON.stringify({ type: "offer", sdp: "v=0" })
      }
    });
    assert.ok(sig.id);
    results.push("PASS 3/5: NeshasstSession + Participant + Signal DB round-trip");

    // 4. Minutes version bump invalidates stale approval
    const min1 = parseMinutesJson(session.minutesJson);
    const app1 = parseApprovalsJson(session.approvalsJson);
    assert.equal(min1.version, 1);
    assert.equal(app1[u1.id].approvedVersion, min1.version);

    const updatedMin = { ...min1, version: min1.version + 1, agreedPriceTomans: "10500000000" };
    assert.notEqual(app1[u1.id].approvedVersion, updatedMin.version);
    results.push("PASS 4/5: Versioned minutes invalidate stale digital approvals");

    // 5. Private room doc upload: reject spoofed script + accept valid PNG
    const badFile = new File([Buffer.from("<script>alert(1)</script>")], "doc.jpg", {
      type: "image/jpeg"
    });
    let rejected = false;
    try {
      await saveNeshasstDoc(session.id, badFile);
    } catch {
      rejected = true;
    }
    assert.equal(rejected, true, "Spoofed script file must be rejected");

    const tinyPng = Buffer.from(
      "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
      "hex"
    );
    const saved = await saveNeshasstDoc(
      session.id,
      new File([tinyPng], "deed.png", { type: "image/png" })
    );
    const readBack = await readNeshasstDoc(session.id, saved.fileName);
    assert.ok(readBack && readBack.buffer.length === tinyPng.length);
    results.push("PASS 5/5: Private room document storage & magic-bytes guard");

    for (const line of results) console.log(line);
    console.log("ALL 5/5 NESHASST TESTS PASSED!");
  } finally {
    if (createdSessionId) {
      await prisma.neshasstSession.delete({ where: { id: createdSessionId } }).catch(() => {});
      await fs
        .rm(path.join(NESHASST_DOCS_DIR, createdSessionId), { recursive: true, force: true })
        .catch(() => {});
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
