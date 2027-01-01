import { baleAdapter } from "./adapters/bale";
import { eitaaAdapter } from "./adapters/eitaa";
import { telegramAdapter } from "./adapters/telegram";
import { whatsappAdapter } from "./adapters/whatsapp";
import type {
  MessengerAdapter,
  MessengerPlatform,
  PlatformReadinessStatus
} from "./types";

const ADAPTER_MAP: Record<MessengerPlatform, MessengerAdapter> = {
  telegram: telegramAdapter,
  bale: baleAdapter,
  whatsapp: whatsappAdapter,
  eitaa: eitaaAdapter
};

export function isSupportedMessengerPlatform(platform: string): platform is MessengerPlatform {
  return Object.prototype.hasOwnProperty.call(ADAPTER_MAP, platform);
}

export function getMessengerAdapter(platform: MessengerPlatform): MessengerAdapter {
  return ADAPTER_MAP[platform];
}

export function getAllPlatformStatuses(): PlatformReadinessStatus[] {
  return [
    telegramAdapter.getStatus(),
    baleAdapter.getStatus(),
    whatsappAdapter.getStatus(),
    eitaaAdapter.getStatus()
  ];
}
