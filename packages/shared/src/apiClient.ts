import type { EffectiveModulesResponse } from "./modules";
import type {
  ActiveAgentSearchResult,
  AuthTokenPair,
  BlockedUserItem,
  ChatConversationDetail,
  ChatConversationItem,
  ChatMessageItem,
  DealType,
  MapPinItem,
  NeshasstSessionSummary,
  NotificationItem,
  PendingAgencyJoinRequest,
  PlatformStats,
  PolygonPoint,
  PropertyItem,
  PublicAgencySummary,
  SavedSearchItem,
  SupportTicketItem,
  UserReportItem,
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

const NO_REFRESH_AUTH_PATHS = [
  "/api/auth/refresh",
  "/api/auth/signin",
  "/api/auth/signup",
  "/api/auth/otp/",
  "/api/auth/logout",
  "/api/auth/mobile-logout",
];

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

    if (
      res.status === 401 &&
      allowRefresh &&
      !NO_REFRESH_AUTH_PATHS.some((p) => path.startsWith(p))
    ) {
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

  public async ensureFreshAccessToken(): Promise<string | null> {
    try {
      const res = await this.getMe();
      if (res?.authenticated) {
        const tok = await this.tokenStorage.getAccessToken();
        if (tok) return tok;
      }
    } catch {
      // Fall through to explicit refresh attempt
    }
    return await this.refreshAccessToken();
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
    return this.request<{ success: boolean; property: PropertyItem; canEdit?: boolean }>(
      `/api/properties/${id}`
    );
  }

  public async getMyProperties() {
    return this.request<{ success: boolean; count?: number; properties: PropertyItem[] }>(
      `/api/properties?mine=true&_t=${Date.now()}`,
      { cache: "no-store" }
    );
  }

  public async createProperty(payload: Record<string, unknown>) {
    return this.request<{
      success: boolean;
      property: PropertyItem;
      message?: string;
      moderationStatus?: string;
    }>("/api/properties", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public async updateProperty(id: number | string, payload: Record<string, unknown>) {
    return this.request<{
      success: boolean;
      property: PropertyItem;
      message?: string;
      moderationStatus?: string;
    }>(`/api/properties/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }

  // ==================== NESHASST, REPORTS & SUPPORT ====================
  public async getNeshasstSessions() {
    return this.request<{ success: boolean; sessions: NeshasstSessionSummary[] }>(
      "/api/neshasst"
    );
  }

  public async deleteNeshasstSessions(opts: {
    id?: string;
    ids?: string[];
    all?: boolean;
  }) {
    return this.request<{
      success: boolean;
      deletedCount: number;
      skippedActiveCount: number;
    }>("/api/neshasst", {
      method: "DELETE",
      body: JSON.stringify(opts),
    });
  }

  public async submitReport(payload: {
    targetType: "property" | "user" | "agency" | "chat_message";
    targetId: string | number;
    reason: string;
    description?: string;
    attachmentFiles?: string[];
  }) {
    return this.request<{ success: boolean; message?: string; report?: UserReportItem }>(
      "/api/reports",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  }

  public async getMyReports() {
    return this.request<{ success: boolean; reports: UserReportItem[] }>("/api/reports");
  }

  public async submitAvailabilityReport(
    propertyId: number,
    payload: { reason: "sold_or_rented" | "unavailable" | "wrong_number"; note?: string }
  ) {
    return this.request<{ success: boolean; message?: string }>(
      `/api/properties/${propertyId}/availability-report`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  }

  public async getSupportTickets() {
    return this.request<{ success: boolean; tickets: SupportTicketItem[] }>("/api/tickets");
  }

  public async createSupportTicket(payload: {
    category: string;
    targetType?: string;
    targetId?: string | number;
    subject: string;
    description: string;
    attachmentFiles?: string[];
  }) {
    return this.request<{ success: boolean; message?: string; ticket?: SupportTicketItem }>(
      "/api/tickets",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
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
  public async getFavorites() {
    return this.request<{
      success: boolean;
      propertyIds: number[];
      favorites: PropertyItem[];
    }>(`/api/favorites?_t=${Date.now()}`, { cache: "no-store" });
  }

  public async addFavorite(propertyId: number) {
    return this.request<{ success: boolean; isFavorite: boolean }>("/api/favorites", {
      method: "POST",
      body: JSON.stringify({ propertyId }),
    });
  }

  public async removeFavorite(propertyId: number) {
    return this.request<{ success: boolean; isFavorite: boolean }>(
      `/api/favorites?propertyId=${encodeURIComponent(String(propertyId))}`,
      { method: "DELETE" }
    );
  }

  public async toggleFavorite(propertyId: number, currentlyFavorite?: boolean) {
    if (currentlyFavorite === true) {
      return this.removeFavorite(propertyId);
    }
    return this.addFavorite(propertyId);
  }

  public async getBlockedUsers() {
    return this.request<{
      success: boolean;
      blockedUserIds: string[];
      blockedUsers: BlockedUserItem[];
    }>(`/api/chat/blocks?_t=${Date.now()}`, { cache: "no-store" });
  }

  public async blockUser(userId: string, reason?: string) {
    return this.request<{ success: boolean; isBlocked: boolean; userId: string }>(
      "/api/chat/blocks",
      {
        method: "POST",
        body: JSON.stringify({ userId, ...(reason ? { reason } : {}) }),
      }
    );
  }

  public async unblockUser(userId: string) {
    return this.request<{ success: boolean; isBlocked: boolean; userId: string }>(
      `/api/chat/blocks?userId=${encodeURIComponent(userId)}`,
      { method: "DELETE" }
    );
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
    return this.request<{
      success: boolean;
      conversation?: ChatConversationDetail;
      messages: ChatMessageItem[];
    }>(`/api/chat/conversations/${conversationId}/messages`);
  }

  public async editMessage(conversationId: string, messageId: string, body: string) {
    return this.request<{
      success: boolean;
      message: { id: string; body: string; editedAt: string };
    }>(`/api/chat/conversations/${conversationId}/messages/${messageId}`, {
      method: "PATCH",
      body: JSON.stringify({ body }),
    });
  }

  public async deleteMessage(
    conversationId: string,
    messageId: string,
    scope: "me" | "both"
  ) {
    return this.request<{ success: boolean }>(
      `/api/chat/conversations/${conversationId}/messages/${messageId}`,
      {
        method: "DELETE",
        body: JSON.stringify({ scope }),
      }
    );
  }

  public async sendTypingStatus(conversationId: string, isTyping: boolean) {
    return this.request<{ success: boolean }>(
      `/api/chat/conversations/${conversationId}/typing`,
      {
        method: "POST",
        body: JSON.stringify({ isTyping }),
      }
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

  public async deleteConversation(conversationId: string) {
    return this.request<{ success: boolean; id: string }>(
      `/api/chat/conversations/${encodeURIComponent(conversationId)}`,
      { method: "DELETE" }
    );
  }

  public async deleteConversations(opts: { ids?: string[]; all?: boolean }) {
    return this.request<{ success: boolean; deletedCount: number }>(
      "/api/chat/conversations",
      {
        method: "DELETE",
        body: JSON.stringify(opts),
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

  public async markNotificationRead(opts: { id?: string; markAll?: boolean }) {
    return this.request<{ success: boolean; unreadCount: number }>("/api/notifications", {
      method: "PATCH",
      body: JSON.stringify(opts),
    });
  }

  public async deleteNotifications(opts: {
    id?: string;
    ids?: string[];
    all?: boolean;
    scope?: "all" | "official";
  }) {
    return this.request<{
      success: boolean;
      deletedCount: number;
      unreadCount: number;
    }>("/api/notifications", {
      method: "DELETE",
      body: JSON.stringify(opts),
    });
  }

  public async updateProfileLocation(province: string, city: string) {
    return this.request<{ success: boolean }>("/api/profile/location", {
      method: "PATCH",
      body: JSON.stringify({ province, city }),
    });
  }

  public async setOrChangePassword(payload: {
    currentPassword?: string;
    newPassword: string;
  }) {
    return this.request<{
      success: boolean;
      hasPassword: boolean;
      message: string;
    }>("/api/profile/password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  // ==================== SAVED SEARCHES ====================
  public async getSavedSearches() {
    return this.request<{ success: boolean; savedSearches: SavedSearchItem[] }>(
      "/api/saved-searches"
    );
  }

  public async deleteSavedSearch(id: string) {
    return this.request<{ success: boolean }>(
      `/api/saved-searches?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
  }

  // ==================== AGENCIES, AGENTS & INVITATIONS ====================
  public async getPublicAgencies() {
    return this.request<{ success: boolean; agencies: PublicAgencySummary[] }>(
      "/api/agencies/public"
    );
  }

  public async getAgentProfile() {
    return this.request<{
      success: boolean;
      agentProfile: Record<string, unknown> | null;
      agency: PublicAgencySummary | null;
      requestedAgency: PublicAgencySummary | null;
      agencyApprovalState?: string;
      isRestrictedAsGuest?: boolean;
    }>("/api/profile/agent");
  }

  public async updateAgentAffiliation(body: {
    action: "switch_to_independent" | "request_agency_join" | "cancel_agency_request";
    agencyId?: string;
  }) {
    return this.request<{
      success: boolean;
      message?: string;
      agencyApprovalState?: string;
      isRestrictedAsGuest?: boolean;
      requestedAgency?: PublicAgencySummary | null;
    }>("/api/profile/agent", {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  }

  public async leaveAgency() {
    return this.request<{ success: boolean; message?: string }>(
      "/api/agency/invitations/leave",
      { method: "POST" }
    );
  }

  public async getAgencyDashboard() {
    return this.request<{
      success: boolean;
      agency: (PublicAgencySummary & Record<string, unknown>) | null;
      agentsList: Array<Record<string, unknown>>;
      pendingJoinRequests: PendingAgencyJoinRequest[];
    }>("/api/profile/agency");
  }

  public async updateAgencyProfile(payload: Record<string, unknown>) {
    return this.request<{ success: boolean; message?: string; agency?: Record<string, unknown> }>(
      "/api/profile/agency",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  }

  public async updateDeveloperProfile(payload: Record<string, unknown>) {
    return this.request<{ success: boolean; message?: string; developerProfile?: Record<string, unknown> }>(
      "/api/profile/developer",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  }

  public async searchActiveAgents(q: string) {
    return this.request<{ success: boolean; agents: ActiveAgentSearchResult[] }>(
      `/api/agency/agents/search?q=${encodeURIComponent(q)}`
    );
  }

  public async respondAgencyRequest(agentUserId: string, action: "approve" | "reject") {
    return this.request<{ success: boolean; message?: string }>(
      "/api/agency/agents/requests",
      {
        method: "PATCH",
        body: JSON.stringify({ agentUserId, action }),
      }
    );
  }

  public async inviteExistingAgent(payload: { agentUserId?: string; contact?: string }) {
    return this.request<{
      success: boolean;
      message: string;
      inviteUrl?: string;
      smsDelivery?: { delivered: boolean; provider: string };
      invitation?: { token?: string; inviteUrl?: string };
    }>("/api/agency/agents/add-existing", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public async issueAgencyInvitation(payload: { inviteePhone: string }) {
    return this.request<{
      success: boolean;
      message: string;
      inviteUrl?: string;
      smsDelivery?: { delivered: boolean; provider: string };
      invitation?: { token?: string; inviteUrl?: string };
    }>("/api/agency/invitations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public async getInvitationByToken(token: string) {
    return this.request<{
      success: boolean;
      invitation: {
        status: "pending" | "accepted" | "expired" | "revoked" | string;
        expiresAt: string;
        maskedPhone: string;
        agency: PublicAgencySummary;
        isAuthenticated: boolean;
        currentUserRole: string | null;
        matchesCurrentUserPhone: boolean;
        alreadyInThisAgency: boolean;
        inAnotherAgency: boolean;
      };
    }>(`/api/agency/invitations/${encodeURIComponent(token)}`);
  }

  public async acceptAgencyInvitation(token: string) {
    return this.request<{ success: boolean; message?: string }>(
      "/api/agency/invitations/accept",
      {
        method: "POST",
        body: JSON.stringify({ token }),
      }
    );
  }

  public async getModulesStatus() {
    return this.request<EffectiveModulesResponse>(
      `/api/modules/status?_t=${Date.now()}`,
      {
        cache: "no-store",
      }
    );
  }
}
