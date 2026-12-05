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

    const parsedSearches = savedSearches.map((s) => {
      let filters = {};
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

    const body = await request.json();
    const { title, filters } = body;

    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    if (!trimmedTitle) {
      return NextResponse.json({ error: "عنوان جستجو الزامی است." }, { status: 400 });
    }
    if (trimmedTitle.length > 100) {
      return NextResponse.json({ error: "عنوان جستجو نمی‌تواند بیش از ۱۰۰ کاراکتر باشد." }, { status: 400 });
    }

    const sanitizedFilters = typeof filters === "object" && filters !== null ? filters : {};
    const filtersJson = JSON.stringify(sanitizedFilters);

    const created = await prisma.savedSearch.create({
      data: {
        userId: user.id,
        title: trimmedTitle,
        filtersJson
      }
    });

    return NextResponse.json({
      success: true,
      message: "جستجو با موفقیت ذخیره شد.",
      savedSearch: {
        id: created.id,
        title: created.title,
        filters: sanitizedFilters,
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

    const body = await request.json();
    const { id, title } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "شناسه جستجو نامعتبر است." }, { status: 400 });
    }

    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    if (!trimmedTitle) {
      return NextResponse.json({ error: "عنوان جدید نمی‌تواند خالی باشد." }, { status: 400 });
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
      data: { title: trimmedTitle }
    });

    let filters = {};
    try {
      filters = JSON.parse(updated.filtersJson);
    } catch {
      filters = {};
    }

    return NextResponse.json({
      success: true,
      message: "عنوان جستجو با موفقیت ویرایش شد.",
      savedSearch: {
        id: updated.id,
        title: updated.title,
        filters,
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
