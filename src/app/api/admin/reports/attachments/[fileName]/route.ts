import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getPermissionsForAdminRole, resolveAdminRole } from "@/lib/cms/permissions";
import { isValidReportAttachmentName, parseAttachmentList, readPrivateReportImage } from "@/lib/reportEvidence";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileName: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const { fileName } = await params;
    if (!isValidReportAttachmentName(fileName)) {
      return NextResponse.json({ error: "نام فایل نامعتبر است." }, { status: 400 });
    }

    // Check if user is an authorized admin
    const adminRole = resolveAdminRole(
      user.role,
      (user as { adminRole?: string | null }).adminRole
    );
    const isAdminAllowed = Boolean(
      adminRole && getPermissionsForAdminRole(adminRole).includes("moderation:reports")
    );

    if (!isAdminAllowed) {
      // Allow ONLY the owner of a report or ticket containing this file to view their own attachment
      const [ownReport, ownTicket] = await Promise.all([
        prisma.report.findFirst({
          where: { reporterId: user.id, attachmentFiles: { contains: fileName } },
          select: { id: true, attachmentFiles: true },
        }),
        prisma.supportTicket.findFirst({
          where: { userId: user.id, attachmentFiles: { contains: fileName } },
          select: { id: true, attachmentFiles: true },
        }),
      ]);

      const ownsReportFile = ownReport
        ? parseAttachmentList(ownReport.attachmentFiles).includes(fileName)
        : false;
      const ownsTicketFile = ownTicket
        ? parseAttachmentList(ownTicket.attachmentFiles).includes(fileName)
        : false;

      if (!ownsReportFile && !ownsTicketFile) {
        return NextResponse.json({ error: "دسترسی غیرمجاز به مدرک خصوصی." }, { status: 403 });
      }
    }

    const file = await readPrivateReportImage(fileName);
    if (!file) {
      return NextResponse.json({ error: "فایل مدرک یافت نشد." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports/attachments/[fileName] error:", error);
    return NextResponse.json({ error: "خطا در خواندن فایل مدرک" }, { status: 500 });
  }
}
