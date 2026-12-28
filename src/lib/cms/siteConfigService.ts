import { revalidatePath, revalidateTag } from "next/cache";
import prisma from "@/lib/prisma";
import { recordAuditLog } from "@/lib/admin";
import {
  type AdminRole,
  type CmsConfigSectionKey,
  canEditCmsSection,
  canPublishCmsSections,
} from "./permissions";
import {
  LEGACY_FLAG_TO_MODULE_ID,
  MODULE_REGISTRY,
} from "@yekhoone/shared";
import { checkModuleAccess, getModuleStates } from "@/lib/modules/moduleService";
import {
  CMS_SECTION_LABELS,
  DEFAULT_SITE_CONFIG,
  type SiteConfigData,
  computeChangedSections,
  parseStoredSiteConfig,
  validateAndSanitizeSiteConfig,
} from "./siteConfigSchema";

export const CMS_SITE_CONFIG_KEY = "global";
export const CMS_CACHE_TAG = "cms-site-config";
const IN_MEMORY_CACHE_TTL_MS = 10_000;

export interface EffectiveSiteConfigResult {
  config: SiteConfigData;
  source: "published" | "draft" | "default";
  versionId: string | null;
  versionNumber: number;
  updatedAt: string;
  scheduledPublishAt: string | null;
}

export interface CmsActor {
  id: string;
  fullName: string;
  adminRole: AdminRole;
}

interface CachedPublishedEntry {
  result: EffectiveSiteConfigResult;
  expiresAtMs: number;
}

const globalForCmsCache = globalThis as unknown as {
  __yekhooneCmsPublishedCache?: CachedPublishedEntry | null;
};

export function invalidateSiteConfigCache(): void {
  globalForCmsCache.__yekhooneCmsPublishedCache = null;
}

function triggerNextRevalidation(): void {
  invalidateSiteConfigCache();
  try {
    // Next.js 16 2-argument revalidateTag signature ({ expire: 0 } avoids serving stale config)
    revalidateTag(CMS_CACHE_TAG, { expire: 0 });
  } catch {
    // Safe no-op outside Next.js request lifecycle (e.g. CLI scripts)
  }
  try {
    revalidatePath("/", "layout");
  } catch {
    // Safe no-op outside Next.js request lifecycle
  }
}

/**
 * Ensures the singleton CmsSiteConfig row ("global") and its initial v1 published snapshot exist.
 */
export async function ensureSiteConfigRecord() {
  const existing = await prisma.cmsSiteConfig.findUnique({
    where: { key: CMS_SITE_CONFIG_KEY },
  });
  if (existing && existing.publishedVersionId) {
    return existing;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      let record = await tx.cmsSiteConfig.findUnique({
        where: { key: CMS_SITE_CONFIG_KEY },
      });

      if (!record) {
        record = await tx.cmsSiteConfig.create({
          data: { key: CMS_SITE_CONFIG_KEY },
        });
      }

      if (!record.publishedVersionId) {
        const existingV1 = await tx.cmsConfigVersion.findFirst({
          where: { configId: record.id },
          orderBy: { versionNumber: "desc" },
        });

        let initialVersion = existingV1;
        if (!initialVersion) {
          initialVersion = await tx.cmsConfigVersion.create({
            data: {
              configId: record.id,
              versionNumber: 1,
              status: "published",
              dataJson: JSON.stringify(DEFAULT_SITE_CONFIG),
              changeNote: "نسخه پایه اولیه سامانه یه خونه",
              changedSectionsJson: JSON.stringify([]),
              authorId: null,
              authorName: "سیستم یه خونه",
              authorAdminRole: "super_admin",
              publishedAt: new Date(),
            },
          });
        }

        record = await tx.cmsSiteConfig.update({
          where: { id: record.id },
          data: {
            publishedVersionId: initialVersion.id,
          },
        });
      }

      return record;
    });
  } catch {
    // Handle concurrent first-boot unique collision cleanly
    const fallback = await prisma.cmsSiteConfig.findUnique({
      where: { key: CMS_SITE_CONFIG_KEY },
    });
    if (fallback) return fallback;
    throw new Error("امکان مقداردهی اولیه تنظیمات CMS فراهم نشد.");
  }
}

