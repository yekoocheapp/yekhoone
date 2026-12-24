/**
 * YeKhoone Phase 1 CMS & Multi-Tier RBAC Automated Verification Suite
 * Tests against the running Next.js server (default http://localhost:3000).
 * Cleans up all ephemeral users, uploads, and CMS test versions on exit.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { Pool } = require("pg");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const BASE_URL = (process.env.TEST_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ROOT_DIR = process.cwd();

function loadDotEnv() {
  for (const fname of [".env.local", ".env"]) {
    const envPath = path.join(ROOT_DIR, fname);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

loadDotEnv();

const envModule = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/env.ts")).href);
const JWT_SECRET = envModule.getJwtSecret();

const VALID_1X1_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);

const results = [];
function check(name, passed, detail = "") {
  results.push({ name, passed, detail });
  const badge = passed ? "PASS" : "FAIL";
  console.log(`  [${badge}] ${name}${detail ? ` — ${detail}` : ""}`);
}

function signSessionCookie(user, opts = {}) {
  const token = jwt.sign(
    {
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
      mfaVerified: opts.mfaVerified ?? (user.role === "admin"),
      tokenType: "session",
      jti: crypto.randomBytes(16).toString("hex"),
    },
    JWT_SECRET,
    { algorithm: "HS256", expiresIn: user.role === "admin" ? "8h" : "1h" }
  );
  return `yekhoone_session=${token}`;
}

function extractCookieByName(res, name) {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie") || ""];
  for (const header of setCookies) {
    const match = header.match(new RegExp(`(?:^|;\\s*)(${name}=[^;]+)`));
    if (match) return match[1];
  }
  return "";
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runSuite() {
  console.log("\n=============================================================");
  console.log(`  YeKhoone Phase 1 CMS & RBAC Suite (${BASE_URL})`);
  console.log("=============================================================\n");

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured in .env.local or .env");
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const testRunTag = crypto.randomBytes(4).toString("hex");
  const testStartedAt = new Date();
  const createdUserIds = [];
  const createdFiles = [];
  const createdMediaIds = [];

  // Snapshot pre-existing CMS state so we leave the DB 100% clean after tests!
  const initialConfigRow = (
    await pool.query(`SELECT * FROM "CmsSiteConfig" WHERE key = 'global' LIMIT 1`)
  ).rows[0];
  const initialVersionIds = new Set(
    (await pool.query(`SELECT id FROM "CmsConfigVersion"`)).rows.map((r) => r.id)
  );
  const initialAuditIds = new Set(
    (await pool.query(`SELECT id FROM "AuditLog"`)).rows.map((r) => r.id)
  );

  const passwordHash = bcrypt.hashSync("CmsTestPass!2026", 8);
  const insertTestUser = async ({
    role,
    adminRole,
    label,
    totpEnabled = role === "admin",
    mfaVerified = role === "admin",
  }) => {
    const id = `cms_test_${label}_${testRunTag}`;
    const phone = `0991${Math.floor(1000000 + Math.random() * 8999999)}`;
    const now = new Date();
    const totpBool = Boolean(totpEnabled);
    await pool.query(
      `INSERT INTO "User" (
        id, "firstName", "lastName", "fullName", contact, phone, "passwordHash",
        "hasPassword", role, "adminRole", "totpEnabled", province, city, "isVerified", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, $10, 'تهران', 'تهران', true, $11, $11)`,
      [id, "تست", label, `تست ${label}`, phone, phone, passwordHash, role, adminRole, totpBool, now]
    );
    createdUserIds.push(id);
    const user = { id, contact: phone, role, adminRole, totpEnabled: totpBool, fullName: `تست ${label}` };
    return { ...user, cookie: signSessionCookie(user, { mfaVerified }) };
  };

  try {
    // Ensure server is reachable
    const health = await fetch(`${BASE_URL}/api/cms/site-config`);
    if (!health.ok) {
      throw new Error(`Server not reachable at ${BASE_URL} (status=${health.status})`);
    }
    const basePublicJson = await health.json();
    check(
      "CMS-01: GET /api/cms/site-config returns published site config",
      health.status === 200 && basePublicJson?.success === true && Boolean(basePublicJson?.config?.hero),
      `version=v${basePublicJson?.versionNumber}`
    );

    // Create ephemeral actors for every RBAC role
    const superAdmin = await insertTestUser({ role: "admin", adminRole: "super_admin", label: "super" });
    const editor = await insertTestUser({ role: "admin", adminRole: "editor", label: "editor" });
    const moderator = await insertTestUser({ role: "admin", adminRole: "moderator", label: "mod" });
    const seoManager = await insertTestUser({ role: "admin", adminRole: "seo_manager", label: "seo" });
    const seller = await insertTestUser({ role: "seller", adminRole: null, label: "seller" });

    // ------------------------------------------------------------------
    // SUITE 1: Access Control & Multi-Tier RBAC Matrix
    // ------------------------------------------------------------------
    console.log("\n1. Access Control & Multi-Tier Admin RBAC:");

    const [anonCms, sellerCms, modCms, editorCms, seoCms, superCms] = await Promise.all([
      fetch(`${BASE_URL}/api/admin/cms/site-config`),
      fetch(`${BASE_URL}/api/admin/cms/site-config`, { headers: { Cookie: seller.cookie } }),
      fetch(`${BASE_URL}/api/admin/cms/site-config`, { headers: { Cookie: moderator.cookie } }),
      fetch(`${BASE_URL}/api/admin/cms/site-config`, { headers: { Cookie: editor.cookie } }),
      fetch(`${BASE_URL}/api/admin/cms/site-config`, { headers: { Cookie: seoManager.cookie } }),
      fetch(`${BASE_URL}/api/admin/cms/site-config`, { headers: { Cookie: superAdmin.cookie } }),
    ]);

    check(
      "RBAC-01: Guest (401), Seller (403), and Moderator (403) blocked from CMS; Editor/SEO/SuperAdmin allowed (200)",
      anonCms.status === 401 &&
        sellerCms.status === 403 &&
        modCms.status === 403 &&
        editorCms.status === 200 &&
        seoCms.status === 200 &&
        superCms.status === 200,
      `anon=${anonCms.status}, seller=${sellerCms.status}, mod=${modCms.status}, ed=${editorCms.status}, seo=${seoCms.status}, super=${superCms.status}`
    );

    const [modProps, modAudit, editorProps] = await Promise.all([
      fetch(`${BASE_URL}/api/admin/properties`, { headers: { Cookie: moderator.cookie } }),
      fetch(`${BASE_URL}/api/admin/audit-logs`, { headers: { Cookie: moderator.cookie } }),
      fetch(`${BASE_URL}/api/admin/properties`, { headers: { Cookie: editor.cookie } }),
    ]);
    check(
      "RBAC-02: Moderator allowed on properties (200) & blocked on audit-logs (403); Editor blocked on properties (403)",
      modProps.status === 200 && modAudit.status === 403 && editorProps.status === 403,
      `modProps=${modProps.status}, modAudit=${modAudit.status}, editorProps=${editorProps.status}`
    );

    const superState = await superCms.json();
    const baselineConfig = superState.publishedConfig;
    const baselineVersionId = superState.publishedVersion.id;

    // Editor tries to toggle maintenance -> MUST be 403
    const editorMaintAttempt = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: editor.cookie },
      body: JSON.stringify({
        config: {
          ...baselineConfig,
          maintenance: { ...baselineConfig.maintenance, enabled: true },
        },
      }),
    });
    check(
      "RBAC-03: Editor blocked (403) from toggling Maintenance Mode",
      editorMaintAttempt.status === 403,
      `status=${editorMaintAttempt.status}`
    );

    // SEO Manager tries to toggle Feature Flags -> MUST be 403
    const seoFlagsAttempt = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: seoManager.cookie },
      body: JSON.stringify({
        config: {
          ...baselineConfig,
          featureFlags: { ...baselineConfig.featureFlags, enableLiveChat: false },
        },
      }),
    });
    check(
      "RBAC-04: SEO Manager blocked (403) from changing Feature Flags",
      seoFlagsAttempt.status === 403,
      `status=${seoFlagsAttempt.status}`
    );

    // SEO Manager tries to edit Header menus -> MUST be 403
    const seoHeaderAttempt = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: seoManager.cookie },
      body: JSON.stringify({
        config: {
          ...baselineConfig,
          header: { ...baselineConfig.header, brandName: "برند هک" },
        },
      }),
    });
    check(
      "RBAC-05: SEO Manager blocked (403) from editing Header brand/menus",
      seoHeaderAttempt.status === 403,
      `status=${seoHeaderAttempt.status}`
    );

    // ------------------------------------------------------------------
    // SUITE 2: XSS, Open Redirect & Media Upload Security
    // ------------------------------------------------------------------
    console.log("\n2. XSS, Open Redirect & Media Upload Hardening:");

    const xssLinkRes = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: superAdmin.cookie },
      body: JSON.stringify({
        config: {
          ...baselineConfig,
          announcementBar: {
            ...baselineConfig.announcementBar,
            enabled: true,
            text: "تست اعلان امنیتی",
            linkLabel: "کلیک",
            linkHref: "javascript:alert(1)",
          },
        },
      }),
    });
    check(
      "CMS-SEC-01: Rejects javascript: XSS URL in Announcement Bar with 400",
      xssLinkRes.status === 400,
      `status=${xssLinkRes.status}`
    );

    const openRedirectDraft = await fetch(
      `${BASE_URL}/api/cms/draft?redirect=//evil.example/phish`,
      {
        headers: { Cookie: superAdmin.cookie },
        redirect: "manual",
      }
    );
    const draftLocation = openRedirectDraft.headers.get("location") || "";
    check(
      "CMS-SEC-02: GET /api/cms/draft blocks open redirect //evil.example -> falls back safely to /",
      (openRedirectDraft.status === 307 || openRedirectDraft.status === 302) &&
        !draftLocation.includes("evil.example") &&
        new URL(draftLocation, BASE_URL).pathname === "/",
      `status=${openRedirectDraft.status}, location=${draftLocation}`
    );

    // Media upload magic-bytes check
    const spoofForm = new FormData();
    spoofForm.append("file", new Blob(["<svg onload=alert(1)></svg>"], { type: "image/png" }), "evil.png");
    spoofForm.append("category", "hero");
    const spoofUpload = await fetch(`${BASE_URL}/api/admin/cms/upload`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: editor.cookie },
      body: spoofForm,
    });
    check(
      "CMS-SEC-03: POST /api/admin/cms/upload rejects SVG spoofed as PNG (400)",
      spoofUpload.status === 400,
      `status=${spoofUpload.status}`
    );

    const realForm = new FormData();
    realForm.append("file", new Blob([VALID_1X1_PNG], { type: "image/png" }), "hero.png");
    realForm.append("category", "hero");
    const realUpload = await fetch(`${BASE_URL}/api/admin/cms/upload`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: editor.cookie },
      body: realForm,
    });
    const realUploadJson = await realUpload.json();
    if (realUploadJson?.url?.startsWith("/uploads/cms/")) {
      createdFiles.push(path.join(ROOT_DIR, "public", realUploadJson.url));
    }
    if (realUploadJson?.asset?.id) {
      createdMediaIds.push(realUploadJson.asset.id);
    }
    check(
      "CMS-SEC-04: POST /api/admin/cms/upload accepts real PNG & stores CmsMediaAsset",
      realUpload.status === 200 &&
        typeof realUploadJson?.url === "string" &&
        realUploadJson.url.startsWith("/uploads/cms/"),
      `url=${realUploadJson?.url}`
    );

    // ------------------------------------------------------------------
    // SUITE 3: Draft Mode -> Publish -> 1-Click Rollback Workflow
    // ------------------------------------------------------------------
    console.log("\n3. Draft Mode, Publishing & 1-Click Rollback:");

    const draftHeadline = `تیتر آزمایشی پیش‌نویس ${testRunTag}`;
    const saveDraftRes = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: editor.cookie },
      body: JSON.stringify({
        changeNote: "تست خودکار ذخیره پیش‌نویس",
        config: {
          ...baselineConfig,
          hero: { ...baselineConfig.hero, headlineLine1: draftHeadline },
          announcementBar: {
            ...baselineConfig.announcementBar,
            enabled: true,
            text: `اعلان تست ${testRunTag}`,
            badgeText: "تست",
            theme: "emerald",
          },
        },
      }),
    });
    const saveDraftJson = await saveDraftRes.json();
    check(
      "CMS-WF-01: Editor saves Draft snapshot cleanly (200)",
      saveDraftRes.status === 200 && saveDraftJson?.success === true,
      `version=v${saveDraftJson?.versionNumber}`
    );

    // Public site MUST NOT see draft before publish
    const publicBeforePublish = await fetch(`${BASE_URL}/api/cms/site-config`).then((r) => r.json());
    check(
      "CMS-WF-02: Public site does NOT leak unpublished Draft changes",
      publicBeforePublish?.config?.hero?.headlineLine1 !== draftHeadline &&
        publicBeforePublish?.isDraftPreview === false
    );

    // Enable Next.js 16 Draft Mode as Editor
    const enableDraftRes = await fetch(`${BASE_URL}/api/cms/draft`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: editor.cookie },
    });
    const bypassCookie = extractCookieByName(enableDraftRes, "__prerender_bypass");
    const adminWithBypass = await fetch(`${BASE_URL}/api/cms/site-config`, {
      headers: { Cookie: `${editor.cookie}; ${bypassCookie}` },
    }).then((r) => r.json());
    const guestWithBypass = await fetch(`${BASE_URL}/api/cms/site-config`, {
      headers: { Cookie: bypassCookie },
    }).then((r) => r.json());

    check(
      "CMS-WF-03: Draft Mode shows Draft to CMS staff & blocks leaked bypass cookie for unauthenticated guest",
      Boolean(bypassCookie) &&
        adminWithBypass?.isDraftPreview === true &&
        adminWithBypass?.config?.hero?.headlineLine1 === draftHeadline &&
        guestWithBypass?.isDraftPreview === false &&
        guestWithBypass?.config?.hero?.headlineLine1 !== draftHeadline,
      `adminDraft=${adminWithBypass?.isDraftPreview}, guestDraft=${guestWithBypass?.isDraftPreview}`
    );

    // Publish draft immediately
    const publishRes = await fetch(`${BASE_URL}/api/admin/cms/site-config/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: editor.cookie },
      body: JSON.stringify({ mode: "now", changeNote: "انتشار آزمایشی" }),
    });
    const publishJson = await publishRes.json();
    const publicAfterPublish = await fetch(`${BASE_URL}/api/cms/site-config`).then((r) => r.json());
    check(
      "CMS-WF-04: Publish activates Draft live immediately for all public visitors",
      publishRes.status === 200 &&
        publicAfterPublish?.config?.hero?.headlineLine1 === draftHeadline &&
        publicAfterPublish?.config?.announcementBar?.enabled === true,
      `liveVersion=v${publishJson?.versionNumber}`
    );

    // 1-Click Rollback back to baselineVersionId
    const rollbackRes = await fetch(`${BASE_URL}/api/admin/cms/site-config/rollback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: editor.cookie },
      body: JSON.stringify({ versionId: baselineVersionId }),
    });
    const rollbackJson = await rollbackRes.json();
    const publicAfterRollback = await fetch(`${BASE_URL}/api/cms/site-config`).then((r) => r.json());
    check(
      "CMS-WF-05: 1-Click Rollback restores original config non-destructively with new versionNumber",
      rollbackRes.status === 200 &&
        rollbackJson?.newVersionNumber > publishJson?.versionNumber &&
        publicAfterRollback?.config?.hero?.headlineLine1 === baselineConfig.hero.headlineLine1,
      `newVersion=v${rollbackJson?.newVersionNumber}`
    );

    // ------------------------------------------------------------------
    // SUITE 4: Atomic Scheduled Publishing
    // ------------------------------------------------------------------
    console.log("\n4. Atomic Scheduled Publishing:");

    const scheduledHeadline = `تیتر زمان‌بندی‌شده ${testRunTag}`;
    const targetIso = new Date(Date.now() + 6000).toISOString();
    const scheduleRes = await fetch(`${BASE_URL}/api/admin/cms/site-config/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: superAdmin.cookie },
      body: JSON.stringify({
        mode: "schedule",
        scheduledPublishAt: targetIso,
        changeNote: "انتشار زمان‌بندی‌شده خودکار",
        config: {
          ...baselineConfig,
          hero: { ...baselineConfig.hero, headlineLine1: scheduledHeadline },
        },
      }),
    });
    const beforeDue = await fetch(`${BASE_URL}/api/cms/site-config`).then((r) => r.json());
    await sleep(6500);
    const afterDue = await fetch(`${BASE_URL}/api/cms/site-config`).then((r) => r.json());

    check(
      "CMS-SCH-01: Scheduled version stays dormant before scheduledPublishAt and auto-promotes atomically once due",
      scheduleRes.status === 200 &&
        beforeDue?.config?.hero?.headlineLine1 !== scheduledHeadline &&
        afterDue?.config?.hero?.headlineLine1 === scheduledHeadline,
      `before=${beforeDue?.config?.hero?.headlineLine1 !== scheduledHeadline}, after=${afterDue?.config?.hero?.headlineLine1 === scheduledHeadline}`
    );

    // ------------------------------------------------------------------
    // SUITE 5: Live Feature Flags & Zero-Lockout Maintenance Mode
    // ------------------------------------------------------------------
    console.log("\n5. Live Feature Flag Kill Switches & Zero-Lockout Maintenance Mode:");

    const toggleFlagsRes = await fetch(`${BASE_URL}/api/admin/cms/site-config/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: superAdmin.cookie },
      body: JSON.stringify({
        mode: "now",
        changeNote: "تست کلیدهای قابلیت و حالت تعمیرات",
        config: {
          ...baselineConfig,
          featureFlags: {
            ...baselineConfig.featureFlags,
            enablePropertySubmission: false,
            enableSavedSearches: false,
          },
          maintenance: {
            ...baselineConfig.maintenance,
            enabled: true,
            title: `به‌روزرسانی تست ${testRunTag}`,
          },
        },
      }),
    });

    const [blockedPropPost, blockedSavedPost, guestHomeHtml, guestAuthHtml, adminHomeHtml] =
      await Promise.all([
        fetch(`${BASE_URL}/api/properties`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: seller.cookie },
          body: JSON.stringify({ title: "تست" }),
        }),
        fetch(`${BASE_URL}/api/saved-searches`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: seller.cookie },
          body: JSON.stringify({ filters: {} }),
        }),
        fetch(`${BASE_URL}/`).then((r) => r.text()),
        fetch(`${BASE_URL}/auth`).then((r) => r.text()),
        fetch(`${BASE_URL}/`, { headers: { Cookie: superAdmin.cookie } }).then((r) => r.text()),
      ]);

    check(
      "CMS-FLAG-01: Disabling enablePropertySubmission & enableSavedSearches enforces 503 on APIs for non-admins",
      toggleFlagsRes.status === 200 &&
        blockedPropPost.status === 503 &&
        blockedSavedPost.status === 503,
      `prop=${blockedPropPost.status}, savedSearch=${blockedSavedPost.status}`
    );

    const guestShowsMaintScreen =
      guestHomeHtml.includes("به‌روزرسانی فنی سامانه") &&
      guestHomeHtml.includes(`>${`به‌روزرسانی تست ${testRunTag}`}<`);
    const authBypassed = !guestAuthHtml.includes("به‌روزرسانی فنی سامانه");
    const adminBypassed =
      !adminHomeHtml.includes("به‌روزرسانی فنی سامانه") &&
      adminHomeHtml.includes("حالت تعمیرات برای عموم فعال است");

    check(
      "CMS-MAINT-01: Maintenance Mode shows Maintenance Screen on / for guest while bypassing /auth and authenticated Admin",
      guestShowsMaintScreen && authBypassed && adminBypassed,
      `guestBlocked=${guestShowsMaintScreen}, authBypass=${authBypassed}, adminBypass=${adminBypassed}`
    );

    // Restore original config cleanly via API rollback so cache invalidates cleanly too!
    await fetch(`${BASE_URL}/api/admin/cms/site-config/rollback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: superAdmin.cookie },
      body: JSON.stringify({ versionId: baselineVersionId }),
    });

    // Verify AuditLog captured CMS mutations
    const cmsAuditCount = db
      .prepare("SELECT COUNT(*) AS cnt FROM AuditLog WHERE id > ? AND action LIKE 'CMS_%'")
      .get(initialAuditMaxId)?.cnt;
    check(
      "CMS-AUDIT-01: All CMS saves, publishes, schedules, uploads & rollbacks recorded in AuditLog",
      Number(cmsAuditCount) >= 5,
      `newCmsAuditEntries=${cmsAuditCount}`
    );

    // ------------------------------------------------------------------
    // SUITE 6: Mandatory Admin TOTP 2FA, Replay Guard, Backup Codes & 8h Cookie
    // ------------------------------------------------------------------
    console.log("\n6. Admin TOTP 2FA, Replay Prevention, Recovery Codes & 8h Session:");

    const unverifiedMfaAdmin = await insertTestUser({
      role: "admin",
      adminRole: "super_admin",
      label: "unver2fa",
      totpEnabled: true,
      mfaVerified: false,
    });
    const unverifiedRes = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      headers: { Cookie: unverifiedMfaAdmin.cookie },
    });
    check(
      "TOTP-01: Admin with totpEnabled=true but mfaVerified=false is blocked (403)",
      unverifiedRes.status === 403,
      `status=${unverifiedRes.status}`
    );

    const freshAdmin = await insertTestUser({
      role: "admin",
      adminRole: "super_admin",
      label: "fresh2fa",
      totpEnabled: false,
      mfaVerified: false,
    });
    const freshBlockedCms = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      headers: { Cookie: freshAdmin.cookie },
    });
    const setupRes = await fetch(`${BASE_URL}/api/admin/security/totp/setup`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: freshAdmin.cookie },
    });
    const setupJson = await setupRes.json();
    check(
      "TOTP-02: Unenrolled admin blocked on CMS (403) & allowed on /totp/setup with offline PNG QR (200)",
      freshBlockedCms.status === 403 &&
        setupRes.status === 200 &&
        typeof setupJson?.qrDataUrl === "string" &&
        setupJson.qrDataUrl.startsWith("data:image/png;base64,") &&
        typeof setupJson?.manualSecret === "string",
      `cms=${freshBlockedCms.status}, setup=${setupRes.status}`
    );

    // Compute live RFC 6238 code for freshAdmin's secret
    const totpLib = await import(pathToFileURL(path.join(ROOT_DIR, "src/lib/totp.ts")).href);
    const cleanBase32 = String(setupJson.manualSecret || "").replace(/\s+/g, "");
    const liveStep = Math.floor(Date.now() / 1000 / 30);
    const enrollmentCode = totpLib.computeTotpAtStep(cleanBase32, liveStep);

    const confirmRes = await fetch(`${BASE_URL}/api/admin/security/totp/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, Cookie: freshAdmin.cookie },
      body: JSON.stringify({ code: enrollmentCode }),
    });
    const confirmJson = await confirmRes.json();
    const setCookieHeader = confirmRes.headers.get("set-cookie") || "";
    const upgradedCookie = extractCookieByName(confirmRes, "yekhoone_session");
    const afterConfirmCms = await fetch(`${BASE_URL}/api/admin/cms/site-config`, {
      headers: { Cookie: upgradedCookie },
    });
    check(
      "TOTP-03: Confirming 6-digit TOTP enables 2FA, returns 8 backup codes, sets 8h cookie & unlocks CMS",
      confirmRes.status === 200 &&
        Array.isArray(confirmJson?.backupCodes) &&
        confirmJson.backupCodes.length === 8 &&
        setCookieHeader.includes("Max-Age=28800") &&
        afterConfirmCms.status === 200,
      `confirm=${confirmRes.status}, backups=${confirmJson?.backupCodes?.length}, maxAge8h=${setCookieHeader.includes("Max-Age=28800")}, cms=${afterConfirmCms.status}`
    );

    // Sign in via /api/auth/signin -> MUST trigger requiresTwoFactor (no cookie issued!)
    const capRes = await fetch(`${BASE_URL}/api/captcha`, { headers: { "X-Forwarded-For": "198.51.100.77" } });
    const capJson = await capRes.json();
    const capSvg = Buffer.from(
      String(capJson.imageDataUri || "").replace("data:image/svg+xml;base64,", ""),
      "base64"
    ).toString("utf8");
    const capAnswer = [...capSvg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)]
      .map((m) => m[1].trim())
      .join("");

    const signinRes = await fetch(`${BASE_URL}/api/auth/signin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": "198.51.100.77" },
      body: JSON.stringify({
        contact: freshAdmin.contact,
        password: "CmsTestPass!2026",
        captchaToken: capJson.token,
        captchaAnswer: capAnswer,
      }),
    });
    const signinJson = await signinRes.json();
    const signinCookie = extractCookieByName(signinRes, "yekhoone_session");

    // Replaying the exact same TOTP code used during enrollment MUST fail (replay guard!)
    const replayAttempt = await fetch(`${BASE_URL}/api/auth/signin/2fa`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": "198.51.100.77" },
      body: JSON.stringify({
        twoFactorToken: signinJson.twoFactorToken,
        code: enrollmentCode,
      }),
    });

    // Using one of the 8 recovery backup codes succeeds ONCE and returns 7 remaining
    const firstBackupCode = confirmJson.backupCodes[0];
    const backupLoginRes = await fetch(`${BASE_URL}/api/auth/signin/2fa`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": "198.51.100.77" },
      body: JSON.stringify({
        twoFactorToken: signinJson.twoFactorToken,
        code: firstBackupCode,
      }),
    });
    const backupLoginJson = await backupLoginRes.json();
    const backupSetCookie = backupLoginRes.headers.get("set-cookie") || "";

    check(
      "TOTP-04: /signin challenges 2FA (no cookie), blocks TOTP replay (401), accepts backup code once with 8h cookie",
      signinRes.status === 200 &&
        signinJson?.requiresTwoFactor === true &&
        !signinCookie &&
        replayAttempt.status === 401 &&
        backupLoginRes.status === 200 &&
        backupLoginJson?.usedBackupCode === true &&
        backupLoginJson?.remainingBackupCodes === 7 &&
        backupSetCookie.includes("Max-Age=28800"),
      `challenge=${signinJson?.requiresTwoFactor}, noCookie=${!signinCookie}, replay=${replayAttempt.status}, backup=${backupLoginRes.status}, rem=${backupLoginJson?.remainingBackupCodes}`
    );

    // ------------------------------------------------------------------
    // SUITE 7: Stealth Admin Gate & Isolated /admin Honeypot Decoy
    // ------------------------------------------------------------------
    console.log("\n7. Stealth Admin Gate & Isolated /admin Honeypot Decoy:");

    const secretPath = "/" + (process.env.ADMIN_SECRET_PATH || "/yk-vault-9f4k2m").replace(/^\/+|\/+$/g, "");
    const [directPortalRes, directPortalLoginRes, decoyAdminRes, decoyAdminHtml] =
      await Promise.all([
        fetch(`${BASE_URL}/internal-ops-portal`),
        fetch(`${BASE_URL}/internal-ops-portal/login`),
        fetch(`${BASE_URL}/admin`),
        fetch(`${BASE_URL}/admin`).then((r) => r.text()),
      ]);

    check(
      "STEALTH-01: Direct external access to /internal-ops-portal & /login returns genuine HTTP 404",
      directPortalRes.status === 404 && directPortalLoginRes.status === 404,
      `portal=${directPortalRes.status}, login=${directPortalLoginRes.status}`
    );

    check(
      "STEALTH-02: Public /admin renders isolated Honeypot decoy without leaking secret path",
      decoyAdminRes.status === 200 &&
        decoyAdminHtml.includes("کنسول مدیریت مرکزی") &&
        !decoyAdminHtml.includes(secretPath) &&
        !decoyAdminHtml.includes("یک‌خونه")
    );

    const hpIp = `198.51.100.${Math.floor(100 + Math.random() * 140)}`;
    const sqliSecretSentinel = "DO_NOT_LOG_RAW_PW_999";
    const hpRes = await fetch(`${BASE_URL}/api/honeypot/admin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-Forwarded-For": hpIp,
      },
      body: JSON.stringify({
        username: "admin' OR 1=1--",
        password: sqliSecretSentinel,
      }),
    });
    const hpJson = await hpRes.json();
    const hpCookie = extractCookieByName(hpRes, "yekhoone_session");
    const hpAuditRow = (
      await pool.query(
        `SELECT id, details FROM "AuditLog"
         WHERE action = 'HONEYPOT_ADMIN_TRAP' AND "ipAddress" = $1
         ORDER BY "createdAt" DESC LIMIT 1`,
        [hpIp]
      )
    ).rows[0];

    check(
      "STEALTH-03: Honeypot springs trap on SQLi probe, logs HONEYPOT_ADMIN_TRAP without raw password & issues no cookie",
      hpRes.status === 200 &&
        hpJson?.trapped === true &&
        Boolean(hpJson?.incidentCode) &&
        !hpCookie &&
        Boolean(hpAuditRow) &&
        !String(hpAuditRow?.details || "").includes(sqliSecretSentinel),
      `trapped=${hpJson?.trapped}, code=${hpJson?.incidentCode}, logged=${Boolean(hpAuditRow)}`
    );

    const [secretAsSeller, secretAsAdmin] = await Promise.all([
      fetch(`${BASE_URL}${secretPath}`, { headers: { Cookie: seller.cookie } }),
      fetch(`${BASE_URL}${secretPath}`, { headers: { Cookie: superAdmin.cookie } }),
    ]);
    check(
      "STEALTH-04: Secret admin path returns stealth 404 for non-admin seller & 200 for verified 2FA admin",
      secretAsSeller.status === 404 && secretAsAdmin.status === 200,
      `seller=${secretAsSeller.status}, admin=${secretAsAdmin.status}`
    );
  } finally {
    // 100% Clean Teardown: restore original CMS pointers/versions, delete test audit entries, media & ephemeral users
    try {
      if (initialConfigRow) {
        await pool.query(
          `UPDATE "CmsSiteConfig"
           SET "publishedVersionId" = $1, "draftVersionId" = $2, "scheduledVersionId" = $3, "scheduledPublishAt" = $4
           WHERE id = $5`,
          [
            initialConfigRow.publishedVersionId,
            initialConfigRow.draftVersionId,
            initialConfigRow.scheduledVersionId,
            initialConfigRow.scheduledPublishAt,
            initialConfigRow.id,
          ]
        );
      }

      const allVersions = (await pool.query(`SELECT id FROM "CmsConfigVersion"`)).rows;
      for (const v of allVersions) {
        if (!initialVersionIds.has(v.id)) {
          await pool.query(`DELETE FROM "CmsConfigVersion" WHERE id = $1`, [v.id]);
        }
      }
      if (initialConfigRow?.publishedVersionId) {
        await pool.query(`UPDATE "CmsConfigVersion" SET status = 'published' WHERE id = $1`, [
          initialConfigRow.publishedVersionId,
        ]);
      }

      for (const mId of createdMediaIds) {
        await pool.query(`DELETE FROM "CmsMediaAsset" WHERE id = $1`, [mId]);
      }
      const postAuditRows = (
        await pool.query(`SELECT id FROM "AuditLog" WHERE "createdAt" >= $1`, [testStartedAt])
      ).rows;
      for (const ar of postAuditRows) {
        if (!initialAuditIds.has(ar.id)) {
          await pool.query(`DELETE FROM "AuditLog" WHERE id = $1`, [ar.id]);
        }
      }
      for (const uid of createdUserIds) {
        await pool.query(`DELETE FROM "User" WHERE id = $1`, [uid]);
      }
      for (const f of createdFiles) {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      }
    } catch (cleanupErr) {
      console.error("Cleanup warning:", cleanupErr);
    } finally {
      await pool.end();
    }
  }

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;
  console.log("\n=============================================================");
  console.log(`  CMS & Multi-Tier RBAC Suite Result: ${passed} / ${total} PASSED`);
  console.log("=============================================================\n");

  if (passed !== total) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error("CMS test suite crashed:", err);
  process.exit(1);
});
