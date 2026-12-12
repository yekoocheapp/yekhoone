import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Device from "expo-device";
import { YeKhooneApiClient, type AuthTokenPair } from "@yekhoone/shared";

const ACCESS_TOKEN_KEY = "yekhoone_access_token_v1";
const REFRESH_TOKEN_KEY = "yekhoone_refresh_token_v1";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "https://yekhoone.ir";

let sessionExpiredListener: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null) {
  sessionExpiredListener = cb;
}

const secureTokenStorage = {
  async getAccessToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  async getRefreshToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  async saveTokens(tokens: AuthTokenPair): Promise<void> {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken),
      SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken),
    ]);
  },
  async clearTokens(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY).catch(() => undefined),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => undefined),
    ]);
  },
};

export const apiClient = new YeKhooneApiClient({
  baseUrl: API_BASE_URL,
  platform: Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web",
  deviceName: Device.modelName || `${Platform.OS}-device`,
  tokenStorage: secureTokenStorage,
  onSessionExpired: () => {
    sessionExpiredListener?.();
  },
});
