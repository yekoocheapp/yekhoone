import { revalidatePath, revalidateTag } from "next/cache";
import prisma from "@/lib/prisma";
import { recordAuditLog } from "@/lib/admin";
import type { AdminRole } from "@/lib/cms/permissions";
import {
  DEFAULT_MODULE_STATES,
  MODULE_BY_ID,
  MODULE_REGISTRY,
  type ModuleAccessResult,
  type ModuleId,
  type ModuleRuntimeState,
  type ModuleStateMap,
  type ModuleStatus,
  evaluateModuleAccess,
  isValidModuleId,
  isValidModuleStatus,
} from "@yekhoone/shared";

export const MODULES_CACHE_TAG = "system-modules";
const IN_MEMORY_TTL_MS = 5_000;

export type ModulePresetKey =
  | "all_enabled"
  | "emergency_readonly"
  | "minimal_core";

export interface ModulesSnapshot {
  states: ModuleStateMap;
  version: number;
  updatedAt: string;
}

export interface ModuleActor {
  id: string;
  fullName: string;
  adminRole: AdminRole;
}

interface CachedModulesEntry {
  snapshot: ModulesSnapshot;
  expiresAtMs: number;
}

const globalForModulesCache = globalThis as unknown as {
  __yekhooneModulesCache?: CachedModulesEntry | null;
  __yekhooneModulesVersion?: number;
};

function cloneDefaults(): ModuleStateMap {
  return JSON.parse(JSON.stringify(DEFAULT_MODULE_STATES)) as ModuleStateMap;
}

function nextVersion(): number {
  const next = (globalForModulesCache.__yekhooneModulesVersion ?? 1) + 1;
  globalForModulesCache.__yekhooneModulesVersion = next;
  return next;
}

export function invalidateModulesCache(): void {
  globalForModulesCache.__yekhooneModulesCache = null;
}

function triggerModulesRevalidation(): void {
  invalidateModulesCache();
  try {
    // Also clear CMS site-config cache because featureFlags overlay live SystemModule states
    const g = globalThis as unknown as { __yekhooneCmsPublishedCache?: unknown };
    g.__yekhooneCmsPublishedCache = null;
  } catch {
    // Safe no-op
  }
  try {
    revalidateTag(MODULES_CACHE_TAG, { expire: 0 });
    revalidateTag("cms-site-config", { expire: 0 });
  } catch {
    // Safe no-op outside Next.js request lifecycle
  }
  try {
    revalidatePath("/", "layout");
  } catch {
    // Safe no-op outside Next.js request lifecycle
  }
}

function sanitizeCustomMessage(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 240);
  return cleaned || null;
}

/**
 * Loads all 17 pluggable module states with a 5-second in-memory cache.
 * Fails open to DEFAULT_MODULE_STATES ("enabled") on unexpected DB error so rendering never breaks.
 */
