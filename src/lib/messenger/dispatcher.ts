import prisma from "@/lib/prisma";
import { resolveEitaaBroadcastChannels } from "./adapters/eitaa";
import { formatPropertyPostCard } from "./formatter";
import { doesPropertyMatchSearch, parseSavedSearchFilters } from "./matcher";
import { getMessengerAdapter, isSupportedMessengerPlatform } from "./registry";
import type {
  AlertChannel,
  MessengerPlatform,
  MessengerSendResult,
  MessengerTransportOverride,
  PropertyAlertSubject
} from "./types";

export interface DispatchAlertsOptions {
  /** For automated testing or previewing without external HTTP calls */
  transportOverride?: MessengerTransportOverride;
  /** Allow notifying the property's own author (useful for test scripts) */
  allowSelfAlert?: boolean;
  /** Skip official broadcast channels */
  skipChannelBroadcast?: boolean;
}

export interface DispatchAlertsSummary {
  propertyId: number;
  matchedSavedSearches: number;
  inAppSent: number;
  messengerSent: number;
  messengerSkipped: number;
  messengerFailed: number;
  channelBroadcastSent: number;
}

function parseNotifyChannels(raw?: string | null): Set<AlertChannel> {
  if (!raw) return new Set<AlertChannel>(["in_app", "telegram", "bale", "rubika"]);
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      return new Set<AlertChannel>(arr.map(String) as AlertChannel[]);
    }
  } catch {
    // fallback to default
  }
  return new Set<AlertChannel>(["in_app", "telegram", "bale", "rubika"]);
}

async function sendCardWithAdapter(
  platform: MessengerPlatform,
  recipientId: string,
  property: PropertyAlertSubject,
  cardOpts: {
    matchedSearchTitle?: string;
    savedSearchId?: string;
    isChannelBroadcast?: boolean;
  },
  transportOverride?: MessengerTransportOverride
): Promise<MessengerSendResult> {
  const card = formatPropertyPostCard(property, cardOpts);
  if (transportOverride?.sendPropertyCard) {
    return transportOverride.sendPropertyCard(platform, recipientId, card);
  }
  const adapter = getMessengerAdapter(platform);
  return adapter.sendPropertyCard(recipientId, card);
}

/**
 * Matches a newly published property against all active SavedSearches across YeKhoone,
 * sends in-app notifications + rich property cards to linked Telegram/Bale/Rubika/Eitaa
 * accounts with strict deduplication via AlertDeliveryLog, and optionally publishes to
 * official broadcast channels.
 */
