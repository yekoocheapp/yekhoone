export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 24;

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toAsciiDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export interface SanitizedIranSubscriber {
  digits: string;
  strippedLeadingZero: boolean;
  strippedCountryPrefix: boolean;
}

/**
 * Normalizes raw phone input for a +98 prefixed field (max 10 subscriber digits, no leading 0).
 */
export function sanitizeIranMobileSubscriber(raw: string): SanitizedIranSubscriber {
  let ascii = toAsciiDigits(raw).replace(/[^\d]/g, "");
  let strippedCountryPrefix = false;
  let strippedLeadingZero = false;

  if (ascii.startsWith("0098") && ascii.length > 4) {
    ascii = ascii.slice(4);
    strippedCountryPrefix = true;
  } else if (ascii.startsWith("989") && ascii.length >= 12) {
    ascii = ascii.slice(2);
    strippedCountryPrefix = true;
  } else if (ascii.startsWith("98") && ascii.length > 10 && ascii[2] === "9") {
    ascii = ascii.slice(2);
    strippedCountryPrefix = true;
  }

  if (ascii.startsWith("0")) {
    ascii = ascii.replace(/^0+/, "");
    strippedLeadingZero = true;
  }

  return {
    digits: ascii.slice(0, 10),
    strippedLeadingZero,
    strippedCountryPrefix,
  };
}

