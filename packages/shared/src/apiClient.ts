import type {
  AuthTokenPair,
  ChatConversationItem,
  ChatMessageItem,
  DealType,
  MapPinItem,
  NotificationItem,
  PlatformStats,
  PolygonPoint,
  PropertyItem,
  UserSessionProfile,
} from "./types";

export interface TokenStorageAdapter {
  getAccessToken: () => Promise<string | null>;
  getRefreshToken: () => Promise<string | null>;
  saveTokens: (tokens: AuthTokenPair) => Promise<void>;
  clearTokens: () => Promise<void>;
}

export interface YeKhooneClientOptions {
  baseUrl: string;
  platform: "android" | "ios" | "web";
  deviceName?: string;
  tokenStorage: TokenStorageAdapter;
  onSessionExpired?: () => void;
}

export class YeKhooneApiError extends Error {
  status: number;
  payload: unknown;
  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "YeKhooneApiError";
    this.status = status;
    this.payload = payload;
  }
}

export class YeKhooneApiClient {
  private baseUrl: string;
  private platform: "android" | "ios" | "web";
  private deviceName?: string;
  private tokenStorage: TokenStorageAdapter;
  private onSessionExpired?: () => void;
  private inflightRefresh: Promise<string | null> | null = null;

  constructor(opts: YeKhooneClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/+$/, "");
    this.platform = opts.platform;
    this.deviceName = opts.deviceName;
    this.tokenStorage = opts.tokenStorage;
    this.onSessionExpired = opts.onSessionExpired;
  }

  public resolveAssetUrl(path?: string | null): string {
    if (!path) return `${this.baseUrl}/tehran-night-hero.jpg`;
    if (/^https?:\/\//i.test(path)) return path;
    return `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  }

  private async refreshAccessToken(): Promise<string | null> {
    if (this.inflightRefresh) return this.inflightRefresh;

    this.inflightRefresh = (async () => {
      const refreshToken = await this.tokenStorage.getRefreshToken();
      if (!refreshToken) return null;

      try {
        const res = await fetch(`${this.baseUrl}/api/auth/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-client-platform": this.platform,
            ...(this.deviceName ? { "x-device-name": this.deviceName } : {}),
          },
          body: JSON.stringify({
            refreshToken,
            platform: this.platform,
            deviceName: this.deviceName,
          }),
        });

        if (!res.ok) {
          await this.tokenStorage.clearTokens();
          this.onSessionExpired?.();
          return null;
        }

        const data = (await res.json()) as {
          accessToken?: string;
          refreshToken?: string;
          expiresIn?: number;
          refreshExpiresAt?: string;
        };

        if (!data.accessToken || !data.refreshToken) {
          await this.tokenStorage.clearTokens();
          this.onSessionExpired?.();
          return null;
        }

        await this.tokenStorage.saveTokens({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          expiresIn: data.expiresIn || 900,
          refreshExpiresAt: data.refreshExpiresAt,
        });

        return data.accessToken;
      } catch {
        return null;
      } finally {
        this.inflightRefresh = null;
      }
    })();

    return this.inflightRefresh;
  }

  public async request<T>(
    path: string,
    init: RequestInit = {},
    allowRefresh = true
  ): Promise<T> {
    const accessToken = await this.tokenStorage.getAccessToken();
    const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;

    const headers: Record<string, string> = {
      "x-client-platform": this.platform,
      ...(this.deviceName ? { "x-device-name": this.deviceName } : {}),
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...((init.headers as Record<string, string>) || {}),
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (res.status === 401 && allowRefresh && !path.startsWith("/api/auth/")) {
      const nextToken = await this.refreshAccessToken();
      if (nextToken) {
        return this.request<T>(path, init, false);
      }
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        (typeof data?.error === "string" && data.error) ||
        `خطای ارتباط با سرور (${res.status})`;
      throw new YeKhooneApiError(msg, res.status, data);
    }

    return data as T;
  }

  // ==================== AUTH ====================
  public async signIn(contact: string, password: string) {
    const data = await this.request<{
      success: boolean;
      message: string;
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: number;
      refreshExpiresAt?: string;
      user: UserSessionProfile;
    }>("/api/auth/signin", {
      method: "POST",
      body: JSON.stringify({
        contact,
        password,
        includeTokens: true,
        platform: this.platform,
        deviceName: this.deviceName,
      }),
    });

    if (data.accessToken && data.refreshToken) {
      await this.tokenStorage.saveTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresIn: data.expiresIn || 900,
        refreshExpiresAt: data.refreshExpiresAt,
      });
    }
    return data;
  }

  public async signUp(payload: Record<string, unknown>) {
    const data = await this.request<{
      success: boolean;
      message: string;
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: number;
      refreshExpiresAt?: string;
      user: UserSessionProfile;
    }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        includeTokens: true,
        platform: this.platform,
        deviceName: this.deviceName,
      }),
    });

    if (data.accessToken && data.refreshToken) {
      await this.tokenStorage.saveTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresIn: data.expiresIn || 900,
        refreshExpiresAt: data.refreshExpiresAt,
      });
    }
    return data;
  }

  public async requestOtp(phone: string) {
    return this.request<{
      success: boolean;
      phone: string;
      e164: string;
      operator: string | null;
      isExistingUser: boolean;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
      devCode?: string;
    }>("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
  }

  public async verifyOtp(phone: string, code: string) {
    const data = await this.request<
      | {
          success: boolean;
          mode: "signin";
          message: string;
          accessToken?: string;
          refreshToken?: string;
          expiresIn?: number;
          refreshExpiresAt?: string;
          user: UserSessionProfile;
        }
      | {
          success: boolean;
          mode: "needs_onboarding";
          onboardingToken: string;
          phone: string;
          e164: string;
        }
    >("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        phone,
        code,
        includeTokens: true,
        platform: this.platform,
        deviceName: this.deviceName,
      }),
    });

    if (data.mode === "signin" && data.accessToken && data.refreshToken) {
      await this.tokenStorage.saveTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresIn: data.expiresIn || 900,
        refreshExpiresAt: data.refreshExpiresAt,
      });
    }
    return data;
  }

  public async completeOtpSignup(payload: {
    onboardingToken: string;
    displayName: string;
    role: string;
    province: string;
    city: string;
    companyName?: string;
  }) {
    const data = await this.request<{
      success: boolean;
      message: string;
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: number;
      refreshExpiresAt?: string;
      user: UserSessionProfile;
    }>("/api/auth/otp/complete", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        includeTokens: true,
        platform: this.platform,
        deviceName: this.deviceName,
      }),
    });

    if (data.accessToken && data.refreshToken) {
      await this.tokenStorage.saveTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresIn: data.expiresIn || 900,
        refreshExpiresAt: data.refreshExpiresAt,
      });
    }
    return data;
  }

  public async getMe() {
    return this.request<{ authenticated: boolean; user: UserSessionProfile | null }>(
      "/api/auth/me"
    );
  }

  public async logout(pushToken?: string) {
    const refreshToken = await this.tokenStorage.getRefreshToken();
    try {
      await this.request("/api/auth/mobile-logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken, pushToken }),
      });
    } finally {
      await this.tokenStorage.clearTokens();
    }
  }

  public async registerPushToken(token: string, provider: "expo" | "fcm" | "apns" | "webpush" = "expo") {
    return this.request<{ success: boolean; id: string }>("/api/mobile/push-token", {
      method: "POST",
      body: JSON.stringify({
        token,
        platform: this.platform === "web" ? "web_pwa" : this.platform,
        provider,
      }),
    });
  }

  // ==================== PROPERTIES & MAP ====================
  public async getProperties(params: { province?: string; city?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.province) qs.set("province", params.province);
    if (params.city) qs.set("city", params.city);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return this.request<{ success: boolean; properties: PropertyItem[] }>(`/api/properties${suffix}`);
  }

  public async getPropertyById(id: number | string) {
    return this.request<{ success: boolean; property: PropertyItem }>(`/api/properties/${id}`);
  }

  public async createProperty(payload: Record<string, unknown>) {
    return this.request<{ success: boolean; property: PropertyItem }>("/api/properties", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public async getMapBounds(params: {
    north?: number;
    south?: number;
    east?: number;
    west?: number;
    province?: string;
    city?: string;
    dealType?: DealType;
    category?: string;
    polygon?: PolygonPoint[];
  }) {
    const qs = new URLSearchParams();
    if (params.north !== undefined) qs.set("north", String(params.north));
    if (params.south !== undefined) qs.set("south", String(params.south));
    if (params.east !== undefined) qs.set("east", String(params.east));
    if (params.west !== undefined) qs.set("west", String(params.west));
    if (params.province) qs.set("province", params.province);
    if (params.city) qs.set("city", params.city);
    if (params.dealType && params.dealType !== "all") qs.set("dealType", params.dealType);
    if (params.category && params.category !== "همه") qs.set("category", params.category);
    if (params.polygon && params.polygon.length >= 3) {
      qs.set("polygon", JSON.stringify(params.polygon));
    }
    return this.request<{ success: boolean; count: number; properties: MapPinItem[] }>(
      `/api/properties/bounds?${qs.toString()}`
    );
  }

  public async getStats() {
    return this.request<PlatformStats>("/api/stats");
  }

  // ==================== FAVORITES, CHAT & NOTIFICATIONS ====================
  public async toggleFavorite(propertyId: number) {
    return this.request<{ success: boolean; isFavorite: boolean }>("/api/favorites", {
      method: "POST",
      body: JSON.stringify({ propertyId }),
    });
  }

  public async getConversations() {
    return this.request<{ success: boolean; conversations: ChatConversationItem[] }>(
      "/api/chat/conversations"
    );
  }

  public async startConversation(propertyId: number) {
    return this.request<{ success: boolean; conversation: ChatConversationItem }>(
      "/api/chat/conversations",
      {
        method: "POST",
        body: JSON.stringify({ propertyId }),
      }
    );
  }

  public async getMessages(conversationId: string) {
    return this.request<{ success: boolean; messages: ChatMessageItem[] }>(
      `/api/chat/conversations/${conversationId}/messages`
    );
  }

  public async sendMessage(
    conversationId: string,
    payload: {
      body: string;
      messageType?: "text" | "image" | "document" | "voice" | "location";
      attachmentUrl?: string;
      attachmentName?: string;
      attachmentMime?: string;
      attachmentSize?: number;
      voiceDuration?: number;
      locationLat?: number;
      locationLng?: number;
      locationLabel?: string;
    }
  ) {
    return this.request<{ success: boolean; message: ChatMessageItem }>(
      `/api/chat/conversations/${conversationId}/messages`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  }

  public async getNotifications() {
    return this.request<{
      success: boolean;
      notifications: NotificationItem[];
      unreadCount: number;
    }>("/api/notifications");
  }

  public async updateProfileLocation(province: string, city: string) {
    return this.request<{ success: boolean }>("/api/profile/location", {
      method: "PATCH",
      body: JSON.stringify({ province, city }),
    });
  }
}
