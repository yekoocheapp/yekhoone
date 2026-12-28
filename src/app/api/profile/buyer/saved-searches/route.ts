import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  ALL_ALERT_CHANNEL_IDS,
  DEFAULT_ALERT_CHANNELS,
  normalizeSavedFilterCriteria,
  serializeCriteriaForStorage
} from "@/lib/savedFilters";

const ALLOWED_CHANNELS = new Set<string>(ALL_ALERT_CHANNEL_IDS);

function parseNotifyChannels(raw?: string | null): string[] {
  if (!raw) return [...DEFAULT_ALERT_CHANNELS];
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return arr.map(String).filter((c) => ALLOWED_CHANNELS.has(c));
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_ALERT_CHANNELS];
}

function sanitizeNotifyChannels(input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  return Array.from(
    new Set(input.map((c) => String(c).toLowerCase()).filter((c) => ALLOWED_CHANNELS.has(c)))
  );
}

function safeParseFilters(raw: string): Record<string, unknown> {
  try {
    return normalizeSavedFilterCriteria(JSON.parse(raw)) as Record<string, unknown>;
  } catch {
    return normalizeSavedFilterCriteria({}) as Record<string, unknown>;
  }
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("savedSearches", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const savedSearches = await prisma.savedSearch.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });

    const parsedSearches = savedSearches.map((s) => ({
      id: s.id,
      title: s.title,
      filters: safeParseFilters(s.filtersJson),
      isAlertEnabled: s.isAlertEnabled,
      notifyChannels: parseNotifyChannels(s.notifyChannels),
      createdAt: s.createdAt,
      updatedAt: s.updatedAt
    }));

    return NextResponse.json({
      success: true,
      savedSearches: parsedSearches
    });
  } catch (error) {
    console.error("GET /api/profile/buyer/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در دریافت جستجوهای ذخیره‌شده" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("savedSearches", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const body = await request.json();
    const { title, filters, isAlertEnabled, notifyChannels } = body;

    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    if (!trimmedTitle) {
      return NextResponse.json({ error: "عنوان جستجو الزامی است." }, { status: 400 });
    }
    if (trimmedTitle.length > 120) {
      return NextResponse.json({ error: "عنوان جستجو نمی‌تواند بیش از ۱۲۰ کاراکتر باشد." }, { status: 400 });
    }

    const normalizedCriteria = normalizeSavedFilterCriteria(
      typeof filters === "object" && filters !== null ? filters : {}
    );
    const filtersJson = JSON.stringify(serializeCriteriaForStorage(normalizedCriteria));
    const sanitizedChannels = sanitizeNotifyChannels(notifyChannels) ?? [...DEFAULT_ALERT_CHANNELS];

    const created = await prisma.savedSearch.create({
      data: {
        userId: user.id,
        title: trimmedTitle,
        filtersJson,
        isAlertEnabled: isAlertEnabled === undefined ? true : Boolean(isAlertEnabled),
        notifyChannels: JSON.stringify(sanitizedChannels)
      }
    });

    return NextResponse.json({
      success: true,
      message: "جستجو با موفقیت ذخیره شد.",
      savedSearch: {
        id: created.id,
        title: created.title,
        filters: normalizedCriteria,
        isAlertEnabled: created.isAlertEnabled,
        notifyChannels: sanitizedChannels,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt
      }
    });
  } catch (error) {
    console.error("POST /api/profile/buyer/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در ذخیره جستجو" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("savedSearches", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const body = await request.json();
    const { id, title, filters, isAlertEnabled, notifyChannels } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "شناسه جستجو نامعتبر است." }, { status: 400 });
    }

    const updateData: {
      title?: string;
      filtersJson?: string;
      isAlertEnabled?: boolean;
      notifyChannels?: string;
    } = {};

    if (title !== undefined) {
      const trimmedTitle = typeof title === "string" ? title.trim() : "";
      if (!trimmedTitle) {
        return NextResponse.json({ error: "عنوان جدید نمی‌تواند خالی باشد." }, { status: 400 });
      }
      updateData.title = trimmedTitle.slice(0, 120);
    }

    if (filters !== undefined) {
      if (!filters || typeof filters !== "object") {
        return NextResponse.json({ error: "فیلترهای جستجو نامعتبر است." }, { status: 400 });
      }
      const normalized = normalizeSavedFilterCriteria(filters);
      updateData.filtersJson = JSON.stringify(serializeCriteriaForStorage(normalized));
    }

    if (isAlertEnabled !== undefined) {
      updateData.isAlertEnabled = Boolean(isAlertEnabled);
    }

    const sanitizedChannels = sanitizeNotifyChannels(notifyChannels);
    if (sanitizedChannels !== null) {
      updateData.notifyChannels = JSON.stringify(sanitizedChannels);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "هیچ فیلدی برای به‌روزرسانی ارسال نشده است." }, { status: 400 });
    }

    // Verify ownership
    const existing = await prisma.savedSearch.findFirst({
      where: { id, userId: user.id }
    });
    if (!existing) {
      return NextResponse.json({ error: "جستجوی مورد نظر یافت نشد یا متعلق به شما نیست." }, { status: 404 });
    }

    const updated = await prisma.savedSearch.update({
      where: { id },
      data: updateData
    });

    return NextResponse.json({
      success: true,
      message: "جستجوی ذخیره‌شده با موفقیت ویرایش شد.",
      savedSearch: {
        id: updated.id,
        title: updated.title,
        filters: safeParseFilters(updated.filtersJson),
        isAlertEnabled: updated.isAlertEnabled,
        notifyChannels: parseNotifyChannels(updated.notifyChannels),
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt
      }
    });
  } catch (error) {
    console.error("PATCH /api/profile/buyer/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در ویرایش جستجو" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const modBlock = await requireModule("savedSearches", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    let id: string | null = null;
    const { searchParams } = new URL(request.url);
    const paramId = searchParams.get("id");

    if (paramId) {
      id = paramId;
    } else {
      try {
        const body = await request.json();
        id = body?.id || null;
      } catch {
        // Body might be empty
      }
    }

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "شناسه جستجو نامعتبر است." }, { status: 400 });
    }

    // Check ownership before deletion
    const existing = await prisma.savedSearch.findFirst({
      where: { id, userId: user.id }
    });
    if (!existing) {
      return NextResponse.json({ error: "جستجوی مورد نظر یافت نشد یا متعلق به شما نیست." }, { status: 404 });
    }

    await prisma.savedSearch.delete({
      where: { id }
    });

    return NextResponse.json({
      success: true,
      message: "جستجوی ذخیره‌شده با موفقیت حذف شد.",
      id
    });
  } catch (error) {
    console.error("DELETE /api/profile/buyer/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در حذف جستجو" }, { status: 500 });
  }
}
