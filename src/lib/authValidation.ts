import {
  isInsideIranBounds,
  isValidIranProvinceCity,
  normalizeIranMobile,
} from "@/data/iranLocations";
import { getIranMobileOperator } from "@yekhoone/shared";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toLatinDigits(raw: string): string {
  return String(raw || "")
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function formatIranMobileDisplay(raw: string): string {
  const digits = normalizeIranMobile(toLatinDigits(raw)).replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 11)}`;
}

const DUMMY_MOBILE_TAILS = new Set([
  "1234567",
  "2345678",
  "3456789",
  "0123456",
  "7654321",
  "9876543",
  "8765432",
  "6543210",
]);

export interface IranMobilePhoneResult {
  valid: boolean;
  normalized: string;
  formatted: string;
  operator: string | null;
  error?: string;
}

/**
 * Strict Iranian mobile phone validator:
 * - Rejects emails, letters, and non-09 prefixes
 * - Enforces real Iranian mobile operator prefixes (Hamrah-e-Aval, Irancell, Rightel, Shatel, Samantel, Taliya, KishCell)
 * - Rejects obvious dummy/fake patterns (repeated 6+ digits, sequential runs, alternating pairs)
 */
export function validateIranMobilePhone(raw: string): IranMobilePhoneResult {
  const input = String(raw || "").trim();
  if (!input) {
    return {
      valid: false,
      normalized: "",
      formatted: "",
      operator: null,
      error: "وارد کردن شماره تلفن همراه الزامی است.",
    };
  }

  if (input.includes("@")) {
    return {
      valid: false,
      normalized: "",
      formatted: "",
      operator: null,
      error: "ثبت‌نام فقط با شماره موبایل معتبر ایران مجاز است و ایمیل پذیرفته نمی‌شود.",
    };
  }

  const normalized = normalizeIranMobile(input);
  const formatted = formatIranMobileDisplay(normalized);

  if (!/^\d+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      formatted,
      operator: null,
      error: "شماره موبایل فقط باید شامل ارقام باشد (الگو: 0912 345 6789).",
    };
  }

  if (!normalized.startsWith("09")) {
    return {
      valid: false,
      normalized,
      formatted,
      operator: null,
      error: "شماره موبایل ایران باید با ۰۹ شروع شود (الگو: 0912 345 6789).",
    };
  }

  const subscriber = normalized.slice(1); // 10 digits starting with 9
  const operator = getIranMobileOperator(subscriber);

  if (normalized.length >= 4 && !operator) {
    return {
      valid: false,
      normalized,
      formatted,
      operator: null,
      error: "پیش‌شماره اپراتور موبایل معتبر نیست (مثال: ۰۹۱۲، ۰۹۳۵، ۰۹۱۹، ۰۹۰۱، ۰۹۲۱، ۰۹۹۰).",
    };
  }

  if (normalized.length !== 11) {
    return {
      valid: false,
      normalized,
      formatted,
      operator,
      error: "شماره موبایل باید دقیقاً ۱۱ رقم باشد (الگو: 0912 345 6789).",
    };
  }

  const tail = subscriber.slice(3); // last 7 digits
  const isAllOrMostlyRepeated =
    /^9(\d)\1{8}$/.test(subscriber) ||
    /^9\d(\d)\1{7}$/.test(subscriber) ||
    /(\d)\1{5,}/.test(tail);
  const isSequentialRun =
    subscriber.slice(1) === "123456789" ||
    subscriber.slice(1) === "987654321" ||
    DUMMY_MOBILE_TAILS.has(tail);
  const isAlternatingDummy = /^(\d)(\d)\1\2\1\2\1$/.test(tail);

  if (isAllOrMostlyRepeated || isSequentialRun || isAlternatingDummy) {
    return {
      valid: false,
      normalized,
      formatted,
      operator,
      error: "شماره واردشده واقعی به نظر نمی‌رسد؛ لطفاً شماره موبایل حقیقی خود را وارد کنید.",
    };
  }

  return {
    valid: true,
    normalized,
    formatted,
    operator,
  };
}

const IRAN_LANDLINE_AREA_CODES: Record<string, string> = {
  "011": "مازندران",
  "013": "گیلان",
  "017": "گلستان",
  "021": "تهران",
  "023": "سمنان",
  "024": "زنجان",
  "025": "قم",
  "026": "البرز",
  "028": "قزوین",
  "031": "اصفهان",
  "034": "کرمان",
  "035": "یزد",
  "038": "چهارمحال و بختیاری",
  "041": "آذربایجان شرقی",
  "044": "آذربایجان غربی",
  "045": "اردبیل",
  "051": "خراسان رضوی",
  "054": "سیستان و بلوچستان",
  "056": "خراسان جنوبی",
  "058": "خراسان شمالی",
  "061": "خوزستان",
  "066": "لرستان",
  "071": "فارس",
  "074": "کهگیلویه و بویراحمد",
  "076": "هرمزگان",
  "077": "بوشهر",
  "081": "همدان",
  "083": "کرمانشاه",
  "084": "ایلام",
  "086": "مرکزی",
  "087": "کردستان",
};

const DUMMY_LANDLINE_SUBSCRIBERS = new Set([
  "12345678",
  "23456789",
  "87654321",
  "98765432",
]);

export interface IranLandlineResult {
  valid: boolean;
  normalized: string;
  areaCity?: string;
  error?: string;
}

export function validateIranLandlinePhone(
  raw: string,
  required = false
): IranLandlineResult {
  const input = toLatinDigits(raw).replace(/[\s\-_()]/g, "").trim();
  if (!input) {
    if (required) {
      return {
        valid: false,
        normalized: "",
        error: "وارد کردن شماره تلفن ثابت با پیش‌شماره شهر الزامی است (مثال: 02122334455).",
      };
    }
    return { valid: true, normalized: "" };
  }

  if (!/^\d{11}$/.test(input)) {
    return {
      valid: false,
      normalized: input,
      error: "تلفن ثابت باید ۱۱ رقم همراه با پیش‌شماره استان باشد (مثال: 02122334455).",
    };
  }

  const areaCode = input.slice(0, 3);
  const areaCity = IRAN_LANDLINE_AREA_CODES[areaCode];
  if (!areaCity) {
    return {
      valid: false,
      normalized: input,
      error: "پیش‌شماره استان معتبر نیست (مثال: ۰۲۱ تهران، ۰۳۱ اصفهان، ۰۵۱ مشهد).",
    };
  }

  const subscriber = input.slice(3); // 8 digits
  if (subscriber.startsWith("0") || subscriber.startsWith("1")) {
    return {
      valid: false,
      normalized: input,
      error: "شماره تلفن ثابت واردشده معتبر نیست.",
    };
  }

  if (/(\d)\1{5,}/.test(subscriber) || DUMMY_LANDLINE_SUBSCRIBERS.has(subscriber)) {
    return {
      valid: false,
      normalized: input,
      error: "شماره تلفن ثابت واردشده واقعی به نظر نمی‌رسد.",
    };
  }

  return { valid: true, normalized: input, areaCity };
}

export const MAX_OFFICE_PHONES = 5;

export function parseOfficePhoneList(
  raw: string | string[] | null | undefined
): string[] {
  const segments = Array.isArray(raw)
    ? raw.map((item) => String(item ?? ""))
    : String(raw ?? "").split(/[,،;؛\/|\n]+/);

  return segments
    .map((seg) => toLatinDigits(seg).replace(/[\s\-_()]/g, "").trim())
    .filter(Boolean);
}

export function serializeOfficePhones(list: string[]): string {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of list) {
    const normalized = toLatinDigits(item).replace(/[\s\-_()]/g, "").trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    cleaned.push(normalized);
    if (cleaned.length >= MAX_OFFICE_PHONES) break;
  }
  return cleaned.join(", ");
}

export interface IranLandlineListResult {
  valid: boolean;
  phones: string[];
  normalized: string;
  error?: string;
  invalidIndex?: number;
}

export function validateIranLandlinePhones(
  raw: string | string[] | null | undefined,
  required = false
): IranLandlineListResult {
  const phones = parseOfficePhoneList(raw);
  if (phones.length === 0) {
    return {
      valid: !required,
      phones: [],
      normalized: "",
      error: required
        ? "وارد کردن حداقل یک شماره تلفن ثابت با پیش‌شماره شهر الزامی است (مثال: 02122334455)."
        : undefined,
    };
  }

  if (phones.length > MAX_OFFICE_PHONES) {
    return {
      valid: false,
      phones,
      normalized: "",
      error: `حداکثر ${MAX_OFFICE_PHONES.toLocaleString("fa-IR")} شماره تلفن ثابت می‌توانید ثبت کنید.`,
    };
  }

  const normalizedList: string[] = [];
  for (let idx = 0; idx < phones.length; idx++) {
    const check = validateIranLandlinePhone(phones[idx], true);
    if (!check.valid) {
      return {
        valid: false,
        phones,
        normalized: "",
        invalidIndex: idx,
        error:
          phones.length > 1
            ? `شماره ثابت ${(idx + 1).toLocaleString("fa-IR")}: ${check.error}`
            : check.error,
      };
    }
    normalizedList.push(check.normalized);
  }

  if (new Set(normalizedList).size !== normalizedList.length) {
    return {
      valid: false,
      phones: normalizedList,
      normalized: "",
      error: "شماره تلفن ثابت تکراری وارد شده است.",
    };
  }

  return {
    valid: true,
    phones: normalizedList,
    normalized: normalizedList.join(", "),
  };
}

export interface IranNationalCodeResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Validates Iranian 10-digit National Code using the official Mod-11 checksum.
 */
export function validateIranNationalCode(
  raw: string,
  required = false
): IranNationalCodeResult {
  const digits = toLatinDigits(raw).replace(/[\s\-]/g, "").trim();
  if (!digits) {
    if (required) {
      return {
        valid: false,
        normalized: "",
        error: "وارد کردن کد ملی ۱۰ رقمی صاحب املاک الزامی است.",
      };
    }
    return { valid: true, normalized: "" };
  }

  if (!/^\d{10}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: "کد ملی باید دقیقاً ۱۰ رقم عددی باشد.",
    };
  }

  if (/^(\d)\1{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: "کد ملی واردشده معتبر نیست.",
    };
  }

  const check = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  const remainder = sum % 11;
  const expected = remainder < 2 ? remainder : 11 - remainder;

  if (check !== expected) {
    return {
      valid: false,
      normalized: digits,
      error: "رقم کنترلی کد ملی صحیح نیست؛ لطفاً کد ملی واقعی را بررسی کنید.",
    };
  }

  return { valid: true, normalized: digits };
}

export function validateIranLegalNationalId(
  raw: string,
  required = false
): { valid: boolean; normalized: string; error?: string } {
  const digits = toLatinDigits(raw).replace(/[\s\-]/g, "").trim();
  if (!digits) {
    if (required) {
      return {
        valid: false,
        normalized: "",
        error: "وارد کردن شناسه ملی ۱۱ رقمی شرکت الزامی است.",
      };
    }
    return { valid: true, normalized: "" };
  }

  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: "شناسه ملی شرکت باید ۱۱ رقم معتبر باشد.",
    };
  }

  return { valid: true, normalized: digits };
}

const PERSON_NAME_RE = /^[\u0621-\u064A\u067E\u0686\u0698\u06AF\u06A9\u06CC\u200Ca-zA-Z\s]+$/;

export function validatePersonName(raw: string, label: string): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return `وارد کردن ${label} الزامی است.`;
  if (trimmed.length < 2) return `${label} باید حداقل ۲ حرف باشد.`;
  if (trimmed.length > 40) return `${label} نباید بیش از ۴۰ حرف باشد.`;
  if (!PERSON_NAME_RE.test(trimmed)) {
    return `${label} فقط می‌تواند شامل حروف فارسی یا انگلیسی و فاصله باشد.`;
  }
  return null;
}

export type AgencyOfficeType = "street_shop" | "office_department";

export function validateAgencyOfficeType(raw: unknown): AgencyOfficeType | null {
  if (raw === "street_shop" || raw === "office_department") return raw;
  return null;
}

export type AgencyBusinessType = "agency" | "department";

export function validateAgencyBusinessType(raw: unknown): AgencyBusinessType | null {
  if (raw === "agency" || raw === "department") return raw;
  return null;
}

export function getAgencyTypeLabel(raw: unknown): string {
  return raw === "department" ? "دپارتمان املاک" : "آژانس املاک";
}

export function validateAgencyCoordinates(
  lat: unknown,
  lng: unknown
): { valid: boolean; lat?: number; lng?: number; error?: string } {
  const nLat = typeof lat === "number" ? lat : Number(lat);
  const nLng = typeof lng === "number" ? lng : Number(lng);

  if (
    lat === null ||
    lat === undefined ||
    lng === null ||
    lng === undefined ||
    lat === "" ||
    lng === "" ||
    !Number.isFinite(nLat) ||
    !Number.isFinite(nLng)
  ) {
    return {
      valid: false,
      error: "لطفاً موقعیت دقیق مغازه یا ساختمان دپارتمان املاک را روی نقشه انتخاب کنید.",
    };
  }

  if (!isInsideIranBounds(nLat, nLng)) {
    return {
      valid: false,
      error: "مختصات انتخاب‌شده خارج از محدوده جغرافیایی ایران است. لطفاً دوباره روی نقشه انتخاب کنید.",
    };
  }

  return {
    valid: true,
    lat: Number(nLat.toFixed(6)),
    lng: Number(nLng.toFixed(6)),
  };
}

export interface SignupClientValidationInput {
  province: string;
  city: string;
  selectedRole: string;
  firstName: string;
  lastName: string;
  contact: string;
  password: string;
  confirmPassword: string;
  isCaptchaValid: boolean;
  // Developer
  developerCompanyName?: string;
  developerNationalId?: string;
  developerOfficePhone?: string;
  // Agency
  agencyType?: AgencyBusinessType;
  agencyLegalName?: string;
  agencyOwnerNationalCode?: string;
  agencyOfficePhone?: string;
  agencyOfficeType?: AgencyOfficeType;
  agencyCoords?: { lat: number; lng: number } | null;
  agencyAddress?: string;
  agencyBuildingUnit?: string;
  // Agent
  agentAffiliationType?: "independent" | "agency";
  selectedAgencyId?: string;
}

export function validateSignupFormClient(
  input: SignupClientValidationInput
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.province || !input.city || !isValidIranProvinceCity(input.province, input.city)) {
    errors.location = "لطفاً ابتدا استان و شهر (یا شهرستان) خود را انتخاب نمایید.";
  }

  const firstNameErr = validatePersonName(input.firstName, "نام");
  if (firstNameErr) errors.firstName = firstNameErr;

  const lastNameErr = validatePersonName(input.lastName, "نام خانوادگی");
  if (lastNameErr) errors.lastName = lastNameErr;

  const phoneCheck = validateIranMobilePhone(input.contact);
  if (!phoneCheck.valid && phoneCheck.error) {
    errors.contact = phoneCheck.error;
  }

  if (!input.password) {
    errors.password = "وارد کردن کلمه عبور الزامی است.";
  } else if (input.password.length < 6) {
    errors.password = "کلمه عبور باید حداقل ۶ کاراکتر باشد.";
  } else if (input.password.length > 72) {
    errors.password = "کلمه عبور نباید بیش از ۷۲ کاراکتر باشد.";
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = "لطفاً تکرار کلمه عبور را وارد کنید.";
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "کلمه عبور و تکرار آن یکسان نیستند.";
  }

  if (input.selectedRole === "developer") {
    if (!input.developerCompanyName || input.developerCompanyName.trim().length < 2) {
      errors.developerCompanyName = "نام شرکت، هلدینگ یا گروه ساختمانی باید حداقل ۲ حرف باشد.";
    }
    if (input.developerNationalId?.trim()) {
      const natCheck = validateIranLegalNationalId(input.developerNationalId, false);
      if (!natCheck.valid && natCheck.error) errors.developerNationalId = natCheck.error;
    }
    if (input.developerOfficePhone?.trim()) {
      const landCheck = validateIranLandlinePhones(input.developerOfficePhone, false);
      if (!landCheck.valid && landCheck.error) errors.developerOfficePhone = landCheck.error;
    }
  }

  if (input.selectedRole === "agency") {
    const businessType = validateAgencyBusinessType(input.agencyType || "agency");
    if (!businessType) {
      errors.agencyType = "لطفاً نوع مجموعه خود (آژانس املاک یا دپارتمان املاک) را انتخاب کنید.";
    }
    const agencyLabel = getAgencyTypeLabel(businessType);
    if (!input.agencyLegalName || input.agencyLegalName.trim().length < 2) {
      errors.agencyLegalName = `نام حقوقی و رسمی ${agencyLabel} باید حداقل ۲ حرف باشد.`;
    }
    const natCheck = validateIranNationalCode(input.agencyOwnerNationalCode || "", true);
    if (!natCheck.valid && natCheck.error) {
      errors.agencyOwnerNationalCode = natCheck.error;
    }
    if (input.agencyOfficePhone?.trim()) {
      const landCheck = validateIranLandlinePhones(input.agencyOfficePhone, false);
      if (!landCheck.valid && landCheck.error) {
        errors.agencyOfficePhone = landCheck.error;
      }
    }
    const officeType = validateAgencyOfficeType(input.agencyOfficeType);
    if (!officeType) {
      errors.agencyOfficeType = "لطفاً نوع محل فعالیت (مغازه بر خیابان یا دپارتمان اداری) را انتخاب کنید.";
    }
    const coordCheck = validateAgencyCoordinates(
      input.agencyCoords?.lat,
      input.agencyCoords?.lng
    );
    if (!coordCheck.valid && coordCheck.error) {
      errors.agencyLocation = coordCheck.error;
    }
    if (!input.agencyAddress || input.agencyAddress.trim().length < 10) {
      errors.agencyAddress = "نشانی دقیق دفتر املاک را کامل وارد کنید (حداقل ۱۰ کاراکتر) یا از روی نقشه انتخاب نمایید.";
    }
    if (
      officeType === "office_department" &&
      (!input.agencyBuildingUnit || input.agencyBuildingUnit.trim().length < 2)
    ) {
      errors.agencyBuildingUnit =
        "برای دپارتمان اداری، ذکر نام ساختمان/برج، طبقه و شماره واحد الزامی است.";
    }
  }

  if (
    input.selectedRole === "agent" &&
    input.agentAffiliationType === "agency" &&
    !input.selectedAgencyId
  ) {
    errors.selectedAgencyId =
      "لطفاً آژانس املاک مورد نظر خود را انتخاب کنید یا گزینه مشاور مستقل را برگزینید.";
  }

  if (!input.isCaptchaValid) {
    errors.captcha = "لطفاً کد امنیتی ۵ کاراکتری ضد ربات را به‌طور کامل وارد کنید.";
  }

  return errors;
}
