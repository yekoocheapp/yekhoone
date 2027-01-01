export type MessengerPlatform = "telegram" | "bale" | "whatsapp" | "eitaa";

export type AlertChannel = "in_app" | MessengerPlatform;

export const ALL_MESSENGER_PLATFORMS: MessengerPlatform[] = [
  "telegram",
  "bale",
  "whatsapp",
  "eitaa"
];

export const DEFAULT_NOTIFY_CHANNELS: AlertChannel[] = [
  "in_app",
  "telegram",
  "bale",
  "whatsapp"
];

export interface ParsedSavedSearchFilters {
  province?: string;
  city?: string;
  district?: string;
  districts?: string[];
  municipalDistrict?: number;
  dealType?: string;
  propertyType?: string;
  search?: string;
  minMeters?: number;
  maxMeters?: number;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  onlyVirtualTour?: boolean;
  postKind?: string;
}

export interface PropertyAlertSubject {
  id: number;
  slug?: string;
  title: string;
  province: string;
  city: string;
  district: string;
  address: string;
  type: string; // sale, rent, barter, partnership
  propertyType: string;
  meters: number;
  bedrooms: number;
  floor?: number;
  totalFloors?: number;
  age?: number;
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  hasBalcony?: boolean;
  hasVirtualTour?: boolean;
  isBarter?: boolean;
  isPartnership?: boolean;
  isVerified?: boolean;
  images?: string | string[];
  tags?: string | string[];
  description?: string;
  lat?: number;
  lng?: number;
  moderationStatus?: string;
  postKind?: string;
  userId?: string | null;
  agencyName?: string | null;
  barterTerms?: {
    targetAssetLabel?: string | null;
    cashDeltaTomans?: string | null;
    isDirectSwap?: boolean;
  } | null;
  partnershipTerms?: {
    ownerSharePercent?: number;
    builderSharePercent?: number;
    belaAvazTomans?: string | null;
  } | null;
}

export interface InlineActionButton {
  text: string;
  url?: string;
  callbackData?: string;
}

export interface FormattedPropertyMessage {
  title: string;
  captionHtml: string;
  captionPlain: string;
  photoUrl: string | null;
  propertyUrl: string;
  mapUrl: string;
  openPropertyUrl?: string;
  openMapUrl?: string;
  buttons: InlineActionButton[][];
}

export interface MessengerSendResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  externalMessageId?: string;
  error?: string;
  raw?: unknown;
}

export interface PlatformReadinessStatus {
  platform: MessengerPlatform;
  label: string;
  configured: boolean;
  botUsername: string | null;
  driver: string;
  supportsTwoWay: boolean;
  channelBroadcastConfigured: boolean;
  setupHint: string;
}

export interface MessengerTransportOverride {
  sendPropertyCard?: (
    platform: MessengerPlatform,
    recipientId: string,
    card: FormattedPropertyMessage
  ) => Promise<MessengerSendResult>;
  sendText?: (
    platform: MessengerPlatform,
    recipientId: string,
    text: string,
    opts?: { parseMode?: "HTML" | "plain"; buttons?: InlineActionButton[][] }
  ) => Promise<MessengerSendResult>;
}

export interface MessengerAdapter {
  readonly platform: MessengerPlatform;
  isConfigured(): boolean;
  getStatus(): PlatformReadinessStatus;
  buildDeepLink(code: string): string | null;
  sendText(
    recipientId: string,
    text: string,
    opts?: { parseMode?: "HTML" | "plain"; buttons?: InlineActionButton[][] }
  ): Promise<MessengerSendResult>;
  sendPropertyCard(
    recipientId: string,
    card: FormattedPropertyMessage
  ): Promise<MessengerSendResult>;
}
