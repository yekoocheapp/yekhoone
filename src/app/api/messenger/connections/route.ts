import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createMessengerLinkToken,
  getAllPlatformStatuses
} from "@/lib/messenger";

const SAFE_EITAA_CHANNEL_RE = /^(?:@?[A-Za-z][A-Za-z0-9_]{2,63}|-?\d{4,20})$/;
const MAX_EITAA_CONNECTIONS_PER_USER = 3;

function parseChannelsJson(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return arr.map(String);
  } catch {
    // ignore
  }
  return ["in_app", "telegram", "bale", "whatsapp"];
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("messengerBots", {
      userRole: user.role,
      write: false,
    });
    if (modBlock) return modBlock;

    const [connections, savedSearches, recentDeliveries] = await Promise.all([
      prisma.messengerConnection.findMany({
        where: { userId: user.id },
        orderBy: { linkedAt: "desc" }
      }),
      prisma.savedSearch.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" }
      }),
      prisma.alertDeliveryLog.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          property: {
            select: { id: true, title: true, district: true, city: true }
          }
        }
      })
    ]);

    return NextResponse.json({
      success: true,
      platforms: getAllPlatformStatuses(),
      connections,
      savedSearches: savedSearches.map((s) => {
        let filters: Record<string, unknown> = {};
        try {
          filters = JSON.parse(s.filtersJson);
        } catch {
          filters = {};
        }
        return {
          id: s.id,
          title: s.title,
          filters,
          isAlertEnabled: s.isAlertEnabled,
          notifyChannels: parseChannelsJson(s.notifyChannels),
          createdAt: s.createdAt
        };
      }),
      recentDeliveries
    });
  } catch (error) {
    console.error("GET /api/messenger/connections error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اطلاعات اتصال پیام‌رسان‌ها" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("messengerBots", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const rateCheck = checkRateLimit(`messenger-conn:${user.id}`, 20, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های اتصال پیام‌رسان بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");
    const platform = String(body.platform || "").toLowerCase();

    if (action === "create_link") {
      if (!["telegram", "bale", "whatsapp"].includes(platform)) {
        return NextResponse.json(
          { error: "پلتفرم انتخابی برای اتصال با لینک معتبر نیست." },
          { status: 400 }
        );
      }

      const tokenInfo = await createMessengerLinkToken(
        user.id,
        platform as "telegram" | "bale" | "whatsapp"
      );

      return NextResponse.json({
        success: true,
        platform,
        ...tokenInfo
      });
    }

    if (action === "connect_direct") {
      if (platform === "eitaa") {
        const rawChannel = String(body.channelId || body.externalChatId || "").trim();
        if (!rawChannel || !SAFE_EITAA_CHANNEL_RE.test(rawChannel)) {
          return NextResponse.json(
            {
              error:
                "شناسه کانال یا گروه ایتا نامعتبر است (فرمت مجاز: @channel_name یا شناسه عددی معتبر ایتایار)."
            },
            { status: 400 }
          );
        }

        const existingConn = await prisma.messengerConnection.findUnique({
          where: {
            platform_externalChatId: {
              platform: "eitaa",
              externalChatId: rawChannel
            }
          }
        });

        // Ownership protection: never overwrite another user's linked Eitaa channel
        if (existingConn && existingConn.userId !== user.id) {
          return NextResponse.json(
            { error: "این کانال یا گروه ایتا قبلاً توسط کاربر دیگری متصل شده است." },
            { status: 409 }
          );
        }

        if (!existingConn) {
          const userEitaaCount = await prisma.messengerConnection.count({
            where: { userId: user.id, platform: "eitaa" }
          });
          if (userEitaaCount >= MAX_EITAA_CONNECTIONS_PER_USER) {
            return NextResponse.json(
              { error: "حداکثر ۳ کانال یا گروه ایتا برای هر حساب کاربری قابل اتصال است." },
              { status: 400 }
            );
          }
        }

        const safeLabel = String(body.label || rawChannel).trim().slice(0, 80);
        const connection = existingConn
          ? await prisma.messengerConnection.update({
              where: { id: existingConn.id },
              data: {
                displayLabel: safeLabel,
                isActive: true
              }
            })
          : await prisma.messengerConnection.create({
              data: {
                userId: user.id,
                platform: "eitaa",
                externalChatId: rawChannel,
                displayLabel: safeLabel,
                isActive: true,
                isVerified: false
              }
            });

        return NextResponse.json({
          success: true,
          message: "کانال ایتا با موفقیت متصل شد.",
          connection
        });
      }

      return NextResponse.json(
        { error: "اتصال مستقیم فقط برای کانال یا گروه ایتا پشتیبانی می‌شود." },
        { status: 400 }
      );
    }

    if (action === "toggle_active") {
      const id = String(body.id || "");
      const isActive = Boolean(body.isActive);
      if (!id) {
        return NextResponse.json({ error: "شناسه اتصال الزامی است." }, { status: 400 });
      }

      const result = await prisma.messengerConnection.updateMany({
        where: { id, userId: user.id },
        data: { isActive }
      });

      if (result.count === 0) {
        return NextResponse.json({ error: "اتصال مورد نظر یافت نشد." }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        id,
        isActive,
        message: isActive ? "ارسال هشدار در این پیام‌رسان فعال شد." : "ارسال هشدار موقتاً متوقف شد."
      });
    }

    return NextResponse.json({ error: "عملیات درخواستی نامعتبر است." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/messenger/connections error:", error);
    return NextResponse.json(
      { error: "خطا در مدیریت اتصال پیام‌رسان" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("messengerBots", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const rateCheck = checkRateLimit(`messenger-del:${user.id}`, 30, 15 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های قطع اتصال پیام‌رسان بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString() }
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const platform = searchParams.get("platform");

    if (!id && !platform) {
      return NextResponse.json(
        { error: "شناسه اتصال یا نام پلتفرم الزامی است." },
        { status: 400 }
      );
    }

    const deleted = await prisma.messengerConnection.deleteMany({
      where: {
        userId: user.id,
        ...(id ? { id } : {}),
        ...(platform ? { platform } : {})
      }
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "اتصال فعالی یافت نشد." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "اتصال پیام‌رسان با موفقیت قطع شد."
    });
  } catch (error) {
    console.error("DELETE /api/messenger/connections error:", error);
    return NextResponse.json(
      { error: "خطا در قطع اتصال پیام‌رسان" },
      { status: 500 }
    );
  }
}
