import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import {
  isValidModuleId,
  isValidModuleStatus,
  MODULE_BY_ID,
} from "@yekhoone/shared";
import {
  applyModulePreset,
  getModuleLiveStats,
  getModuleStates,
  type ModulePresetKey,
  updateModuleState,
} from "@/lib/modules/moduleService";

export async function GET() {
  try {
    const auth = await requireAdminPermission("modules:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [snapshot, liveStats, recentLogs] = await Promise.all([
      getModuleStates(),
      getModuleLiveStats(),
      prisma.auditLog.findMany({
        where: { targetType: "SystemModule" },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    return NextResponse.json({
      success: true,
      version: snapshot.version,
      updatedAt: snapshot.updatedAt,
      modules: snapshot.states,
      liveStats,
      recentLogs: recentLogs.map((l) => ({
        id: l.id,
        actorName: l.actorName,
        action: l.action,
        targetId: l.targetId,
        details: l.details,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/admin/modules error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت وضعیت ماژول‌های سیستم" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission("modules:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => null)) as {
      preset?: string;
      moduleId?: string;
      status?: string;
      customMessage?: string | null;
      adminBypass?: boolean;
    } | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
    }

    const actor = {
      id: auth.user.id,
      fullName: auth.user.fullName,
      adminRole: auth.user.adminRole,
    };

    if (body.preset) {
      const validPresets: readonly ModulePresetKey[] = [
        "all_enabled",
        "emergency_readonly",
        "minimal_core",
      ];
      if (!validPresets.includes(body.preset as ModulePresetKey)) {
        return NextResponse.json({ error: "الگوی درخواستی نامعتبر است." }, { status: 400 });
      }
      const presetRes = await applyModulePreset({
        preset: body.preset as ModulePresetKey,
        actor,
      });
      if (!presetRes.ok) {
        return NextResponse.json({ error: presetRes.error }, { status: presetRes.status });
      }
      const [liveStats, recentLogs] = await Promise.all([
        getModuleLiveStats(),
        prisma.auditLog.findMany({
          where: { targetType: "SystemModule" },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      ]);
      return NextResponse.json({
        success: true,
        message: presetRes.message,
        version: presetRes.snapshot.version,
        updatedAt: presetRes.snapshot.updatedAt,
        modules: presetRes.snapshot.states,
        liveStats,
        recentLogs: recentLogs.map((l) => ({
          id: l.id,
          actorName: l.actorName,
          action: l.action,
          targetId: l.targetId,
          details: l.details,
          createdAt: l.createdAt.toISOString(),
        })),
      });
    }

    if (!body.moduleId || !isValidModuleId(body.moduleId)) {
      return NextResponse.json({ error: "شناسه ماژول نامعتبر است." }, { status: 400 });
    }

    if (body.status !== undefined && !isValidModuleStatus(body.status)) {
      return NextResponse.json({ error: "وضعیت ماژول نامعتبر است." }, { status: 400 });
    }

    const result = await updateModuleState({
      moduleId: body.moduleId,
      status: body.status,
      customMessage: body.customMessage,
      adminBypass: body.adminBypass,
      actor,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const def = MODULE_BY_ID[body.moduleId];
    const statusLabel =
      result.state.status === "enabled"
        ? "فعال"
        : result.state.status === "readonly"
        ? "فقط‌خواندنی"
        : "غیرفعال";

    const [liveStats, recentLogs] = await Promise.all([
      getModuleLiveStats(),
      prisma.auditLog.findMany({
        where: { targetType: "SystemModule" },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `تنظیمات ماژول «${def.label}» ذخیره شد (وضعیت: ${statusLabel}).`,
      version: result.snapshot.version,
      updatedAt: result.snapshot.updatedAt,
      modules: result.snapshot.states,
      liveStats,
      recentLogs: recentLogs.map((l) => ({
        id: l.id,
        actorName: l.actorName,
        action: l.action,
        targetId: l.targetId,
        details: l.details,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("PUT /api/admin/modules error:", error);
    return NextResponse.json(
      { error: "خطا در به‌روزرسانی وضعیت ماژول" },
      { status: 500 }
    );
  }
}
