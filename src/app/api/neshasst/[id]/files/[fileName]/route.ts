import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  authorizeNeshasstSession,
  readNeshasstDoc
} from "@/lib/neshasstAuth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileName: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const modBlock = await requireModule("neshasst", { userRole: user.role, write: false });
    if (modBlock) return modBlock;

    const { id, fileName } = await params;
    const auth = await authorizeNeshasstSession(id, user);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const file = await readNeshasstDoc(auth.session.id, fileName);
    if (!file) {
      return NextResponse.json({ error: "فایل مدرک یافت نشد." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    console.error("GET /api/neshasst/[id]/files/[fileName] error:", error);
    return NextResponse.json({ error: "خطا در دریافت فایل مدرک." }, { status: 500 });
  }
}
