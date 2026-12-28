import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import {
  ALL_ALERT_CHANNEL_IDS,
  DEFAULT_ALERT_CHANNELS,
  buildSavedFilterTitle,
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
    const parsed = JSON.parse(raw);
    return normalizeSavedFilterCriteria(parsed) as Record<string, unknown>;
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

    const parsed = savedSearches.map((s) => ({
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
      savedSearches: parsed
    });
  } catch (error) {
    console.error("GET /api/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست جستجوهای ذخیره‌شده" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const modBlock = await requireModule("savedSearches", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const rate = checkRateLimit(`saved-search-post:${user.id}`, 30, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد ذخیره جستجو بیش از سقف مجاز است. لطفاً کمی بعد تلاش کنید." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const existingCount = await prisma.savedSearch.count({ where: { userId: user.id } });
    if (existingCount >= 50) {
      return NextResponse.json(
        { error: "حداکثر ۵۰ فیلتر ذخیره‌شده برای هر حساب مجاز است. لطفاً ابتدا یکی از فیلترهای قدیمی را حذف کنید." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { title, filters, isAlertEnabled, notifyChannels } = body;

    if (!filters || typeof filters !== "object") {
      return NextResponse.json({ error: "فیلترهای جستجو نامعتبر است." }, { status: 400 });
    }

    const normalizedCriteria = normalizeSavedFilterCriteria(filters);
    const serializedFilters = serializeCriteriaForStorage(normalizedCriteria);

    const sanitizedChannels = sanitizeNotifyChannels(notifyChannels) ?? [...DEFAULT_ALERT_CHANNELS];

    let finalTitle = typeof title === "string" ? title.trim() : "";
    if (!finalTitle) {
      finalTitle = buildSavedFilterTitle(normalizedCriteria, normalizedCriteria.city);
    }

    if (finalTitle.length > 120) {
      finalTitle = finalTitle.slice(0, 120);
    }

    const savedSearch = await prisma.savedSearch.create({
      data: {
        userId: user.id,
        title: finalTitle,
        filtersJson: JSON.stringify(serializedFilters),
        isAlertEnabled: isAlertEnabled === undefined ? true : Boolean(isAlertEnabled),
        notifyChannels: JSON.stringify(sanitizedChannels)
      }
    });

    return NextResponse.json({
      success: true,
      message: "جستجو و گوش‌به‌زنگ هوشمند با موفقیت در حساب کاربری شما ذخیره شد.",
      savedSearch: {
        id: savedSearch.id,
        title: savedSearch.title,
        filters: normalizedCriteria,
        isAlertEnabled: savedSearch.isAlertEnabled,
        notifyChannels: sanitizedChannels,
        createdAt: savedSearch.createdAt,
        updatedAt: savedSearch.updatedAt
      }
    });
  } catch (error) {
    console.error("POST /api/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در ذخیره‌سازی جستجو" }, { status: 500 });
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

    const rate = checkRateLimit(`saved-search-patch:${user.id}`, 60, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های ویرایش بیش از سقف مجاز است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const body = await request.json();
    const { id, title, filters, isAlertEnabled, notifyChannels } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "شناسه جستجو الزامی است." }, { status: 400 });
    }

    const updateData: {
      title?: string;
      filtersJson?: string;
      isAlertEnabled?: boolean;
      notifyChannels?: string;
    } = {};

    if (title !== undefined) {
      const trimmedTitle = typeof title === "string" ? title.trim() : "";
      if (!trimmedTitle || trimmedTitle.length < 1) {
        return NextResponse.json({ error: "عنوان جستجو نمی‌تواند خالی باشد." }, { status: 400 });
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

    const result = await prisma.savedSearch.updateMany({
      where: {
        id,
        userId: user.id
      },
      data: updateData
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "جستجوی مورد نظر یافت نشد یا دسترسی غیرمجاز است." }, { status: 404 });
    }

    const updatedRecord = await prisma.savedSearch.findFirst({
      where: { id, userId: user.id }
    });

    const responseSavedSearch = updatedRecord
      ? {
          id: updatedRecord.id,
          title: updatedRecord.title,
          filters: safeParseFilters(updatedRecord.filtersJson),
          isAlertEnabled: updatedRecord.isAlertEnabled,
          notifyChannels: parseNotifyChannels(updatedRecord.notifyChannels),
          createdAt: updatedRecord.createdAt,
          updatedAt: updatedRecord.updatedAt
        }
      : null;

    return NextResponse.json({
      success: true,
      message: "تنظیمات جستجوی ذخیره‌شده با موفقیت به‌روزرسانی شد.",
      id,
      ...(responseSavedSearch ? { savedSearch: responseSavedSearch } : {}),
      ...(updateData.title !== undefined ? { title: updateData.title } : {}),
      ...(updateData.isAlertEnabled !== undefined ? { isAlertEnabled: updateData.isAlertEnabled } : {}),
      ...(sanitizedChannels !== null ? { notifyChannels: sanitizedChannels } : {})
    });
  } catch (error) {
    console.error("PATCH /api/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در ویرایش جستجوی ذخیره‌شده" }, { status: 500 });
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

    const rate = checkRateLimit(`saved-search-del:${user.id}`, 30, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های حذف بیش از سقف مجاز است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    let id: string | null = null;
    const { searchParams } = new URL(request.url);
    const paramId = searchParams.get("id");
    if (paramId) {
      id = paramId;
    } else {
      try {
        const body = await request.json();
        id = body?.id;
      } catch {}
    }

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "شناسه جستجو الزامی است." }, { status: 400 });
    }

    const result = await prisma.savedSearch.deleteMany({
      where: {
        id,
        userId: user.id
      }
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "جستجوی مورد نظر یافت نشد یا دسترسی غیرمجاز است." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      id,
      message: "جستجوی ذخیره‌شده با موفقیت حذف شد."
    });
  } catch (error) {
    console.error("DELETE /api/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در حذف جستجوی ذخیره‌شده" }, { status: 500 });
  }
}
