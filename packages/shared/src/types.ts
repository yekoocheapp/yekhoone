export type UserRole = "guest" | "buyer" | "seller" | "developer" | "agent" | "agency" | "admin";

export type DealType = "all" | "sale" | "rent" | "barter" | "partnership" | "demand";

export type PropertyCategory = "همه" | "آپارتمان" | "ویلایی" | "زمین" | "باغ" | "کلنگی";

export interface PolygonPoint {
  lat: number;
  lng: number;
}

export interface AuthTokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresAt?: string;
}

export interface UserSessionProfile {
  id: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  contact: string;
  phone?: string | null;
  email?: string | null;
  role: UserRole;
  province: string;
  city: string;
  isVerified?: boolean;
  hasPassword?: boolean;
  agencyApprovalState?: "independent" | "pending" | "approved" | "rejected" | "none" | string;
  isRestrictedAsGuest?: boolean;
  createdAt?: string;
  buyerProfile?: Record<string, unknown> | null;
  sellerProfile?: Record<string, unknown> | null;
  developerProfile?: Record<string, unknown> | null;
  agentProfile?: Record<string, unknown> | null;
  agency?: {
    id: string;
    name: string;
    phone?: string;
    city?: string;
    province?: string;
    logo?: string | null;
    isVerified?: boolean;
  } | null;
}

export interface BarterTermsItem {
  targetAsset: string;
  targetAssetLabel: string;
  cashDeltaTomans?: string | null;
  isDirectSwap?: boolean;
  notes?: string | null;
}

export interface PartnershipTermsItem {
  ownerSharePercent: number;
  builderSharePercent: number;
  belaAvazTomans?: string | number | null;
  belaAvazBasis?: "total" | "per_meter" | string | null;
  housingDepositTomans?: string | null;
  housingRentTomans?: string | null;
  projectDurationMonths?: number | null;
  permitDurationMonths?: number | null;
  builderReputationNotes?: string | null;

  landLengthMeters?: number | null;
  secondaryStreetWidth?: number | null;
  correctionMeters?: number | null;
  netAreaMeters?: number | null;
  landShape?: string | null;
  plotPosition?: string | null;
  landSlope?: string | null;
  hasSoilTest?: boolean | null;

  permitStatus?: string | null;
  zoningCode?: string | null;
  permittedFloors?: number | null;
  permittedBasements?: number | null;
  occupancyPercent?: number | null;
  isWornTexture?: boolean | null;
  canAggregate?: boolean | null;
  hasUtmMap?: boolean | null;
  constraintsJson?: string | null;
  constraints?: string[];

  existingFloors?: number | null;
  existingUnits?: number | null;
  occupancyStatus?: string | null;
  utilitiesJson?: string | null;
  utilities?: string[];

  ownersCount?: number | null;
  inheritanceStatus?: string | null;
  legalIssuesJson?: string | null;
  legalIssues?: string[];

  documentsJson?: string | null;
  documents?: Array<{
    filename: string;
    label: string;
    kind: "dastoor_naghsh" | "utm_map" | "permit" | "other_doc";
    mime: string;
    size: number;
  }>;
  documentsCount?: number;

  desiredDistrictsJson?: string | null;
  desiredDistricts?: string[];
  minDesiredMeters?: number | null;
  maxDesiredMeters?: number | null;
}

export interface PropertyItem {
  id: number;
  title: string;
  slug: string;
  province: string;
  city: string;
  district: string;
  address?: string;
  type: "sale" | "rent" | "barter" | "partnership" | string;
  propertyType: string;
  postKind?: "property_listing" | "buyer_request" | string;
  meters: number;
  bedrooms: number;
  floor?: number;
  totalFloors?: number;
  age?: number;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  hasBalcony?: boolean;
  hasRoofGarden?: boolean;
  hasPoolSaunaJacuzzi?: boolean;
  hasFiberInternet?: boolean;
  hasCentralAntenna?: boolean;
  hasWaterPumpTank?: boolean;
  orientation?: string | null;
  coolingSystem?: string | null;
  heatingSystem?: string | null;
  flooring?: string | null;
  deedStatus?: string | null;
  deposit?: string | null;
  rent?: string | null;
  totalPrice?: string | null;
  pricePerMeter?: string | null;
  hasVirtualTour?: boolean;
  virtualTourData?: string | null;
  virtualTour?: {
    enabled?: boolean;
    startingRoomId?: string;
    externalUrl?: string;
    rooms?: Array<{
      id: string;
      name: string;
      panoramaUrl: string;
      description?: string;
    }>;
  } | null;
  videoUrl?: string | null;
  videoTourUrl?: string | null;
  isBarter?: boolean;
  isPartnership?: boolean;
  isVerified?: boolean;
  frontageMeters?: number | null;
  streetWidth?: number | null;
  densityPermit?: string | null;
  images: string[];
  coverImage?: string;
  tags?: string[];
  description?: string;
  lat: number;
  lng: number;
  locationVisibility?: "exact" | "approximate" | "hidden" | string;
  locationRadiusMeters?: number;
  contactPreference?: "both" | "phone_only" | "chat_only" | string;
  callHoursAllDay?: boolean;
  callStartHour?: number;
  callEndHour?: number;
  chatHoursAllDay?: boolean;
  chatStartHour?: number;
  chatEndHour?: number;
  agencyName?: string | null;
  agencyPhone?: string | null;
  agentName?: string | null;
  agentPhone?: string | null;
  agentRole?: string | null;
  agency?: {
    id: string;
    name: string;
    phone?: string;
    isVerified?: boolean;
  } | null;
  viewsCount?: number;
  favoritesCount?: number;
  meritScore?: number;
  meritTier?: string;
  meritTierLabel?: string;
  priceDiffPercent?: number | null;
  moderationStatus?: string | null;
  moderationReason?: string | null;
  canEdit?: boolean;
  createdAt?: string;
  barterTerms?: BarterTermsItem | null;
  partnershipTerms?: PartnershipTermsItem | null;
}

