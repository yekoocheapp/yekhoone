import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser, COOKIE_NAME } from "@/lib/auth";
import { cookies } from "next/headers";

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "شما وارد حساب کاربری خود نشده‌اید." }, { status: 401 });
    }

    // Cascade delete related records or direct user deletion
    // Delete user in SQLite (relations with onDelete: Cascade will be cleaned up)
    await prisma.user.delete({
      where: { id: user.id }
    });

    // Clear session cookie
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);

    return NextResponse.json({
      success: true,
      message: "حساب کاربری شما با موفقیت حذف گردید."
    });
  } catch (error: any) {
    console.error("Delete Account Error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام حذف حساب کاربری رخ داد." },
      { status: 500 }
    );
  }
}