export function formatIranMobileSubscriber(digits: string): string {
  const clean = sanitizeIranMobileSubscriber(digits).digits;
  if (clean.length <= 3) return clean;
  if (clean.length <= 6) return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6, 10)}`;
}

/**
 * Resolves real Iranian mobile operator name from 3-digit subscriber prefix (e.g. "912").
 */
export function getIranMobileOperator(digits: string): string | null {
  if (digits.length < 3) return null;
  const p = Number(digits.slice(0, 3));
  if ((p >= 910 && p <= 919) || (p >= 990 && p <= 996)) return "همراه‌اول";
  if ((p >= 900 && p <= 905) || p === 930 || p === 933 || (p >= 935 && p <= 939) || p === 941) {
    return "ایرانسل";
  }
  if (p >= 920 && p <= 923) return "رایتل";
  if (p === 998) return "شاتل‌موبایل";
  if (p === 999) return "سامانتل";
  if (p === 932) return "تالیا";
  if (p === 934) return "کیش‌سل";
  return null;
}

export interface IranMobileValidationResult {
  valid: boolean;
  digits: string;
  canonical09: string;
  e164: string;
  operator: string | null;
  error?: string;
  strippedLeadingZero: boolean;
  strippedCountryPrefix: boolean;
}

export function validateIranMobileSubscriber(raw: string): IranMobileValidationResult {
  const { digits, strippedLeadingZero, strippedCountryPrefix } = sanitizeIranMobileSubscriber(raw);
  const canonical09 = digits ? `0${digits}` : "";
  const e164 = digits ? `+98${digits}` : "+98";
  const operator = getIranMobileOperator(digits);

  if (!digits) {
    return {
      valid: false,
      digits,
      canonical09,
      e164,
      operator: null,
      error: "شماره موبایل را بدون صفر اول وارد کنید",
      strippedLeadingZero,
      strippedCountryPrefix,
    };
  }

  if (!digits.startsWith("9")) {
    return {
      valid: false,
      digits,
      canonical09,
      e164,
      operator: null,
      error: "شماره موبایل ایران باید با ۹ شروع شود (بدون صفر اول)",
      strippedLeadingZero,
      strippedCountryPrefix,
    };
  }

  if (digits.length >= 3 && !operator) {
    return {
      valid: false,
      digits,
      canonical09,
      e164,
      operator: null,
      error: "پیش‌شماره اپراتور موبایل معتبر نیست",
      strippedLeadingZero,
      strippedCountryPrefix,
    };
  }

  if (digits.length < 10) {
    return {
      valid: false,
      digits,
      canonical09,
      e164,
      operator,
      error: "شماره موبایل باید دقیقاً ۱۰ رقم (بدون صفر اول) باشد",
      strippedLeadingZero,
      strippedCountryPrefix,
    };
  }

  // Reject obvious fake repeated, sequential, or alternating numbers
  const tail = digits.slice(3);
  const DUMMY_SEQUENTIAL_TAILS = new Set([
    "1234567",
    "2345678",
    "3456789",
    "0123456",
    "7654321",
    "9876543",
    "8765432",
    "6543210",
  ]);
  const isAllOrMostlyRepeated =
    /^9(\d)\1{8}$/.test(digits) ||
    /^9\d(\d)\1{7}$/.test(digits) ||
    /(\d)\1{5,}/.test(tail);
  const isSequentialRun =
    digits.slice(1) === "123456789" ||
    digits.slice(1) === "987654321" ||
    DUMMY_SEQUENTIAL_TAILS.has(tail);
  const isAlternatingDummy = /^(\d)(\d)\1\2\1\2\1$/.test(tail);

  if (isAllOrMostlyRepeated || isSequentialRun || isAlternatingDummy) {
    return {
      valid: false,
      digits,
      canonical09,
      e164,
      operator,
      error: "شماره واردشده واقعی به نظر نمی‌رسد؛ لطفاً شماره موبایل حقیقی خود را وارد کنید.",
      strippedLeadingZero,
      strippedCountryPrefix,
    };
  }

  return {
    valid: true,
    digits,
    canonical09,
    e164,
    operator,
    strippedLeadingZero,
    strippedCountryPrefix,
  };
}

export function normalizeDisplayName(raw: string): string {
  return raw
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .trim();
}

export interface DisplayNameValidationResult {
  valid: boolean;
  normalized: string;
  length: number;
  maxLength: number;
  error?: string;
}

const ALLOWED_NAME_REGEX =
  /^[\u0621-\u064A\u067E\u0686\u0698\u06AF\u06A9\u06CC\u200Ca-zA-Z0-9\u06F0-\u06F9 _.\-]+$/;

const RESERVED_DISPLAY_NAMES = new Set([
  "admin",
  "administrator",
  "root",
  "support",
  "moderator",
  "yekhoone",
  "مدیر",
  "مدیریت",
  "پشتیبانی",
  "ادمین",
  "یه خونه",
  "یه‌خونه",
  "سامانه",
]);

export function validateDisplayName(raw: string): DisplayNameValidationResult {
  const normalized = normalizeDisplayName(raw);
  const length = normalized.length;

  if (length < DISPLAY_NAME_MIN) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: `نام کاربری باید حداقل ${DISPLAY_NAME_MIN} کاراکتر باشد`,
    };
  }

  if (length > DISPLAY_NAME_MAX) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: `نام کاربری نباید بیش از ${DISPLAY_NAME_MAX} کاراکتر باشد`,
    };
  }

  if (!ALLOWED_NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: "فقط حروف فارسی/انگلیسی، عدد، فاصله، خط تیره و زیرخط مجاز است",
    };
  }

  if (/^[._\-]|[._\-]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: "نام کاربری نباید با علامت _ یا . یا - شروع یا تمام شود",
    };
  }

  const ascii = toAsciiDigits(normalized);
  if (/^\d+$/.test(ascii.replace(/[\s._\-]/g, ""))) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: "نام کاربری نمی‌تواند فقط عدد باشد",
    };
  }

  if (/\d{7,}/.test(ascii.replace(/[\s\-]/g, ""))) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: "قرار دادن شماره تماس در نام کاربری مجاز نیست",
    };
  }

  const lower = ascii.toLowerCase();
  if (/(https?:\/\/|www\.|\.com\b|\.ir\b|t\.me\/|@)/i.test(lower)) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: "درج لینک یا آیدی در نام کاربری مجاز نیست",
    };
  }

  if (RESERVED_DISPLAY_NAMES.has(lower)) {
    return {
      valid: false,
      normalized,
      length,
      maxLength: DISPLAY_NAME_MAX,
      error: "این نام کاربری رزرو شده است",
    };
  }

  return {
    valid: true,
    normalized,
    length,
    maxLength: DISPLAY_NAME_MAX,
  };
}

/**
 * Extracts a fixed-length OTP code from direct input or full incoming SMS body.
 */
export function extractOtpDigits(raw: string, length = 5): string {
  const ascii = toAsciiDigits(raw);
  const regex = new RegExp(`(?<!\\d)(\\d{${length}})(?!\\d)`);
  const tokenMatch = ascii.match(regex);
  if (tokenMatch && tokenMatch[1] && ascii.trim().length > length) {
    return tokenMatch[1];
  }
  return ascii.replace(/\D/g, "").slice(0, length);
}
