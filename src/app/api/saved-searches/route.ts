import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const savedSearches = await prisma.savedSearch.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });

    const parsed = savedSearches.map((s) => {
      let filters: Record<string, unknown> = {};
      try {
        filters = JSON.parse(s.filtersJson);
      } catch {
        filters = {};
      }
      return {
        id: s.id,
        title: s.title,
        filters,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt
      };
    });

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

    const body = await request.json();
    const { title, filters } = body;

    if (!filters || typeof filters !== "object") {
      return NextResponse.json({ error: "فیلترهای جستجو نامعتبر است." }, { status: 400 });
    }

    // Auto-generate title if missing or empty
    let finalTitle = typeof title === "string" ? title.trim() : "";
    if (!finalTitle) {
      const parts: string[] = [];
      if (filters.district && filters.district !== "همه") parts.push(filters.district);
      if (filters.propertyType && filters.propertyType !== "همه") parts.push(filters.propertyType);
      if (filters.dealType && filters.dealType !== "all") {
        const dealNames: Record<string, string> = {
          buy: "خرید",
          sale: "فروش",
          rent: "رهن و اجاره",
          barter: "تهاتر",
          partnership: "مشارکت"
        };
        parts.push(dealNames[filters.dealType] || filters.dealType);
      }
      if (filters.search) parts.push(`«${filters.search.slice(0, 15)}»`);

      finalTitle = parts.length > 0 ? parts.join(" - ") : "جستجوی ذخیره‌شده";
    }

    if (finalTitle.length > 120) {
      finalTitle = finalTitle.slice(0, 120);
    }

    const savedSearch = await prisma.savedSearch.create({
      data: {
        userId: user.id,
        title: finalTitle,
        filtersJson: JSON.stringify(filters)
      }
    });

    return NextResponse.json({
      success: true,
      message: "جستجو با موفقیت در حساب کاربری شما ذخیره شد.",
      savedSearch: {
        id: savedSearch.id,
        title: savedSearch.title,
        filters,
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

    const body = await request.json();
    const { id, title } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "شناسه جستجو الزامی است." }, { status: 400 });
    }

    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    if (!trimmedTitle || trimmedTitle.length < 1) {
      return NextResponse.json({ error: "عنوان جستجو نمی‌تواند خالی باشد." }, { status: 400 });
    }

    const result = await prisma.savedSearch.updateMany({
      where: {
        id,
        userId: user.id
      },
      data: {
        title: trimmedTitle.slice(0, 120)
      }
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "جستجوی مورد نظر یافت نشد یا دسترسی غیرمجاز است." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "عنوان جستجو با موفقیت به‌روزرسانی شد.",
      id,
      title: trimmedTitle.slice(0, 120)
    });
  } catch (error) {
    console.error("PATCH /api/saved-searches error:", error);
    return NextResponse.json({ error: "خطا در ویرایش عنوان جستجو" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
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
