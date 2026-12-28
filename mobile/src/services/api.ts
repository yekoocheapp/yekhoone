import { NativeModules, Platform, TurboModuleRegistry } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Device from "expo-device";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import {
  YeKhooneApiClient,
  type AuthTokenPair,
  type PartnershipDocumentItem,
} from "@yekhoone/shared";

const ACCESS_TOKEN_KEY = "yekhoone_access_token_v1";
const REFRESH_TOKEN_KEY = "yekhoone_refresh_token_v1";

function resolveDevScriptHost(): string | null {
  try {
    const sourceCode =
      (TurboModuleRegistry.get("SourceCode") as {
        getConstants?: () => { scriptURL?: string };
      } | null) ??
      (NativeModules as {
        SourceCode?: {
          scriptURL?: string;
          getConstants?: () => { scriptURL?: string };
        };
      })?.SourceCode;

    const scriptURL =
      sourceCode?.getConstants?.()?.scriptURL ??
      (sourceCode as { scriptURL?: string } | undefined)?.scriptURL;

    if (!scriptURL) return null;
    const match = scriptURL.match(/^https?:\/\/([^/:]+)(?::\d+)?\//i);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }
  if (__DEV__) {
    const devHost = resolveDevScriptHost();
    if (devHost === "localhost" || devHost === "127.0.0.1") {
      return "http://127.0.0.1:3000";
    }
    if (devHost && /^\d+\.\d+\.\d+\.\d+$/.test(devHost)) {
      return `http://${devHost}:3000`;
    }
  }
  return "https://yekhoone.ir";
}

export const API_BASE_URL = resolveApiBaseUrl();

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

export function resolveMediaUrl(raw?: string | null): string {
  if (!raw || !raw.trim()) {
    return `${API_BASE_URL}/tehran-night-hero.jpg`;
  }
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${API_BASE_URL}${trimmed}`;
  }
  return `${API_BASE_URL}/${trimmed}`;
}

export async function uploadMediaFile(
  file: {
    uri: string;
    name: string;
    type: string;
  },
  onProgress?: (percent: number) => void,
): Promise<{ url: string; size: number; type: "image" | "video" }> {
  const token = await secureTokenStorage.getAccessToken();
  const formData = new FormData();
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as never);

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/upload`);
    xhr.timeout = 120_000;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    xhr.setRequestHeader("x-client-platform", Platform.OS === "ios" ? "ios" : "android");
    xhr.setRequestHeader("Accept", "application/json");

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
    }

    xhr.onload = () => {
      let data: {
        success?: boolean;
        url?: string;
        size?: number;
        type?: "image" | "video";
        error?: string;
      } = {};
      try {
        data = JSON.parse(xhr.responseText || "{}") as typeof data;
      } catch {
        data = {};
      }

      if (xhr.status < 200 || xhr.status >= 300 || !data.url) {
        reject(new Error(data.error || "خطا در آپلود فایل رسانه"));
        return;
      }

      resolve({
        url: data.url,
        size: Number(data.size || 0),
        type: data.type === "video" ? "video" : "image",
      });
    };

    xhr.onerror = () => {
      reject(new Error("خطا در اتصال به سرور هنگام آپلود فایل"));
    };

    xhr.ontimeout = () => {
      reject(new Error("زمان آپلود فایل به پایان رسید؛ لطفاً دوباره تلاش کنید"));
    };

    xhr.send(formData);
  });
}

export async function getStoredAccessToken(): Promise<string | null> {
  return secureTokenStorage.getAccessToken();
}

