import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/admin";
import { normalizeIranMobile } from "@/data/iranLocations";

function canonicalPhone(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("@")) return null;
  const norm = normalizeIranMobile(trimmed);
  return /^09\d{9}$/.test(norm) ? norm : null;
}

/**
 * GET /api/admin/evidence/dossier?key=u:...|p:...|c:...|e:...
 * Returns the complete chronological dossier for a single offender.
 */
export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const rawKey = searchParams.get("key")?.trim() || "";
    if (!rawKey || !rawKey.includes(":")) {
      return NextResponse.json({ error: "شناسه پرونده نامعتبر است." }, { status: 400 });
    }

    const sep = rawKey.indexOf(":");
    const prefix = rawKey.slice(0, sep);
    const value = rawKey.slice(sep + 1).trim();
    if (!value) {
      return NextResponse.json({ error: "مقدار شناسه پرونده خالی است." }, { status: 400 });
    }

    const evConditions: Array<Record<string, unknown>> = [];
    const blConditions: Array<Record<string, unknown>> = [];

    if (prefix === "u") {
      evConditions.push({ userId: value });
      blConditions.push({ userId: value });
    } else if (prefix === "p") {
      const phone = canonicalPhone(value) || value;
      evConditions.push({ userPhone: phone }, { userContact: phone });
      blConditions.push({ phone }, { contact: phone });
    } else if (prefix === "c") {
      const contact = value.toLowerCase();
      evConditions.push({ userContact: contact });
      blConditions.push({ contact });
    } else if (prefix === "e") {
      evConditions.push({ id: value });
      blConditions.push({ id: value });
    } else {
      return NextResponse.json({ error: "نوع شناسه پرونده نامعتبر است." }, { status: 400 });
    }

    const [evidence, blacklist] = await Promise.all([
      prisma.evidenceRecord.findMany({
        where: { OR: evConditions },
        orderBy: { createdAt: "desc" }
      }),
      prisma.blacklistedIdentifier.findFirst({
        where: { OR: blConditions },
        orderBy: { createdAt: "desc" }
      })
    ]);

    if (evidence.length === 0 && !blacklist) {
      return NextResponse.json({ error: "پرونده‌ای با این مشخصات یافت نشد." }, { status: 404 });
    }

    const first = evidence[0];
    const offender = {
      key: rawKey,
      userId: first?.userId || blacklist?.userId || null,
      fullName: first?.userFullName || blacklist?.userName || "کاربر متخلف",
      phone: canonicalPhone(first?.userPhone) || canonicalPhone(blacklist?.phone) || canonicalPhone(first?.userContact),
      contact: first?.userContact || blacklist?.contact || null,
      blacklist: blacklist
        ? {
            id: blacklist.id,
            isActive: blacklist.isActive,
            smsSent: blacklist.smsSent,
            reason: blacklist.reason,
            bannedBy: blacklist.bannedBy,
            createdAt: blacklist.createdAt.toISOString()
          }
        : null
    };

    return NextResponse.json({
      success: true,
      offender,
      evidence
    });
  } catch (error) {
    console.error("GET /api/admin/evidence/dossier error:", error);
    return NextResponse.json({ error: "خطا در واکشی پرونده متخلف" }, { status: 500 });
  }
}