export interface MapPinItem {
  id: number;
  title: string;
  slug: string;
  province: string;
  city: string;
  district: string;
  type: string;
  propertyType: string;
  postKind: string;
  meters: number;
  bedrooms: number;
  floor?: number;
  totalFloors?: number;
  unitsPerFloor?: number;
  age?: number;
  orientation?: string | null;
  coolingSystem?: string | null;
  heatingSystem?: string | null;
  flooring?: string | null;
  deedStatus?: string | null;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  hasBalcony?: boolean;
  hasRoofGarden?: boolean;
  hasPoolSaunaJacuzzi?: boolean;
  hasFiberInternet?: boolean;
  hasCentralAntenna?: boolean;
  hasWaterPumpTank?: boolean;
  totalPrice?: string | null;
  pricePerMeter?: string | null;
  deposit?: string | null;
  rent?: string | null;
  frontageMeters?: number | null;
  streetWidth?: number | null;
  videoTourUrl?: string | null;
  isBarter: boolean;
  isPartnership: boolean;
  hasVirtualTour: boolean;
  isVerified: boolean;
  images: string[];
  coverImage: string;
  lat: number;
  lng: number;
  locationVisibility: string;
  locationRadiusMeters: number;
  contactPreference?: string | null;
  agentRole?: string | null;
  agencyName?: string | null;
  agency?: {
    id: string;
    name: string;
    isVerified?: boolean;
  } | null;
  viewsCount?: number;
  createdAt: string;
  barterTerms?: BarterTermsItem | null;
  partnershipTerms?: Partial<PartnershipTermsItem> | null;
}

export interface SavedSearchItem {
  id: string;
  title: string;
  filters: Record<string, unknown> & {
    province?: string;
    city?: string;
    district?: string;
    districts?: string[];
    dealType?: DealType;
    propertyType?: string;
    search?: string;
    onlyVirtualTour?: boolean;
    minMeters?: number;
    maxMeters?: number;
    minBedrooms?: number;
  };
  isAlertEnabled: boolean;
  notifyChannels?: string[];
  createdAt: string;
}

export interface PublicAgencySummary {
  id: string;
  name: string;
  legalEntityName?: string | null;
  logo?: string | null;
  city?: string | null;
  isVerified?: boolean;
}

export interface ActiveAgentSearchResult {
  id: string;
  fullName: string;
  city: string;
  specialtyDistrict: string;
  agencyName: string | null;
  maskedPhone: string;
  isVerified: boolean;
  isSameAgency: boolean;
  hasOtherAgency: boolean;
  hasPendingInvite: boolean;
}

export interface PendingAgencyJoinRequest {
  id: string;
  userId: string;
  specialtyDistrict?: string | null;
  createdAt?: string;
  user: {
    id: string;
    fullName: string;
    contact: string;
    phone?: string | null;
  };
}

export interface ChatConversationItem {
  id: string;
  propertyId: number;
  property?: {
    id: number;
    title: string;
    district?: string;
    city?: string;
    images?: string[] | string;
  };
  otherParty?: {
    id: string;
    fullName: string;
    role: string;
    isOnline?: boolean;
    isTyping?: boolean;
    lastSeenAt?: string | null;
  };
  lastMessage?: {
    id: string;
    body: string;
    messageType: string;
    createdAt: string;
    senderId: string;
  } | null;
  isBlockedByMe?: boolean;
  hasBlockedMe?: boolean;
  unreadCount?: number;
  updatedAt: string;
}

export interface ChatConversationDetail {
  id: string;
  propertyId: number;
  propertyTitle: string;
  propertyDistrict: string;
  isOwner: boolean;
  isBlockedByMe?: boolean;
  hasBlockedMe?: boolean;
  otherParty: {
    id: string;
    fullName: string;
    role: string;
    isOnline: boolean;
    isTyping: boolean;
    lastSeenAt: string | null;
  };
  chatHoursAllDay?: boolean;
  chatStartHour?: number;
  chatEndHour?: number;
  chatHoursLabel?: string;
  isWithinChatHours?: boolean;
  chatEnabled?: boolean;
  chatAllowedNow?: boolean;
}

export interface ChatMessageItem {
  id: string;
  conversationId?: string;
  senderId: string;
  senderName?: string;
  isMine?: boolean;
  messageType: "text" | "image" | "document" | "voice" | "location" | string;
  body: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  voiceDuration?: number | null;
  locationLat?: number | null;
  locationLng?: number | null;
  locationLabel?: string | null;
  editedAt?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PlatformStats {
  activeProperties: number;
  totalUsers: number;
  totalNeshasst: number;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  propertyId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface NeshasstSessionSummary {
  id: string;
  propertyId: number;
  title: string;
  propertyAddress: string;
  status: string;
  roomMode: string;
  privacyMode: string;
  scheduledDate: string;
  scheduledTime: string;
  hostAgentName: string;
  hostAgencyName: string;
  buyerName: string;
  sellerName: string;
  onlineCount?: number;
}

export interface UserReportItem {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  description: string | null;
  attachmentFiles: string[];
  status: string;
  actionTaken: string | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface BlockedUserItem {
  id: string;
  fullName: string;
  role: string;
  blockedAt: string;
}

export interface SupportTicketItem {
  id: string;
  category: string;
  targetType: string | null;
  targetId: string | null;
  subject: string;
  description: string;
  attachmentFiles: string[];
  status: string;
  adminResponse: string | null;
  resolvedAt: string | null;
  createdAt: string;
}