/**
 * Atomically promotes a scheduled CMS version once `scheduledPublishAt <= now` using CAS (`updateMany`).
 * Returns true if a promotion occurred.
 */
export async function promoteDueScheduledVersionIfNeeded(configId: string): Promise<boolean> {
  const now = new Date();
  const cfg = await prisma.cmsSiteConfig.findUnique({
    where: { id: configId },
  });

  if (!cfg || !cfg.scheduledVersionId || !cfg.scheduledPublishAt) {
    return false;
  }

  if (cfg.scheduledPublishAt.getTime() > now.getTime()) {
    return false;
  }

  const targetVersionId = cfg.scheduledVersionId;
  const previousPublishedId = cfg.publishedVersionId;

  const promoted = await prisma.$transaction(async (tx) => {
    // Atomic Compare-And-Swap prevents double promotion under concurrent traffic
    const claim = await tx.cmsSiteConfig.updateMany({
      where: {
        id: configId,
        scheduledVersionId: targetVersionId,
        scheduledPublishAt: { lte: now },
      },
      data: {
        publishedVersionId: targetVersionId,
        scheduledVersionId: null,
        scheduledPublishAt: null,
        draftVersionId: cfg.draftVersionId === targetVersionId ? null : cfg.draftVersionId,
      },
    });

    if (claim.count !== 1) {
      return null;
    }

    if (previousPublishedId && previousPublishedId !== targetVersionId) {
      await tx.cmsConfigVersion.updateMany({
        where: { id: previousPublishedId, status: "published" },
        data: { status: "archived" },
      });
    }

    return tx.cmsConfigVersion.update({
      where: { id: targetVersionId },
      data: {
        status: "published",
        publishedAt: now,
      },
    });
  });

  if (!promoted) {
    return false;
  }

  await recordAuditLog({
    actorId: promoted.authorId || "system-scheduler",
    actorName: promoted.authorName || "زمان‌بند خودکار CMS",
    actorRole: `admin:${promoted.authorAdminRole}`,
    action: "CMS_SCHEDULED_PUBLISH_ACTIVATED",
    targetType: "CmsSiteConfig",
    targetId: promoted.id,
    details: {
      versionNumber: promoted.versionNumber,
      changeNote: promoted.changeNote,
      scheduledFor: promoted.scheduledFor?.toISOString() ?? null,
      activatedAt: now.toISOString(),
    },
  });

  triggerNextRevalidation();
  return true;
}

/**
 * Resolves the effective site configuration for public or Draft Mode SSR rendering.
 * Never throws during rendering — falls back safely to DEFAULT_SITE_CONFIG on unexpected DB errors.
 */
