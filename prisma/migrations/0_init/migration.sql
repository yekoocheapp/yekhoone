-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "passwordHash" TEXT NOT NULL,
    "hasPassword" BOOLEAN NOT NULL DEFAULT true,
    "role" TEXT NOT NULL DEFAULT 'buyer',
    "adminRole" TEXT,
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "totpSecretEnc" TEXT,
    "totpBackupCodesJson" TEXT,
    "totpEnabledAt" TIMESTAMP(3),
    "province" TEXT NOT NULL DEFAULT 'تهران',
    "city" TEXT NOT NULL DEFAULT 'تهران',
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "agencyId" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuyerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "demandType" TEXT,
    "budgetLabel" TEXT,
    "minBudgetTomans" TEXT,
    "maxBudgetTomans" TEXT,
    "desiredDistricts" TEXT,
    "minMeters" DOUBLE PRECISION,
    "minBedrooms" INTEGER,
    "propertyTypes" TEXT,
    "demandItemsJson" TEXT,
    "amenities" TEXT,
    "urgency" TEXT,
    "additionalNotes" TEXT,
    "barterAssetsJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuyerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sellerType" TEXT NOT NULL DEFAULT 'owner',
    "companyName" TEXT,
    "nationalId" TEXT,
    "nationalIdVerified" BOOLEAN NOT NULL DEFAULT false,
    "deedVerified" BOOLEAN NOT NULL DEFAULT false,
    "propertyType" TEXT,
    "district" TEXT,
    "isBarterAccepted" BOOLEAN NOT NULL DEFAULT false,
    "barterTargetDescription" TEXT,
    "builderResumeJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeveloperProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "logo" TEXT,
    "legalEntityType" TEXT,
    "registrationNumber" TEXT,
    "nationalId" TEXT,
    "ceoName" TEXT,
    "constructionLicense" TEXT,
    "grade" TEXT,
    "officePhone" TEXT,
    "officeAddress" TEXT,
    "website" TEXT,
    "activeDistricts" TEXT,
    "completedUnitsCount" INTEGER NOT NULL DEFAULT 0,
    "yearsExperience" INTEGER NOT NULL DEFAULT 0,
    "aboutCompany" TEXT,
    "portfolioProjectsJson" TEXT,
    "isVerifiedDeveloper" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeveloperProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "licenseCode" TEXT,
    "nationalCode" TEXT,
    "agencyName" TEXT,
    "agencyId" TEXT,
    "affiliationType" TEXT NOT NULL DEFAULT 'independent',
    "requestedAgencyId" TEXT,
    "specialtyDistrict" TEXT,
    "specialtyDistricts" TEXT,
    "dealTypesSpecialty" TEXT,
    "bio" TEXT,
    "officePhone" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "dealsCount" INTEGER NOT NULL DEFAULT 0,
    "isVerifiedByAgency" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agency" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalEntityName" TEXT,
    "registrationNumber" TEXT,
    "managerName" TEXT NOT NULL,
    "ownerNationalCode" TEXT,
    "supervisorName" TEXT,
    "licenseNumber" TEXT,
    "phone" TEXT NOT NULL,
    "officePhone" TEXT,
    "address" TEXT,
    "officeType" TEXT,
    "buildingUnit" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "logo" TEXT DEFAULT '/logo.jpg',
    "description" TEXT,
    "province" TEXT NOT NULL DEFAULT 'تهران',
    "city" TEXT NOT NULL DEFAULT 'تهران',
    "districtsCovered" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Property" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "province" TEXT NOT NULL DEFAULT 'تهران',
    "city" TEXT NOT NULL DEFAULT 'تهران',
    "district" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "propertyType" TEXT NOT NULL,
    "meters" DOUBLE PRECISION NOT NULL,
    "bedrooms" INTEGER NOT NULL DEFAULT 0,
    "floor" INTEGER NOT NULL DEFAULT 0,
    "totalFloors" INTEGER NOT NULL DEFAULT 1,
    "unitsPerFloor" INTEGER NOT NULL DEFAULT 1,
    "age" INTEGER NOT NULL DEFAULT 0,
    "orientation" TEXT,
    "hasParking" BOOLEAN NOT NULL DEFAULT false,
    "hasElevator" BOOLEAN NOT NULL DEFAULT false,
    "hasStorage" BOOLEAN NOT NULL DEFAULT false,
    "hasBalcony" BOOLEAN NOT NULL DEFAULT false,
    "hasRoofGarden" BOOLEAN NOT NULL DEFAULT false,
    "hasPoolSaunaJacuzzi" BOOLEAN NOT NULL DEFAULT false,
    "hasFiberInternet" BOOLEAN NOT NULL DEFAULT false,
    "hasCentralAntenna" BOOLEAN NOT NULL DEFAULT false,
    "hasWaterPumpTank" BOOLEAN NOT NULL DEFAULT false,
    "coolingSystem" TEXT,
    "heatingSystem" TEXT,
    "flooring" TEXT,
    "deedStatus" TEXT,
    "deposit" TEXT,
    "rent" TEXT,
    "totalPrice" TEXT,
    "pricePerMeter" TEXT,
    "hasVirtualTour" BOOLEAN NOT NULL DEFAULT false,
    "virtualTourData" TEXT,
    "videoTourUrl" TEXT,
    "isBarter" BOOLEAN NOT NULL DEFAULT false,
    "isPartnership" BOOLEAN NOT NULL DEFAULT false,
    "frontageMeters" DOUBLE PRECISION,
    "streetWidth" DOUBLE PRECISION,
    "densityPermit" TEXT,
    "agencyName" TEXT,
    "agencyPhone" TEXT,
    "agencyId" TEXT,
    "agentName" TEXT,
    "agentPhone" TEXT,
    "agentRole" TEXT,
    "agentRating" DOUBLE PRECISION NOT NULL DEFAULT 4.9,
    "agentDealsCount" INTEGER NOT NULL DEFAULT 0,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "images" TEXT NOT NULL,
    "tags" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "locationVisibility" TEXT NOT NULL DEFAULT 'approximate',
    "locationRadiusMeters" INTEGER NOT NULL DEFAULT 300,
    "contactPreference" TEXT NOT NULL DEFAULT 'both',
    "callHoursAllDay" BOOLEAN NOT NULL DEFAULT true,
    "callStartHour" INTEGER NOT NULL DEFAULT 9,
    "callEndHour" INTEGER NOT NULL DEFAULT 21,
    "chatHoursAllDay" BOOLEAN NOT NULL DEFAULT true,
    "chatStartHour" INTEGER NOT NULL DEFAULT 9,
    "chatEndHour" INTEGER NOT NULL DEFAULT 22,
    "lastAlgorithmicBump" TEXT,
    "nextAlgorithmicBump" TEXT,
    "bumpIntervalHours" INTEGER NOT NULL DEFAULT 4,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "moderationStatus" TEXT NOT NULL DEFAULT 'approved',
    "moderationComment" TEXT,
    "postKind" TEXT NOT NULL DEFAULT 'property_listing',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT,

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BarterTerms" (
    "id" SERIAL NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "targetAsset" TEXT NOT NULL,
    "targetAssetLabel" TEXT NOT NULL,
    "cashDeltaTomans" TEXT,
    "isDirectSwap" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,

    CONSTRAINT "BarterTerms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnershipTerms" (
    "id" SERIAL NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "ownerSharePercent" INTEGER NOT NULL DEFAULT 60,
    "builderSharePercent" INTEGER NOT NULL DEFAULT 40,
    "belaAvazTomans" TEXT,
    "belaAvazBasis" TEXT,
    "housingDepositTomans" TEXT,
    "housingRentTomans" TEXT,
    "projectDurationMonths" INTEGER,
    "permitDurationMonths" INTEGER,
    "targetBuildingTier" TEXT,
    "guaranteeTerms" TEXT,
    "builderReputationNotes" TEXT,
    "landLengthMeters" DOUBLE PRECISION,
    "secondaryStreetWidth" DOUBLE PRECISION,
    "correctionMeters" DOUBLE PRECISION,
    "netAreaMeters" DOUBLE PRECISION,
    "landShape" TEXT,
    "plotPosition" TEXT,
    "landSlope" TEXT,
    "hasSoilTest" BOOLEAN,
    "permitStatus" TEXT,
    "zoningCode" TEXT,
    "permittedFloors" INTEGER,
    "permittedBasements" INTEGER,
    "occupancyPercent" INTEGER,
    "isWornTexture" BOOLEAN,
    "canAggregate" BOOLEAN,
    "hasUtmMap" BOOLEAN,
    "constraintsJson" TEXT,
    "existingFloors" INTEGER,
    "existingUnits" INTEGER,
    "occupancyStatus" TEXT,
    "utilitiesJson" TEXT,
    "ownersCount" INTEGER,
    "inheritanceStatus" TEXT,
    "legalIssuesJson" TEXT,
    "targetAmenitiesJson" TEXT,
    "documentsJson" TEXT,
    "desiredDistrictsJson" TEXT,
    "minDesiredMeters" DOUBLE PRECISION,
    "maxDesiredMeters" DOUBLE PRECISION,

    CONSTRAINT "PartnershipTerms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Favorite" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NeshasstSession" (
    "id" TEXT NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "propertyAddress" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "scheduledDate" TEXT NOT NULL,
    "scheduledTime" TEXT NOT NULL,
    "hostAgentName" TEXT NOT NULL,
    "hostAgencyName" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerPhone" TEXT NOT NULL,
    "buyerId" TEXT,
    "sellerName" TEXT NOT NULL,
    "sellerPhone" TEXT NOT NULL,
    "sellerId" TEXT,
    "contractDraft" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NeshasstSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedSearch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "filtersJson" TEXT NOT NULL,
    "isAlertEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notifyChannels" TEXT NOT NULL DEFAULT '["in_app","telegram","bale","whatsapp"]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedSearch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgencyInvitation" (
    "id" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "inviterId" TEXT NOT NULL,
    "inviteePhone" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "resolutionNote" TEXT,
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "details" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleUpgradeRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currentRole" TEXT NOT NULL,
    "requestedRole" TEXT NOT NULL,
    "nationalCode" TEXT,
    "licenseCode" TEXT,
    "agencyName" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "adminComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoleUpgradeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'bookmark',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "propertyId" INTEGER,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyView" (
    "id" TEXT NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "viewerKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PropertyView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatConversation" (
    "id" TEXT NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "buyerId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "deletedForBuyer" BOOLEAN NOT NULL DEFAULT false,
    "deletedForOwner" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "messageType" TEXT NOT NULL DEFAULT 'text',
    "body" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentName" TEXT,
    "attachmentMime" TEXT,
    "attachmentSize" INTEGER,
    "voiceDuration" INTEGER,
    "locationLat" DOUBLE PRECISION,
    "locationLng" DOUBLE PRECISION,
    "locationLabel" TEXT,
    "editedAt" TIMESTAMP(3),
    "deletedForBuyer" BOOLEAN NOT NULL DEFAULT false,
    "deletedForOwner" BOOLEAN NOT NULL DEFAULT false,
    "deletedForAll" BOOLEAN NOT NULL DEFAULT false,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "deviceName" TEXT,
    "platform" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevicePushToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'expo',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DevicePushToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessengerConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "externalChatId" TEXT NOT NULL,
    "externalUsername" TEXT,
    "displayLabel" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessengerConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessengerLinkToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessengerLinkToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertDeliveryLog" (
    "id" TEXT NOT NULL,
    "savedSearchId" TEXT,
    "userId" TEXT,
    "propertyId" INTEGER NOT NULL,
    "platform" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "externalMessageId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertDeliveryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtpCode" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'auth',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CmsSiteConfig" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL DEFAULT 'global',
    "publishedVersionId" TEXT,
    "draftVersionId" TEXT,
    "scheduledVersionId" TEXT,
    "scheduledPublishAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsSiteConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CmsConfigVersion" (
    "id" TEXT NOT NULL,
    "configId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "dataJson" TEXT NOT NULL,
    "changeNote" TEXT,
    "changedSectionsJson" TEXT,
    "authorId" TEXT,
    "authorName" TEXT NOT NULL,
    "authorAdminRole" TEXT NOT NULL DEFAULT 'super_admin',
    "scheduledFor" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CmsConfigVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CmsMediaAsset" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "altText" TEXT,
    "category" TEXT NOT NULL DEFAULT 'general',
    "uploadedById" TEXT,
    "uploadedByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CmsMediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationAnalysis" (
    "id" TEXT NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'shadow',
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "verdict" TEXT NOT NULL DEFAULT 'approve',
    "reasonsJson" TEXT NOT NULL DEFAULT '[]',
    "adminSummaryFa" TEXT NOT NULL DEFAULT '',
    "userHintFa" TEXT,
    "textHash" TEXT,
    "trustScore" INTEGER NOT NULL DEFAULT 50,
    "reportScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "suspectedRaid" BOOLEAN NOT NULL DEFAULT false,
    "engineVersion" TEXT NOT NULL DEFAULT 'v1-lite',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModerationAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationFeedback" (
    "id" TEXT NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "aiRiskScore" INTEGER,
    "aiVerdict" TEXT,
    "humanStatus" TEXT NOT NULL,
    "reasonTag" TEXT,
    "comment" TEXT,
    "engineVersion" TEXT NOT NULL DEFAULT 'v1-lite',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "userFullName" TEXT,
    "userPhone" TEXT,
    "userContact" TEXT,
    "propertyId" INTEGER,
    "propertyTitle" TEXT,
    "violationType" TEXT NOT NULL,
    "nsfwScore" DOUBLE PRECISION,
    "textSnapshot" TEXT,
    "fileName" TEXT,
    "fileSha256" TEXT,
    "ipAddress" TEXT,
    "status" TEXT NOT NULL DEFAULT 'archived',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlacklistedIdentifier" (
    "id" TEXT NOT NULL,
    "phone" TEXT,
    "contact" TEXT,
    "userId" TEXT,
    "userName" TEXT,
    "reason" TEXT NOT NULL,
    "evidenceId" TEXT,
    "bannedBy" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "smsSent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlacklistedIdentifier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_contact_key" ON "User"("contact");

-- CreateIndex
CREATE UNIQUE INDEX "BuyerProfile_userId_key" ON "BuyerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerProfile_userId_key" ON "SellerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "DeveloperProfile_userId_key" ON "DeveloperProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentProfile_userId_key" ON "AgentProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Property_slug_key" ON "Property"("slug");

-- CreateIndex
CREATE INDEX "Property_province_city_idx" ON "Property"("province", "city");

-- CreateIndex
CREATE UNIQUE INDEX "BarterTerms_propertyId_key" ON "BarterTerms"("propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "PartnershipTerms_propertyId_key" ON "PartnershipTerms"("propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "Favorite_userId_propertyId_key" ON "Favorite"("userId", "propertyId");

-- CreateIndex
CREATE INDEX "SavedSearch_userId_idx" ON "SavedSearch"("userId");

-- CreateIndex
CREATE INDEX "SavedSearch_isAlertEnabled_idx" ON "SavedSearch"("isAlertEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "AgencyInvitation_token_key" ON "AgencyInvitation"("token");

-- CreateIndex
CREATE INDEX "AgencyInvitation_agencyId_idx" ON "AgencyInvitation"("agencyId");

-- CreateIndex
CREATE INDEX "AgencyInvitation_inviteePhone_idx" ON "AgencyInvitation"("inviteePhone");

-- CreateIndex
CREATE INDEX "AgencyInvitation_token_idx" ON "AgencyInvitation"("token");

-- CreateIndex
CREATE INDEX "Report_reporterId_idx" ON "Report"("reporterId");

-- CreateIndex
CREATE INDEX "Report_targetType_targetId_idx" ON "Report"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "Report_status_idx" ON "Report"("status");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "RoleUpgradeRequest_userId_idx" ON "RoleUpgradeRequest"("userId");

-- CreateIndex
CREATE INDEX "RoleUpgradeRequest_status_idx" ON "RoleUpgradeRequest"("status");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PropertyView_propertyId_createdAt_idx" ON "PropertyView"("propertyId", "createdAt");

-- CreateIndex
CREATE INDEX "PropertyView_createdAt_idx" ON "PropertyView"("createdAt");

-- CreateIndex
CREATE INDEX "ChatConversation_buyerId_updatedAt_idx" ON "ChatConversation"("buyerId", "updatedAt");

-- CreateIndex
CREATE INDEX "ChatConversation_ownerId_updatedAt_idx" ON "ChatConversation"("ownerId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChatConversation_propertyId_buyerId_key" ON "ChatConversation"("propertyId", "buyerId");

-- CreateIndex
CREATE INDEX "ChatMessage_conversationId_createdAt_idx" ON "ChatMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "DevicePushToken_token_key" ON "DevicePushToken"("token");

-- CreateIndex
CREATE INDEX "DevicePushToken_userId_isActive_idx" ON "DevicePushToken"("userId", "isActive");

-- CreateIndex
CREATE INDEX "MessengerConnection_userId_platform_idx" ON "MessengerConnection"("userId", "platform");

-- CreateIndex
CREATE INDEX "MessengerConnection_platform_isActive_idx" ON "MessengerConnection"("platform", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "MessengerConnection_platform_externalChatId_key" ON "MessengerConnection"("platform", "externalChatId");

-- CreateIndex
CREATE UNIQUE INDEX "MessengerLinkToken_code_key" ON "MessengerLinkToken"("code");

-- CreateIndex
CREATE INDEX "MessengerLinkToken_userId_platform_idx" ON "MessengerLinkToken"("userId", "platform");

-- CreateIndex
CREATE INDEX "MessengerLinkToken_expiresAt_idx" ON "MessengerLinkToken"("expiresAt");

-- CreateIndex
CREATE INDEX "AlertDeliveryLog_propertyId_platform_idx" ON "AlertDeliveryLog"("propertyId", "platform");

-- CreateIndex
CREATE INDEX "AlertDeliveryLog_userId_createdAt_idx" ON "AlertDeliveryLog"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AlertDeliveryLog_savedSearchId_propertyId_platform_key" ON "AlertDeliveryLog"("savedSearchId", "propertyId", "platform");

-- CreateIndex
CREATE INDEX "OtpCode_phone_createdAt_idx" ON "OtpCode"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "OtpCode_expiresAt_idx" ON "OtpCode"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CmsSiteConfig_key_key" ON "CmsSiteConfig"("key");

-- CreateIndex
CREATE INDEX "CmsConfigVersion_configId_status_createdAt_idx" ON "CmsConfigVersion"("configId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CmsConfigVersion_configId_versionNumber_key" ON "CmsConfigVersion"("configId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CmsMediaAsset_url_key" ON "CmsMediaAsset"("url");

-- CreateIndex
CREATE INDEX "CmsMediaAsset_category_createdAt_idx" ON "CmsMediaAsset"("category", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModerationAnalysis_propertyId_key" ON "ModerationAnalysis"("propertyId");

-- CreateIndex
CREATE INDEX "ModerationAnalysis_riskScore_idx" ON "ModerationAnalysis"("riskScore");

-- CreateIndex
CREATE INDEX "ModerationAnalysis_verdict_idx" ON "ModerationAnalysis"("verdict");

-- CreateIndex
CREATE INDEX "ModerationAnalysis_textHash_idx" ON "ModerationAnalysis"("textHash");

-- CreateIndex
CREATE INDEX "ModerationFeedback_propertyId_idx" ON "ModerationFeedback"("propertyId");

-- CreateIndex
CREATE INDEX "ModerationFeedback_humanStatus_idx" ON "ModerationFeedback"("humanStatus");

-- CreateIndex
CREATE INDEX "ModerationFeedback_createdAt_idx" ON "ModerationFeedback"("createdAt");

-- CreateIndex
CREATE INDEX "EvidenceRecord_userId_idx" ON "EvidenceRecord"("userId");

-- CreateIndex
CREATE INDEX "EvidenceRecord_userPhone_idx" ON "EvidenceRecord"("userPhone");

-- CreateIndex
CREATE INDEX "EvidenceRecord_violationType_idx" ON "EvidenceRecord"("violationType");

-- CreateIndex
CREATE INDEX "EvidenceRecord_createdAt_idx" ON "EvidenceRecord"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistedIdentifier_phone_key" ON "BlacklistedIdentifier"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistedIdentifier_contact_key" ON "BlacklistedIdentifier"("contact");

-- CreateIndex
CREATE INDEX "BlacklistedIdentifier_isActive_idx" ON "BlacklistedIdentifier"("isActive");

-- CreateIndex
CREATE INDEX "BlacklistedIdentifier_userId_idx" ON "BlacklistedIdentifier"("userId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuyerProfile" ADD CONSTRAINT "BuyerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerProfile" ADD CONSTRAINT "SellerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeveloperProfile" ADD CONSTRAINT "DeveloperProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentProfile" ADD CONSTRAINT "AgentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentProfile" ADD CONSTRAINT "AgentProfile_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BarterTerms" ADD CONSTRAINT "BarterTerms_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnershipTerms" ADD CONSTRAINT "PartnershipTerms_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NeshasstSession" ADD CONSTRAINT "NeshasstSession_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedSearch" ADD CONSTRAINT "SavedSearch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgencyInvitation" ADD CONSTRAINT "AgencyInvitation_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgencyInvitation" ADD CONSTRAINT "AgencyInvitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgencyInvitation" ADD CONSTRAINT "AgencyInvitation_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleUpgradeRequest" ADD CONSTRAINT "RoleUpgradeRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyView" ADD CONSTRAINT "PropertyView_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatConversation" ADD CONSTRAINT "ChatConversation_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatConversation" ADD CONSTRAINT "ChatConversation_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatConversation" ADD CONSTRAINT "ChatConversation_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevicePushToken" ADD CONSTRAINT "DevicePushToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessengerConnection" ADD CONSTRAINT "MessengerConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessengerLinkToken" ADD CONSTRAINT "MessengerLinkToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertDeliveryLog" ADD CONSTRAINT "AlertDeliveryLog_savedSearchId_fkey" FOREIGN KEY ("savedSearchId") REFERENCES "SavedSearch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertDeliveryLog" ADD CONSTRAINT "AlertDeliveryLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertDeliveryLog" ADD CONSTRAINT "AlertDeliveryLog_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CmsConfigVersion" ADD CONSTRAINT "CmsConfigVersion_configId_fkey" FOREIGN KEY ("configId") REFERENCES "CmsSiteConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationAnalysis" ADD CONSTRAINT "ModerationAnalysis_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationFeedback" ADD CONSTRAINT "ModerationFeedback_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

