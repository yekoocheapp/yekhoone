import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import { normalizeIranMobile } from "@/data/iranLocations";
import { sendAccountBanLegalNoticeSms } from "@/lib/sms";
import { notifyOffenderNetwork } from "@/lib/offenderNetworkAlerts";

export interface OffenderPostSummary {
  key: string;
  userId: string | null;
  fullName: string;
  phone: string | null;
  contact: string | null;
  evidenceCount: number;
  imageCount: number;
  textCount: number;
  violationTypes: string[];
  latestIncidentAt: string;
  firstIncidentAt: string;
  maxNsfwScore: number | null;
  blacklist: {
    id: string;
    isActive: boolean;
    smsSent: boolean;
    reason: string;
    bannedBy: string;
    createdAt: string;
  } | null;
}

function canonicalPhone(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("@")) return null;
  const norm = normalizeIranMobile(trimmed);
  return /^09\d{9}$/.test(norm) ? norm : null;
}

export function buildOffenderKey(input: {
  userId?: string | null;
  phone?: string | null;
  contact?: string | null;
  fallbackId?: string;
}): string {
  if (input.userId) return `u:${input.userId}`;
  const phone = canonicalPhone(input.phone) || canonicalPhone(input.contact);
  if (phone) return `p:${phone}`;
  if (input.contact) return `c:${input.contact.trim().toLowerCase()}`;
  return `e:${input.fallbackId || "unknown"}`;
}