export async function uploadPartnershipDocument(
  file: {
    uri: string;
    name: string;
    type: string;
  },
  kind: PartnershipDocumentItem["kind"],
  label?: string
): Promise<PartnershipDocumentItem> {
  const token = await secureTokenStorage.getAccessToken();
  const formData = new FormData();
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as never);
  formData.append("kind", kind);
  if (label && label.trim()) {
    formData.append("label", label.trim().slice(0, 80));
  }

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/properties/documents/upload`);
    xhr.timeout = 120_000;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    xhr.setRequestHeader("x-client-platform", Platform.OS === "ios" ? "ios" : "android");
    xhr.setRequestHeader("Accept", "application/json");

    xhr.onload = () => {
      let data: {
        success?: boolean;
        document?: PartnershipDocumentItem;
        error?: string;
      } = {};
      try {
        data = JSON.parse(xhr.responseText || "{}") as typeof data;
      } catch {
        data = {};
      }

      if (xhr.status < 200 || xhr.status >= 300 || !data.document) {
        reject(new Error(data.error || "خطا در آپلود مدرک فنی"));
        return;
      }

      resolve(data.document);
    };

    xhr.onerror = () => {
      reject(new Error("خطا در اتصال به سرور هنگام آپلود مدرک فنی"));
    };

    xhr.ontimeout = () => {
      reject(new Error("زمان آپلود مدرک به پایان رسید؛ لطفاً دوباره تلاش کنید"));
    };

    xhr.send(formData);
  });
}

const MAX_BRAND_LOGO_BYTES = 5 * 1024 * 1024;

export async function uploadCompressedBrandLogo(uri: string): Promise<string> {
  const qualities = [0.8, 0.65, 0.5];
  let lastUri = uri;

  for (const compress of qualities) {
    const manipulated = await manipulateAsync(
      uri,
      [{ resize: { width: 512 } }],
      { compress, format: SaveFormat.JPEG }
    );
    lastUri = manipulated.uri;

    try {
      const resp = await fetch(manipulated.uri);
      const blob = await resp.blob();
      if (blob.size <= MAX_BRAND_LOGO_BYTES) {
        const uploaded = await uploadMediaFile({
          uri: manipulated.uri,
          name: `brand-logo-${Date.now()}.jpg`,
          type: "image/jpeg",
        });
        return uploaded.url;
      }
    } catch {
      // Fallback to uploading the compressed result and letting server validate
      const uploaded = await uploadMediaFile({
        uri: lastUri,
        name: `brand-logo-${Date.now()}.jpg`,
        type: "image/jpeg",
      });
      return uploaded.url;
    }
  }

  throw new Error("حجم لوگو حتی پس از فشرده‌سازی بیش از ۵ مگابایت است.");
}

export async function uploadChatFile(
  file: {
    uri: string;
    name: string;
    type: string;
  },
  kind: "image" | "document" | "voice",
  onProgress?: (percent: number) => void
): Promise<{
  url: string;
  fileName: string;
  fileMime: string;
  fileSize: number;
  messageType: "image" | "document" | "voice";
}> {
  const token = await secureTokenStorage.getAccessToken();
  const formData = new FormData();
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as never);
  formData.append("kind", kind);

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/chat/upload`);
    xhr.timeout = 120_000;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    xhr.setRequestHeader("x-client-platform", Platform.OS === "ios" ? "ios" : "android");
    xhr.setRequestHeader("Accept", "application/json");

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
    }

    xhr.onload = () => {
      let data: {
        success?: boolean;
        url?: string;
        fileName?: string;
        fileMime?: string;
        fileSize?: number;
        messageType?: "image" | "document" | "voice";
        error?: string;
      } = {};
      try {
        data = JSON.parse(xhr.responseText || "{}") as typeof data;
      } catch {
        data = {};
      }
      if (xhr.status < 200 || xhr.status >= 300 || !data.url) {
        reject(new Error(data.error || "خطا در آپلود فایل چت"));
        return;
      }
      resolve({
        url: data.url,
        fileName: data.fileName || file.name,
        fileMime: data.fileMime || file.type,
        fileSize: Number(data.fileSize || 0),
        messageType: data.messageType || kind,
      });
    };

    xhr.onerror = () => reject(new Error("خطا در اتصال به سرور هنگام ارسال فایل"));
    xhr.ontimeout = () => reject(new Error("زمان آپلود فایل به پایان رسید."));
    xhr.send(formData);
  });
}

export async function uploadCompressedChatImage(
  uri: string,
  onProgress?: (percent: number) => void
) {
  const manipulated = await manipulateAsync(
    uri,
    [{ resize: { width: 1280 } }],
    { compress: 0.78, format: SaveFormat.JPEG }
  );
  return uploadChatFile(
    {
      uri: manipulated.uri,
      name: `chat-img-${Date.now()}.jpg`,
      type: "image/jpeg",
    },
    "image",
    onProgress
  );
}

export async function uploadReportEvidence(uri: string): Promise<string> {
  const manipulated = await manipulateAsync(
    uri,
    [{ resize: { width: 1600 } }],
    { compress: 0.8, format: SaveFormat.JPEG }
  );

  const token = await secureTokenStorage.getAccessToken();
  const formData = new FormData();
  formData.append("file", {
    uri: manipulated.uri,
    name: `evidence-${Date.now()}.jpg`,
    type: "image/jpeg",
  } as never);

  const res = await fetch(`${API_BASE_URL}/api/reports/upload`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "x-client-platform": Platform.OS === "ios" ? "ios" : "android",
      Accept: "application/json",
    },
    body: formData,
  });

  const data = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    files?: Array<{ fileName?: string }>;
    error?: string;
  };

  if (!res.ok || !data?.files?.[0]?.fileName) {
    throw new Error(data?.error || "آپلود تصویر مدرک انجام نشد.");
  }

  return data.files[0].fileName;
}

export async function reverseGeocodeLocation(params: {
  lat: number;
  lng: number;
  mode: "exact" | "approximate";
  city: string;
  district: string;
  radius: number;
}): Promise<string | null> {
  try {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      mode: params.mode,
      city: params.city || "تهران",
      district: params.district || "",
      radius: String(params.radius),
    });
    const res = await fetch(`${API_BASE_URL}/api/geocode/reverse?${qs.toString()}`);
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      address?: string;
    };
    if (data?.success && typeof data.address === "string" && data.address.trim()) {
      return data.address.trim();
    }
    return null;
  } catch {
    return null;
  }
}
