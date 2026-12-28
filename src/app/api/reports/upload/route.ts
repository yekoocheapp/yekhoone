import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_REPORT_ATTACHMENTS_COUNT,
  savePrivateReportImage,
} from "@/lib/reportEvidence";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای بارگذاری مدرک لطفاً ابتدا وارد حساب کاربری شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("reportsAndModeration", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const rate = checkRateLimit(`report-upload:${user.id}`, 12, 15 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد آپلود مدرک شما به سقف مجاز رسیده است. لطفاً کمی بعد تلاش کنید." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const rawFiles = formData.getAll("files");
    const singleFile = formData.get("file");
    const files: File[] = [];

    if (singleFile instanceof File) files.push(singleFile);
    for (const item of rawFiles) {
      if (item instanceof File) files.push(item);
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "هیچ فایل تصویری ارسال نشده است." }, { status: 400 });
    }
    if (files.length > MAX_REPORT_ATTACHMENTS_COUNT) {
      return NextResponse.json(
        { error: `حداکثر ${MAX_REPORT_ATTACHMENTS_COUNT} تصویر مدرک در هر درخواست مجاز است.` },
        { status: 400 }
      );
    }

    const saved = [];
    for (const f of files) {
      const result = await savePrivateReportImage(f);
      saved.push(result);
    }

    return NextResponse.json({
      success: true,
      files: saved,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "خطا در ذخیره‌سازی امن تصویر مدرک.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
