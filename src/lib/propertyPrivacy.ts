import crypto from "node:crypto";
import { getJwtSecret } from "./env";

export interface PropertyLocationInput {
  id: number | string;
  lat: number;
  lng: number;
  address?: string | null;
  district?: string | null;
  city?: string | null;
  locationVisibility?: string | null;
  locationRadiusMeters?: number | null;
}

export interface SanitizedPropertyLocation {
  lat: number | null;
  lng: number | null;
  coordinates: { lat: number; lng: number } | null;
  address: string;
}

/**
 * Deterministically obfuscates approximate coordinates using server-side HMAC so:
 * 1) Repeated requests cannot average out the jitter to recover exact coordinates.
 * 2) The shifted marker stays inside the configured approximate circle radius.
 */
export function obfuscateApproximateCoords(
  propertyId: number | string,
  lat: number,
  lng: number,
  radiusMeters = 300
): { lat: number; lng: number } {
  const safeRadius = Math.min(5000, Math.max(100, Number(radiusMeters) || 300));
  const digest = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`approx-loc:${String(propertyId)}`)
    .digest();

  // Derive deterministic angle [0, 2*pi) and radial distance [0.25*R, 0.65*R]
  const angleRatio = digest.readUInt32BE(0) / 0xffffffff;
  const distRatio = digest.readUInt32BE(4) / 0xffffffff;

  const angle = angleRatio * Math.PI * 2;
  const offsetMeters = safeRadius * (0.25 + distRatio * 0.4);

  const metersPerDegLat = 111_320;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const metersPerDegLng = metersPerDegLat * cosLat;

  const shiftedLat = Number((lat + (Math.sin(angle) * offsetMeters) / metersPerDegLat).toFixed(5));
  const shiftedLng = Number((lng + (Math.cos(angle) * offsetMeters) / metersPerDegLng).toFixed(5));

  return { lat: shiftedLat, lng: shiftedLng };
}

/**
 * Enforces server-side location privacy for `hidden` and `approximate` properties (SEC-MED-01).
 * Owners, assigned agency managers, and admins retain exact coordinates for editing.
 */
export function applyLocationPrivacy(
  prop: PropertyLocationInput,
  canSeeExactLocation: boolean
): SanitizedPropertyLocation {
  const rawAddress = (prop.address || "").trim();
  const city = (prop.city || "").trim();
  const district = (prop.district || "").trim();
  const generalizedArea =
    city && district
      ? `${city}، محدوده ${district}`
      : district
      ? `محدوده ${district}`
      : city || "محدوده محرمانه";

  const vis = (prop.locationVisibility || "approximate").toLowerCase();

  if (canSeeExactLocation || vis === "exact") {
    return {
      lat: prop.lat,
      lng: prop.lng,
      coordinates: { lat: prop.lat, lng: prop.lng },
      address: rawAddress || generalizedArea
    };
  }

  if (vis === "hidden") {
    return {
      lat: null,
      lng: null,
      coordinates: null,
      address: `${generalizedArea} (موقعیت دقیق محرمانه)`
    };
  }

  // Default: "approximate"
  const shifted = obfuscateApproximateCoords(
    prop.id,
    prop.lat,
    prop.lng,
    prop.locationRadiusMeters ?? 300
  );
  return {
    lat: shifted.lat,
    lng: shifted.lng,
    coordinates: shifted,
    address: generalizedArea
  };
}