export async function getModuleStates(): Promise<ModulesSnapshot> {
  const cached = globalForModulesCache.__yekhooneModulesCache;
  if (cached && cached.expiresAtMs > Date.now()) {
    return cached.snapshot;
  }

  try {
    const rows = await prisma.systemModule.findMany();
    const states = cloneDefaults();
    let latestMs = 0;

    for (const row of rows) {
      if (!isValidModuleId(row.id)) continue;
      const def = MODULE_BY_ID[row.id];
      let status: ModuleStatus = isValidModuleStatus(row.status)
        ? row.status
        : "enabled";
      if (status === "readonly" && !def.supportsReadOnly) {
        status = "disabled";
      }
      const rowMs = row.updatedAt ? row.updatedAt.getTime() : 0;
      if (rowMs > latestMs) latestMs = rowMs;

      states[row.id] = {
        id: row.id,
        status,
        customMessage: row.customMessage || null,
        adminBypass: Boolean(row.adminBypass),
        updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
        updatedByName: row.updatedByName || null,
      };
    }

    const version =
      globalForModulesCache.__yekhooneModulesVersion ??
      (latestMs > 0 ? Math.floor(latestMs / 1000) : 1);
    globalForModulesCache.__yekhooneModulesVersion = version;

    const snapshot: ModulesSnapshot = {
      states,
      version,
      updatedAt: latestMs > 0 ? new Date(latestMs).toISOString() : new Date().toISOString(),
    };

    globalForModulesCache.__yekhooneModulesCache = {
      snapshot,
      expiresAtMs: Date.now() + IN_MEMORY_TTL_MS,
    };
    return snapshot;
  } catch (error) {
    console.error("getModuleStates fallback to defaults:", error);
    return {
      states: cloneDefaults(),
      version: 1,
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function getModuleState(moduleId: ModuleId): Promise<ModuleRuntimeState> {
  const { states } = await getModuleStates();
  return states[moduleId] ?? DEFAULT_MODULE_STATES[moduleId];
}

export async function checkModuleAccess(
  moduleId: ModuleId,
  options?: { isAdmin?: boolean; write?: boolean }
): Promise<ModuleAccessResult> {
  const { states } = await getModuleStates();
  return evaluateModuleAccess(states, moduleId, options);
}

export async function updateModuleState(params: {
  moduleId: ModuleId;
  status?: ModuleStatus;
  customMessage?: string | null;
  adminBypass?: boolean;
  actor: ModuleActor;
}): Promise<
  | { ok: true; state: ModuleRuntimeState; snapshot: ModulesSnapshot }
  | { ok: false; status: number; error: string }
> {
  if (!isValidModuleId(params.moduleId)) {
    return { ok: false, status: 400, error: "شناسه ماژول نامعتبر است." };
  }

  const def = MODULE_BY_ID[params.moduleId];
  const existing = await prisma.systemModule.findUnique({
    where: { id: params.moduleId },
  });

  const nextStatus: ModuleStatus =
    params.status !== undefined
      ? params.status
      : existing && isValidModuleStatus(existing.status)
      ? existing.status
      : "enabled";

  if (!isValidModuleStatus(nextStatus)) {
    return { ok: false, status: 400, error: "وضعیت انتخاب‌شده نامعتبر است." };
  }

  if (nextStatus === "readonly" && !def.supportsReadOnly) {
    return {
      ok: false,
      status: 400,
      error: `ماژول «${def.label}» از حالت فقط‌خواندنی پشتیبانی نمی‌کند.`,
    };
  }

  const nextCustomMessage =
    params.customMessage !== undefined
      ? sanitizeCustomMessage(params.customMessage)
      : existing?.customMessage ?? null;

  const nextAdminBypass =
    typeof params.adminBypass === "boolean"
      ? params.adminBypass
      : existing
      ? existing.adminBypass
      : true;

  const previous = {
    status: existing?.status ?? "enabled",
    customMessage: existing?.customMessage ?? null,
    adminBypass: existing ? existing.adminBypass : true,
  };

  const saved = await prisma.systemModule.upsert({
    where: { id: params.moduleId },
    create: {
      id: params.moduleId,
      status: nextStatus,
      customMessage: nextCustomMessage,
      adminBypass: nextAdminBypass,
      updatedById: params.actor.id,
      updatedByName: params.actor.fullName,
    },
    update: {
      status: nextStatus,
      customMessage: nextCustomMessage,
      adminBypass: nextAdminBypass,
      updatedById: params.actor.id,
      updatedByName: params.actor.fullName,
    },
  });

  nextVersion();
  triggerModulesRevalidation();

  await recordAuditLog({
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    actorRole: `admin:${params.actor.adminRole}`,
    action: "SYSTEM_MODULE_UPDATED",
    targetType: "SystemModule",
    targetId: params.moduleId,
    details: {
      moduleLabel: def.label,
      previous,
      next: {
        status: saved.status,
        customMessage: saved.customMessage,
        adminBypass: saved.adminBypass,
      },
    },
  });

  const snapshot = await getModuleStates();
  return {
    ok: true,
    state: snapshot.states[params.moduleId],
    snapshot,
  };
}

export async function applyModulePreset(params: {
  preset: ModulePresetKey;
  actor: ModuleActor;
}): Promise<
  | { ok: true; message: string; snapshot: ModulesSnapshot }
  | { ok: false; status: number; error: string }
> {
  const { preset, actor } = params;
  const targets: Array<{ id: ModuleId; status: ModuleStatus; clearMessage?: boolean }> = [];
  let label = "";

  if (preset === "all_enabled") {
    label = "فعال‌سازی کامل تمامی ۱۷ ماژول";
    for (const def of MODULE_REGISTRY) {
      targets.push({ id: def.id, status: "enabled", clearMessage: true });
    }
  } else if (preset === "emergency_readonly") {
    label = "حالت فقط‌خواندنی اضطراری";
    const readOnlySet = new Set<ModuleId>([
      "propertySubmission",
      "liveChat",
      "neshasst",
      "agencies",
      "supportTickets",
    ]);
    for (const id of readOnlySet) {
      targets.push({ id, status: "readonly" });
    }
    targets.push({ id: "payments", status: "disabled" });
  } else if (preset === "minimal_core") {
    label = "حالت هسته حداقلی (سبک‌سازی)";
    const disableSet = new Set<ModuleId>([
      "neshasst",
      "liveChat",
      "mapAtlas",
      "barter",
      "partnership",
      "messengerBots",
      "mortgageCalculator",
      "savedSearches",
      "payments",
      "appDownloadPromo",
      "aiModeration",
    ]);
    for (const id of disableSet) {
      targets.push({ id, status: "disabled" });
    }
  } else {
    return { ok: false, status: 400, error: "پریست انتخاب‌شده نامعتبر است." };
  }

  await prisma.$transaction(
    targets.map((t) =>
      prisma.systemModule.upsert({
        where: { id: t.id },
        create: {
          id: t.id,
          status: t.status,
          customMessage: null,
          adminBypass: true,
          updatedById: actor.id,
          updatedByName: actor.fullName,
        },
        update: {
          status: t.status,
          ...(t.clearMessage ? { customMessage: null } : {}),
          updatedById: actor.id,
          updatedByName: actor.fullName,
        },
      })
    )
  );

  nextVersion();
  triggerModulesRevalidation();

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: `admin:${actor.adminRole}`,
    action: "SYSTEM_MODULE_PRESET_APPLIED",
    targetType: "SystemModule",
    targetId: preset,
    details: {
      preset,
      label,
      affectedCount: targets.length,
      changes: targets.map((t) => ({ id: t.id, status: t.status })),
    },
  });

  const snapshot = await getModuleStates();
  return {
    ok: true,
    message: `الگوی «${label}» با موفقیت روی ${targets.length} ماژول اعمال شد.`,
    snapshot,
  };
}

export async function getModuleLiveStats(): Promise<Partial<Record<ModuleId, { count: number; label: string }>>> {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    neshasstActive,
    chatActive24h,
    propsToday,
    agenciesCount,
    favoritesCount,
    savedSearchesCount,
    openReports,
    openTickets,
    activeBots,
  ] = await Promise.all([
    prisma.neshasstSession
      .count({ where: { status: { in: ["live", "scheduled"] } } })
      .catch(() => 0),
    prisma.chatConversation
      .count({ where: { updatedAt: { gte: since24h } } })
      .catch(() => 0),
    prisma.property
      .count({ where: { createdAt: { gte: since24h } } })
      .catch(() => 0),
    prisma.agency.count().catch(() => 0),
    prisma.favorite.count().catch(() => 0),
    prisma.savedSearch.count().catch(() => 0),
    prisma.report
      .count({ where: { status: { in: ["pending", "reviewing"] } } })
      .catch(() => 0),
    prisma.supportTicket
      .count({ where: { status: { in: ["open", "in_progress"] } } })
      .catch(() => 0),
    prisma.messengerConnection
      .count({ where: { isActive: true } })
      .catch(() => 0),
  ]);

  return {
    neshasst: { count: neshasstActive, label: "نشست زنده یا زمان‌بندی‌شده" },
    liveChat: { count: chatActive24h, label: "گفتگوی فعال ۲۴ ساعت اخیر" },
    propertySubmission: { count: propsToday, label: "آگهی ثبت‌شده ۲۴ ساعت اخیر" },
    agencies: { count: agenciesCount, label: "آژانس / دپارتمان ثبت‌شده" },
    favorites: { count: favoritesCount, label: "نشان‌شده فعال" },
    savedSearches: { count: savedSearchesCount, label: "جستجوی ذخیره‌شده" },
    reportsAndModeration: { count: openReports, label: "گزارش باز" },
    supportTickets: { count: openTickets, label: "تیکت در انتظار بررسی" },
    messengerBots: { count: activeBots, label: "اتصال فعال ربات" },
  };
}
