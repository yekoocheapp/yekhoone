import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مشاهده لیست کاربران مسدودشده، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const rows = await prisma.userBlock.findMany({
      where: { blockerId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        blocked: {
          select: {
            id: true,
            fullName: true,
            role: true
          }
        }
      }
    });

    const blockedUsers = rows.map((row) => ({
      id: row.blocked.id,
      fullName: row.blocked.fullName,
      role: row.blocked.role,
      blockedAt: row.createdAt.toISOString()
    }));

    return NextResponse.json({
      success: true,
      blockedUserIds: blockedUsers.map((u) => u.id),
      blockedUsers
    });
  } catch (error) {
    console.error("GET /api/chat/blocks error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت لیست کاربران مسدودشده" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای مسدود کردن کاربر، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    const rate = checkRateLimit(`chat-block:${user.id}`, 30, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های مسدودسازی بیش از سقف مجاز است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const targetUserId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const reason =
      typeof body?.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 300)
        : null;

    if (!targetUserId) {
      return NextResponse.json({ error: "شناسه کاربر نامعتبر است." }, { status: 400 });
    }

    if (targetUserId === user.id) {
      return NextResponse.json(
        { error: "امکان مسدود کردن حساب کاربری خودتان وجود ندارد." },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true }
    });

    if (!target) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }

    await prisma.userBlock.upsert({
      where: {
        blockerId_blockedId: {
          blockerId: user.id,
          blockedId: targetUserId
        }
      },
      create: {
        blockerId: user.id,
        blockedId: targetUserId,
        reason
      },
      update: {
        reason
      }
    });

    return NextResponse.json({
      success: true,
      isBlocked: true,
      userId: targetUserId
    });
  } catch (error) {
    console.error("POST /api/chat/blocks error:", error);
    return NextResponse.json(
      { error: "خطا در مسدود کردن کاربر" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای رفع مسدودیت کاربر، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("liveChat", { userRole: user.role, write: true });
    if (modBlock) return modBlock;

    let targetUserId = "";
    const { searchParams } = new URL(request.url);
    const paramId = searchParams.get("userId");
    if (paramId && paramId.trim()) {
      targetUserId = paramId.trim();
    } else {
      const body = await request.json().catch(() => ({}));
      if (typeof body?.userId === "string" && body.userId.trim()) {
        targetUserId = body.userId.trim();
      }
    }

    if (!targetUserId) {
      return NextResponse.json({ error: "شناسه کاربر نامعتبر است." }, { status: 400 });
    }

    await prisma.userBlock.deleteMany({
      where: {
        blockerId: user.id,
        blockedId: targetUserId
      }
    });

    return NextResponse.json({
      success: true,
      isBlocked: false,
      userId: targetUserId
    });
  } catch (error) {
    console.error("DELETE /api/chat/blocks error:", error);
    return NextResponse.json(
      { error: "خطا در رفع مسدودیت کاربر" },
      { status: 500 }
    );
  }
}
