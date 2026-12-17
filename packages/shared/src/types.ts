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
  belaAvazTomans?: string | null;
  projectDurationMonths?: number | null;
  permitStatus?: string | null;
  builderReputationNotes?: string | null;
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
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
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
  createdAt: string;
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
    lastSeenAt?: string | null;
  };
  lastMessage?: {
    id: string;
    body: string;
    messageType: string;
    createdAt: string;
    senderId: string;
  } | null;
  unreadCount?: number;
  updatedAt: string;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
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
