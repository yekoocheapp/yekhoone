import { baleAdapter } from "./adapters/bale";
import { eitaaAdapter } from "./adapters/eitaa";
import { rubikaAdapter } from "./adapters/rubika";
import { telegramAdapter } from "./adapters/telegram";
import type {
  MessengerAdapter,
  MessengerPlatform,
  PlatformReadinessStatus
} from "./types";

const ADAPTER_MAP: Record<MessengerPlatform, MessengerAdapter> = {
  telegram: telegramAdapter,
  bale: baleAdapter,
  rubika: rubikaAdapter,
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
    rubikaAdapter.getStatus(),
    eitaaAdapter.getStatus()
  ];
}