export async function dispatchPropertyAlerts(
  property: PropertyAlertSubject,
  options: DispatchAlertsOptions = {}
): Promise<DispatchAlertsSummary> {
  const summary: DispatchAlertsSummary = {
    propertyId: property.id,
    matchedSavedSearches: 0,
    inAppSent: 0,
    messengerSent: 0,
    messengerSkipped: 0,
    messengerFailed: 0,
    channelBroadcastSent: 0
  };

  if (property.moderationStatus && property.moderationStatus !== "approved") {
    return summary;
  }

  // 1. Fetch all active SavedSearches with user's active messenger connections
  const activeSearches = await prisma.savedSearch.findMany({
    where: {
      isAlertEnabled: true,
      ...(options.allowSelfAlert || !property.userId
        ? {}
        : { userId: { not: property.userId } })
    },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          messengerConnections: {
            where: { isActive: true }
          }
        }
      }
    }
  });

  // Deduplicate per-user+platform if a user has multiple overlapping saved searches
  const notifiedUserPlatforms = new Set<string>();
  const pendingMessengerDeliveries: Array<{
    searchId: string;
    searchTitle: string;
    userId: string;
    platform: MessengerPlatform;
    externalChatId: string;
  }> = [];

  for (const search of activeSearches) {
    const filters = parseSavedSearchFilters(search.filtersJson);
    if (!doesPropertyMatchSearch(property, filters)) continue;

    summary.matchedSavedSearches += 1;
    const enabledChannels = parseNotifyChannels(search.notifyChannels);

    // 1a. In-app Notification
    if (enabledChannels.has("in_app")) {
      const inAppKey = `${search.userId}:in_app`;
      if (!notifiedUserPlatforms.has(inAppKey)) {
        const existingLog = await prisma.alertDeliveryLog.findUnique({
          where: {
            savedSearchId_propertyId_platform: {
              savedSearchId: search.id,
              propertyId: property.id,
              platform: "in_app"
            }
          }
        });

        if (!existingLog) {
          await prisma.$transaction([
            prisma.notification.create({
              data: {
                userId: search.userId,
                type: "saved_search_alert",
                title: `آگهی جدید مطابق «${search.title}»`,
                message: `${property.title} — ${property.city}، ${property.district} (${property.meters.toLocaleString("fa-IR")} متر)`,
                propertyId: property.id
              }
            }),
            prisma.alertDeliveryLog.create({
              data: {
                savedSearchId: search.id,
                userId: search.userId,
                propertyId: property.id,
                platform: "in_app",
                recipientId: search.userId,
                status: "sent"
              }
            })
          ]);
          notifiedUserPlatforms.add(inAppKey);
          summary.inAppSent += 1;
        }
      }
    }

    // 1b. Queue connected messenger deliveries for bounded concurrent dispatch (BUG-10)
    for (const conn of search.user.messengerConnections) {
      if (!isSupportedMessengerPlatform(conn.platform)) continue;
      const platform = conn.platform;
      if (!enabledChannels.has(platform)) continue;

      const dedupeKey = `${search.userId}:${platform}:${conn.externalChatId}`;
      if (notifiedUserPlatforms.has(dedupeKey)) continue;

      const existingLog = await prisma.alertDeliveryLog.findUnique({
        where: {
          savedSearchId_propertyId_platform: {
            savedSearchId: search.id,
            propertyId: property.id,
            platform
          }
        }
      });
      if (existingLog) continue;

      notifiedUserPlatforms.add(dedupeKey);
      pendingMessengerDeliveries.push({
        searchId: search.id,
        searchTitle: search.title,
        userId: search.userId,
        platform,
        externalChatId: conn.externalChatId
      });
    }
  }

  // Execute outbound messenger dispatches in bounded parallel batches (max 5 concurrent)
  const DISPATCH_CONCURRENCY = 5;
  for (let i = 0; i < pendingMessengerDeliveries.length; i += DISPATCH_CONCURRENCY) {
    const batch = pendingMessengerDeliveries.slice(i, i + DISPATCH_CONCURRENCY);
    await Promise.all(
      batch.map(async (job) => {
        const sendResult = await sendCardWithAdapter(
          job.platform,
          job.externalChatId,
          property,
          {
            matchedSearchTitle: job.searchTitle,
            savedSearchId: job.searchId
          },
          options.transportOverride
        );

        const status = sendResult.ok
          ? "sent"
          : sendResult.skipped
            ? "skipped"
            : "failed";

        try {
          await prisma.alertDeliveryLog.create({
            data: {
              savedSearchId: job.searchId,
              userId: job.userId,
              propertyId: property.id,
              platform: job.platform,
              recipientId: job.externalChatId,
              status,
              externalMessageId: sendResult.externalMessageId || null,
              errorMessage: sendResult.error || sendResult.reason || null
            }
          });
        } catch {
          // Ignore duplicate delivery log race
        }

        if (status === "sent") summary.messengerSent += 1;
        else if (status === "skipped") summary.messengerSkipped += 1;
        else summary.messengerFailed += 1;
      })
    );
  }

  // 2. Official Broadcast Channels (Telegram Channel, Bale Channel, Eitaa Province/Default Channels)
  if (!options.skipChannelBroadcast) {
    const channelTargets: Array<{ platform: MessengerPlatform; chatId: string }> = [];

    const tgChannel = process.env.TELEGRAM_CHANNEL_ID?.trim();
    if (tgChannel) channelTargets.push({ platform: "telegram", chatId: tgChannel });

    const baleChannel = process.env.BALE_CHANNEL_ID?.trim();
    if (baleChannel) channelTargets.push({ platform: "bale", chatId: baleChannel });

    const rubikaChannel = process.env.RUBIKA_CHANNEL_ID?.trim();
    if (rubikaChannel) channelTargets.push({ platform: "rubika", chatId: rubikaChannel });

    for (const eitaaChat of resolveEitaaBroadcastChannels(property.province, property.city)) {
      channelTargets.push({ platform: "eitaa", chatId: eitaaChat });
    }

    for (const target of channelTargets) {
      const alreadySent = await prisma.alertDeliveryLog.findFirst({
        where: {
          savedSearchId: null,
          propertyId: property.id,
          platform: target.platform,
          recipientId: target.chatId,
          status: "sent"
        }
      });
      if (alreadySent) continue;

      const res = await sendCardWithAdapter(
        target.platform,
        target.chatId,
        property,
        { isChannelBroadcast: true },
        options.transportOverride
      );

      if (!res.skipped) {
        await prisma.alertDeliveryLog.create({
          data: {
            savedSearchId: null,
            userId: null,
            propertyId: property.id,
            platform: target.platform,
            recipientId: target.chatId,
            status: res.ok ? "sent" : "failed",
            externalMessageId: res.externalMessageId || null,
            errorMessage: res.error || null
          }
        });
        if (res.ok) summary.channelBroadcastSent += 1;
      }
    }
  }

  return summary;
}
