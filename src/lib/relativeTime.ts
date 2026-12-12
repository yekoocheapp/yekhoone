/**
 * Formats a timestamp into concise Persian relative elapsed time
 * (e.g., "لحظاتی پیش", "۱۲ دقیقه پیش", "۳ ساعت پیش", "۲ روز پیش").
 * Never renders a raw calendar date.
 */
export function formatRelativePostedTime(
  input?: string | Date | number | null
): string {
  if (!input) return "لحظاتی پیش";
  const date = input instanceof Date ? input : new Date(input);
  const ts = date.getTime();
  if (!Number.isFinite(ts)) return "لحظاتی پیش";

  const diffMs = Math.max(0, Date.now() - ts);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "لحظاتی پیش";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin.toLocaleString("fa-IR")} دقیقه پیش`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour.toLocaleString("fa-IR")} ساعت پیش`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay.toLocaleString("fa-IR")} روز پیش`;

  if (diffDay < 30) {
    const weeks = Math.max(1, Math.floor(diffDay / 7));
    return `${weeks.toLocaleString("fa-IR")} هفته پیش`;
  }

  if (diffDay < 365) {
    const months = Math.max(1, Math.floor(diffDay / 30));
    return `${months.toLocaleString("fa-IR")} ماه پیش`;
  }

  const years = Math.max(1, Math.floor(diffDay / 365));
  return `${years.toLocaleString("fa-IR")} سال پیش`;
}
