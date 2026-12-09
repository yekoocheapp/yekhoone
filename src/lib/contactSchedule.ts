export type ContactPreference = "both" | "phone_only" | "chat_only";

export interface ContactScheduleConfig {
  contactPreference?: ContactPreference | string | null;
  callHoursAllDay?: boolean | null;
  callStartHour?: number | null;
  callEndHour?: number | null;
  chatHoursAllDay?: boolean | null;
  chatStartHour?: number | null;
  chatEndHour?: number | null;
}

export const HOUR_OPTIONS: Array<{ value: number; label: string }> = Array.from(
  { length: 24 },
  (_, h) => ({
    value: h,
    label: `${String(h).padStart(2, "0")}:00`.replace(/[0-9]/g, (d) =>
      "۰۱۲۳۴۵۶۷۸۹"[Number(d)]
    )
  })
);

export function formatHourFa(hour: number): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return `${String(normalized).padStart(2, "0")}:00`.replace(/[0-9]/g, (d) =>
    "۰۱۲۳۴۵۶۷۸۹"[Number(d)]
  );
}

/**
 * Returns the current hour (0-23) in Asia/Tehran timezone so client & server enforce identical schedules.
 */
export function getCurrentTehranHour(date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tehran",
      hour: "numeric",
      hour12: false
    }).formatToParts(date);
    const hourPart = parts.find((p) => p.type === "hour")?.value;
    const parsed = Number(hourPart);
    if (!Number.isNaN(parsed)) {
      return parsed === 24 ? 0 : parsed;
    }
  } catch {
    // Fallback to local hour
  }
  return date.getHours();
}

/**
 * Checks whether the current hour is within [startHour, endHour).
 * Supports overnight ranges like 20 -> 2 cleanly.
 */
export function isWithinAllowedHours(
  allDay: boolean | null | undefined,
  startHour: number | null | undefined,
  endHour: number | null | undefined,
  nowHour: number = getCurrentTehranHour()
): boolean {
  if (allDay !== false) return true;
  const start = typeof startHour === "number" && Number.isFinite(startHour) ? startHour : 9;
  const end = typeof endHour === "number" && Number.isFinite(endHour) ? endHour : 21;
  if (start === end) return true;
  if (start < end) {
    return nowHour >= start && nowHour < end;
  }
  // Overnight window (e.g., 20:00 to 02:00)
  return nowHour >= start || nowHour < end;
}

export function formatAllowedHoursLabel(
  allDay: boolean | null | undefined,
  startHour: number | null | undefined,
  endHour: number | null | undefined
): string {
  if (allDay !== false) return "همه‌ساعته (۲۴ ساعته)";
  const start = typeof startHour === "number" && Number.isFinite(startHour) ? startHour : 9;
  const end = typeof endHour === "number" && Number.isFinite(endHour) ? endHour : 21;
  return `از ساعت ${formatHourFa(start)} تا ${formatHourFa(end)}`;
}

export function normalizeContactPreference(val?: string | null): ContactPreference {
  if (val === "phone_only" || val === "chat_only" || val === "both") return val;
  return "both";
}

export function isPhoneAllowedByPreference(pref?: string | null): boolean {
  const norm = normalizeContactPreference(pref);
  return norm === "both" || norm === "phone_only";
}

export function isChatAllowedByPreference(pref?: string | null): boolean {
  const norm = normalizeContactPreference(pref);
  return norm === "both" || norm === "chat_only";
}