export async function getEffectiveSiteConfig(options?: {
  includeDraft?: boolean;
}): Promise<EffectiveSiteConfigResult> {
  const includeDraft = Boolean(options?.includeDraft);

  if (!includeDraft) {
    const cached = globalForCmsCache.__yekhooneCmsPublishedCache;
    if (cached && cached.expiresAtMs > Date.now()) {
      return cached.result;
    }
  }

  try {
    let record = await ensureSiteConfigRecord();
    if (
      record.scheduledVersionId &&
      record.scheduledPublishAt &&
      record.scheduledPublishAt.getTime() <= Date.now()
    ) {
      const didPromote = await promoteDueScheduledVersionIfNeeded(record.id);
      if (didPromote) {
        const refreshed = await prisma.cmsSiteConfig.findUnique({ where: { id: record.id } });
        if (refreshed) record = refreshed;
      }
    }

    if (includeDraft) {
      const draftCandidateId =
        record.draftVersionId || record.scheduledVersionId || record.publishedVersionId;
      if (draftCandidateId) {
        const draftVersion = await prisma.cmsConfigVersion.findUnique({
          where: { id: draftCandidateId },
        });
        if (draftVersion) {
          return {
            config: parseStoredSiteConfig(draftVersion.dataJson),
            source: draftVersion.id === record.publishedVersionId ? "published" : "draft",
            versionId: draftVersion.id,
            versionNumber: draftVersion.versionNumber,
            updatedAt: draftVersion.createdAt.toISOString(),
            scheduledPublishAt: record.scheduledPublishAt?.toISOString() ?? null,
          };
        }
      }
    }

    const publishedVersion = record.publishedVersionId
      ? await prisma.cmsConfigVersion.findUnique({
          where: { id: record.publishedVersionId },
        })
      : null;

    const result: EffectiveSiteConfigResult = publishedVersion
      ? {
          config: parseStoredSiteConfig(publishedVersion.dataJson),
          source: "published",
          versionId: publishedVersion.id,
          versionNumber: publishedVersion.versionNumber,
          updatedAt: (publishedVersion.publishedAt ?? publishedVersion.createdAt).toISOString(),
          scheduledPublishAt: record.scheduledPublishAt?.toISOString() ?? null,
        }
      : {
          config: DEFAULT_SITE_CONFIG,
          source: "default",
          versionId: null,
          versionNumber: 1,
          updatedAt: new Date().toISOString(),
          scheduledPublishAt: null,
        };

    // Overlay live SystemModule states onto legacy featureFlags so there is a single source of truth
    try {
      const { states } = await getModuleStates();
      const nextFlags = { ...result.config.featureFlags };
      for (const def of MODULE_REGISTRY) {
        if (!def.legacyCmsFlagKey) continue;
        const key = def.legacyCmsFlagKey as keyof SiteConfigData["featureFlags"];
        if (key in nextFlags) {
          const modState = states[def.id];
          nextFlags[key] = !modState || modState.status !== "disabled";
        }
      }
      result.config = { ...result.config, featureFlags: nextFlags };
    } catch {
      // Non-fatal fallback: keep CMS snapshot flags
    }

    // Cap cache lifetime so scheduled publications activate right on time without external cron
    const nowMs = Date.now();
    const nextScheduleMs = record.scheduledPublishAt?.getTime();
    const expiresAtMs =
      nextScheduleMs && nextScheduleMs > nowMs
        ? Math.min(nowMs + IN_MEMORY_CACHE_TTL_MS, nextScheduleMs)
        : nowMs + IN_MEMORY_CACHE_TTL_MS;

    globalForCmsCache.__yekhooneCmsPublishedCache = { result, expiresAtMs };
    return result;
  } catch (error) {
    console.error("getEffectiveSiteConfig fallback to DEFAULT_SITE_CONFIG:", error);
    return {
      config: DEFAULT_SITE_CONFIG,
      source: "default",
      versionId: null,
      versionNumber: 1,
      updatedAt: new Date().toISOString(),
      scheduledPublishAt: null,
    };
  }
}

/**
 * Convenience helper for APIs enforcing live feature flags server-side.
 * Delegates to the unified SystemModule engine.
 */
export async function isCmsFeatureEnabled(
  flagKey: keyof SiteConfigData["featureFlags"]
): Promise<boolean> {
  const mappedModuleId = LEGACY_FLAG_TO_MODULE_ID[flagKey];
  if (mappedModuleId) {
    const access = await checkModuleAccess(mappedModuleId, {
      isAdmin: false,
      write: true,
    });
    return access.allowed;
  }
  const { config } = await getEffectiveSiteConfig({ includeDraft: false });
  return config.featureFlags[flagKey];
}

/**
 * Loads the complete Admin CMS Studio payload (published, draft, scheduled, version history, media assets).
 */
