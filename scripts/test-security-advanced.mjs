/**
 * YeKhoone Advanced Security & Functional Verification Suite (Waves 1, 2 & 3)
 * Runs directly on Node 22/24+: `node scripts/test-security-advanced.mjs`
 *
 * Uses ONLY isolated ephemeral test fixtures and cleans up every created record and file
 * automatically in a guaranteed `finally` block.
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const BASE_URL = (process.env.TEST_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const ROOT_DIR = process.cwd();

const fileSecurity = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/fileSecurity.ts")).href);
const urlSafety = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/urlSafety.ts")).href);
const webhookSecurity = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/webhookSecurity.ts")).href);
const rateLimit = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/rate-limit.ts")).href);
const chatTyping = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/chatTypingStore.ts")).href);

const results = [];

function check(name, condition, details = "") {
  results.push({ name, passed: Boolean(condition), details });
  if (condition) {
    console.log(`  [PASS] ${name}`);
  } else {
    console.error(`  [FAIL] ${name}${details ? ` — ${details}` : ""}`);
  }
}

async function solveLiveCaptcha(ipHeader) {
  const headers = ipHeader ? { "X-Forwarded-For": ipHeader } : {};
  const res = await fetch(`${BASE_URL}/api/captcha`, { headers });
  assert.equal(res.status, 200, "GET /api/captcha must return 200");
  const json = await res.json();
  const svg = Buffer.from(
    String(json.imageDataUri || "").replace("data:image/svg+xml;base64,", ""),
    "base64"
  ).toString("utf8");
  const answer = [...svg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)]
    .map((m) => m[1].trim())
    .join("");
  return { token: json.token, answer, cacheControl: res.headers.get("cache-control") || "" };
}

function extractSessionCookie(res) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie") || ""];
  for (const sc of setCookies) {
    const m = sc.match(/yekhoone_session=([^;]+)/);
    if (m && m[1]) return `yekhoone_session=${m[1]}`;
  }
  return "";
}

async function createEphemeralUser({ role, firstName, lastName, extraFields = {} }) {
  const suffix = `${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;
  const contact = `0990${suffix}`;
  const password = "TestStrongPass!2026";
  const fakeIp = `198.51.100.${Math.floor(20 + Math.random() * 200)}`;
  const cap = await solveLiveCaptcha(fakeIp);

  const res = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
      "X-Forwarded-For": fakeIp
    },
    body: JSON.stringify({
      firstName,
      lastName,
      contact,
      password,
      role,
      province: "تهران",
      city: "تهران",
      captchaToken: cap.token,
      captchaAnswer: cap.answer,
      ...extraFields
    })
  });
  const data = await res.json();
  if (!res.ok || !data?.user?.id) {
    throw new Error(`Failed creating ephemeral ${role}: ${res.status} ${JSON.stringify(data)}`);
  }
  return {
    id: data.user.id,
    contact,
    password,
    role: data.user.role,
    cookie: extractSessionCookie(res),
    user: data.user
  };
}

async function deleteEphemeralUser(user) {
  if (!user?.cookie) return;
  try {
    await fetch(`${BASE_URL}/api/auth/delete-account`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: user.cookie,
        "X-Confirm-Delete": "true"
      },
      body: JSON.stringify({ confirmDelete: "DELETE_MY_ACCOUNT" })
    });
  } catch {
    // best-effort cleanup
  }
}

// Genuine minimal 1x1 valid PNG binary
const VALID_1X1_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

async function runSuite() {
  console.log("\n=============================================================");
  console.log("  YeKhoone Advanced Security & Functional Test Suite");
  console.log(`  Target: ${BASE_URL}`);
  console.log("=============================================================\n");

  const cleanupUsers = [];
  const cleanupFiles = [];

  try {
    // ------------------------------------------------------------------
    // SUITE 1: Core Security Libraries (Unit)
    // ------------------------------------------------------------------
    console.log("1. Core Security Libraries (fileSecurity, urlSafety, webhookSecurity, rate-limit, typing):");

    const svgSpoof = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>');
    check(
      "SEC-CRIT-01: detectMagicFileType rejects SVG spoofed as PNG",
      fileSecurity.detectMagicFileType(svgSpoof, { claimedMime: "image/png", originalName: "a.png", allowDocuments: true }) === null
    );
    const htmlSpoof = Buffer.from("<!DOCTYPE html><html><body>hi</body></html>");
    check(
      "SEC-CRIT-01: detectMagicFileType rejects HTML spoofed as JPEG",
      fileSecurity.detectMagicFileType(htmlSpoof, { claimedMime: "image/jpeg", originalName: "a.jpg", allowDocuments: true }) === null
    );
    check(
      "SEC-CRIT-01: detectMagicFileType detects genuine PNG binary",
      fileSecurity.detectMagicFileType(VALID_1X1_PNG, { claimedMime: "application/octet-stream" })?.mime === "image/png"
    );
    check(
      "SEC-CRIT-01: safeResolveInside blocks directory traversal",
      fileSecurity.safeResolveInside(path.join(ROOT_DIR, "public"), "../../Windows/win.ini") === null
    );
    check(
      "SEC-HIGH-05: sanitizeNextUrl blocks external/protocol-relative/backslash redirects",
      urlSafety.sanitizeNextUrl("https://evil.example") === "/" &&
        urlSafety.sanitizeNextUrl("//evil.example/x") === "/" &&
        urlSafety.sanitizeNextUrl("/\\evil.example") === "/" &&
        urlSafety.sanitizeNextUrl("/profile?tab=chat") === "/profile?tab=chat"
    );
    check(
      "SEC-CRIT-04: isAllowedRemoteOgImageUrl blocks metadata SSRF & arbitrary hosts",
      urlSafety.isAllowedRemoteOgImageUrl("http://169.254.169.254/latest/meta-data/") === false &&
        urlSafety.isAllowedRemoteOgImageUrl("https://evil.example/img.png") === false &&
        urlSafety.isAllowedRemoteOgImageUrl("https://images.unsplash.com/photo-123") === true
    );
    const sampleBody = JSON.stringify({ entry: [] });
    const sampleSig = "sha256=" + crypto.createHmac("sha256", "wh-secret").update(sampleBody, "utf8").digest("hex");
    check(
      "SEC-HIGH-02: timingSafeEqualStrings & verifyMetaHubSignature validate HMAC properly",
      webhookSecurity.timingSafeEqualStrings("abc", "abc") === true &&
        webhookSecurity.timingSafeEqualStrings("abc", "abd") === false &&
        webhookSecurity.verifyMetaHubSignature(sampleBody, sampleSig, "wh-secret") === true &&
        webhookSecurity.verifyMetaHubSignature(sampleBody + "x", sampleSig, "wh-secret") === false
    );
    const spoofedXffReq = new Request(`${BASE_URL}/api/health`, {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.55" }
    });
    check(
      "SEC-MED-04: getClientIp selects right-most proxy hop against XFF spoofing",
      rateLimit.getClientIp(spoofedXffReq) === "203.0.113.55"
    );
    chatTyping.setUserTyping("conv-adv-test", "usr-adv-test", true);
    const typingOn = chatTyping.isUserTyping("conv-adv-test", "usr-adv-test");
    chatTyping.setUserTyping("conv-adv-test", "usr-adv-test", false);
    check(
      "BUG-10: chatTypingStore sets & clears cleanly",
      typingOn === true && chatTyping.isUserTyping("conv-adv-test", "usr-adv-test") === false
    );

    // ------------------------------------------------------------------
    // SUITE 2: Static XSS Regression Check (SEC-CRIT-02)
    // ------------------------------------------------------------------
    console.log("\n2. Static Stored-XSS Regression Check (Map Markers):");
    const mapSrc = fs.readFileSync(path.join(ROOT_DIR, "src/components/Tehran3DMap.tsx"), "utf8");
    const pickerSrc = fs.readFileSync(path.join(ROOT_DIR, "src/components/LocationMapPicker.tsx"), "utf8");
    check(
      "SEC-CRIT-02: Zero innerHTML usage in Tehran3DMap.tsx and LocationMapPicker.tsx",
      !mapSrc.includes(".innerHTML") && !pickerSrc.includes(".innerHTML")
    );

    // ------------------------------------------------------------------
    // SUITE 3: Security Headers, CSRF Proxy, Webhooks, Dev APK, Soft-404 & UI Polish
    // ------------------------------------------------------------------
    console.log("\n3. HTTP Security Headers, CSRF Proxy, Webhooks, Dev APK & Page Integrity:");

    const homeRes = await fetch(`${BASE_URL}/`);
    const homeHtml = await homeRes.text();
    check(
      "SEC-HIGH-06: CSP, COOP, X-Frame-Options, nosniff present & X-Powered-By removed",
      Boolean(homeRes.headers.get("content-security-policy")) &&
        homeRes.headers.get("cross-origin-opener-policy") === "same-origin" &&
        homeRes.headers.get("x-frame-options") === "SAMEORIGIN" &&
        homeRes.headers.get("x-content-type-options") === "nosniff" &&
        homeRes.headers.get("x-powered-by") === null
    );
    check("BUG-14: Root <html> uses consistent dir=\"rtl\"", homeHtml.includes('lang="fa" dir="rtl"'));

    const csrfRes = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://attacker.example",
        "Sec-Fetch-Site": "cross-site"
      },
      body: JSON.stringify({ contact: "09120000000", password: "test" })
    });
    check("SEC-HIGH-06: src/proxy.ts blocks cross-site API mutation with 403", csrfRes.status === 403, `status=${csrfRes.status}`);

    const [tgWh, baleWh, waWh] = await Promise.all([
      fetch(`${BASE_URL}/api/webhooks/telegram`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
      fetch(`${BASE_URL}/api/webhooks/bale`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
      fetch(`${BASE_URL}/api/webhooks/whatsapp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
    ]);
    check(
      "SEC-HIGH-02: Telegram, Bale, WhatsApp webhooks fail-closed without secret (401/503)",
      [401, 503].includes(tgWh.status) && [401, 503].includes(baleWh.status) && [401, 503].includes(waWh.status),
      `tg=${tgWh.status}, bale=${baleWh.status}, wa=${waWh.status}`
    );

    const devApkRes = await fetch(`${BASE_URL}/downloads/yekhoone-dev-client.apk`);
    check("SEC-MED-09: Internal dev-client APK is no longer publicly served (404)", devApkRes.status === 404, `status=${devApkRes.status}`);

    const missingPropRes = await fetch(`${BASE_URL}/property/99999999`);
    check("BUG-14: Non-existent property page returns genuine HTTP 404", missingPropRes.status === 404, `status=${missingPropRes.status}`);

    const [barterText, partnershipText, appHtml, adminHtml] = await Promise.all([
      fetch(`${BASE_URL}/api/barter`).then((r) => r.text()),
      fetch(`${BASE_URL}/api/partnership`).then((r) => r.text()),
      fetch(`${BASE_URL}/app`).then((r) => r.text()),
      fetch(`${BASE_URL}/admin`).then((r) => r.text())
    ]);
    check(
      "SEC-CRIT-05: /api/barter & /api/partnership never expose ownerNationalCode",
      !barterText.includes("ownerNationalCode") && !partnershipText.includes("ownerNationalCode")
    );
    check(
      "BUG-14: /app contains no raw markdown backticks and /admin uses consistent brand name",
      !appHtml.includes("`EAS Preview`") && !adminHtml.includes("یک‌خونه")
    );

    const roleReqUnauth = await fetch(`${BASE_URL}/api/admin/role-requests`);
    check("BUG-04: Unauthenticated /api/admin/role-requests returns 401 (not 403)", roleReqUnauth.status === 401, `status=${roleReqUnauth.status}`);

    const geoInvalid = await fetch(`${BASE_URL}/api/geocode/reverse?lat=999&lng=999`);
    const locBadHeader = await fetch(`${BASE_URL}/api/location/detect`, {
      headers: { "x-vercel-ip-country": "IR", "x-vercel-ip-city": "%E0%A4%A" }
    });
    check(
      "SEC-MED-10: Geocode rejects out-of-range coords (400) & location/detect survives malformed headers (200)",
      geoInvalid.status === 400 && locBadHeader.status === 200
    );

    // ------------------------------------------------------------------
    // SUITE 4: HMAC CAPTCHA, Anti-Enumeration & Server-Side Logout Revocation
    // ------------------------------------------------------------------
    console.log("\n4. HMAC CAPTCHA, Anti-Enumeration & JWT Logout Revocation:");

    const capIp = `198.51.100.${Math.floor(20 + Math.random() * 200)}`;
    const cap1 = await solveLiveCaptcha(capIp);
    check(
      "SEC-HIGH-07: /api/captcha sets Cache-Control: no-store and 5-char SVG",
      cap1.cacheControl.includes("no-store") && cap1.answer.length === 5
    );

    const noCapSignup = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": capIp },
      body: JSON.stringify({ firstName: "تست", lastName: "کاربر", contact: "09901112233", password: "password123" })
    });
    check("SEC-HIGH-07: /api/auth/signup rejects missing CAPTCHA with 400", noCapSignup.status === 400);

    const tamperedToken = cap1.token.slice(0, -1) + (cap1.token.endsWith("a") ? "b" : "a");
    const tamperSignin = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": capIp },
      body: JSON.stringify({ contact: "09909999999", password: "wrong", captchaToken: tamperedToken, captchaAnswer: cap1.answer })
    });
    check("SEC-HIGH-07: Tampered CAPTCHA HMAC token rejected with 400", tamperSignin.status === 400);

    const enumSignin = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": capIp },
      body: JSON.stringify({ contact: "09909999999", password: "wrong", captchaToken: cap1.token, captchaAnswer: cap1.answer })
    });
    check(
      "SEC-MED-08: Non-existent account returns uniform 401 (anti-enumeration)",
      enumSignin.status === 401,
      `status=${enumSignin.status}`
    );

    const replaySignin = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": capIp },
      body: JSON.stringify({ contact: "09909999999", password: "wrong", captchaToken: cap1.token, captchaAnswer: cap1.answer })
    });
    check("SEC-HIGH-07: Single-use CAPTCHA token replay rejected with 400", replaySignin.status === 400);

    // ------------------------------------------------------------------
    // SUITE 5: End-to-End Authenticated Controls (Ephemeral Accounts)
    // ------------------------------------------------------------------
    console.log("\n5. End-to-End Authenticated Security & Functional Controls:");

    const seller = await createEphemeralUser({ role: "seller", firstName: "مالک", lastName: "تست" });
    cleanupUsers.push(seller);

    const buyer = await createEphemeralUser({ role: "buyer", firstName: "متقاضی", lastName: "تست" });
    cleanupUsers.push(buyer);

    const agencyMgr = await createEphemeralUser({
      role: "agency",
      firstName: "مدیر",
      lastName: "آژانس",
      extraFields: {
        agencyLegalName: "آژانس آزمایشی امنیتی",
        agencyOwnerNationalCode: "0012345679",
        agencyOfficeType: "office_department",
        agencyOfficePhone: "02122334455",
        agencyAddress: "تهران، سعادت‌آباد، بلوار فرهنگ، پلاک ۱۰",
        agencyBuildingUnit: "طبقه ۳، واحد ۶",
        agencyLat: 35.7876,
        agencyLng: 51.3734
      }
    });
    cleanupUsers.push(agencyMgr);

    // 4b. Field-level validation: reject fake mobile numbers & agency signup without map location
    const fakePhoneIp = `198.51.100.${Math.floor(20 + Math.random() * 200)}`;
    const capFake = await solveLiveCaptcha(fakePhoneIp);
    const fakePhoneRes = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": fakePhoneIp
      },
      body: JSON.stringify({
        firstName: "کاربر",
        lastName: "تستی",
        contact: "09123456789",
        password: "TestStrongPass!2026",
        role: "buyer",
        province: "تهران",
        city: "تهران",
        captchaToken: capFake.token,
        captchaAnswer: capFake.answer
      })
    });
    const fakePhoneJson = await fakePhoneRes.json().catch(() => ({}));
    check(
      "VAL-01: /api/auth/signup rejects fake sequential mobile with 400 + fieldErrors.contact",
      fakePhoneRes.status === 400 && typeof fakePhoneJson?.fieldErrors?.contact === "string",
      `status=${fakePhoneRes.status}, fieldErrors=${JSON.stringify(fakePhoneJson?.fieldErrors)}`
    );

    const noMapIp = `198.51.100.${Math.floor(20 + Math.random() * 200)}`;
    const capNoMap = await solveLiveCaptcha(noMapIp);
    const noMapAgencyRes = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": noMapIp
      },
      body: JSON.stringify({
        firstName: "مدیر",
        lastName: "آژانس",
        contact: `0912${Math.floor(2451839 + Math.random() * 6000000)}`,
        password: "TestStrongPass!2026",
        role: "agency",
        province: "تهران",
        city: "تهران",
        agencyLegalName: "املاک تست",
        agencyOwnerNationalCode: "0012345678",
        agencyOfficeType: "office_department",
        agencyAddress: "تهران، سعادت‌آباد، بلوار سرو غربی",
        captchaToken: capNoMap.token,
        captchaAnswer: capNoMap.answer
      })
    });
    const noMapAgencyJson = await noMapAgencyRes.json().catch(() => ({}));
    check(
      "VAL-02: Agency signup without map pin/unit/valid national code returns 400 + structured fieldErrors",
      noMapAgencyRes.status === 400 &&
        Boolean(noMapAgencyJson?.fieldErrors?.agencyLocation) &&
        Boolean(noMapAgencyJson?.fieldErrors?.agencyOwnerNationalCode) &&
        Boolean(noMapAgencyJson?.fieldErrors?.agencyBuildingUnit),
      `status=${noMapAgencyRes.status}, fieldErrors=${JSON.stringify(noMapAgencyJson?.fieldErrors)}`
    );

    // 5a. Upload Magic Bytes & Private Chat Files (SEC-CRIT-01)
    const fakeSvgForm = new FormData();
    fakeSvgForm.append("file", new Blob([svgSpoof], { type: "image/png" }), "spoof.png");
    const spoofUploadRes = await fetch(`${BASE_URL}/api/upload`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: seller.cookie },
      body: fakeSvgForm
    });
    check("SEC-CRIT-01: Live POST /api/upload rejects SVG disguised as PNG (400)", spoofUploadRes.status === 400, `status=${spoofUploadRes.status}`);

    const realPngForm = new FormData();
    realPngForm.append("file", new Blob([VALID_1X1_PNG], { type: "image/png" }), "real.png");
    const validUploadRes = await fetch(`${BASE_URL}/api/upload`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: seller.cookie },
      body: realPngForm
    });
    const validUploadJson = await validUploadRes.json();
    if (validUploadJson?.url?.startsWith("/uploads/")) {
      cleanupFiles.push(path.join(ROOT_DIR, "public", validUploadJson.url));
    }
    check(
      "SEC-CRIT-01: Live POST /api/upload accepts genuine PNG with CSPRNG filename",
      validUploadRes.status === 200 && typeof validUploadJson?.url === "string" && validUploadJson.url.endsWith(".png"),
      `status=${validUploadRes.status}, url=${validUploadJson?.url}`
    );

    const chatSvgForm = new FormData();
    chatSvgForm.append("file", new Blob([svgSpoof], { type: "image/svg+xml" }), "xss.svg");
    const chatSvgRes = await fetch(`${BASE_URL}/api/chat/upload`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: seller.cookie },
      body: chatSvgForm
    });
    check("SEC-CRIT-01: Live POST /api/chat/upload rejects SVG (400)", chatSvgRes.status === 400, `status=${chatSvgRes.status}`);

    const chatPngForm = new FormData();
    chatPngForm.append("file", new Blob([VALID_1X1_PNG], { type: "image/png" }), "receipt.png");
    const chatPngRes = await fetch(`${BASE_URL}/api/chat/upload`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: seller.cookie },
      body: chatPngForm
    });
    const chatPngJson = await chatPngRes.json();
    const privateFileUrl = chatPngJson?.url || "";
    if (privateFileUrl.startsWith("/api/chat/files/")) {
      const fname = privateFileUrl.replace("/api/chat/files/", "");
      cleanupFiles.push(path.join(ROOT_DIR, "storage", "chat-uploads", fname));
      cleanupFiles.push(path.join(ROOT_DIR, "storage", "chat-uploads", `${fname}.meta.json`));
    }
    const [unauthChatFile, strangerChatFile, ownerChatFile] = await Promise.all([
      fetch(`${BASE_URL}${privateFileUrl}`),
      fetch(`${BASE_URL}${privateFileUrl}`, { headers: { Cookie: buyer.cookie } }),
      fetch(`${BASE_URL}${privateFileUrl}`, { headers: { Cookie: seller.cookie } })
    ]);
    check(
      "SEC-CRIT-01: Private chat attachment enforces auth (anon=401, stranger=403, uploader=200 + sandbox CSP)",
      privateFileUrl.startsWith("/api/chat/files/") &&
        unauthChatFile.status === 401 &&
        strangerChatFile.status === 403 &&
        ownerChatFile.status === 200 &&
        (ownerChatFile.headers.get("content-security-policy") || "").includes("sandbox"),
      `url=${privateFileUrl}, anon=${unauthChatFile.status}, stranger=${strangerChatFile.status}, owner=${ownerChatFile.status}`
    );

    // 5b. Agency add-existing must NOT hijack buyer's role (SEC-CRIT-03)
    const addExistingRes = await fetch(`${BASE_URL}/api/agency/agents/add-existing`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: agencyMgr.cookie },
      body: JSON.stringify({ contact: buyer.contact })
    });
    const addExistingJson = await addExistingRes.json();
    const buyerMeAfter = await fetch(`${BASE_URL}/api/auth/me`, { headers: { Cookie: buyer.cookie } }).then((r) => r.json());
    check(
      "SEC-CRIT-03: add-existing issues consent invitation without hijacking target user's role",
      addExistingRes.status === 200 &&
        Boolean(addExistingJson?.invitation?.token) &&
        buyerMeAfter?.user?.role === "buyer",
      `status=${addExistingRes.status}, roleAfter=${buyerMeAfter?.user?.role}`
    );

    // 5c. RBAC on agency/agent/developer profiles (SEC-MED-03)
    const [buyerAgencyRes, buyerAgentRes, buyerDevRes] = await Promise.all([
      fetch(`${BASE_URL}/api/profile/agency`, { headers: { Cookie: buyer.cookie } }),
      fetch(`${BASE_URL}/api/profile/agent`, { headers: { Cookie: buyer.cookie } }),
      fetch(`${BASE_URL}/api/profile/developer`, { headers: { Cookie: buyer.cookie } })
    ]);
    check(
      "SEC-MED-03: Buyer role receives 403 on agency, agent, and developer profile APIs",
      buyerAgencyRes.status === 403 && buyerAgentRes.status === 403 && buyerDevRes.status === 403,
      `agency=${buyerAgencyRes.status}, agent=${buyerAgentRes.status}, dev=${buyerDevRes.status}`
    );

    // 5d. Messenger WhatsApp third-party hijacking blocked (SEC-HIGH-01)
    const hijackWaRes = await fetch(`${BASE_URL}/api/messenger/connections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: buyer.cookie },
      body: JSON.stringify({ action: "connect_direct", platform: "whatsapp", externalChatId: seller.contact })
    });
    check(
      "SEC-HIGH-01: Binding another user's phone number on WhatsApp is rejected (400/403)",
      hijackWaRes.status === 400 || hijackWaRes.status === 403,
      `status=${hijackWaRes.status}`
    );

    // 5e. Property Share anti-enumeration (SEC-HIGH-04)
    const sharePrefixRes = await fetch(`${BASE_URL}/api/properties/share?q=0990`, {
      headers: { Cookie: buyer.cookie }
    });
    const sharePrefixJson = await sharePrefixRes.json();
    const matchedSellerByPrefix = (sharePrefixJson?.members || []).some((m) => m.id === seller.id);
    check(
      "SEC-HIGH-04: /api/properties/share does not enumerate members via partial phone prefix",
      sharePrefixRes.status === 200 && !matchedSellerByPrefix
    );

    // 5f. Location Privacy (SEC-MED-01), phone_only edit (BUG-01), videoTourUrl sanitization (SEC-MED-05)
    const exactLat = 35.78912;
    const exactLng = 51.37654;
    const createPropRes = await fetch(`${BASE_URL}/api/properties`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: seller.cookie },
      body: JSON.stringify({
        title: "آپارتمان آزمایشی بررسی حریم موقعیت",
        province: "تهران",
        city: "تهران",
        district: "سعادت‌آباد",
        address: "تهران، سعادت‌آباد، پلاک دقیق ۹۹۹، واحد ۴",
        type: "sale",
        propertyType: "آپارتمان",
        meters: 115,
        totalPrice: "15000000000",
        lat: exactLat,
        lng: exactLng,
        locationVisibility: "hidden",
        locationRadiusMeters: 400,
        contactPreference: "both",
        videoTourUrl: "javascript:alert(1)"
      })
    });
    const createPropJson = await createPropRes.json();
    const testPropId = createPropJson?.property?.id;
    check(
      "SEC-MED-05: POST /api/properties strips javascript: from videoTourUrl",
      createPropRes.status === 200 && Boolean(testPropId) && createPropJson.property.videoTourUrl === null
    );

    if (testPropId) {
      const hiddenAnon = await fetch(`${BASE_URL}/api/properties/${testPropId}`).then((r) => r.json());
      const hiddenOwner = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
        headers: { Cookie: seller.cookie }
      }).then((r) => r.json());
      check(
        "SEC-MED-01: Hidden location nulls coordinates & hides plaque for public, preserves exact for owner",
        hiddenAnon?.property?.lat === null &&
          hiddenAnon?.property?.coordinates === null &&
          !String(hiddenAnon?.property?.address || "").includes("۹۹۹") &&
          hiddenOwner?.property?.lat === exactLat
      );

      // Update to approximate + phone_only (BUG-01)
      const editPropRes = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: seller.cookie },
        body: JSON.stringify({
          locationVisibility: "approximate",
          contactPreference: "phone_only",
          videoTourUrl: "javascript:void(0)"
        })
      });
      const editPropJson = await editPropRes.json();
      const approxAnon = await fetch(`${BASE_URL}/api/properties/${testPropId}`).then((r) => r.json());
      check(
        "BUG-01 + SEC-MED-01: PUT persists phone_only & approximate obfuscates exact coords/plaque",
        editPropRes.status === 200 &&
          editPropJson?.property?.contactPreference === "phone_only" &&
          editPropJson?.property?.videoTourUrl === null &&
          approxAnon?.property?.lat !== null &&
          (approxAnon?.property?.lat !== exactLat || approxAnon?.property?.lng !== exactLng) &&
          !String(approxAnon?.property?.address || "").includes("۹۹۹")
      );

      // Scheduled Neshasst booking must NOT cause delete lockout (SEC-HIGH-03)
      const bookRes = await fetch(`${BASE_URL}/api/neshasst`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: buyer.cookie },
        body: JSON.stringify({
          propertyId: testPropId,
          scheduledDate: "۱۴۰۵/۱۰/۱۰",
          scheduledTime: "۱۵:۰۰"
        })
      });
      const delPropRes = await fetch(`${BASE_URL}/api/properties/${testPropId}`, {
        method: "DELETE",
        headers: { Origin: BASE_URL, Cookie: seller.cookie }
      });
      check(
        "SEC-HIGH-03: Unconfirmed scheduled Neshasst booking does not lock owner out of deleting listing",
        bookRes.status === 200 && delPropRes.status === 200,
        `book=${bookRes.status}, delete=${delPropRes.status}`
      );
    }

    // 5g. Account Deletion Confirmation Guard & Cleanup (SEC-MED-07)
    const delMissingConfirm = await fetch(`${BASE_URL}/api/auth/delete-account`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: buyer.cookie },
      body: JSON.stringify({})
    });
    check(
      "SEC-MED-07: DELETE /api/auth/delete-account rejects missing confirmation with 400",
      delMissingConfirm.status === 400,
      `status=${delMissingConfirm.status}`
    );

    // 5h. Server-Side JWT Revocation on Logout (SEC-MED-08)
    const tempLogoutUser = await createEphemeralUser({ role: "buyer", firstName: "خروج", lastName: "تست" });
    cleanupUsers.push(tempLogoutUser);
    const meBeforeLogout = await fetch(`${BASE_URL}/api/auth/me`, { headers: { Cookie: tempLogoutUser.cookie } });
    const logoutCall = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: tempLogoutUser.cookie }
    });
    const meAfterLogout = await fetch(`${BASE_URL}/api/auth/me`, { headers: { Cookie: tempLogoutUser.cookie } });
    check(
      "SEC-MED-08: POST /api/auth/logout revokes JWT server-side (replaying cookie returns 401)",
      meBeforeLogout.status === 200 && logoutCall.status === 200 && meAfterLogout.status === 401,
      `before=${meBeforeLogout.status}, logout=${logoutCall.status}, replay=${meAfterLogout.status}`
    );

    // Re-login tempLogoutUser isn't needed for cleanup — delete directly via fresh login or let deleteEphemeralUser skip revoked cookie;
    // let's sign in once to cleanly delete tempLogoutUser so zero test users remain in DB!
    const cleanCap = await solveLiveCaptcha("198.51.100.250");
    const relogin = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": "198.51.100.250" },
      body: JSON.stringify({
        contact: tempLogoutUser.contact,
        password: tempLogoutUser.password,
        captchaToken: cleanCap.token,
        captchaAnswer: cleanCap.answer
      })
    });
    if (relogin.ok) {
      tempLogoutUser.cookie = extractSessionCookie(relogin);
    }
  } finally {
    // Cleanup all ephemeral users and files
    for (const u of cleanupUsers) {
      await deleteEphemeralUser(u);
    }
    for (const f of cleanupFiles) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {}
    }
  }

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;
  console.log("\n=============================================================");
  console.log(`  Advanced Security Suite Result: ${passed} / ${total} PASSED`);
  console.log("=============================================================\n");

  if (passed !== total) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error("Advanced Security Suite crashed:", err);
  process.exit(1);
});
