import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { comparePassword, getCurrentUser, hashPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

function validateNewPassword(password: string, isAdmin: boolean): string | null {
  if (password.length > 128) {
    return "رمز عبور نباید بیش از ۱۲۸ کاراکتر باشد.";
  }
  if (isAdmin) {
    if (
      password.length < 14 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/\d/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      return "رمز عبور مدیریت باید حداقل ۱۴ کاراکتر و شامل حروف بزرگ، کوچک، عدد و کاراکتر ویژه باشد.";
    }
    return null;
  }
  if (password.length < 8) {
    return "رمز عبور باید حداقل ۸ کاراکتر باشد.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "رمز عبور باید حداقل شامل یک حرف انگلیسی و یک عدد باشد.";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای تغییر یا تعیین رمز عبور، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    if (user.role === "admin") {
      return NextResponse.json(
        { error: "تغییر رمز عبور حساب‌های مدیریت از طریق وب مجاز نیست؛ از دستور CLI سرور (`npm run admin:manage`) استفاده کنید." },
        { status: 403 }
      );
    }

    const rate = checkRateLimit(`profile-pwd:${user.id}`, 10, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های تغییر رمز بیش از سقف مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rate.resetMs / 1000).toString() },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };

    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const isAdmin = user.role === "admin";
    const currentlyHasPassword = Boolean((user as { hasPassword?: boolean }).hasPassword);

    const pwdError = validateNewPassword(newPassword, isAdmin);
    if (pwdError) {
      return NextResponse.json({ error: pwdError }, { status: 400 });
    }

    // Standard users with hasPassword=false (mobile OTP signups) can set their initial password without currentPassword
    if (currentlyHasPassword || isAdmin) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: "وارد کردن رمز عبور فعلی الزامی است." },
          { status: 400 }
        );
      }
      const ok = await comparePassword(currentPassword, user.passwordHash);
      if (!ok) {
        return NextResponse.json(
          { error: "رمز عبور فعلی نادرست است." },
          { status: 401 }
        );
      }
    }

    const nextHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: nextHash,
        hasPassword: true,
      },
    });

    return NextResponse.json({
      success: true,
      hasPassword: true,
      message: currentlyHasPassword
        ? "رمز عبور شما با موفقیت تغییر یافت."
        : "رمز عبور با موفقیت تعیین شد. از این پس می‌توانید در وب با رمز عبور هم وارد شوید.",
    });
  } catch (error: unknown) {
    console.error("POST /api/profile/password error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیره رمز عبور. لطفاً دوباره تلاش کنید." },
      { status: 500 }
    );
  }
}