export async function getAdminCmsState() {
  let record = await ensureSiteConfigRecord();
  if (
    record.scheduledVersionId &&
    record.scheduledPublishAt &&
    record.scheduledPublishAt.getTime() <= Date.now()
  ) {
    const didPromote = await promoteDueScheduledVersionIfNeeded(record.id);
    if (didPromote) {
      const refreshed = await prisma.cmsSiteConfig.findUnique({ where: { id: record.id } });
      if (refreshed) record = refreshed;
    }
  }

  const [versions, mediaAssets] = await Promise.all([
    prisma.cmsConfigVersion.findMany({
      where: { configId: record.id },
      orderBy: { versionNumber: "desc" },
      take: 40,
    }),
    prisma.cmsMediaAsset.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  const publishedVersion =
    versions.find((v) => v.id === record.publishedVersionId) ??
    versions.find((v) => v.status === "published") ??
    null;
  const draftVersion = record.draftVersionId
    ? versions.find((v) => v.id === record.draftVersionId) ?? null
    : null;
  const scheduledVersion = record.scheduledVersionId
    ? versions.find((v) => v.id === record.scheduledVersionId) ?? null
    : null;

  const publishedConfig = publishedVersion
    ? parseStoredSiteConfig(publishedVersion.dataJson)
    : DEFAULT_SITE_CONFIG;
  const activeDraftConfig = draftVersion
    ? parseStoredSiteConfig(draftVersion.dataJson)
    : scheduledVersion
    ? parseStoredSiteConfig(scheduledVersion.dataJson)
    : publishedConfig;

  const mapVersionSummary = (v: (typeof versions)[number]) => {
    let changedSections: CmsConfigSectionKey[] = [];
    try {
      const parsed = v.changedSectionsJson ? JSON.parse(v.changedSectionsJson) : [];
      if (Array.isArray(parsed)) changedSections = parsed as CmsConfigSectionKey[];
    } catch {}
    return {
      id: v.id,
      versionNumber: v.versionNumber,
      status: v.status,
      changeNote: v.changeNote,
      changedSections,
      authorId: v.authorId,
      authorName: v.authorName,
      authorAdminRole: v.authorAdminRole,
      scheduledFor: v.scheduledFor?.toISOString() ?? null,
      publishedAt: v.publishedAt?.toISOString() ?? null,
      createdAt: v.createdAt.toISOString(),
      data: parseStoredSiteConfig(v.dataJson),
    };
  };

  return {
    publishedVersion: publishedVersion ? mapVersionSummary(publishedVersion) : null,
    draftVersion: draftVersion ? mapVersionSummary(draftVersion) : null,
    scheduledVersion: scheduledVersion ? mapVersionSummary(scheduledVersion) : null,
    scheduledPublishAt: record.scheduledPublishAt?.toISOString() ?? null,
    publishedConfig,
    draftConfig: activeDraftConfig,
    versions: versions.map(mapVersionSummary),
    mediaAssets: mediaAssets.map((a) => ({
      id: a.id,
      url: a.url,
      filename: a.filename,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      altText: a.altText,
      category: a.category,
      uploadedByName: a.uploadedByName,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

function checkSectionEditPermissions(
  adminRole: AdminRole,
  changedSections: CmsConfigSectionKey[]
): string | null {
  const unauthorized = changedSections.filter((section) => !canEditCmsSection(adminRole, section));
  if (unauthorized.length === 0) return null;
  const labels = unauthorized.map((s) => CMS_SECTION_LABELS[s] || s).join("، ");
  return `نقش مدیریتی شما مجاز به ویرایش بخش(های) «${labels}» نیست.`;
}

/**
 * Saves or updates the active CMS draft with strict validation, field-level RBAC, and AuditLog.
 */
export async function saveSiteConfigDraft(params: {
  input: unknown;
  changeNote?: string;
  actor: CmsActor;
}): Promise<
  | { ok: true; versionId: string; versionNumber: number; changedSections: CmsConfigSectionKey[]; config: SiteConfigData }
  | { ok: false; status: number; error: string }
> {
  const record = await ensureSiteConfigRecord();

  const [publishedRow, existingDraftRow] = await Promise.all([
    record.publishedVersionId
      ? prisma.cmsConfigVersion.findUnique({ where: { id: record.publishedVersionId } })
      : null,
    record.draftVersionId
      ? prisma.cmsConfigVersion.findUnique({ where: { id: record.draftVersionId } })
      : null,
  ]);

  const publishedConfig = publishedRow
    ? parseStoredSiteConfig(publishedRow.dataJson)
    : DEFAULT_SITE_CONFIG;
  const baseForEdit = existingDraftRow
    ? parseStoredSiteConfig(existingDraftRow.dataJson)
    : publishedConfig;

  const { data: sanitized, errors } = validateAndSanitizeSiteConfig(params.input, baseForEdit);
  if (errors.length > 0) {
    return { ok: false, status: 400, error: errors[0] };
  }

  // Enforce section-level RBAC against BOTH current draft baseline and published config
  const changedVsBaseline = computeChangedSections(baseForEdit, sanitized);
  const changedVsPublished = computeChangedSections(publishedConfig, sanitized);
  const permError = checkSectionEditPermissions(params.actor.adminRole, changedVsBaseline);
  if (permError) {
    return { ok: false, status: 403, error: permError };
  }

  const cleanNote =
    typeof params.changeNote === "string" ? params.changeNote.trim().slice(0, 240) || null : null;

  const saved = await prisma.$transaction(async (tx) => {
    // If an active mutable draft already exists and isn't published/scheduled, update it in place;
    // otherwise allocate a new versionNumber snapshot.
    if (existingDraftRow && existingDraftRow.status === "draft") {
      return tx.cmsConfigVersion.update({
        where: { id: existingDraftRow.id },
        data: {
          dataJson: JSON.stringify(sanitized),
          changeNote: cleanNote ?? existingDraftRow.changeNote,
          changedSectionsJson: JSON.stringify(changedVsPublished),
          authorId: params.actor.id,
          authorName: params.actor.fullName,
          authorAdminRole: params.actor.adminRole,
        },
      });
    }

    const latest = await tx.cmsConfigVersion.findFirst({
      where: { configId: record.id },
      orderBy: { versionNumber: "desc" },
      select: { versionNumber: true },
    });
    const nextVersionNumber = (latest?.versionNumber ?? 0) + 1;

    const created = await tx.cmsConfigVersion.create({
      data: {
        configId: record.id,
        versionNumber: nextVersionNumber,
        status: "draft",
        dataJson: JSON.stringify(sanitized),
        changeNote: cleanNote || "ذخیره پیش‌نویس جدید تنظیمات سایت",
        changedSectionsJson: JSON.stringify(changedVsPublished),
        authorId: params.actor.id,
        authorName: params.actor.fullName,
        authorAdminRole: params.actor.adminRole,
      },
    });

    await tx.cmsSiteConfig.update({
      where: { id: record.id },
      data: { draftVersionId: created.id },
    });

    return created;
  });

  await recordAuditLog({
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    actorRole: `admin:${params.actor.adminRole}`,
    action: "CMS_SITE_CONFIG_DRAFT_SAVE",
    targetType: "CmsConfigVersion",
    targetId: saved.id,
    details: {
      versionNumber: saved.versionNumber,
      changedSections: changedVsPublished,
      changeNote: saved.changeNote,
    },
  });

  return {
    ok: true,
    versionId: saved.id,
    versionNumber: saved.versionNumber,
    changedSections: changedVsPublished,
    config: sanitized,
  };
}

/**
 * Publishes immediately (`mode: "now"`) or schedules (`mode: "schedule"`) the active draft (or inline config).
 */
export async function publishOrScheduleSiteConfig(params: {
  mode: "now" | "schedule";
  scheduledPublishAt?: string | null;
  input?: unknown;
  changeNote?: string;
  actor: CmsActor;
}): Promise<
  | {
      ok: true;
      mode: "now" | "schedule";
      versionId: string;
      versionNumber: number;
      scheduledPublishAt: string | null;
      changedSections: CmsConfigSectionKey[];
    }
  | { ok: false; status: number; error: string }
> {
  // If inline payload was passed, persist/validate draft first under section-level RBAC
  if (params.input !== undefined) {
    const saved = await saveSiteConfigDraft({
      input: params.input,
      changeNote: params.changeNote,
      actor: params.actor,
    });
    if (!saved.ok) return saved;
  }

  const record = await ensureSiteConfigRecord();
  const [publishedRow, draftRow] = await Promise.all([
    record.publishedVersionId
      ? prisma.cmsConfigVersion.findUnique({ where: { id: record.publishedVersionId } })
      : null,
    record.draftVersionId
      ? prisma.cmsConfigVersion.findUnique({ where: { id: record.draftVersionId } })
      : null,
  ]);

  if (!draftRow) {
    return {
      ok: false,
      status: 400,
      error: "پیش‌نویسی برای انتشار وجود ندارد. ابتدا تغییرات خود را ذخیره کنید.",
    };
  }

  const publishedConfig = publishedRow
    ? parseStoredSiteConfig(publishedRow.dataJson)
    : DEFAULT_SITE_CONFIG;
  const draftConfig = parseStoredSiteConfig(draftRow.dataJson);
  const changedSections = computeChangedSections(publishedConfig, draftConfig);

  // Enforce publishing RBAC based on exact diff vs live published config
  if (!canPublishCmsSections(params.actor.adminRole, changedSections)) {
    return {
      ok: false,
      status: 403,
      error:
        "نقش مدیریتی شما مجاز به انتشار این تغییرات (مانند حالت تعمیرات، کلیدهای قابلیت یا بخش‌های خارج از حیطه سئو) نیست.",
    };
  }

  const cleanNote =
    typeof params.changeNote === "string" && params.changeNote.trim()
      ? params.changeNote.trim().slice(0, 240)
      : draftRow.changeNote;

  if (params.mode === "schedule") {
    if (!params.scheduledPublishAt) {
      return { ok: false, status: 400, error: "تاریخ و ساعت زمان‌بندی انتشار الزامی است." };
    }
    const targetDate = new Date(params.scheduledPublishAt);
    if (Number.isNaN(targetDate.getTime())) {
      return { ok: false, status: 400, error: "فرمت تاریخ زمان‌بندی انتشار نامعتبر است." };
    }
    const nowMs = Date.now();
    if (targetDate.getTime() < nowMs + 3_000) {
      return {
        ok: false,
        status: 400,
        error: "زمان انتشار زمان‌بندی‌شده باید حداقل چند ثانیه در آینده باشد.",
      };
    }
    if (targetDate.getTime() > nowMs + 365 * 24 * 60 * 60 * 1000) {
      return {
        ok: false,
        status: 400,
        error: "حداکثر افق زمان‌بندی انتشار یک سال آینده است.",
      };
    }

    const scheduled = await prisma.$transaction(async (tx) => {
      // Archive any previously scheduled version
      if (record.scheduledVersionId && record.scheduledVersionId !== draftRow.id) {
        await tx.cmsConfigVersion.updateMany({
          where: { id: record.scheduledVersionId, status: "scheduled" },
          data: { status: "archived" },
        });
      }

      const updated = await tx.cmsConfigVersion.update({
        where: { id: draftRow.id },
        data: {
          status: "scheduled",
          changeNote: cleanNote || "نسخه زمان‌بندی‌شده برای انتشار خودکار",
          changedSectionsJson: JSON.stringify(changedSections),
          scheduledFor: targetDate,
          authorId: params.actor.id,
          authorName: params.actor.fullName,
          authorAdminRole: params.actor.adminRole,
        },
      });

      await tx.cmsSiteConfig.update({
        where: { id: record.id },
        data: {
          scheduledVersionId: updated.id,
          scheduledPublishAt: targetDate,
          draftVersionId: null,
        },
      });

      return updated;
    });

    invalidateSiteConfigCache();

    await recordAuditLog({
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      actorRole: `admin:${params.actor.adminRole}`,
      action: "CMS_SITE_CONFIG_SCHEDULE",
      targetType: "CmsConfigVersion",
      targetId: scheduled.id,
      details: {
        versionNumber: scheduled.versionNumber,
        scheduledPublishAt: targetDate.toISOString(),
        changedSections,
        changeNote: scheduled.changeNote,
      },
    });

    return {
      ok: true,
      mode: "schedule",
      versionId: scheduled.id,
      versionNumber: scheduled.versionNumber,
      scheduledPublishAt: targetDate.toISOString(),
      changedSections,
    };
  }

  // Immediate Publish
  const now = new Date();
  const published = await prisma.$transaction(async (tx) => {
    if (record.publishedVersionId && record.publishedVersionId !== draftRow.id) {
      await tx.cmsConfigVersion.updateMany({
        where: { id: record.publishedVersionId, status: "published" },
        data: { status: "archived" },
      });
    }

    const updated = await tx.cmsConfigVersion.update({
      where: { id: draftRow.id },
      data: {
        status: "published",
        changeNote: cleanNote || "انتشار مستقیم تنظیمات سایت",
        changedSectionsJson: JSON.stringify(changedSections),
        publishedAt: now,
        scheduledFor: null,
        authorId: params.actor.id,
        authorName: params.actor.fullName,
        authorAdminRole: params.actor.adminRole,
      },
    });

    await tx.cmsSiteConfig.update({
      where: { id: record.id },
      data: {
        publishedVersionId: updated.id,
        draftVersionId: null,
      },
    });

    return updated;
  });

  triggerNextRevalidation();

  await recordAuditLog({
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    actorRole: `admin:${params.actor.adminRole}`,
    action: "CMS_SITE_CONFIG_PUBLISH",
    targetType: "CmsConfigVersion",
    targetId: published.id,
    details: {
      versionNumber: published.versionNumber,
      changedSections,
      changeNote: published.changeNote,
      maintenanceEnabled: draftConfig.maintenance.enabled,
    },
  });

  return {
    ok: true,
    mode: "now",
    versionId: published.id,
    versionNumber: published.versionNumber,
    scheduledPublishAt: null,
    changedSections,
  };
}

/**
 * Cancels an active scheduled release without deleting its historical snapshot.
 */
export async function cancelScheduledSiteConfig(actor: CmsActor): Promise<
  | { ok: true; cancelledVersionNumber: number }
  | { ok: false; status: number; error: string }
> {
  const record = await ensureSiteConfigRecord();
  if (!record.scheduledVersionId) {
    return { ok: false, status: 400, error: "هیچ انتشار زمان‌بندی‌شده فعالی یافت نشد." };
  }

  const scheduledRow = await prisma.cmsConfigVersion.findUnique({
    where: { id: record.scheduledVersionId },
  });
  if (!scheduledRow) {
    return { ok: false, status: 404, error: "نسخه زمان‌بندی‌شده یافت نشد." };
  }

  const publishedRow = record.publishedVersionId
    ? await prisma.cmsConfigVersion.findUnique({ where: { id: record.publishedVersionId } })
    : null;
  const changedSections = computeChangedSections(
    publishedRow ? parseStoredSiteConfig(publishedRow.dataJson) : DEFAULT_SITE_CONFIG,
    parseStoredSiteConfig(scheduledRow.dataJson)
  );

  if (!canPublishCmsSections(actor.adminRole, changedSections)) {
    return {
      ok: false,
      status: 403,
      error: "نقش مدیریتی شما مجاز به لغو این انتشار زمان‌بندی‌شده نیست.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.cmsConfigVersion.update({
      where: { id: scheduledRow.id },
      data: { status: "archived" },
    });
    await tx.cmsSiteConfig.update({
      where: { id: record.id },
      data: {
        scheduledVersionId: null,
        scheduledPublishAt: null,
      },
    });
  });

  invalidateSiteConfigCache();

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: `admin:${actor.adminRole}`,
    action: "CMS_SITE_CONFIG_SCHEDULE_CANCEL",
    targetType: "CmsConfigVersion",
    targetId: scheduledRow.id,
    details: {
      cancelledVersionNumber: scheduledRow.versionNumber,
    },
  });

  return { ok: true, cancelledVersionNumber: scheduledRow.versionNumber };
}

/**
 * Non-destructive 1-click rollback: creates a brand-new immutable published snapshot
 * copying the chosen historical version's dataJson.
 */
export async function rollbackSiteConfigVersion(params: {
  targetVersionId: string;
  changeNote?: string;
  actor: CmsActor;
}): Promise<
  | {
      ok: true;
      newVersionId: string;
      newVersionNumber: number;
      restoredFromVersionNumber: number;
      changedSections: CmsConfigSectionKey[];
    }
  | { ok: false; status: number; error: string }
> {
  const record = await ensureSiteConfigRecord();
  const targetRow = await prisma.cmsConfigVersion.findFirst({
    where: {
      id: params.targetVersionId,
      configId: record.id,
    },
  });

  if (!targetRow) {
    return { ok: false, status: 404, error: "نسخه انتخاب‌شده در تاریخچه یافت نشد." };
  }

  const publishedRow = record.publishedVersionId
    ? await prisma.cmsConfigVersion.findUnique({ where: { id: record.publishedVersionId } })
    : null;

  const currentPublishedConfig = publishedRow
    ? parseStoredSiteConfig(publishedRow.dataJson)
    : DEFAULT_SITE_CONFIG;
  const targetConfig = parseStoredSiteConfig(targetRow.dataJson);
  const changedSections = computeChangedSections(currentPublishedConfig, targetConfig);

  // Enforce RBAC on rollback diff (e.g. non-super-admins cannot toggle maintenance/flags via rollback)
  if (!canPublishCmsSections(params.actor.adminRole, changedSections)) {
    return {
      ok: false,
      status: 403,
      error:
        "بازگردانی به این نسخه باعث تغییر در بخش‌های حساس (حالت تعمیرات یا کلیدهای قابلیت) می‌شود که فقط برای مدیر ارشد کل مجاز است.",
    };
  }

  const now = new Date();
  const cleanNote =
    typeof params.changeNote === "string" && params.changeNote.trim()
      ? params.changeNote.trim().slice(0, 240)
      : `بازگردانی ۱ کلیکی به نسخه v${targetRow.versionNumber}`;

  const created = await prisma.$transaction(async (tx) => {
    const latest = await tx.cmsConfigVersion.findFirst({
      where: { configId: record.id },
      orderBy: { versionNumber: "desc" },
      select: { versionNumber: true },
    });
    const nextVersionNumber = (latest?.versionNumber ?? 0) + 1;

    if (record.publishedVersionId) {
      await tx.cmsConfigVersion.updateMany({
        where: { id: record.publishedVersionId, status: "published" },
        data: { status: "archived" },
      });
    }

    const newVersion = await tx.cmsConfigVersion.create({
      data: {
        configId: record.id,
        versionNumber: nextVersionNumber,
        status: "published",
        dataJson: JSON.stringify(targetConfig),
        changeNote: cleanNote,
        changedSectionsJson: JSON.stringify(changedSections),
        authorId: params.actor.id,
        authorName: params.actor.fullName,
        authorAdminRole: params.actor.adminRole,
        publishedAt: now,
      },
    });

    await tx.cmsSiteConfig.update({
      where: { id: record.id },
      data: {
        publishedVersionId: newVersion.id,
        draftVersionId: null,
      },
    });

    return newVersion;
  });

  triggerNextRevalidation();

  await recordAuditLog({
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    actorRole: `admin:${params.actor.adminRole}`,
    action: "CMS_SITE_CONFIG_ROLLBACK",
    targetType: "CmsConfigVersion",
    targetId: created.id,
    details: {
      newVersionNumber: created.versionNumber,
      restoredFromVersionId: targetRow.id,
      restoredFromVersionNumber: targetRow.versionNumber,
      changedSections,
      changeNote: cleanNote,
    },
  });

  return {
    ok: true,
    newVersionId: created.id,
    newVersionNumber: created.versionNumber,
    restoredFromVersionNumber: targetRow.versionNumber,
    changedSections,
  };
}
