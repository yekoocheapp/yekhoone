import prisma from "@/lib/prisma";

export interface MobilePushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

function isValidExpoToken(token: string): boolean {
  return (
    token.startsWith("ExponentPushToken[") ||
    token.startsWith("ExpoPushToken[")
  );
}

/**
 * Best-effort Expo Push Notification sender for Android & iOS.
 * Never throws so chat message persistence always succeeds even offline/local.
 */
export async function sendMobilePushNotification(
  userId: string,
  payload: MobilePushPayload
): Promise<void> {
  try {
    const records = await prisma.devicePushToken.findMany({
      where: { userId, isActive: true, provider: "expo" },
      select: { id: true, token: true },
    });

    const valid = records.filter((r) => isValidExpoToken(r.token));
    if (valid.length === 0) return;

    const messages = valid.map((r) => ({
      to: r.token,
      title: payload.title,
      body: payload.body,
      data: payload.data || {},
      sound: "default",
      priority: "high",
      channelId: "chat-messages",
    }));

    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return;
    const json = (await res.json().catch(() => null)) as {
      data?: Array<{ status?: string; details?: { error?: string } }>;
    } | null;

    if (!json?.data || !Array.isArray(json.data)) return;

    const staleIds: string[] = [];
    json.data.forEach((ticket, idx) => {
      if (
        ticket?.status === "error" &&
        ticket?.details?.error === "DeviceNotRegistered" &&
        valid[idx]
      ) {
        staleIds.push(valid[idx].id);
      }
    });

    if (staleIds.length > 0) {
      await prisma.devicePushToken
        .updateMany({
          where: { id: { in: staleIds } },
          data: { isActive: false },
        })
        .catch(() => undefined);
    }
  } catch {
    // Non-fatal: in-app notification watcher handles foreground/local delivery
  }
}
