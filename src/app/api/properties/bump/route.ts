import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "در سامانه «یه خونه» قابلیت نردبان دستی برای هیچ کاربری وجود ندارد؛ جایگاه آگهی‌ها صرفاً بر اساس الگوریتم عدالت شایسته‌محور تعیین می‌شود."
    },
    { status: 403 }
  );
}