export async function GET() {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [evidence, blacklist] = await Promise.all([
      prisma.evidenceRecord.findMany({
        orderBy: { createdAt: "desc" },
        take: 400
      }),
      prisma.blacklistedIdentifier.findMany({
        orderBy: { createdAt: "desc" },
        take: 400
      })
    ]);

    const map = new Map<string, OffenderPostSummary>();

    const ensureEntry = (key: string, seed: {
      userId: string | null;
      fullName: string;
      phone: string | null;
      contact: string | null;
      at: string;
    }): OffenderPostSummary => {
      const existing = map.get(key);
      if (existing) return existing;
      const created: OffenderPostSummary = {
        key,
        userId: seed.userId,
        fullName: seed.fullName,
        phone: seed.phone,
        contact: seed.contact,
        evidenceCount: 0,
        imageCount: 0,
        textCount: 0,
        violationTypes: [],
        latestIncidentAt: seed.at,
        firstIncidentAt: seed.at,
        maxNsfwScore: null,
        blacklist: null
      };
      map.set(key, created);
      return created;
    };

    for (const ev of evidence) {
      const phone = canonicalPhone(ev.userPhone) || canonicalPhone(ev.userContact);
      const key = buildOffenderKey({
        userId: ev.userId,
        phone,
        contact: ev.userContact,
        fallbackId: ev.id
      });
      const atIso = ev.createdAt.toISOString();
      const entry = ensureEntry(key, {
        userId: ev.userId,
        fullName: ev.userFullName || "کاربر متخلف",
        phone,
        contact: ev.userContact,
        at: atIso
      });

      if (entry.fullName === "کاربر متخلف" && ev.userFullName) entry.fullName = ev.userFullName;
      if (!entry.phone && phone) entry.phone = phone;
      if (!entry.contact && ev.userContact) entry.contact = ev.userContact;
      if (!entry.userId && ev.userId) entry.userId = ev.userId;

      entry.evidenceCount += 1;
      if (ev.fileName) entry.imageCount += 1;
      if (ev.textSnapshot) entry.textCount += 1;
      if (!entry.violationTypes.includes(ev.violationType)) {
        entry.violationTypes.push(ev.violationType);
      }
      if (typeof ev.nsfwScore === "number") {
        entry.maxNsfwScore =
          entry.maxNsfwScore === null ? ev.nsfwScore : Math.max(entry.maxNsfwScore, ev.nsfwScore);
      }
      if (atIso > entry.latestIncidentAt) entry.latestIncidentAt = atIso;
      if (atIso < entry.firstIncidentAt) entry.firstIncidentAt = atIso;
    }

    for (const bl of blacklist) {
      const phone = canonicalPhone(bl.phone) || canonicalPhone(bl.contact);
      const key = buildOffenderKey({
        userId: bl.userId,
        phone,
        contact: bl.contact,
        fallbackId: bl.id
      });

      let target = map.get(key);
      if (!target) {
        for (const candidate of map.values()) {
          if (
            (bl.userId && candidate.userId === bl.userId) ||
            (phone && candidate.phone === phone) ||
            (bl.contact && candidate.contact === bl.contact)
          ) {
            target = candidate;
            break;
          }
        }
      }

      if (!target) {
        target = ensureEntry(key, {
          userId: bl.userId,
          fullName: bl.userName || "کاربر مسدودشده",
          phone,
          contact: bl.contact,
          at: bl.createdAt.toISOString()
        });
      }

      if (bl.userName && (target.fullName === "کاربر متخلف" || !target.fullName)) {
        target.fullName = bl.userName;
      }

      if (!target.blacklist || (bl.isActive && !target.blacklist.isActive)) {
        target.blacklist = {
          id: bl.id,
          isActive: bl.isActive,
          smsSent: bl.smsSent,
          reason: bl.reason,
          bannedBy: bl.bannedBy,
          createdAt: bl.createdAt.toISOString()
        };
      }
    }

    const offenders = Array.from(map.values()).sort((a, b) =>
      b.latestIncidentAt.localeCompare(a.latestIncidentAt)
    );

    return NextResponse.json({
      success: true,
      offenders,
      evidenceCount: evidence.length,
      activeBlacklistCount: blacklist.filter((b) => b.isActive).length
    });
  } catch (error) {
    console.error("GET /api/admin/evidence error:", error);
    return NextResponse.json({ error: "خطا در واکشی پرونده متخلفان" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      action?: "send_sms" | "unban" | "blacklist";
      phone?: string | null;
      contact?: string | null;
      userId?: string | null;
      userName?: string | null;
      blacklistId?: string | null;
      reason?: string | null;
    };

    const action = body.action;
    if (!action || !["send_sms", "unban", "blacklist"].includes(action)) {
      return NextResponse.json({ error: "عملیات درخواستی نامعتبر است." }, { status: 400 });
    }

    const phone = canonicalPhone(body.phone) || canonicalPhone(body.contact);
    const normContact = body.contact
      ? body.contact.includes("@")
        ? body.contact.trim().toLowerCase()
        : normalizeIranMobile(body.contact.trim())
      : phone;

    if (action === "send_sms") {
      if (!phone) {
        return NextResponse.json(
          { error: "شماره موبایل معتبر برای ارسال پیامک هشدار ثبت نشده است." },
          { status: 400 }
        );
      }

      const smsRes = await sendAccountBanLegalNoticeSms({ phone });
      if (!smsRes.delivered) {
        return NextResponse.json(
          { error: smsRes.error || "ارسال پیامک هشدار ناموفق بود." },
          { status: 502 }
        );
      }

      await prisma.blacklistedIdentifier.updateMany({
        where: {
          OR: [{ phone }, ...(normContact ? [{ contact: normContact }] : []), ...(body.userId ? [{ userId: body.userId }] : [])]
        },
        data: { smsSent: true }
      });

      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: auth.user.role,
        action: "LEGAL_WARNING_SMS_SENT",
        targetType: "User",
        targetId: body.userId || phone,
        details: { phone, provider: smsRes.provider }
      });

      return NextResponse.json({
        success: true,
        provider: smsRes.provider,
        message:
          smsRes.provider === "dev"
            ? "پیامک هشدار حقوقی در حالت آزمایشی (dev) در کنسول سرور ثبت شد."
            : "پیامک هشدار حقوقی با موفقیت ارسال شد."
      });
    }

    const manageAuth = await requireAdminPermission("users:manage");
    if (manageAuth.error || !manageAuth.user) {
      return NextResponse.json({ error: manageAuth.error }, { status: manageAuth.status });
    }

    if (action === "unban") {
      const target = body.blacklistId
        ? await prisma.blacklistedIdentifier.findUnique({ where: { id: body.blacklistId } })
        : await prisma.blacklistedIdentifier.findFirst({
            where: {
              isActive: true,
              OR: [
                ...(phone ? [{ phone }] : []),
                ...(normContact ? [{ contact: normContact }] : []),
                ...(body.userId ? [{ userId: body.userId }] : [])
              ]
            }
          });

      if (!target) {
        return NextResponse.json({ error: "رکورد مسدودی فعالی برای این کاربر یافت نشد." }, { status: 404 });
      }

      await prisma.blacklistedIdentifier.update({
        where: { id: target.id },
        data: { isActive: false }
      });

      await recordAuditLog({
        actorId: manageAuth.user.id,
        actorName: manageAuth.user.fullName,
        actorRole: manageAuth.user.role,
        action: "BLACKLIST_REVOKE",
        targetType: "User",
        targetId: target.userId || target.phone || target.id,
        details: { blacklistId: target.id, phone: target.phone, contact: target.contact }
      });

      return NextResponse.json({
        success: true,
        message: "رفع مسدودیت انجام شد و حساب از لیست سیاه خارج گردید."
      });
    }

    if (!phone && !normContact && !body.userId) {
      return NextResponse.json({ error: "اطلاعات شناسایی کاربر برای مسدودسازی کافی نیست." }, { status: 400 });
    }

    if (body.userId) {
      const u = await prisma.user.findUnique({ where: { id: body.userId }, select: { role: true } });
      if (u?.role === "admin") {
        return NextResponse.json({ error: "امکان قرار دادن حساب مدیر سیستم در لیست سیاه وجود ندارد." }, { status: 403 });
      }
    }

    const existing = await prisma.blacklistedIdentifier.findFirst({
      where: {
        OR: [
          ...(phone ? [{ phone }] : []),
          ...(normContact ? [{ contact: normContact }] : []),
          ...(body.userId ? [{ userId: body.userId }] : [])
        ]
      }
    });

    const reasonText = body.reason?.trim() || "نقض قوانین و انتشار محتوای غیرمجاز";
    if (existing) {
      await prisma.blacklistedIdentifier.update({
        where: { id: existing.id },
        data: { isActive: true, reason: reasonText, bannedBy: manageAuth.user.fullName }
      });
    } else {
      await prisma.blacklistedIdentifier.create({
        data: {
          phone,
          contact: normContact,
          userId: body.userId || null,
          userName: body.userName || null,
          reason: reasonText,
          bannedBy: manageAuth.user.fullName,
          isActive: true,
          smsSent: false
        }
      });
    }

    let suspendedOtherListings = 0;
    let notifiedAgencyManagers = 0;
    let notifiedRecentContacts = 0;

    if (body.userId) {
      await prisma.refreshToken.updateMany({
        where: { userId: body.userId, revokedAt: null },
        data: { revokedAt: new Date() }
      });

      const netRes = await notifyOffenderNetwork({
        offenderUserId: body.userId,
        offenderFullName: body.userName || "کاربر",
        adminActor: {
          id: manageAuth.user.id,
          fullName: manageAuth.user.fullName,
          role: manageAuth.user.role
        },
        suspendOtherListings: true
      });
      suspendedOtherListings = netRes.suspendedOtherListings;
      notifiedAgencyManagers = netRes.notifiedAgencyManagers;
      notifiedRecentContacts = netRes.notifiedRecentContacts;
    }

    await recordAuditLog({
      actorId: manageAuth.user.id,
      actorName: manageAuth.user.fullName,
      actorRole: manageAuth.user.role,
      action: "BLACKLIST_ADD",
      targetType: "User",
      targetId: body.userId || phone || normContact || "unknown",
      details: {
        phone,
        contact: normContact,
        reason: reasonText,
        suspendedOtherListings,
        notifiedAgencyManagers,
        notifiedRecentContacts
      }
    });

    const parts = ["کاربر و شماره تماس در لیست سیاه مسدود شدند"];
    if (suspendedOtherListings > 0) {
      parts.push(`${suspendedOtherListings} آگهی فعال دیگر موقتاً تعلیق شد`);
    }
    if (notifiedAgencyManagers + notifiedRecentContacts > 0) {
      parts.push(`به ${notifiedAgencyManagers} مدیر آژانس و ${notifiedRecentContacts} مخاطب ۷ روز اخیر اعلان امنیتی بی‌طرف ارسال شد`);
    }

    return NextResponse.json({
      success: true,
      message: parts.join("؛ ") + "."
    });
  } catch (error) {
    console.error("POST /api/admin/evidence error:", error);
    return NextResponse.json({ error: "خطا در اجرای عملیات پرونده" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission("users:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as { blacklistId?: string };
    const id = typeof body.blacklistId === "string" ? body.blacklistId.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "شناسه رکورد لیست سیاه الزامی است." }, { status: 400 });
    }

    const item = await prisma.blacklistedIdentifier.findUnique({ where: { id } });
    if (!item) {
      return NextResponse.json({ error: "رکورد لیست سیاه یافت نشد." }, { status: 404 });
    }

    await prisma.blacklistedIdentifier.update({
      where: { id },
      data: { isActive: false }
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "BLACKLIST_REVOKE",
      targetType: "User",
      targetId: item.userId || item.phone || item.id,
      details: { blacklistId: item.id, phone: item.phone, contact: item.contact }
    });

    return NextResponse.json({
      success: true,
      message: "رفع مسدودیت انجام شد و این شماره از لیست سیاه خارج گردید."
    });
  } catch (error) {
    console.error("DELETE /api/admin/evidence error:", error);
    return NextResponse.json({ error: "خطا در رفع مسدودیت" }, { status: 500 });
  }
}
