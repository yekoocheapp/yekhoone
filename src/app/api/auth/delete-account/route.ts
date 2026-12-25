import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser, COOKIE_NAME, revokeSessionToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { cookies } from "next/headers";

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "شما وارد حساب کاربری خود نشده‌اید." }, { status: 401 });
    }

    if (user.role === "admin") {
      return NextResponse.json(
        { error: "حذف حساب‌های مدیریت از طریق وب مجاز نیست؛ از دستور CLI سرور (`npm run admin:manage`) استفاده کنید." },
        { status: 403 }
      );
    }

    const rateCheck = checkRateLimit(`delete-account:${user.id}`, 3, 60 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های حذف حساب بیش از حد مجاز است." },
        { status: 429 }
      );
    }

    // Require explicit confirmation header + body payload to guard against accidental/automated deletion (SEC-MED-07)
    const confirmHeader = request.headers.get("x-confirm-delete");
    const body = (await request.json().catch(() => ({}))) as { confirmDelete?: string };
    if (confirmHeader !== "true" || body.confirmDelete !== "DELETE_MY_ACCOUNT") {
      return NextResponse.json(
        { error: "برای حذف دائمی حساب کاربری، تأیید صریح الزامی است." },
        { status: 400 }
      );
    }

    // Revoke caller's session token server-side
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      revokeSessionToken(authHeader.slice(7).trim());
    }
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(COOKIE_NAME)?.value;
    if (cookieToken) {
      revokeSessionToken(cookieToken);
    }

    // Clean up non-cascading foreign key references atomically before deleting user
    await prisma.$transaction(async (tx) => {
      await tx.property.updateMany({
        where: { userId: user.id },
        data: { userId: null, moderationStatus: "suspended" }
      });

      await tx.agencyInvitation.updateMany({
        where: { acceptedById: user.id },
        data: { acceptedById: null }
      });

      await tx.user.delete({
        where: { id: user.id }
      });

      // Clean up orphaned agency if this deleted user was its sole remaining member with no properties
      if (user.agencyId) {
        const [remainingUsers, remainingProps] = await Promise.all([
          tx.user.count({ where: { agencyId: user.agencyId } }),
          tx.property.count({ where: { agencyId: user.agencyId } })
        ]);
        if (remainingUsers === 0 && remainingProps === 0) {
          await tx.agency.deleteMany({ where: { id: user.agencyId } });
        }
      }
    });

    const response = NextResponse.json({
      success: true,
      message: "حساب کاربری شما با موفقیت حذف گردید."
    });

    response.cookies.set(COOKIE_NAME, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(0)
    });

    return response;
  } catch (error: unknown) {
    console.error("Delete Account Error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام حذف حساب کاربری رخ داد." },
      { status: 500 }
    );
  }
}
