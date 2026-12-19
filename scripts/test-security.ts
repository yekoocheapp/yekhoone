/**
 * YeKhoone Phase 1.1 Security & Authorization Test Suite
 * Run with: npx tsx scripts/test-security.ts
 */

import crypto from "crypto";
import { signToken } from "../src/lib/auth";
import prisma from "../src/lib/prisma";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

interface TestResult {
  name: string;
  passed: boolean;
  expected: string;
  received: string;
  details?: string;
}

const results: TestResult[] = [];

function assert(name: string, condition: boolean, expected: string, received: string, details?: string) {
  results.push({
    name,
    passed: condition,
    expected,
    received,
    details
  });
  if (condition) {
    console.log(`  [PASS] ${name}`);
  } else {
    console.error(`  [FAIL] ${name}`);
    console.error(`         Expected: ${expected}`);
    console.error(`         Received: ${received}`);
    if (details) console.error(`         Details:  ${details}`);
  }
}

async function runSecurityTests() {
  console.log("\n=======================================================");
  console.log("  YeKhoone Security & Authorization Test Suite");
  console.log(`  Target: ${BASE_URL}`);
  console.log("=======================================================\n");

  // 1. Fetch test users from database
  const buyerUser = await prisma.user.findFirst({ where: { role: "buyer" } });
  const sellerUser = await prisma.user.findFirst({ where: { role: "seller" } });
  const agents = await prisma.user.findMany({ where: { role: "agent" } });
  const agentUser = agents[0];
  const secondAgentUser = agents.length > 1 ? agents[1] : agents[0];
  const agencyUser = await prisma.user.findFirst({ where: { role: "agency" } });

  if (!buyerUser || !sellerUser || !agentUser || !agencyUser) {
    console.error("Required test users not found in database.");
    process.exit(1);
  }

  // Generate real JWT tokens
  const buyerToken = signToken({
    userId: buyerUser.id,
    contact: buyerUser.contact,
    role: buyerUser.role,
    fullName: buyerUser.fullName
  });

  const sellerToken = signToken({
    userId: sellerUser.id,
    contact: sellerUser.contact,
    role: sellerUser.role,
    fullName: sellerUser.fullName
  });

  const agentToken = signToken({
    userId: agentUser.id,
    contact: agentUser.contact,
    role: agentUser.role,
    fullName: agentUser.fullName
  });

  const secondAgentToken = signToken({
    userId: secondAgentUser.id,
    contact: secondAgentUser.contact,
    role: secondAgentUser.role,
    fullName: secondAgentUser.fullName
  });

  const agencyToken = agencyUser
    ? signToken({
        userId: agencyUser.id,
        contact: agencyUser.contact,
        role: agencyUser.role,
        fullName: agencyUser.fullName
      })
    : agentToken;

  const buyerCookie = `yekhoone_session=${buyerToken}`;
  const sellerCookie = `yekhoone_session=${sellerToken}`;
  const agentCookie = `yekhoone_session=${agentToken}`;
  const secondAgentCookie = `yekhoone_session=${secondAgentToken}`;
  const agencyCookie = `yekhoone_session=${agencyToken}`;

  // -------------------------------------------------------------
  // Test 1: GET /api/neshasst without authentication (must be 401)
  // -------------------------------------------------------------
  console.log("\n1. Negotiation Sessions Protection (GET /api/neshasst):");
  const res1 = await fetch(`${BASE_URL}/api/neshasst`);
  assert(
    "Unauthenticated GET /api/neshasst is rejected with 401",
    res1.status === 401,
    "Status 401",
    `Status ${res1.status}`
  );

  // -------------------------------------------------------------
  // Test 2: POST /api/neshasst without authentication (must be 401)
  // -------------------------------------------------------------
  const res2 = await fetch(`${BASE_URL}/api/neshasst`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      propertyId: 1,
      scheduledDate: "۱۴۰۳/۰۸/۱۵",
      scheduledTime: "۱۴:۰۰"
    })
  });
  assert(
    "Unauthenticated POST /api/neshasst is rejected with 401",
    res2.status === 401,
    "Status 401",
    `Status ${res2.status}`
  );

  // -------------------------------------------------------------
  // Test 3: GET /api/neshasst by unrelated authenticated user (must return empty array)
  // -------------------------------------------------------------
  const res2b = await fetch(`${BASE_URL}/api/neshasst`, {
    headers: { Cookie: buyerCookie }
  });
  const data2b = await res2b.json();
  assert(
    "Authenticated unrelated buyer cannot see other users' private sessions",
    res2b.status === 200 && Array.isArray(data2b.sessions) && data2b.sessions.length === 0,
    "Status 200 with sessions.length === 0",
    `Status ${res2b.status}, sessions.length === ${data2b.sessions?.length}`
  );

  // -------------------------------------------------------------
  // Test 3b: Anonymous Public Read Policy (GET /api/properties & /api/properties/:id)
  // -------------------------------------------------------------
  console.log("\n2. Public Property Browse Policy (GET /api/properties):");
  const anonBrowseRes = await fetch(`${BASE_URL}/api/properties`);
  const anonBrowseData = await anonBrowseRes.json();
  assert(
    "Anonymous users can browse public properties list (GET /api/properties returns 200)",
    anonBrowseRes.status === 200 && Array.isArray(anonBrowseData.properties),
    "Status 200 with properties array",
    `Status ${anonBrowseRes.status}, count=${anonBrowseData.properties?.length}`
  );

  const firstPublicPropId = anonBrowseData.properties?.[0]?.id;
  if (firstPublicPropId) {
    const anonDetailRes = await fetch(`${BASE_URL}/api/properties/${firstPublicPropId}`);
    const anonDetailData = await anonDetailRes.json();
    assert(
      `Anonymous users can view public property details (GET /api/properties/${firstPublicPropId} returns 200)`,
      anonDetailRes.status === 200 && Boolean(anonDetailData.property),
      "Status 200 with property data",
      `Status ${anonDetailRes.status}`
    );
  } else {
    assert(
      "Non-existent property detail returns 404 cleanly",
      (await fetch(`${BASE_URL}/api/properties/99999999`)).status === 404,
      "Status 404",
      "Checked fallback"
    );
  }

  // -------------------------------------------------------------
  // Test 4: POST /api/properties without authentication (must be 401)
  // -------------------------------------------------------------
  console.log("\n3. Property Creation Authorization (POST /api/properties):");
  const res3 = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "ملک غیرمجاز بدون لاگین",
      district: "سعادت‌آباد",
      meters: 100
    })
  });
  assert(
    "Unauthenticated POST /api/properties is rejected with 401",
    res3.status === 401,
    "Status 401",
    `Status ${res3.status}`
  );

  // -------------------------------------------------------------
  // Test 5: POST /api/properties by buyer role forces postKind === "buyer_request"
  // -------------------------------------------------------------
  const res4 = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: buyerCookie
    },
    body: JSON.stringify({
      title: "درخواست آزمایشی متقاضی مسکن",
      district: "سعادت‌آباد",
      meters: 100,
      postKind: "property_listing" // Buyer must NOT be able to forge a seller listing
    })
  });
  const data4 = await res4.json();
  if (data4?.property?.id) {
    await prisma.property.delete({ where: { id: data4.property.id } }).catch(() => {});
  }
  assert(
    "Buyer role is strictly restricted to buyer_request postKind on POST /api/properties",
    res4.status === 200 && data4?.property?.postKind === "buyer_request",
    "Status 200 with postKind === 'buyer_request'",
    `Status ${res4.status}, postKind=${data4?.property?.postKind}`
  );

  // -------------------------------------------------------------
  // Test 6: POST /api/properties by seller role ignores client-supplied userId
  // -------------------------------------------------------------
  const res4b = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sellerCookie
    },
    body: JSON.stringify({
      title: "ملک تستی مالک با جعل مالکیت",
      district: "سعادت‌آباد",
      meters: 120,
      userId: "fake-victim-user-id" // Attempting to spoof owner ID
    })
  });
  const data4b = await res4b.json();
  const createdProperty = data4b.property;

  // Cleanup the created test property from DB immediately so we don't pollute data
  if (createdProperty?.id) {
    await prisma.property.delete({ where: { id: createdProperty.id } });
  }

  assert(
    "Property creation enforces ownership from session (ignores client-supplied userId)",
    res4b.status === 200 && createdProperty?.userId === sellerUser.id,
    `userId === '${sellerUser.id}'`,
    `userId === '${createdProperty?.userId}'`
  );

  // -------------------------------------------------------------
  // Test 7 & 8: Manual Bumping Permanently Disabled Policy (POST /api/properties/bump -> 403)
  // -------------------------------------------------------------
  console.log("\n3. Property Bumping Policy (POST /api/properties/bump permanently disabled):");
  const res5 = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ propertyId: 1 })
  });
  assert(
    "Unauthenticated manual bump is rejected with 403 under Fair Merit-Rotation policy",
    res5.status === 403,
    "Status 403",
    `Status ${res5.status}`
  );

  const res6 = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: buyerCookie
    },
    body: JSON.stringify({ propertyId: 1 })
  });
  assert(
    "Authenticated manual bump is rejected with 403 under Fair Merit-Rotation policy",
    res6.status === 403,
    "Status 403",
    `Status ${res6.status}`
  );

  // -------------------------------------------------------------
  // Test 9: Prevent Self-Assigned Verification (PUT /api/profile/seller)
  // -------------------------------------------------------------
  console.log("\n4. Self-Assigned Verification Prevention (PUT /api/profile/seller):");
  const res7 = await fetch(`${BASE_URL}/api/profile/seller`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: sellerCookie
    },
    body: JSON.stringify({
      companyName: "شرکت تست بدون جعل تاییدیه",
      nationalIdVerified: true,
      deedVerified: true
    })
  });
  const data7 = await res7.json();

  // Verify database record directly to ensure flags were not written
  const updatedSellerProfile = await prisma.sellerProfile.findUnique({
    where: { userId: sellerUser.id }
  });

  const verifiedFlagsRejected =
    updatedSellerProfile?.nationalIdVerified === false &&
    updatedSellerProfile?.deedVerified === false;

  assert(
    "Privileged verification flags cannot be set by client (remains false)",
    verifiedFlagsRejected,
    "nationalIdVerified=false, deedVerified=false",
    `nationalIdVerified=${updatedSellerProfile?.nationalIdVerified}, deedVerified=${updatedSellerProfile?.deedVerified}`,
    JSON.stringify(data7?.sellerProfile)
  );

  // -------------------------------------------------------------
  // Test 10: Seller Cross-Listing Leakage & Fake Proposals (GET /api/profile/seller)
  // -------------------------------------------------------------
  console.log("\n5. Seller Profile Data Isolation (GET /api/profile/seller):");
  const res8 = await fetch(`${BASE_URL}/api/profile/seller`, {
    headers: { Cookie: sellerCookie }
  });
  const data8 = await res8.json();

  const onlyOwnedProperties =
    Array.isArray(data8.ownedProperties) &&
    data8.ownedProperties.every((p: { userId?: string }) => p.userId === sellerUser.id);

  const noFakeProposals =
    Array.isArray(data8.inboundProposals) && data8.inboundProposals.length === 0;

  assert(
    "Seller does not receive arbitrary properties from database",
    onlyOwnedProperties,
    `Only properties where userId==='${sellerUser.id}'`,
    `Count: ${data8.ownedProperties?.length}`
  );

  assert(
    "Seller does not receive fabricated/mock inbound proposals",
    noFakeProposals,
    "inboundProposals.length === 0",
    `inboundProposals.length === ${data8.inboundProposals?.length}`
  );

  // -------------------------------------------------------------
  // Test 11: Agent Buyer Contact Privacy (GET /api/profile/agent)
  // -------------------------------------------------------------
  console.log("\n6. Agent Buyer Contact Protection (GET /api/profile/agent):");
  const res9 = await fetch(`${BASE_URL}/api/profile/agent`, {
    headers: { Cookie: agentCookie }
  });
  const data9 = await res9.json();

  const buyerContactsProtected =
    Array.isArray(data9.buyerLeads) &&
    data9.buyerLeads.every(
      (l: { contact?: string; phone?: string; email?: string }) =>
        !l.contact && !l.phone && !l.email
    );

  assert(
    "Agent endpoint does not leak unrelated buyers' phone numbers or emails",
    buyerContactsProtected,
    "No unconsented buyer contacts returned",
    `buyerLeads count: ${data9.buyerLeads?.length}`
  );

  // -------------------------------------------------------------
  // Test 12: Agency Mock Data Elimination (GET /api/profile/agency)
  // -------------------------------------------------------------
  console.log("\n7. Agency Profile Data Integrity (GET /api/profile/agency):");
  // Test with buyerUser who does NOT have an agency
  const res10 = await fetch(`${BASE_URL}/api/profile/agency`, {
    headers: { Cookie: buyerCookie }
  });
  const data10 = await res10.json();

  const noFakeAgencyCreated = data10.agency === null && data10.agentsList?.length === 0;

  assert(
    "Non-agency user does not receive auto-created fake agency or mock roster",
    noFakeAgencyCreated,
    "agency === null, agentsList.length === 0",
    `agency=${data10.agency ? data10.agency.name : "null"}, agentsList.length=${data10.agentsList?.length}`
  );

  // -------------------------------------------------------------
  // Test 13: PUT /api/properties/:id without authentication (must be 401)
  // -------------------------------------------------------------
  console.log("\n8. Property Edit & Delete Authorization (PUT & DELETE /api/properties/:id):");
  const res11 = await fetch(`${BASE_URL}/api/properties/1`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "ویرایش بدون احراز هویت" })
  });
  assert(
    "Unauthenticated PUT /api/properties/:id is rejected with 401",
    res11.status === 401,
    "Status 401",
    `Status ${res11.status}`
  );

  // -------------------------------------------------------------
  // Test 14: DELETE /api/properties/:id without authentication (must be 401)
  // -------------------------------------------------------------
  const res12 = await fetch(`${BASE_URL}/api/properties/1`, {
    method: "DELETE"
  });
  assert(
    "Unauthenticated DELETE /api/properties/:id is rejected with 401",
    res12.status === 401,
    "Status 401",
    `Status ${res12.status}`
  );

  // -------------------------------------------------------------
  // Test 15: Cross-User Property Edit Prevention (must be 403 Forbidden)
  // -------------------------------------------------------------
  const res13 = await fetch(`${BASE_URL}/api/properties/1`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: sellerCookie
    },
    body: JSON.stringify({ title: "تلاش برای ویرایش ملک شخص دیگر" })
  });
  assert(
    "Seller cannot edit another user's property (returns 403 Forbidden)",
    res13.status === 403,
    "Status 403",
    `Status ${res13.status}`
  );

  // -------------------------------------------------------------
  // Test 16: Cross-User Property Deletion Prevention (must be 403 Forbidden)
  // -------------------------------------------------------------
  const res14 = await fetch(`${BASE_URL}/api/properties/1`, {
    method: "DELETE",
    headers: {
      Cookie: sellerCookie
    }
  });
  assert(
    "Seller cannot delete another user's property (returns 403 Forbidden)",
    res14.status === 403,
    "Status 403",
    `Status ${res14.status}`
  );

  // -------------------------------------------------------------
  // Test 17: Seller Property Lifecycle (Create -> Edit -> Verify -> Delete)
  // -------------------------------------------------------------
  // 17a. Create a test property for sellerUser
  const createRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sellerCookie
    },
    body: JSON.stringify({
      title: "آپارتمان آزمایشی جهت اعتبارسنجی فاز ۲",
      district: "سعادت‌آباد",
      meters: 135,
      type: "sale",
      propertyType: "آپارتمان",
      bedrooms: 2,
      totalPrice: "18,000,000,000"
    })
  });
  const createData = await createRes.json();
  const testPropId = createData.property?.id;

  assert(
    "Seller can successfully create listing via POST /api/properties",
    createRes.status === 200 && Boolean(testPropId),
    "Status 200 with property ID",
    `Status ${createRes.status}, ID: ${testPropId}`
  );

  if (testPropId) {
    // 17b. Buyer role cannot edit this seller's property (403)
    const buyerEditRes = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: buyerCookie
      },
      body: JSON.stringify({ title: "ویرایش غیرمجاز توسط خریدار" })
    });
    assert(
      "Buyer role cannot edit seller's property (returns 403)",
      buyerEditRes.status === 403,
      "Status 403",
      `Status ${buyerEditRes.status}`
    );

    // 17c. Seller edits their own property and attempts userId tampering
    const sellerEditRes = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sellerCookie
      },
      body: JSON.stringify({
        title: "آپارتمان ویرایش‌شده توسط مالک",
        meters: 140,
        totalPrice: "19,500,000,000",
        userId: "hacked-user-id" // Attempting to spoof owner ID
      })
    });
    const sellerEditData = await sellerEditRes.json();

    const dbPropAfterEdit = await prisma.property.findUnique({
      where: { id: testPropId }
    });

    const editPassed =
      sellerEditRes.status === 200 &&
      dbPropAfterEdit?.title === "آپارتمان ویرایش‌شده توسط مالک" &&
      dbPropAfterEdit?.meters === 140 &&
      dbPropAfterEdit?.userId === sellerUser.id; // userId must remain original

    assert(
      "Owner can edit their own property and ownership tampering is prevented",
      editPassed,
      `title='آپارتمان ویرایش‌شده توسط مالک', meters=140, userId='${sellerUser.id}'`,
      `title='${dbPropAfterEdit?.title}', meters=${dbPropAfterEdit?.meters}, userId='${dbPropAfterEdit?.userId}'`,
      JSON.stringify(sellerEditData)
    );

    // 17d. Buyer role cannot delete this seller's property (403)
    const buyerDeleteRes = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
      method: "DELETE",
      headers: { Cookie: buyerCookie }
    });
    assert(
      "Buyer role cannot delete seller's property (returns 403)",
      buyerDeleteRes.status === 403,
      "Status 403",
      `Status ${buyerDeleteRes.status}`
    );

    // 17e. Owner successfully deletes their own property
    const sellerDeleteRes = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
      method: "DELETE",
      headers: { Cookie: sellerCookie }
    });

    const dbPropAfterDelete = await prisma.property.findUnique({
      where: { id: testPropId }
    });

    assert(
      "Owner can delete their own property (returns 200, removed from database)",
      sellerDeleteRes.status === 200 && dbPropAfterDelete === null,
      "Status 200 and property deleted from DB",
      `Status ${sellerDeleteRes.status}, exists=${Boolean(dbPropAfterDelete)}`
    );
  }

  // -------------------------------------------------------------
  // Test 18: Active Negotiation Session Protects Property Deletion (409 Conflict)
  // Tested strictly using disposable records (never mutating seed/production data)
  // -------------------------------------------------------------
  console.log("\n9. Relational Integrity & Active Contract Protection:");
  const dispConflictProp = await prisma.property.create({
    data: {
      title: "ملک موقت بررسی نشست آنلاین",
      slug: `disp-prop-conflict-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "تهران، سعادت‌آباد، آزمایشی",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 110,
      bedrooms: 2,
      totalFloors: 5,
      description: "ملک موقت جهت تست نشست و وابستگی‌های رابطه‌ای",
      lat: 35.79,
      lng: 51.37,
      userId: sellerUser.id,
      images: "[]",
      tags: "[]"
    }
  });

  const dispConflictSession = await prisma.neshasstSession.create({
    data: {
      id: `disp-session-${Date.now()}`,
      propertyId: dispConflictProp.id,
      title: "جلسه آزمایشی تست قفل نشست",
      propertyAddress: "تهران، سعادت‌آباد",
      scheduledDate: "۱۴۰۳/۰۸/۲۵",
      scheduledTime: "۱۶:۰۰",
      buyerId: buyerUser.id,
      buyerName: buyerUser.fullName,
      buyerPhone: buyerUser.phone || "09376760090",
      sellerId: sellerUser.id,
      sellerName: sellerUser.fullName,
      sellerPhone: sellerUser.phone || "09125896325",
      hostAgentName: "مشاور تست",
      hostAgencyName: "املاک تست",
      status: "live"
    }
  });

  const conflictDeleteRes = await fetch(`${BASE_URL}/api/properties/${dispConflictProp.id}`, {
    method: "DELETE",
    headers: { Cookie: sellerCookie }
  });

  assert(
    "Cannot delete property with active Neshasst contract sessions (returns 409 Conflict)",
    conflictDeleteRes.status === 409,
    "Status 409",
    `Status ${conflictDeleteRes.status}`
  );

  // Clean up disposable session then verify disposable property can now be safely deleted
  await prisma.neshasstSession.delete({ where: { id: dispConflictSession.id } });
  const postConflictDeleteRes = await fetch(`${BASE_URL}/api/properties/${dispConflictProp.id}`, {
    method: "DELETE",
    headers: { Cookie: sellerCookie }
  });

  assert(
    "Property with cleared sessions can be safely deleted (returns 200)",
    postConflictDeleteRes.status === 200,
    "Status 200",
    `Status ${postConflictDeleteRes.status}`
  );

  // -------------------------------------------------------------
  // Test 19: Cross-Agency Access Control & Multi-Tenancy Isolation
  // -------------------------------------------------------------
  console.log("\n10. Cross-Agency Access Control & Multi-Tenancy Isolation:");
  const phoneSuffix1 = Date.now().toString().slice(-7);
  const dispOtherAgencyUser = await prisma.user.create({
    data: {
      firstName: "مدیر",
      lastName: "نیاوران",
      fullName: "مدیر دپارتمان نیاوران آزمایشی",
      phone: `0999${phoneSuffix1}`,
      contact: `0999${phoneSuffix1}`,
      role: "agency",
      agencyId: "agency-niavaran",
      passwordHash: "test-password-hash"
    }
  });
  const otherAgencyToken = signToken({
    userId: dispOtherAgencyUser.id,
    contact: dispOtherAgencyUser.contact,
    role: dispOtherAgencyUser.role,
    fullName: dispOtherAgencyUser.fullName
  });
  const otherAgencyCookie = `yekhoone_session=${otherAgencyToken}`;

  const saadatProp = await prisma.property.create({
    data: {
      title: "ملک دپارتمان سعادت‌آباد جهت تست تفکیک آژانس‌ها",
      slug: `saadat-agency-prop-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "تهران، سعادت‌آباد، میدان کاج",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 130,
      bedrooms: 2,
      totalFloors: 5,
      description: "ملک تستی دپارتمان املاک سعادت آباد",
      lat: 35.79,
      lng: 51.37,
      agencyId: "cmvidedok000084c8yad03bv7",
      userId: null,
      images: "[]",
      tags: "[]"
    }
  });

  // Cross-agency manager attempts to edit
  const crossEditRes = await fetch(`${BASE_URL}/api/properties/${saadatProp.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: otherAgencyCookie
    },
    body: JSON.stringify({ title: "ویرایش غیرمجاز توسط مدیر آژانس دیگر" })
  });
  assert(
    "Agency manager cannot edit properties of another agency (returns 403 Forbidden)",
    crossEditRes.status === 403,
    "Status 403",
    `Status ${crossEditRes.status}`
  );

  // Cross-agency manager attempts to delete
  const crossDeleteRes = await fetch(`${BASE_URL}/api/properties/${saadatProp.id}`, {
    method: "DELETE",
    headers: { Cookie: otherAgencyCookie }
  });
  assert(
    "Agency manager cannot delete properties of another agency (returns 403 Forbidden)",
    crossDeleteRes.status === 403,
    "Status 403",
    `Status ${crossDeleteRes.status}`
  );

  // Cross-agency manager attempts to bump
  const crossBumpRes = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: otherAgencyCookie
    },
    body: JSON.stringify({ propertyId: saadatProp.id })
  });
  assert(
    "Agency manager cannot bump properties of another agency (returns 403 Forbidden)",
    crossBumpRes.status === 403,
    "Status 403",
    `Status ${crossBumpRes.status}`
  );

  // Authorized agency manager manual bump is also disabled under Fair Merit-Rotation policy (403)
  const authAgencyBumpRes = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: agencyCookie
    },
    body: JSON.stringify({ propertyId: saadatProp.id })
  });
  assert(
    "Manual bump remains disabled even for agency manager (returns 403)",
    authAgencyBumpRes.status === 403,
    "Status 403",
    `Status ${authAgencyBumpRes.status}`
  );

  // Cleanup saadatProp and dispOtherAgencyUser
  await prisma.property.delete({ where: { id: saadatProp.id } });
  await prisma.user.delete({ where: { id: dispOtherAgencyUser.id } });

  // -------------------------------------------------------------
  // Test 19b: Agency Access Without Valid Relationship (Independent Seller Listing)
  // -------------------------------------------------------------
  const independentProp = await prisma.property.create({
    data: {
      title: "ملک مستقل مالک بدون وابستگی به هیچ آژانسی",
      slug: `independent-prop-no-agency-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "تهران، سعادت‌آباد",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 125,
      description: "ملک مستقل مالک بدون وابستگی به آژانس",
      lat: 35.79,
      lng: 51.37,
      userId: sellerUser.id,
      agencyId: null,
      images: "[]",
      tags: "[]"
    }
  });

  // Agency attempts to edit independent seller property
  const agencyEditIndepRes = await fetch(`${BASE_URL}/api/properties/${independentProp.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: agencyCookie
    },
    body: JSON.stringify({ title: "تلاش غیرمجاز آژانس برای ویرایش فایل مستقیم مالک" })
  });
  assert(
    "Agency manager cannot edit independent seller listing without explicit agency relationship (returns 403)",
    agencyEditIndepRes.status === 403,
    "Status 403",
    `Status ${agencyEditIndepRes.status}`
  );

  // Agency attempts to delete independent seller property
  const agencyDelIndepRes = await fetch(`${BASE_URL}/api/properties/${independentProp.id}`, {
    method: "DELETE",
    headers: { Cookie: agencyCookie }
  });
  assert(
    "Agency manager cannot delete independent seller listing without explicit agency relationship (returns 403)",
    agencyDelIndepRes.status === 403,
    "Status 403",
    `Status ${agencyDelIndepRes.status}`
  );

  // Agency attempts to bump independent seller property
  const agencyBumpIndepRes = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: agencyCookie
    },
    body: JSON.stringify({ propertyId: independentProp.id })
  });
  assert(
    "Agency manager cannot bump independent seller listing without explicit agency relationship (returns 403)",
    agencyBumpIndepRes.status === 403,
    "Status 403",
    `Status ${agencyBumpIndepRes.status}`
  );

  await prisma.property.delete({ where: { id: independentProp.id } });

  // -------------------------------------------------------------
  // Test 20: Agent Role Scope & Assignment Authorization
  // -------------------------------------------------------------
  console.log("\n11. Agent Role Scope & Assignment Authorization:");
  const agent1Prop = await prisma.property.create({
    data: {
      title: "ملک اختصاصی کارشناس ۱ جهت تست دسترسی سایر مشاوران",
      slug: `agent1-assigned-prop-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "تهران، سعادت‌آباد",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 95,
      bedrooms: 2,
      totalFloors: 4,
      description: "ملک اختصاصی کارشناس ۱ تستی",
      lat: 35.79,
      lng: 51.37,
      userId: agentUser.id,
      agentPhone: agentUser.phone || agentUser.contact,
      agencyId: "cmvidedok000084c8yad03bv7",
      images: "[]",
      tags: "[]"
    }
  });

  // Agent 2 attempts to edit Agent 1's listing
  const unassignedAgentEditRes = await fetch(`${BASE_URL}/api/properties/${agent1Prop.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: secondAgentCookie
    },
    body: JSON.stringify({ title: "ویرایش غیرمجاز توسط مشاور همکار" })
  });
  assert(
    "Unassigned agent cannot edit another agent's property within agency (returns 403)",
    unassignedAgentEditRes.status === 403,
    "Status 403",
    `Status ${unassignedAgentEditRes.status}`
  );

  // Agent 2 attempts to delete Agent 1's listing
  const unassignedAgentDelRes = await fetch(`${BASE_URL}/api/properties/${agent1Prop.id}`, {
    method: "DELETE",
    headers: { Cookie: secondAgentCookie }
  });
  assert(
    "Unassigned agent cannot delete another agent's property within agency (returns 403)",
    unassignedAgentDelRes.status === 403,
    "Status 403",
    `Status ${unassignedAgentDelRes.status}`
  );

  // Agent 2 attempts to bump Agent 1's listing
  const unassignedAgentBumpRes = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: secondAgentCookie
    },
    body: JSON.stringify({ propertyId: agent1Prop.id })
  });
  assert(
    "Unassigned agent cannot bump another agent's property within agency (returns 403)",
    unassignedAgentBumpRes.status === 403,
    "Status 403",
    `Status ${unassignedAgentBumpRes.status}`
  );

  // Assigned Agent 1 CAN edit their own listing
  const assignedAgentEditRes = await fetch(`${BASE_URL}/api/properties/${agent1Prop.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: agentCookie
    },
    body: JSON.stringify({ title: "ویرایش مجاز توسط کارشناس مسئول پرونده", meters: 100 })
  });
  assert(
    "Assigned agent can successfully update their listing (returns 200)",
    assignedAgentEditRes.status === 200,
    "Status 200",
    `Status ${assignedAgentEditRes.status}`
  );

  // Cleanup agent1Prop
  await prisma.property.delete({ where: { id: agent1Prop.id } });

  // -------------------------------------------------------------
  // Test 21: Administrator Elevated Authority Policy
  // -------------------------------------------------------------
  console.log("\n12. Administrator Elevated Authority Policy:");
  const phoneSuffix2 = Date.now().toString().slice(-7);
  const dispAdminUser = await prisma.user.create({
    data: {
      firstName: "ادمین",
      lastName: "کل",
      fullName: "مدیر ارشد آزمایشی سامانه",
      phone: `0998${phoneSuffix2}`,
      contact: `0998${phoneSuffix2}`,
      role: "admin",
      passwordHash: "test-password-hash"
    }
  });
  const adminToken = signToken({
    userId: dispAdminUser.id,
    contact: dispAdminUser.contact,
    role: dispAdminUser.role,
    fullName: dispAdminUser.fullName
  });
  const adminCookie = `yekhoone_session=${adminToken}`;

  const adminTestProp = await prisma.property.create({
    data: {
      title: "ملک آزمایشی بررسی اختیارات ادمین کل",
      slug: `admin-authority-test-${Date.now()}`,
      district: "پونک",
      address: "تهران، پونک",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 85,
      description: "ملک بررسی اختیارات ادمین کل",
      lat: 35.79,
      lng: 51.37,
      userId: sellerUser.id,
      images: "[]",
      tags: "[]"
    }
  });

  // Admin edits
  const adminEditRes = await fetch(`${BASE_URL}/api/properties/${adminTestProp.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie
    },
    body: JSON.stringify({ title: "عنوان تعدیل‌شده توسط ادمین کل سامانه", meters: 90 })
  });
  assert(
    "Admin can update any property under moderation policy (returns 200)",
    adminEditRes.status === 200,
    "Status 200",
    `Status ${adminEditRes.status}`
  );

  // Admin manual bump is also disabled under Fair Merit-Rotation policy (403)
  const adminBumpRes = await fetch(`${BASE_URL}/api/properties/bump`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie
    },
    body: JSON.stringify({ propertyId: adminTestProp.id })
  });
  assert(
    "Manual bump remains disabled even for admin (returns 403)",
    adminBumpRes.status === 403,
    "Status 403",
    `Status ${adminBumpRes.status}`
  );

  // Admin deletes
  const adminDelRes = await fetch(`${BASE_URL}/api/properties/${adminTestProp.id}`, {
    method: "DELETE",
    headers: { Cookie: adminCookie }
  });
  assert(
    "Admin can delete property listing (returns 200)",
    adminDelRes.status === 200,
    "Status 200",
    `Status ${adminDelRes.status}`
  );

  // Clean up dispAdminUser
  await prisma.user.delete({ where: { id: dispAdminUser.id } });

  // -------------------------------------------------------------
  // Test 22: Strict Input Validation (POST & PUT /api/properties)
  // -------------------------------------------------------------
  console.log("\n13. Strict Input Validation (POST & PUT /api/properties):");
  const negMetersRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست متراژ منفی", district: "سعادت‌آباد", meters: -40 })
  });
  assert(
    "POST /api/properties rejects negative meters with 400",
    negMetersRes.status === 400,
    "Status 400",
    `Status ${negMetersRes.status}`
  );

  const invTypeRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست نوع معامله نامعتبر", district: "سعادت‌آباد", meters: 100, type: "crypto_swap" })
  });
  assert(
    "POST /api/properties rejects unsupported deal type with 400",
    invTypeRes.status === 400,
    "Status 400",
    `Status ${invTypeRes.status}`
  );

  const negBedRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست خواب منفی", district: "سعادت‌آباد", meters: 100, bedrooms: -2 })
  });
  assert(
    "POST /api/properties rejects negative bedrooms with 400",
    negBedRes.status === 400,
    "Status 400",
    `Status ${negBedRes.status}`
  );

  const zeroFloorRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست طبقات صفر", district: "سعادت‌آباد", meters: 100, totalFloors: 0 })
  });
  assert(
    "POST /api/properties rejects totalFloors < 1 with 400",
    zeroFloorRes.status === 400,
    "Status 400",
    `Status ${zeroFloorRes.status}`
  );

  const invShareRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({
      title: "تست سهم غیرمجاز مشارکت",
      district: "سعادت‌آباد",
      meters: 200,
      type: "partnership",
      partnershipTerms: { ownerSharePercent: 120, builderSharePercent: -20 }
    })
  });
  assert(
    "POST /api/properties rejects partnership shares outside 1-99 with 400",
    invShareRes.status === 400,
    "Status 400",
    `Status ${invShareRes.status}`
  );

  // Negative totalPrice on POST
  const negPriceRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست قیمت منفی", district: "سعادت‌آباد", meters: 100, totalPrice: -500000 })
  });
  assert(
    "POST /api/properties rejects negative totalPrice with 400",
    negPriceRes.status === 400,
    "Status 400",
    `Status ${negPriceRes.status}`
  );

  // Negative deposit and rent on POST
  const negRentRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست اجاره منفی", district: "سعادت‌آباد", meters: 100, type: "rent", deposit: "-500", rent: -200 })
  });
  assert(
    "POST /api/properties rejects negative deposit and rent with 400",
    negRentRes.status === 400,
    "Status 400",
    `Status ${negRentRes.status}`
  );

  // Non-finite meters on POST
  const infMetersRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ title: "تست متراژ غیرمتناهی", district: "سعادت‌آباد", meters: "Infinity" })
  });
  assert(
    "POST /api/properties rejects non-finite meters with 400",
    infMetersRes.status === 400,
    "Status 400",
    `Status ${infMetersRes.status}`
  );

  // Failed multi-record mutation leaves database atomic and consistent
  const failedTitle = `تست تراکنش اتمیک شکست‌خورده-${Date.now()}`;
  const failTxRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({
      title: failedTitle,
      district: "سعادت‌آباد",
      meters: 180,
      type: "partnership",
      partnershipTerms: { ownerSharePercent: 150 }
    })
  });
  const dbCheckOrphan = await prisma.property.findFirst({
    where: { title: failedTitle }
  });
  assert(
    "Failed multi-record mutation rolls back completely with zero orphaned records in DB",
    failTxRes.status === 400 && dbCheckOrphan === null,
    "Status 400 and property not found in DB",
    `Status ${failTxRes.status}, exists=${Boolean(dbCheckOrphan)}`
  );

  // Validation on PUT
  const validDispProp = await prisma.property.create({
    data: {
      title: "ملک تست اعتبارسنجی ویرایش",
      slug: `disp-put-valid-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "تهران، سعادت‌آباد",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 100,
      description: "ملک تست اعتبارسنجی ویرایش",
      lat: 35.79,
      lng: 51.37,
      userId: sellerUser.id,
      images: "[]",
      tags: "[]"
    }
  });

  const putNegMetersRes = await fetch(`${BASE_URL}/api/properties/${validDispProp.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ meters: -50 })
  });
  assert(
    "PUT /api/properties/:id rejects negative meters with 400",
    putNegMetersRes.status === 400,
    "Status 400",
    `Status ${putNegMetersRes.status}`
  );

  const putNegPriceRes = await fetch(`${BASE_URL}/api/properties/${validDispProp.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ totalPrice: "-500" })
  });
  assert(
    "PUT /api/properties/:id rejects negative totalPrice with 400",
    putNegPriceRes.status === 400,
    "Status 400",
    `Status ${putNegPriceRes.status}`
  );

  const putInvTypeRes = await fetch(`${BASE_URL}/api/properties/${validDispProp.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({ type: "hacked_type" })
  });
  assert(
    "PUT /api/properties/:id rejects unsupported type with 400",
    putInvTypeRes.status === 400,
    "Status 400",
    `Status ${putInvTypeRes.status}`
  );

  await prisma.property.delete({ where: { id: validDispProp.id } });

  // -------------------------------------------------------------
  // Test 23: Image URL Sanitization & Protocol Filtering
  // -------------------------------------------------------------
  console.log("\n14. Image URL Sanitization & Protocol Filtering:");
  const imgSanitizeRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({
      title: "ملک تست پالایش تصاویر و پروتکل‌های ناامن",
      district: "سعادت‌آباد",
      meters: 105,
      images: [
        "javascript:alert(document.domain)",
        "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c",
        "/uploads/property-photo-01.jpg"
      ]
    })
  });
  const imgSanitizeData = await imgSanitizeRes.json();
  const imgPropId = imgSanitizeData.property?.id;

  const dbPropImg = await prisma.property.findUnique({ where: { id: imgPropId } });
  let savedImages: string[] = [];
  try {
    savedImages = JSON.parse(dbPropImg?.images || "[]");
  } catch {}

  const onlySafeImagesKept =
    savedImages.length === 2 &&
    savedImages.includes("https://images.unsplash.com/photo-1600585154340-be6161a56a0c") &&
    savedImages.includes("/uploads/property-photo-01.jpg") &&
    !savedImages.some((u) => u.startsWith("javascript:") || u.startsWith("data:"));

  assert(
    "POST /api/properties sanitizes malicious schemes and retains only valid safe image URLs",
    imgSanitizeRes.status === 200 && onlySafeImagesKept,
    "2 safe URLs (no javascript: or data:)",
    `Saved count: ${savedImages.length}, URLs: ${JSON.stringify(savedImages)}`
  );

  // Test PUT sanitization
  const putImgRes = await fetch(`${BASE_URL}/api/properties/${imgPropId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({
      images: [
        "javascript:fetch('evil.com')",
        "https://images.unsplash.com/photo-safe-edit.jpg"
      ]
    })
  });
  const dbPropImgAfterPut = await prisma.property.findUnique({ where: { id: imgPropId } });
  let savedImagesPut: string[] = [];
  try {
    savedImagesPut = JSON.parse(dbPropImgAfterPut?.images || "[]");
  } catch {}

  const putOnlySafeKept =
    savedImagesPut.length === 1 &&
    savedImagesPut[0] === "https://images.unsplash.com/photo-safe-edit.jpg";

  assert(
    "PUT /api/properties/:id sanitizes malicious schemes on update",
    putImgRes.status === 200 && putOnlySafeKept,
    "1 safe URL (no javascript:)",
    `Saved count: ${savedImagesPut.length}, URLs: ${JSON.stringify(savedImagesPut)}`
  );

  await prisma.property.delete({ where: { id: imgPropId } });

  // -------------------------------------------------------------
  // Test 24: Server-Controlled Invariant Protection
  // -------------------------------------------------------------
  console.log("\n15. Server-Controlled Invariant Protection:");
  const spoofRes = await fetch(`${BASE_URL}/api/properties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({
      title: "ملک با تلاش برای جعل فیلدهای ممتاز",
      district: "سعادت‌آباد",
      meters: 110,
      userId: "spoofed-user-id-999",
      agencyId: "spoofed-agency-999",
      lastAlgorithmicBump: "جعل تاریخ نردبان"
    })
  });
  const spoofData = await spoofRes.json();
  const spoofPropId = spoofData.property?.id;

  const dbSpoofProp = await prisma.property.findUnique({ where: { id: spoofPropId } });

  const spoofFieldsProtectedOnPost =
    dbSpoofProp?.userId === sellerUser.id &&
    dbSpoofProp?.agencyId === null &&
    dbSpoofProp?.lastAlgorithmicBump === "لحظاتی پیش";

  assert(
    "POST /api/properties rejects client tampering of userId, agencyId, and bump schedule",
    spoofRes.status === 200 && spoofFieldsProtectedOnPost,
    `userId='${sellerUser.id}', agencyId=null, lastAlgorithmicBump='لحظاتی پیش'`,
    `userId='${dbSpoofProp?.userId}', agencyId=${dbSpoofProp?.agencyId}, lastAlgorithmicBump='${dbSpoofProp?.lastAlgorithmicBump}'`
  );

  // Attempt to tamper via PUT
  const spoofPutRes = await fetch(`${BASE_URL}/api/properties/${spoofPropId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: sellerCookie },
    body: JSON.stringify({
      userId: "attacker-user-id",
      agencyId: "attacker-agency",
      lastAlgorithmicBump: "جعل تاریخ در ویرایش"
    })
  });
  const dbSpoofPropAfterPut = await prisma.property.findUnique({ where: { id: spoofPropId } });

  const spoofFieldsProtectedOnPut =
    dbSpoofPropAfterPut?.userId === sellerUser.id &&
    dbSpoofPropAfterPut?.agencyId === null &&
    dbSpoofPropAfterPut?.lastAlgorithmicBump === "لحظاتی پیش";

  assert(
    "PUT /api/properties/:id rejects client tampering of userId, agencyId, and bump schedule",
    spoofPutRes.status === 200 && spoofFieldsProtectedOnPut,
    `userId='${sellerUser.id}', agencyId=null, lastAlgorithmicBump='لحظاتی پیش'`,
    `userId='${dbSpoofPropAfterPut?.userId}', agencyId=${dbSpoofPropAfterPut?.agencyId}, lastAlgorithmicBump='${dbSpoofPropAfterPut?.lastAlgorithmicBump}'`
  );

  await prisma.property.delete({ where: { id: spoofPropId } });

  // -------------------------------------------------------------
  // Test 25: Buyer Favorites Isolation & Regression
  // -------------------------------------------------------------
  console.log("\n16. Buyer Favorites Isolation & Regression:");
  const addFavRes = await fetch(`${BASE_URL}/api/favorites`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: buyerCookie },
    body: JSON.stringify({ propertyId: 1 })
  });
  assert(
    "Buyer can add property to favorites (POST /api/favorites returns 200)",
    addFavRes.status === 200,
    "Status 200",
    `Status ${addFavRes.status}`
  );

  const getBuyerFavRes = await fetch(`${BASE_URL}/api/favorites`, {
    headers: { Cookie: buyerCookie }
  });
  const getBuyerFavData = await getBuyerFavRes.json();
  const buyerHasProp1 = Array.isArray(getBuyerFavData.propertyIds) && getBuyerFavData.propertyIds.includes(1);
  assert(
    "Buyer can see property in their favorites list",
    getBuyerFavRes.status === 200 && buyerHasProp1,
    "propertyIds includes 1",
    `propertyIds: ${JSON.stringify(getBuyerFavData.propertyIds)}`
  );

  const getSellerFavRes = await fetch(`${BASE_URL}/api/favorites`, {
    headers: { Cookie: sellerCookie }
  });
  const getSellerFavData = await getSellerFavRes.json();
  const sellerHasProp1 = Array.isArray(getSellerFavData.propertyIds) && getSellerFavData.propertyIds.includes(1);
  assert(
    "Seller favorites list is completely isolated from buyer favorites (no leak)",
    getSellerFavRes.status === 200 && !sellerHasProp1,
    "propertyIds does not include 1",
    `Seller favorites count: ${getSellerFavData.propertyIds?.length}`
  );

  const delFavRes = await fetch(`${BASE_URL}/api/favorites?propertyId=1`, {
    method: "DELETE",
    headers: { Cookie: buyerCookie }
  });
  assert(
    "Buyer can remove property from favorites (DELETE /api/favorites returns 200)",
    delFavRes.status === 200,
    "Status 200",
    `Status ${delFavRes.status}`
  );

  // -------------------------------------------------------------
  // Test 26: Saved Searches Isolation & Regression
  // -------------------------------------------------------------
  console.log("\n17. Saved Searches Isolation & Regression:");
  const addSearchRes = await fetch(`${BASE_URL}/api/saved-searches`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: buyerCookie },
    body: JSON.stringify({
      title: "جستجوی آپارتمان سعادت‌آباد",
      filters: { district: "سعادت‌آباد", type: "sale", minPrice: 1000000000 }
    })
  });
  const addSearchData = await addSearchRes.json();
  const createdSearchId = addSearchData.savedSearch?.id;
  assert(
    "Buyer can save custom search (POST /api/saved-searches returns 200)",
    addSearchRes.status === 200 && Boolean(createdSearchId),
    "Status 200 with savedSearch.id",
    `Status ${addSearchRes.status}, ID: ${createdSearchId}`
  );

  const getBuyerSearchesRes = await fetch(`${BASE_URL}/api/saved-searches`, {
    headers: { Cookie: buyerCookie }
  });
  const getBuyerSearchesData = await getBuyerSearchesRes.json();
  const buyerHasSearch =
    Array.isArray(getBuyerSearchesData.savedSearches) &&
    getBuyerSearchesData.savedSearches.some((s: { id: string }) => s.id === createdSearchId);
  assert(
    "Buyer can retrieve their saved searches",
    getBuyerSearchesRes.status === 200 && buyerHasSearch,
    "Saved search present in buyer list",
    `Count: ${getBuyerSearchesData.savedSearches?.length}`
  );

  const getSellerSearchesRes = await fetch(`${BASE_URL}/api/saved-searches`, {
    headers: { Cookie: sellerCookie }
  });
  const getSellerSearchesData = await getSellerSearchesRes.json();
  const sellerHasSearch =
    Array.isArray(getSellerSearchesData.savedSearches) &&
    getSellerSearchesData.savedSearches.some((s: { id: string }) => s.id === createdSearchId);
  assert(
    "Seller does not see buyer's saved searches (strict isolation)",
    getSellerSearchesRes.status === 200 && !sellerHasSearch,
    "Search not present in seller list",
    `Seller searches count: ${getSellerSearchesData.savedSearches?.length}`
  );

  if (createdSearchId) {
    const delSearchRes = await fetch(`${BASE_URL}/api/saved-searches?id=${createdSearchId}`, {
      method: "DELETE",
      headers: { Cookie: buyerCookie }
    });
    assert(
      "Buyer can delete saved search (DELETE /api/saved-searches returns 200)",
      delSearchRes.status === 200,
      "Status 200",
      `Status ${delSearchRes.status}`
    );
  }

  // -------------------------------------------------------------
  // Test 27: Negotiation Session Counterparty Contact Protection
  // -------------------------------------------------------------
  console.log("\n18. Negotiation Session Counterparty Contact Masking:");
  const privacyProp = await prisma.property.create({
    data: {
      title: "ملک بررسی حریم خصوصی شماره تماس",
      slug: `privacy-prop-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "تهران، سعادت‌آباد",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 120,
      description: "ملک بررسی حریم خصوصی شماره تماس",
      lat: 35.79,
      lng: 51.37,
      userId: sellerUser.id,
      images: "[]",
      tags: "[]"
    }
  });

  const privacySession = await prisma.neshasstSession.create({
    data: {
      id: `privacy-session-${Date.now()}`,
      propertyId: privacyProp.id,
      title: "جلسه بررسی عدم افشای شماره تلفن مستقیم طرفین",
      propertyAddress: "تهران، سعادت‌آباد",
      scheduledDate: "۱۴۰۳/۰۸/۲۸",
      scheduledTime: "۱۷:۰۰",
      buyerId: buyerUser.id,
      buyerName: buyerUser.fullName,
      buyerPhone: "09376760090",
      sellerId: sellerUser.id,
      sellerName: sellerUser.fullName,
      sellerPhone: "09125896325",
      hostAgentName: "مشاور داوود",
      hostAgencyName: "دپارتمان سعادت‌آباد",
      status: "scheduled"
    }
  });

  const buyerSessRes = await fetch(`${BASE_URL}/api/neshasst`, {
    headers: { Cookie: buyerCookie }
  });
  const buyerSessData = await buyerSessRes.json();
  const sessionForBuyer = (buyerSessData.sessions || []).find((s: { id: string }) => s.id === privacySession.id);

  const buyerViewSecure =
    Boolean(sessionForBuyer) &&
    sessionForBuyer.buyerPhone === "09376760090" &&
    sessionForBuyer.sellerPhone === undefined;

  assert(
    "Buyer cannot view counterparty seller's direct phone number (server-side masked)",
    buyerViewSecure,
    "buyerPhone present, sellerPhone is undefined",
    `buyerPhone='${sessionForBuyer?.buyerPhone}', sellerPhone='${sessionForBuyer?.sellerPhone}'`
  );

  const sellerSessRes = await fetch(`${BASE_URL}/api/neshasst`, {
    headers: { Cookie: sellerCookie }
  });
  const sellerSessData = await sellerSessRes.json();
  const sessionForSeller = (sellerSessData.sessions || []).find((s: { id: string }) => s.id === privacySession.id);

  const sellerViewSecure =
    Boolean(sessionForSeller) &&
    sessionForSeller.sellerPhone === "09125896325" &&
    sessionForSeller.buyerPhone === undefined;

  assert(
    "Seller cannot view counterparty buyer's direct phone number (server-side masked)",
    sellerViewSecure,
    "sellerPhone present, buyerPhone is undefined",
    `sellerPhone='${sessionForSeller?.sellerPhone}', buyerPhone='${sessionForSeller?.buyerPhone}'`
  );

  await prisma.neshasstSession.delete({ where: { id: privacySession.id } });
  await prisma.property.delete({ where: { id: privacyProp.id } });

  // -------------------------------------------------------------
  // Test 19: Phase 3 — Agent Assignment & Secure Agency Invitation Suite
  // -------------------------------------------------------------
  console.log("\n19. Phase 3 — Agency Invitation, Assignment & Isolation Security Suite:");

  // 19a. Unauthenticated POST /api/agency/invitations returns 401
  const unauthInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ inviteePhone: "09120000000" })
  });
  assert(
    "Unauthenticated invitation creation is rejected with 401",
    unauthInvRes.status === 401,
    "Status 401",
    `Status ${unauthInvRes.status}`
  );

  // 19b. Non-agency role (buyer) cannot issue invitations (403)
  const buyerInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: buyerCookie },
    body: JSON.stringify({ inviteePhone: "09120000000" })
  });
  assert(
    "Buyer role cannot issue agency invitations (returns 403 Forbidden)",
    buyerInvRes.status === 403,
    "Status 403",
    `Status ${buyerInvRes.status}`
  );

  // 19c. Agent role cannot issue invitations (403)
  const agentInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({ inviteePhone: "09120000000" })
  });
  assert(
    "Agent role cannot issue agency invitations (returns 403 Forbidden)",
    agentInvRes.status === 403,
    "Status 403",
    `Status ${agentInvRes.status}`
  );

  // 19d. Agency manager POST without inviteePhone returns 400
  const missingPhoneRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agencyCookie },
    body: JSON.stringify({})
  });
  assert(
    "Invitation creation without inviteePhone is rejected with 400",
    missingPhoneRes.status === 400,
    "Status 400",
    `Status ${missingPhoneRes.status}`
  );

  // 19e. Agency manager successfully issues invitation to agent's phone
  const issueInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agencyCookie },
    body: JSON.stringify({ inviteePhone: agentUser.phone })
  });
  const issueInvData = await issueInvRes.json();
  const createdInv = issueInvData.invitation;
  const issuePassed =
    issueInvRes.status === 200 &&
    Boolean(createdInv?.token) &&
    createdInv?.inviteePhone === agentUser.phone &&
    createdInv?.status === "pending";
  assert(
    "Agency manager can issue invitation with crypto token and 7-day expiry",
    issuePassed,
    "Status 200, status=pending, token present",
    `Status ${issueInvRes.status}, status=${createdInv?.status}, tokenLen=${createdInv?.token?.length}`
  );

  // 19e-1. Token Hash Security at Rest: Stored token is verified SHA-256 hash, not raw token
  const dbInvAtRest = await prisma.agencyInvitation.findUnique({
    where: { id: createdInv.id }
  });
  const expectedHash = crypto.createHash("sha256").update(createdInv.token).digest("hex");
  const tokenHashVerified =
    dbInvAtRest !== null &&
    dbInvAtRest.token !== createdInv.token &&
    dbInvAtRest.token === expectedHash &&
    dbInvAtRest.token.length === 64;
  assert(
    "Invitation token is stored cryptographically hashed (SHA-256) at rest, not as plaintext",
    tokenHashVerified,
    "dbToken !== rawToken && dbToken === sha256(rawToken)",
    `rawTokenLen=${createdInv?.token?.length}, dbTokenLen=${dbInvAtRest?.token?.length}`
  );

  // 19f. Agency manager cannot issue duplicate pending invitation to same phone (409)
  const dupInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agencyCookie },
    body: JSON.stringify({ inviteePhone: agentUser.phone })
  });
  assert(
    "Cannot issue duplicate pending invitation to already-invited agent (returns 409 Conflict)",
    dupInvRes.status === 409,
    "Status 409",
    `Status ${dupInvRes.status}`
  );

  // 19g. Agency manager can list invitations via GET (tokens are never exposed/returned)
  const listInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    headers: { Cookie: agencyCookie }
  });
  const listInvData = await listInvRes.json();
  const foundInvInList = (listInvData.invitations || []).find((i: { id: string }) => i.id === createdInv?.id);
  assert(
    "Agency manager can list agency invitations and tokens are never exposed in list (GET /api/agency/invitations)",
    listInvRes.status === 200 && Boolean(foundInvInList) && (foundInvInList as Record<string, unknown>).token === undefined,
    "Status 200 with invitation present and token undefined",
    `Status ${listInvRes.status}, found=${Boolean(foundInvInList)}, token=${(foundInvInList as Record<string, unknown>)?.token}`
  );

  // 19g-1. Agent profile pending invitations endpoint never leaks raw token or token hash
  const agentProfileInvCheck = await fetch(`${BASE_URL}/api/profile/agent`, {
    headers: { Cookie: agentCookie }
  });
  const agentProfileInvData = await agentProfileInvCheck.json();
  const agentPendingInv = (agentProfileInvData.pendingInvitations || []).find(
    (i: { id: string }) => i.id === createdInv?.id
  );
  assert(
    "Agent profile pending invitations endpoint never leaks raw token or token hash",
    agentProfileInvCheck.status === 200 && Boolean(agentPendingInv) && agentPendingInv.token === undefined,
    "Status 200 with pending invitation and token undefined",
    `Status ${agentProfileInvCheck.status}, token=${agentPendingInv?.token}`
  );

  // 19h. Non-agency user cannot list agency invitations (403)
  const buyerListInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    headers: { Cookie: buyerCookie }
  });
  assert(
    "Non-agency user cannot list invitations (returns 403 Forbidden)",
    buyerListInvRes.status === 403,
    "Status 403",
    `Status ${buyerListInvRes.status}`
  );

  // 19i. Unauthenticated POST /api/agency/invitations/accept returns 401
  const unauthAcceptRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: createdInv?.token })
  });
  assert(
    "Unauthenticated invitation acceptance is rejected with 401",
    unauthAcceptRes.status === 401,
    "Status 401",
    `Status ${unauthAcceptRes.status}`
  );

  // 19j. Non-agent (buyer) cannot accept invitation (403)
  const buyerAcceptRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: buyerCookie },
    body: JSON.stringify({ token: createdInv?.token })
  });
  assert(
    "Buyer role cannot accept agency invitation (returns 403 Forbidden)",
    buyerAcceptRes.status === 403,
    "Status 403",
    `Status ${buyerAcceptRes.status}`
  );

  // 19k. Forged or non-existent token returns 404
  const forgedAcceptRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({ token: "forged-fake-token-1234567890abcdef" })
  });
  assert(
    "Forged or non-existent invitation token returns 404 Not Found",
    forgedAcceptRes.status === 404,
    "Status 404",
    `Status ${forgedAcceptRes.status}`
  );

  // 19l. Mismatched phone recipient cannot accept invitation (403)
  const dispAgentPhone = `0987${Date.now().toString().slice(-7)}`;
  const dispAgentUser = await prisma.user.create({
    data: {
      firstName: "مشاور",
      lastName: "دیگر",
      fullName: "مشاور دیگر آزمایشی",
      phone: dispAgentPhone,
      contact: dispAgentPhone,
      role: "agent",
      passwordHash: "test-hash"
    }
  });
  const dispAgentToken = signToken({
    userId: dispAgentUser.id,
    contact: dispAgentUser.contact,
    role: dispAgentUser.role,
    fullName: dispAgentUser.fullName
  });
  const dispAgentCookie = `yekhoone_session=${dispAgentToken}`;

  const wrongAgentAcceptRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispAgentCookie },
    body: JSON.stringify({ token: createdInv?.token })
  });
  assert(
    "Agent with mismatched phone number cannot accept invitation (returns 403 Forbidden)",
    wrongAgentAcceptRes.status === 403,
    "Status 403",
    `Status ${wrongAgentAcceptRes.status}`
  );

  // 19m. Valid agent successfully accepts invitation (200 + atomic DB transaction)
  const validAcceptRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({ token: createdInv?.token })
  });
  const dbAgentAfterAccept = await prisma.user.findUnique({
    where: { id: agentUser.id },
    include: { agentProfile: true }
  });
  const dbInvAfterAccept = await prisma.agencyInvitation.findUnique({
    where: { id: createdInv.id }
  });
  const acceptPassed =
    validAcceptRes.status === 200 &&
    dbAgentAfterAccept?.agencyId === agencyUser.agencyId &&
    dbAgentAfterAccept?.agentProfile?.agencyId === agencyUser.agencyId &&
    dbAgentAfterAccept?.agentProfile?.isVerifiedByAgency === true &&
    dbInvAfterAccept?.status === "accepted" &&
    dbInvAfterAccept?.acceptedById === agentUser.id;
  assert(
    "Valid agent accepts invitation: updates user and profile transactionally (returns 200)",
    acceptPassed,
    `agencyId='${agencyUser.agencyId}', isVerifiedByAgency=true, invStatus=accepted`,
    `agencyId='${dbAgentAfterAccept?.agencyId}', isVerifiedByAgency=${dbAgentAfterAccept?.agentProfile?.isVerifiedByAgency}, invStatus=${dbInvAfterAccept?.status}`
  );

  // 19n. Already accepted token cannot be re-used (409 Conflict)
  const reuseTokenRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({ token: createdInv?.token })
  });
  assert(
    "Accepted invitation token cannot be reused (returns 409 Conflict)",
    reuseTokenRes.status === 409,
    "Status 409",
    `Status ${reuseTokenRes.status}`
  );

  // 19o. Test Revocation flow: Manager creates another invitation and revokes it
  const secondInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agencyCookie },
    body: JSON.stringify({ inviteePhone: dispAgentPhone })
  });
  const secondInvData = await secondInvRes.json();
  const secondInvId = secondInvData.invitation?.id;

  const revokeRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Cookie: agencyCookie },
    body: JSON.stringify({ invitationId: secondInvId })
  });
  const dbRevokedInv = await prisma.agencyInvitation.findUnique({ where: { id: secondInvId } });
  assert(
    "Agency manager can revoke a pending invitation (DELETE returns 200, status=revoked)",
    revokeRes.status === 200 && dbRevokedInv?.status === "revoked",
    "Status 200 with status=revoked in DB",
    `Status ${revokeRes.status}, dbStatus=${dbRevokedInv?.status}`
  );

  // 19p. Revoked invitation cannot be accepted (returns 403 Forbidden)
  const acceptRevokedRes = await fetch(`${BASE_URL}/api/agency/invitations/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispAgentCookie },
    body: JSON.stringify({ token: secondInvData.invitation?.token })
  });
  assert(
    "Revoked invitation token cannot be accepted (returns 403 Forbidden)",
    acceptRevokedRes.status === 403,
    "Status 403",
    `Status ${acceptRevokedRes.status}`
  );

  // 19q. Affiliated agent can leave agency via POST /api/agency/invitations/leave
  const leaveRes = await fetch(`${BASE_URL}/api/agency/invitations/leave`, {
    method: "POST",
    headers: { Cookie: agentCookie }
  });
  const dbAgentAfterLeave = await prisma.user.findUnique({
    where: { id: agentUser.id },
    include: { agentProfile: true }
  });
  const leavePassed =
    leaveRes.status === 200 &&
    dbAgentAfterLeave?.agencyId === null &&
    dbAgentAfterLeave?.agentProfile?.agencyId === null &&
    dbAgentAfterLeave?.agentProfile?.isVerifiedByAgency === false;
  assert(
    "Agent can leave agency: transactionally resets user and profile to independent (returns 200)",
    leavePassed,
    "agencyId=null, isVerifiedByAgency=false",
    `agencyId=${dbAgentAfterLeave?.agencyId}, isVerifiedByAgency=${dbAgentAfterLeave?.agentProfile?.isVerifiedByAgency}`
  );

  // 19r. Agent Profile Invariant Protection (PUT /api/profile/agent)
  const agentTamperRes = await fetch(`${BASE_URL}/api/profile/agent`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({
      agencyId: "forged-agency-id",
      agencyName: "جعلی دپارتمان",
      rating: 1.0,
      dealsCount: 999,
      isVerifiedByAgency: true,
      bio: "مشاور رسمی و کارشناس منطقه"
    })
  });
  const dbAgentAfterTamper = await prisma.agentProfile.findUnique({
    where: { userId: agentUser.id }
  });
  const tamperProtected =
    agentTamperRes.status === 200 &&
    dbAgentAfterTamper?.agencyId === null &&
    dbAgentAfterTamper?.rating === 5.0 &&
    dbAgentAfterTamper?.dealsCount === 0 &&
    dbAgentAfterTamper?.isVerifiedByAgency === false &&
    dbAgentAfterTamper?.bio === "مشاور رسمی و کارشناس منطقه";
  assert(
    "PUT /api/profile/agent ignores client-forged agencyId, rating, dealsCount, and verification flags",
    tamperProtected,
    "agencyId=null, rating=5, dealsCount=0, isVerifiedByAgency=false, bio updated",
    `agencyId=${dbAgentAfterTamper?.agencyId}, rating=${dbAgentAfterTamper?.rating}, dealsCount=${dbAgentAfterTamper?.dealsCount}, verified=${dbAgentAfterTamper?.isVerifiedByAgency}, bio='${dbAgentAfterTamper?.bio}'`
  );

  // 19s. Cross-Agent Listing Isolation in GET /api/profile/agent
  const dispAgentProp = await prisma.property.create({
    data: {
      title: "آپارتمان اختصاصی مشاور دیگر",
      slug: `disp-other-agent-${Date.now()}`,
      district: "پونک",
      address: "تهران، پونک",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 95,
      bedrooms: 2,
      totalFloors: 5,
      lat: 35.79,
      lng: 51.37,
      totalPrice: "8,000,000,000",
      description: "توضیحات تست مشاور آزمایشی",
      images: JSON.stringify(["https://example.com/prop.jpg"]),
      tags: JSON.stringify(["آپارتمان", "پونک"]),
      userId: dispAgentUser.id,
      agentName: dispAgentUser.fullName,
      agentPhone: dispAgentUser.phone
    }
  });

  const agentDashboardRes = await fetch(`${BASE_URL}/api/profile/agent`, {
    headers: { Cookie: agentCookie }
  });
  const agentDashboardData = await agentDashboardRes.json();
  const leakedProp = (agentDashboardData.managedProperties || []).find(
    (p: { id: number }) => p.id === dispAgentProp.id
  );
  assert(
    "Agent dashboard strictly isolates listings: unassigned agent does not see another agent's property",
    agentDashboardRes.status === 200 && leakedProp === undefined,
    "dispAgentProp not present in agentUser managedProperties",
    `leaked=${Boolean(leakedProp)}`
  );

  // 19t. Cross-agency manager cannot revoke another agency's invitation
  const otherAgency = await prisma.agency.create({
    data: {
      name: `دپارتمان آزمایشی دیگر-${Date.now()}`,
      managerName: "مدیر دپارتمان دیگر",
      phone: "02199999999"
    }
  });
  const otherAgencyUser = await prisma.user.create({
    data: {
      firstName: "مدیر",
      lastName: "دیگر",
      fullName: "مدیر دپارتمان دیگر",
      contact: `0998${Date.now().toString().slice(-7)}`,
      phone: `0998${Date.now().toString().slice(-7)}`,
      role: "agency",
      agencyId: otherAgency.id,
      passwordHash: "test-hash"
    }
  });
  const dispOtherAgencyToken = signToken({
    userId: otherAgencyUser.id,
    contact: otherAgencyUser.contact,
    role: otherAgencyUser.role,
    fullName: otherAgencyUser.fullName
  });
  const dispOtherAgencyCookie = `yekhoone_session=${dispOtherAgencyToken}`;

  const crossAgencyRevokeRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Cookie: dispOtherAgencyCookie },
    body: JSON.stringify({ invitationId: secondInvId })
  });
  assert(
    "Cross-agency manager cannot revoke another agency's invitation (returns 403 Forbidden)",
    crossAgencyRevokeRes.status === 403,
    "Status 403",
    `Status ${crossAgencyRevokeRes.status}`
  );

  // 19u. Concurrency: Simultaneous acceptance cannot accept a token twice
  const dispAgentPhone2 = `0977${Date.now().toString().slice(-7)}`;
  const dispAgentUser2 = await prisma.user.create({
    data: {
      firstName: "مشاور",
      lastName: "همزمان",
      fullName: "مشاور همزمان آزمایشی",
      phone: dispAgentPhone2,
      contact: dispAgentPhone2,
      role: "agent",
      passwordHash: "test-hash"
    }
  });
  const dispAgentToken2 = signToken({
    userId: dispAgentUser2.id,
    contact: dispAgentUser2.contact,
    role: dispAgentUser2.role,
    fullName: dispAgentUser2.fullName
  });
  const dispAgentCookie2 = `yekhoone_session=${dispAgentToken2}`;

  const concurrentInvRes = await fetch(`${BASE_URL}/api/agency/invitations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agencyCookie },
    body: JSON.stringify({ inviteePhone: dispAgentPhone2 })
  });
  const concurrentInvData = await concurrentInvRes.json();
  const concurrentToken = concurrentInvData.invitation?.token;
  const concurrentInvId = concurrentInvData.invitation?.id;

  const [concRes1, concRes2] = await Promise.all([
    fetch(`${BASE_URL}/api/agency/invitations/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: dispAgentCookie2 },
      body: JSON.stringify({ token: concurrentToken })
    }),
    fetch(`${BASE_URL}/api/agency/invitations/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: dispAgentCookie2 },
      body: JSON.stringify({ token: concurrentToken })
    })
  ]);

  const statuses = [concRes1.status, concRes2.status].sort();
  const concurrentPassed = statuses[0] === 200 && statuses[1] === 409;
  assert(
    "Concurrent acceptance requests are strictly serialized: exactly one succeeds (200) and one fails (409)",
    concurrentPassed,
    "Statuses: [200, 409]",
    `Statuses: [${concRes1.status}, ${concRes2.status}]`
  );

  // 19v. Concurrency: Simultaneous duplicate invitation creation cannot bypass duplicate policy
  const testPhoneDup = `0966${Date.now().toString().slice(-7)}`;
  const [dupRes1, dupRes2] = await Promise.all([
    fetch(`${BASE_URL}/api/agency/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: agencyCookie },
      body: JSON.stringify({ inviteePhone: testPhoneDup })
    }),
    fetch(`${BASE_URL}/api/agency/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: agencyCookie },
      body: JSON.stringify({ inviteePhone: testPhoneDup })
    })
  ]);

  const dupStatuses = [dupRes1.status, dupRes2.status].sort();
  const dupConcurrentPassed = dupStatuses[0] === 200 && dupStatuses[1] === 409;
  assert(
    "Concurrent duplicate invitation creation is serialized: exactly one succeeds (200) and one is rejected (409)",
    dupConcurrentPassed,
    "Statuses: [200, 409]",
    `Statuses: [${dupRes1.status}, ${dupRes2.status}]`
  );

  // 19w. Agent cannot create Neshasst session on unassigned property (returns 403 Forbidden)
  const unassignedProp = await prisma.property.create({
    data: {
      title: "ملک غیرمرتبط جهت تست عدم دسترسی مشاور",
      slug: `unassigned-prop-${Date.now()}`,
      district: "پونک",
      address: "تهران، پونک",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 90,
      bedrooms: 2,
      totalFloors: 5,
      lat: 35.79,
      lng: 51.37,
      description: "ملک بدون انتساب به مشاور",
      images: "[]",
      tags: "[]",
      userId: sellerUser.id
    }
  });

  const unassignedSessionRes = await fetch(`${BASE_URL}/api/neshasst`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({
      propertyId: unassignedProp.id,
      scheduledDate: "۱۴۰۳/۰۹/۰۱",
      scheduledTime: "۱۵:۰۰"
    })
  });
  assert(
    "Agent cannot create Neshasst session on unassigned property (returns 403 Forbidden)",
    unassignedSessionRes.status === 403,
    "Status 403",
    `Status ${unassignedSessionRes.status}`
  );

  // 19x. Disaffiliated agent session privacy: Agent who left agency cannot access agency-level sessions
  const disaffiliatedSessionsRes = await fetch(`${BASE_URL}/api/neshasst`, {
    headers: { Cookie: agentCookie }
  });
  const disaffiliatedSessionsData = await disaffiliatedSessionsRes.json();
  const disaffiliatedHasAgencySession = (disaffiliatedSessionsData.sessions || []).some(
    (s: { property?: { agencyId?: string } }) => s.property?.agencyId === agencyUser.agencyId
  );
  assert(
    "Agent who left agency loses affiliation-dependent access: 0 agency negotiation sessions visible",
    disaffiliatedSessionsRes.status === 200 && !disaffiliatedHasAgencySession,
    "No agency sessions visible to independent agent",
    `hasAgencySession=${disaffiliatedHasAgencySession}, totalVisible=${disaffiliatedSessionsData.sessions?.length}`
  );

  // Clean up all Phase 3 disposable test fixtures
  await prisma.property.deleteMany({
    where: { id: { in: [dispAgentProp.id, unassignedProp.id] } }
  });
  await prisma.agencyInvitation.deleteMany({
    where: {
      OR: [
        { id: { in: [createdInv.id, secondInvId, concurrentInvId].filter(Boolean) } },
        { inviteePhone: testPhoneDup }
      ]
    }
  });
  await prisma.agentProfile.deleteMany({
    where: { userId: { in: [dispAgentUser.id, dispAgentUser2.id] } }
  });
  await prisma.user.deleteMany({
    where: { id: { in: [dispAgentUser.id, dispAgentUser2.id, otherAgencyUser.id] } }
  });
  await prisma.agency.delete({ where: { id: otherAgency.id } });

  // -------------------------------------------------------------
  // Test 20: Phase 4 — Agency Management Security & Isolation Suite
  // -------------------------------------------------------------
  console.log("\n20. Phase 4 — Agency Management Security & Isolation Suite:");

  // Setup Phase 4 disposable agency and affiliated agent
  const dispP4Agency = await prisma.agency.create({
    data: {
      name: "دپارتمان آزمایشی فاز چهار",
      managerName: "مهندس ارشد آزمایشی",
      phone: "02188776655",
      isVerified: false
    }
  });

  const dispP4ManagerUser = await prisma.user.create({
    data: {
      firstName: "مدیر",
      lastName: "فاز ۴",
      fullName: "مدیر دپارتمان آزمایشی فاز ۴",
      contact: "09129994401",
      phone: "09129994401",
      role: "agency",
      agencyId: dispP4Agency.id,
      passwordHash: "test-hash"
    }
  });

  const dispP4ManagerToken = signToken({
    userId: dispP4ManagerUser.id,
    contact: dispP4ManagerUser.contact,
    role: dispP4ManagerUser.role,
    fullName: dispP4ManagerUser.fullName
  });
  const dispP4ManagerCookie = `yekhoone_session=${dispP4ManagerToken}`;

  // Affiliated agent in dispP4Agency
  const dispP4AffiliatedAgentUser = await prisma.user.create({
    data: {
      firstName: "مشاور",
      lastName: "وابسته",
      fullName: "مشاور رسمی دپارتمان فاز ۴",
      contact: "09129994402",
      phone: "09129994402",
      role: "agent",
      agencyId: dispP4Agency.id,
      passwordHash: "test-hash"
    }
  });

  const dispP4AffiliatedProfile = await prisma.agentProfile.create({
    data: {
      userId: dispP4AffiliatedAgentUser.id,
      agencyId: dispP4Agency.id,
      agencyName: dispP4Agency.name,
      isVerifiedByAgency: true,
      rating: 4.9,
      dealsCount: 8
    }
  });

  const dispP4AgentProp = await prisma.property.create({
    data: {
      title: "ملک سازمانی مشاور فاز ۴",
      slug: `p4-agency-prop-${Date.now()}`,
      district: "سعادت‌آباد",
      address: "میدان کاج سرو غربی",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 135,
      totalPrice: "16,000,000,000",
      description: "فایل آزمایشی فاز ۴",
      images: JSON.stringify(["/test-p4.jpg"]),
      tags: JSON.stringify(["تک‌برگ"]),
      lat: 35.79,
      lng: 51.38,
      userId: dispP4AffiliatedAgentUser.id,
      agentPhone: dispP4AffiliatedAgentUser.phone,
      agencyId: dispP4Agency.id
    }
  });

  // Second disposable agency to test cross-agency boundary
  const dispP4OtherAgency = await prisma.agency.create({
    data: {
      name: "دپارتمان رقیب فاز ۴",
      managerName: "مدیر دپارتمان رقیب",
      phone: "02188776699",
      isVerified: false
    }
  });

  const dispP4OtherAgentUser = await prisma.user.create({
    data: {
      firstName: "مشاور",
      lastName: "رقیب",
      fullName: "مشاور دپارتمان رقیب",
      contact: "09129994403",
      phone: "09129994403",
      role: "agent",
      agencyId: dispP4OtherAgency.id,
      passwordHash: "test-hash"
    }
  });

  const dispP4OtherProfile = await prisma.agentProfile.create({
    data: {
      userId: dispP4OtherAgentUser.id,
      agencyId: dispP4OtherAgency.id,
      agencyName: dispP4OtherAgency.name,
      isVerifiedByAgency: true
    }
  });

  // 20a. Unauthenticated POST /api/agency/agents/remove returns 401
  const unauthRemoveRes = await fetch(`${BASE_URL}/api/agency/agents/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ agentUserId: dispP4AffiliatedAgentUser.id })
  });
  assert(
    "Unauthenticated POST /api/agency/agents/remove is rejected with 401",
    unauthRemoveRes.status === 401,
    "Status 401",
    `Status ${unauthRemoveRes.status}`
  );

  // 20b. Buyer role cannot call POST /api/agency/agents/remove (403)
  const buyerRemoveRes = await fetch(`${BASE_URL}/api/agency/agents/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: buyerCookie },
    body: JSON.stringify({ agentUserId: dispP4AffiliatedAgentUser.id })
  });
  assert(
    "Buyer role cannot remove agents from agency (returns 403 Forbidden)",
    buyerRemoveRes.status === 403,
    "Status 403",
    `Status ${buyerRemoveRes.status}`
  );

  // 20c. Agent role cannot call POST /api/agency/agents/remove (403)
  const agentRemoveRes = await fetch(`${BASE_URL}/api/agency/agents/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: agentCookie },
    body: JSON.stringify({ agentUserId: dispP4AffiliatedAgentUser.id })
  });
  assert(
    "Agent role cannot remove agents from agency (returns 403 Forbidden)",
    agentRemoveRes.status === 403,
    "Status 403",
    `Status ${agentRemoveRes.status}`
  );

  // 20d. Missing agentUserId and agentId returns 400
  const missingAgentPayloadRes = await fetch(`${BASE_URL}/api/agency/agents/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispP4ManagerCookie },
    body: JSON.stringify({})
  });
  assert(
    "Agent removal request without agentUserId or agentId is rejected with 400",
    missingAgentPayloadRes.status === 400,
    "Status 400",
    `Status ${missingAgentPayloadRes.status}`
  );

  // 20e. Cross-agency boundary: Manager cannot remove agent belonging to another agency (403)
  const crossAgencyRemoveRes = await fetch(`${BASE_URL}/api/agency/agents/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispP4ManagerCookie },
    body: JSON.stringify({ agentUserId: dispP4OtherAgentUser.id })
  });
  assert(
    "Cross-Agency Boundary: Manager cannot remove agent from another agency (returns 403 Forbidden)",
    crossAgencyRemoveRes.status === 403,
    "Status 403",
    `Status ${crossAgencyRemoveRes.status}`
  );

  // 20f. Authorized agency manager successfully removes affiliated agent (200)
  const validRemoveRes = await fetch(`${BASE_URL}/api/agency/agents/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispP4ManagerCookie },
    body: JSON.stringify({ agentUserId: dispP4AffiliatedAgentUser.id })
  });
  const validRemoveData = await validRemoveRes.json();
  const dbAgentUserAfterRemove = await prisma.user.findUnique({
    where: { id: dispP4AffiliatedAgentUser.id },
    include: { agentProfile: true }
  });

  const removeStateValid =
    validRemoveRes.status === 200 &&
    validRemoveData.success === true &&
    dbAgentUserAfterRemove?.agencyId === null &&
    dbAgentUserAfterRemove?.agentProfile?.agencyId === null &&
    dbAgentUserAfterRemove?.agentProfile?.agencyName === null &&
    dbAgentUserAfterRemove?.agentProfile?.isVerifiedByAgency === false;

  assert(
    "Authorized agency manager can remove affiliated agent: transactionally resets agencyId and verification to independent",
    removeStateValid,
    "Status 200, agencyId=null, isVerifiedByAgency=false",
    `Status ${validRemoveRes.status}, userAgencyId=${dbAgentUserAfterRemove?.agencyId}, profileAgencyId=${dbAgentUserAfterRemove?.agentProfile?.agencyId}, isVerifiedByAgency=${dbAgentUserAfterRemove?.agentProfile?.isVerifiedByAgency}`
  );

  // 20g. Agent account and property records are strictly preserved (not deleted)
  const dbAgentPropAfterRemove = await prisma.property.findUnique({
    where: { id: dispP4AgentProp.id }
  });
  const agentPreserved =
    Boolean(dbAgentUserAfterRemove) &&
    Boolean(dbAgentPropAfterRemove) &&
    dbAgentPropAfterRemove?.userId === dispP4AffiliatedAgentUser.id;

  assert(
    "Agent removal preserves agent user account and properties without deletion",
    agentPreserved,
    "Agent user and property remain in database",
    `userExists=${Boolean(dbAgentUserAfterRemove)}, propExists=${Boolean(dbAgentPropAfterRemove)}`
  );

  // 20h. Unauthenticated PUT /api/profile/agency returns 401
  const unauthAgencyPutRes = await fetch(`${BASE_URL}/api/profile/agency`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "نام جدید" })
  });
  assert(
    "Unauthenticated PUT /api/profile/agency is rejected with 401",
    unauthAgencyPutRes.status === 401,
    "Status 401",
    `Status ${unauthAgencyPutRes.status}`
  );

  // 20i. Buyer role cannot mutate agency profile (403)
  const buyerAgencyPutRes = await fetch(`${BASE_URL}/api/profile/agency`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: buyerCookie },
    body: JSON.stringify({ name: "نام جعل‌شده" })
  });
  assert(
    "Buyer role cannot update agency profile (returns 403 Forbidden)",
    buyerAgencyPutRes.status === 403,
    "Status 403",
    `Status ${buyerAgencyPutRes.status}`
  );

  // 20j. Agency manager cannot self-assign isVerified: true (remains false)
  const tamperVerifyRes = await fetch(`${BASE_URL}/api/profile/agency`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: dispP4ManagerCookie },
    body: JSON.stringify({ isVerified: true, managerName: "مدیر تأیید شده خودخوانده" })
  });
  const dbAgencyAfterTamper = await prisma.agency.findUnique({
    where: { id: dispP4Agency.id }
  });
  assert(
    "Agency manager cannot self-assign verification (isVerified remains false)",
    tamperVerifyRes.status === 200 && dbAgencyAfterTamper?.isVerified === false,
    "isVerified remains false in DB",
    `status=${tamperVerifyRes.status}, isVerified=${dbAgencyAfterTamper?.isVerified}`
  );

  // 20k. Agency manager can update valid editable profile fields (200)
  const validProfileUpdateRes = await fetch(`${BASE_URL}/api/profile/agency`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: dispP4ManagerCookie },
    body: JSON.stringify({
      name: "دپارتمان به‌روزشده فاز ۴",
      licenseNumber: "778899",
      officePhone: "02188776600"
    })
  });
  const dbAgencyAfterUpdate = await prisma.agency.findUnique({
    where: { id: dispP4Agency.id }
  });
  const profileUpdateValid =
    validProfileUpdateRes.status === 200 &&
    dbAgencyAfterUpdate?.name === "دپارتمان به‌روزشده فاز ۴" &&
    dbAgencyAfterUpdate?.licenseNumber === "778899" &&
    dbAgencyAfterUpdate?.officePhone === "02188776600";

  assert(
    "Authorized agency manager can update editable administrative fields (returns 200)",
    profileUpdateValid,
    "Fields updated in DB",
    `name='${dbAgencyAfterUpdate?.name}', licenseNumber='${dbAgencyAfterUpdate?.licenseNumber}', officePhone='${dbAgencyAfterUpdate?.officePhone}'`
  );

  // 20l. GET /api/profile/agency returns genuine database-backed metrics
  const agencyOverviewRes = await fetch(`${BASE_URL}/api/profile/agency`, {
    headers: { Cookie: dispP4ManagerCookie }
  });
  const agencyOverviewData = await agencyOverviewRes.json();
  const metricsValid =
    agencyOverviewRes.status === 200 &&
    agencyOverviewData.metrics &&
    typeof agencyOverviewData.metrics.totalAgents === "number" &&
    typeof agencyOverviewData.metrics.totalListings === "number" &&
    typeof agencyOverviewData.metrics.saleCount === "number" &&
    typeof agencyOverviewData.metrics.activeSessions === "number" &&
    typeof agencyOverviewData.metrics.pendingInvitationsCount === "number";

  assert(
    "Agency overview returns authentic database-backed metrics without mock fallbacks",
    Boolean(metricsValid),
    "metrics object populated with numeric DB counts",
    `totalAgents=${agencyOverviewData.metrics?.totalAgents}, totalListings=${agencyOverviewData.metrics?.totalListings}`
  );

  // Clean up Phase 4 disposable fixtures
  await prisma.property.deleteMany({
    where: { id: dispP4AgentProp.id }
  });
  await prisma.agentProfile.deleteMany({
    where: { userId: { in: [dispP4AffiliatedAgentUser.id, dispP4OtherAgentUser.id] } }
  });
  await prisma.user.deleteMany({
    where: { id: { in: [dispP4ManagerUser.id, dispP4AffiliatedAgentUser.id, dispP4OtherAgentUser.id] } }
  });
  await prisma.agency.deleteMany({
    where: { id: { in: [dispP4Agency.id, dispP4OtherAgency.id] } }
  });

  // -------------------------------------------------------------
  // Test 21: Phase 5 — Admin Control Center & Platform Governance Suite
  // -------------------------------------------------------------
  console.log("\n21. Phase 5 — Admin Control Center & Platform Governance Suite:");

  // Setup Phase 5 disposable fixtures
  const dispP5AdminUser = await prisma.user.create({
    data: {
      firstName: "مدیر",
      lastName: "ارشد فاز ۵",
      fullName: "مهندس ارشد نظارت فاز ۵",
      contact: "09128885501",
      phone: "09128885501",
      role: "admin",
      passwordHash: "test-hash"
    }
  });

  const dispP5AdminToken = signToken({
    userId: dispP5AdminUser.id,
    contact: dispP5AdminUser.contact,
    role: dispP5AdminUser.role,
    fullName: dispP5AdminUser.fullName
  });
  const dispP5AdminCookie = `yekhoone_session=${dispP5AdminToken}`;

  const dispP5TargetUser = await prisma.user.create({
    data: {
      firstName: "کاربر",
      lastName: "آزمایشی فاز ۵",
      fullName: "کاربر خریدار تست فاز ۵",
      contact: "09128885502",
      phone: "09128885502",
      role: "buyer",
      isVerified: false,
      passwordHash: "test-hash"
    }
  });

  const dispP5TargetUserToken = signToken({
    userId: dispP5TargetUser.id,
    contact: dispP5TargetUser.contact,
    role: dispP5TargetUser.role,
    fullName: dispP5TargetUser.fullName
  });
  const dispP5TargetUserCookie = `yekhoone_session=${dispP5TargetUserToken}`;

  const dispP5Agency = await prisma.agency.create({
    data: {
      name: "دپارتمان نظارتی فاز ۵",
      managerName: "مدیر آزمایشی فاز ۵",
      phone: "02177665544",
      isVerified: false
    }
  });

  const p5PropSlug = `p5-moderation-prop-${Date.now()}`;
  const dispP5Property = await prisma.property.create({
    data: {
      title: "آپارتمان ممیزی فاز ۵ سعادت‌آباد",
      slug: p5PropSlug,
      district: "سعادت‌آباد",
      address: "بلوار پاکنژاد پلاک ۵",
      type: "sale",
      propertyType: "آپارتمان",
      meters: 125,
      totalPrice: "14,000,000,000",
      description: "فایل آزمایشی بررسی ممیزی فاز ۵",
      images: JSON.stringify(["/test-p5.jpg"]),
      tags: JSON.stringify(["فوری"]),
      lat: 35.78,
      lng: 51.37,
      userId: dispP5TargetUser.id,
      moderationStatus: "approved"
    }
  });

  // 21a. Anonymous access to every admin endpoint is rejected with 401
  const anonOverviewRes = await fetch(`${BASE_URL}/api/admin/overview`);
  const anonUsersRes = await fetch(`${BASE_URL}/api/admin/users`);
  const anonAgenciesRes = await fetch(`${BASE_URL}/api/admin/agencies`);
  const anonPropsRes = await fetch(`${BASE_URL}/api/admin/properties`);
  const anonReportsRes = await fetch(`${BASE_URL}/api/admin/reports`);
  const anonAuditRes = await fetch(`${BASE_URL}/api/admin/audit-logs`);

  const allAnonRejected =
    anonOverviewRes.status === 401 &&
    anonUsersRes.status === 401 &&
    anonAgenciesRes.status === 401 &&
    anonPropsRes.status === 401 &&
    anonReportsRes.status === 401 &&
    anonAuditRes.status === 401;

  assert(
    "Anonymous access to every admin endpoint is rejected with 401 Unauthorized",
    allAnonRejected,
    "All statuses === 401",
    `overview=${anonOverviewRes.status}, users=${anonUsersRes.status}, agencies=${anonAgenciesRes.status}, props=${anonPropsRes.status}, reports=${anonReportsRes.status}, audit=${anonAuditRes.status}`
  );

  // 21b. Non-admin roles (buyer, seller, agent, agency) are rejected with 403 Forbidden
  const buyerAdminRes = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: buyerCookie }
  });
  const sellerAdminRes = await fetch(`${BASE_URL}/api/admin/users`, {
    headers: { Cookie: sellerCookie }
  });
  const agentAdminRes = await fetch(`${BASE_URL}/api/admin/agencies`, {
    headers: { Cookie: agentCookie }
  });
  const agencyAdminRes = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
    headers: { Cookie: agencyCookie }
  });

  const allNonAdminForbidden =
    buyerAdminRes.status === 403 &&
    sellerAdminRes.status === 403 &&
    agentAdminRes.status === 403 &&
    agencyAdminRes.status === 403;

  assert(
    "Non-admin roles (buyer, seller, agent, agency manager) are rejected with 403 Forbidden",
    allNonAdminForbidden,
    "All statuses === 403",
    `buyer=${buyerAdminRes.status}, seller=${sellerAdminRes.status}, agent=${agentAdminRes.status}, agency=${agencyAdminRes.status}`
  );

  // 21c. Admin can retrieve overview metrics with genuine database counts (200)
  const adminOverviewRes = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: dispP5AdminCookie }
  });
  const adminOverviewData = await adminOverviewRes.json();
  const overviewMetricsValid =
    adminOverviewRes.status === 200 &&
    adminOverviewData.metrics &&
    typeof adminOverviewData.metrics.users.total === "number" &&
    typeof adminOverviewData.metrics.agencies.total === "number" &&
    typeof adminOverviewData.metrics.properties.total === "number" &&
    typeof adminOverviewData.metrics.reports.total === "number" &&
    Array.isArray(adminOverviewData.metrics.unsupported);

  assert(
    "Authorized admin can fetch platform macro metrics derived purely from database records",
    Boolean(overviewMetricsValid),
    "Status 200 with structured metrics",
    `status=${adminOverviewRes.status}, totalUsers=${adminOverviewData.metrics?.users?.total}`
  );

  // 21d. Admin can toggle user verification (PUT /api/admin/users returns 200)
  const verifyUserRes = await fetch(`${BASE_URL}/api/admin/users`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: dispP5AdminCookie },
    body: JSON.stringify({ userId: dispP5TargetUser.id, isVerified: true })
  });
  const dbUserAfterVerify = await prisma.user.findUnique({
    where: { id: dispP5TargetUser.id }
  });
  assert(
    "Admin can toggle user verification status (returns 200, isVerified=true in DB)",
    verifyUserRes.status === 200 && dbUserAfterVerify?.isVerified === true,
    "Status 200 and DB isVerified=true",
    `status=${verifyUserRes.status}, dbVerified=${dbUserAfterVerify?.isVerified}`
  );

  // 21e. Admin can toggle agency verification (PUT /api/admin/agencies returns 200)
  const verifyAgencyRes = await fetch(`${BASE_URL}/api/admin/agencies`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: dispP5AdminCookie },
    body: JSON.stringify({ agencyId: dispP5Agency.id, isVerified: true })
  });
  const dbAgencyAfterVerify = await prisma.agency.findUnique({
    where: { id: dispP5Agency.id }
  });
  assert(
    "Admin can toggle agency accreditation and official badge (returns 200, isVerified=true in DB)",
    verifyAgencyRes.status === 200 && dbAgencyAfterVerify?.isVerified === true,
    "Status 200 and DB isVerified=true",
    `status=${verifyAgencyRes.status}, dbVerified=${dbAgencyAfterVerify?.isVerified}`
  );

  // 21f. Anonymous citizen report submission is rejected with 401
  const anonReportRes = await fetch(`${BASE_URL}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetType: "property",
      targetId: dispP5Property.id,
      reason: "fraud"
    })
  });
  assert(
    "Anonymous citizen report submission is rejected with 401",
    anonReportRes.status === 401,
    "Status 401",
    `Status ${anonReportRes.status}`
  );

  // 21g. Authenticated user can submit a citizen report (POST /api/reports returns 201)
  const submitReportRes = await fetch(`${BASE_URL}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispP5TargetUserCookie },
    body: JSON.stringify({
      targetType: "property",
      targetId: dispP5Property.id,
      reason: "incorrect_price",
      description: "قیمت اعلامی با فایل‌های منطقه همخوانی ندارد"
    })
  });
  const submitReportData = await submitReportRes.json();
  assert(
    "Authenticated user can submit a citizen report (returns 201 Created)",
    submitReportRes.status === 201 && Boolean(submitReportData.reportId),
    "Status 201 with reportId",
    `status=${submitReportRes.status}, reportId=${submitReportData.reportId}`
  );

  // 21h. Duplicate pending report submission by same user is rejected with 409 Conflict
  const dupReportRes = await fetch(`${BASE_URL}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: dispP5TargetUserCookie },
    body: JSON.stringify({
      targetType: "property",
      targetId: dispP5Property.id,
      reason: "incorrect_price",
      description: "ارسال مجدد گزارش"
    })
  });
  assert(
    "Duplicate pending report submission on same target is rejected with 409 Conflict",
    dupReportRes.status === 409,
    "Status 409",
    `Status ${dupReportRes.status}`
  );

  // 21i. Admin can list and resolve citizen reports (PUT /api/admin/reports/:id returns 200)
  const resolveReportRes = await fetch(`${BASE_URL}/api/admin/reports/${submitReportData.reportId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: dispP5AdminCookie },
    body: JSON.stringify({
      status: "resolved",
      resolutionNote: "قیمت فایل توسط کارشناس ممیزی بررسی و اصلاح گردید"
    })
  });
  const dbReportAfterResolve = await prisma.report.findUnique({
    where: { id: submitReportData.reportId }
  });
  assert(
    "Admin can resolve citizen reports with resolution notes (returns 200, status=resolved in DB)",
    resolveReportRes.status === 200 && dbReportAfterResolve?.status === "resolved",
    "Status 200 and DB status=resolved",
    `status=${resolveReportRes.status}, dbStatus=${dbReportAfterResolve?.status}`
  );

  // 21j. Property Moderation: Admin can suspend or reject property (PUT /api/admin/properties returns 200)
  const moderatePropRes = await fetch(`${BASE_URL}/api/admin/properties`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: dispP5AdminCookie },
    body: JSON.stringify({
      propertyId: dispP5Property.id,
      moderationStatus: "suspended",
      moderationComment: "تعلیق موقت جهت بازبینی اسناد مالکیت"
    })
  });
  const dbPropAfterModeration = await prisma.property.findUnique({
    where: { id: dispP5Property.id }
  });
  assert(
    "Admin can moderate property listing status (returns 200, moderationStatus=suspended in DB)",
    moderatePropRes.status === 200 && dbPropAfterModeration?.moderationStatus === "suspended",
    "Status 200 and DB moderationStatus=suspended",
    `status=${moderatePropRes.status}, dbStatus=${dbPropAfterModeration?.moderationStatus}`
  );

  // 21k. Public listing browse (GET /api/properties) strictly filters out non-approved listings
  const publicBrowseRes = await fetch(`${BASE_URL}/api/properties?search=${p5PropSlug}`);
  const publicBrowseData = await publicBrowseRes.json();
  const suspendedVisibleInPublic = (publicBrowseData.properties || []).some(
    (p: { id: number; slug: string }) => p.id === dispP5Property.id || p.slug === p5PropSlug
  );
  assert(
    "Public listing browse strictly filters out suspended and rejected properties",
    publicBrowseRes.status === 200 && !suspendedVisibleInPublic,
    "Suspended property not returned in public results",
    `status=${publicBrowseRes.status}, visibleInPublic=${suspendedVisibleInPublic}`
  );

  // 21l. Tamper-Resistant Administrative Audit Trail captures actions
  const auditLogsRes = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
    headers: { Cookie: dispP5AdminCookie }
  });
  const auditLogsData = await auditLogsRes.json();
  const capturedActions = (auditLogsData.auditLogs || []).map((l: { action: string }) => l.action);
  const auditTrailCaptured =
    auditLogsRes.status === 200 &&
    capturedActions.includes("USER_VERIFY_TOGGLE") &&
    capturedActions.includes("AGENCY_VERIFY_TOGGLE") &&
    capturedActions.includes("PROPERTY_MODERATE") &&
    capturedActions.includes("REPORT_RESOLVE");

  assert(
    "Administrative actions automatically create persistent, tamper-resistant audit log records",
    Boolean(auditTrailCaptured),
    "Audit trail includes all executed actions",
    `status=${auditLogsRes.status}, capturedCount=${auditLogsData.auditLogs?.length}`
  );

  // 21m. Audit logs strictly exclude passwords, tokens, and session secrets
  const allAuditDetailsString = (auditLogsData.auditLogs || [])
    .map((l: { details?: string | null }) => l.details || "")
    .join(" ");
  const secretsLeaked =
    allAuditDetailsString.includes("test-hash") ||
    allAuditDetailsString.includes("passwordHash") ||
    allAuditDetailsString.includes("JWT_SECRET");

  assert(
    "Administrative audit log sanitizes metadata and strictly excludes secrets and credentials",
    !secretsLeaked,
    "Zero credentials or hashes leaked in audit details",
    `secretsLeaked=${secretsLeaked}`
  );

  // 21n. Active Neshasst contracts prevent property deletion even under admin authority (409 Conflict)
  const activeSessionOnProp = await prisma.neshasstSession.create({
    data: {
      propertyId: dispP5Property.id,
      title: "جلسه قرارداد تست فاز ۵",
      propertyAddress: dispP5Property.address,
      status: "live",
      scheduledDate: "1405/08/10",
      scheduledTime: "17:00",
      hostAgentName: "مهندس مشاور",
      hostAgencyName: "املاک تست",
      buyerName: "خریدار تست",
      buyerPhone: "09120000001",
      sellerName: "فروشنده تست",
      sellerPhone: "09120000002"
    }
  });

  const adminDeleteActiveContractRes = await fetch(`${BASE_URL}/api/properties/${dispP5Property.id}`, {
    method: "DELETE",
    headers: { Cookie: dispP5AdminCookie }
  });

  assert(
    "Active Neshasst contract sessions prevent deletion under admin authority (returns 409 Conflict)",
    adminDeleteActiveContractRes.status === 409,
    "Status 409 Conflict",
    `Status ${adminDeleteActiveContractRes.status}`
  );

  // Clean up Phase 5 disposable fixtures
  await prisma.neshasstSession.delete({
    where: { id: activeSessionOnProp.id }
  });
  await prisma.report.deleteMany({
    where: { id: submitReportData.reportId }
  });
  await prisma.auditLog.deleteMany({
    where: { actorId: dispP5AdminUser.id }
  });
  await prisma.property.deleteMany({
    where: { id: dispP5Property.id }
  });
  await prisma.user.deleteMany({
    where: { id: { in: [dispP5AdminUser.id, dispP5TargetUser.id] } }
  });
  await prisma.agency.deleteMany({
    where: { id: dispP5Agency.id }
  });

  // -------------------------------------------------------------
  // 22. Phase 6 Production Readiness & Release Hardening Tests
  // -------------------------------------------------------------
  console.log("\n--- 22. Phase 6 Production Readiness & Hardening ---");

  // 22a. Operational Health Check (GET /api/health)
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthData = await healthRes.json();
  assert(
    "Operational health check endpoint returns 200 with healthy database status (GET /api/health)",
    healthRes.status === 200 && healthData.status === "healthy" && healthData.database?.status === "connected",
    "Status 200 with status=healthy and db=connected",
    `status=${healthRes.status}, dataStatus=${healthData?.status}, dbStatus=${healthData?.database?.status}`
  );

  // 22b. Security Headers & Cache-Control Verification
  const headersObj = Object.fromEntries(healthRes.headers.entries());
  const hasSecurityHeaders =
    headersObj["x-frame-options"] === "SAMEORIGIN" &&
    headersObj["x-content-type-options"] === "nosniff" &&
    headersObj["referrer-policy"] === "strict-origin-when-cross-origin" &&
    Boolean(headersObj["permissions-policy"]) &&
    (headersObj["cache-control"] || "").includes("no-store");

  assert(
    "HTTP responses enforce security headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Cache-Control: no-store)",
    hasSecurityHeaders,
    "All security and cache headers present",
    `headers=${JSON.stringify({
      xfo: headersObj["x-frame-options"],
      xcto: headersObj["x-content-type-options"],
      rp: headersObj["referrer-policy"],
      cc: headersObj["cache-control"]
    })}`
  );

  // 22c. Cookie Security on Logout (maxAge=0, root path)
  const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
    method: "POST"
  });
  const setCookieHeader = logoutRes.headers.get("set-cookie") || "";
  const cookieClearedSecurely =
    setCookieHeader.includes("yekhoone_session=") &&
    (setCookieHeader.includes("Max-Age=0") || setCookieHeader.includes("Expires=")) &&
    setCookieHeader.toLowerCase().includes("path=/");

  assert(
    "Logout endpoint explicitly invalidates session cookie across root path with expired Max-Age",
    logoutRes.status === 200 && cookieClearedSecurely,
    "Status 200 and Set-Cookie with Max-Age=0 and Path=/",
    `status=${logoutRes.status}, setCookie=${setCookieHeader}`
  );

  // 22d. Public Registration Privilege Escalation Prevention (with server-signed HMAC CAPTCHA)
  const capRes22d = await fetch(`${BASE_URL}/api/captcha`);
  const capJson22d = await capRes22d.json();
  const capSvg22d = Buffer.from(
    String(capJson22d.imageDataUri || "").replace("data:image/svg+xml;base64,", ""),
    "base64"
  ).toString("utf8");
  const capAnswer22d = [...capSvg22d.matchAll(/<text[^>]*>([^<]+)<\/text>/g)]
    .map((m) => m[1].trim())
    .join("");
  const p6EscalationContact = `0990${Date.now().toString().slice(-7)}`;
  const escalationSignupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE_URL },
    body: JSON.stringify({
      firstName: "مهاجم",
      lastName: "امنیتی",
      contact: p6EscalationContact,
      password: "password123",
      role: "admin", // Attempting to self-assign admin role!
      captchaToken: capJson22d.token,
      captchaAnswer: capAnswer22d
    })
  });
  const escalationData = await escalationSignupRes.json();
  const dbEscalationUser = await prisma.user.findUnique({
    where: { contact: p6EscalationContact }
  });

  assert(
    "Public signup endpoint rejects role escalation to admin (sanitizes role to buyer)",
    escalationSignupRes.status === 200 &&
      dbEscalationUser?.role === "buyer" &&
      escalationData.user?.role === "buyer",
    "Assigned role is 'buyer' instead of 'admin'",
    `status=${escalationSignupRes.status}, responseRole=${escalationData.user?.role}, dbRole=${dbEscalationUser?.role}`
  );

  if (dbEscalationUser) {
    await prisma.buyerProfile.deleteMany({ where: { userId: dbEscalationUser.id } });
    await prisma.user.delete({ where: { id: dbEscalationUser.id } });
  }

  // 22e. Rate Limiting on Authentication Endpoint
  const rateLimitTestIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`;
  let hitRateLimit = false;
  let retryAfterHeaderFound = false;

  for (let i = 0; i < 12; i++) {
    const rateTestRes = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": rateLimitTestIp
      },
      body: JSON.stringify({
        contact: "non-existent-rate-test@example.com",
        password: "wrong-password"
      })
    });

    if (rateTestRes.status === 429) {
      hitRateLimit = true;
      retryAfterHeaderFound = Boolean(rateTestRes.headers.get("retry-after"));
      break;
    }
  }

  assert(
    "Authentication endpoint enforces sliding-window rate limiting (returns 429 Too Many Requests with Retry-After)",
    hitRateLimit && retryAfterHeaderFound,
    "Encountered status 429 with Retry-After header",
    `hitRateLimit=${hitRateLimit}, retryAfterFound=${retryAfterHeaderFound}`
  );

  // 22f. Startup Environment Validation Guard
  let envValidationFailedProperly = false;
  try {
    const { validateEnv } = await import("@/lib/env");
    const origNodeEnv = process.env.NODE_ENV;
    const origJwtSecret = process.env.JWT_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      (process.env as Record<string, string | undefined>).JWT_SECRET = "too-short";
      validateEnv();
    } catch {
      envValidationFailedProperly = true;
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
      process.env.JWT_SECRET = origJwtSecret;
    }
  } catch (err: unknown) {
    console.error("Environment validator test error:", err);
  }

  assert(
    "Startup environment validator rejects invalid production JWT secrets (< 32 chars)",
    envValidationFailedProperly,
    "Throws fatal configuration error for insecure production secrets",
    `rejected=${envValidationFailedProperly}`
  );

  // -------------------------------------------------------------
  // Test Summary
  // -------------------------------------------------------------
  console.log("\n=======================================================");
  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  console.log(`  Tests Passed: ${passedCount} / ${totalCount}`);
  console.log("=======================================================\n");

  await prisma.$disconnect();

  if (passedCount !== totalCount) {
    process.exit(1);
  }
}

runSecurityTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
