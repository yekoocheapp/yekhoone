/**
 * Comprehensive Persian Number <-> Words Conversion Engine
 * YeKhoone Smart Real Estate Platform
 */

const ONES: Record<number, string> = {
  0: "صفر",
  1: "یک",
  2: "دو",
  3: "سه",
  4: "چهار",
  5: "پنج",
  6: "شش",
  7: "هفت",
  8: "هشت",
  9: "نه"
};

const TEENS: Record<number, string> = {
  10: "ده",
  11: "یازده",
  12: "دوازده",
  13: "سیزده",
  14: "چهارده",
  15: "پانزده",
  16: "شانزده",
  17: "هفده",
  18: "هجده",
  19: "نوزده"
};

const TENS: Record<number, string> = {
  20: "بیست",
  30: "سی",
  40: "چهل",
  50: "پنجاه",
  60: "شصت",
  70: "هفتاد",
  80: "هشتاد",
  90: "نود"
};

const HUNDREDS: Record<number, string> = {
  100: "یکصد",
  200: "دویست",
  300: "سیصد",
  400: "چهارصد",
  500: "پانصد",
  600: "ششصد",
  700: "هفتصد",
  800: "هشتصد",
  900: "نهصد"
};

const CHUNK_SCALES = [
  "",
  "هزار",
  "میلیون",
  "میلیارد",
  "تریلیون"
];

// Words to number lookup tables
const WORD_ONES: Record<string, number> = {
  "صفر": 0, "یک": 1, "یه": 1, "دو": 2, "سه": 3, "چهار": 4, "پنج": 5, "شش": 6, "شیش": 6, "هفت": 7, "هشت": 8, "نه": 9
};

const WORD_TEENS: Record<string, number> = {
  "ده": 10, "یازده": 11, "دوازده": 12, "سیزده": 13, "چهارده": 14, "پانزده": 15, "پونزده": 15,
  "شانزده": 16, "شونزده": 16, "هفده": 17, "هجده": 18, "هیجده": 18, "نوزده": 19
};

const WORD_TENS: Record<string, number> = {
  "بیست": 20, "سی": 30, "چهل": 40, "پنجاه": 50, "شصت": 60, "هفتاد": 70, "هشتاد": 80, "نود": 90
};

const WORD_HUNDREDS: Record<string, number> = {
  "صد": 100, "یکصد": 100, "دویست": 200, "سیصد": 300, "چهارصد": 400, "پانصد": 500, "پونصد": 500,
  "ششصد": 600, "شیشصد": 600, "هفتصد": 700, "هشتصد": 800, "نهصد": 900
};

const WORD_SCALES: Record<string, number> = {
  "هزار": 1000,
  "میلیون": 1000000,
  "میلیارد": 1000000000,
  "همت": 1000000000000,
  "تریلیون": 1000000000000
};

/**
 * Normalizes Persian and Arabic digits to English digits 0-9
 */
export function normalizeDigits(str: string): string {
  if (!str) return "";
  return String(str)
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632));
}

/**
 * Formats a numeric string or number with 3-digit comma separators
 * e.g. "12500000000" -> "12,500,000,000"
 */
export function formatPriceCommas(val: string | number): string {
  if (val === undefined || val === null || val === "") return "";
  const cleaned = normalizeDigits(String(val)).replace(/[^0-9]/g, "");
  if (!cleaned) return "";
  const num = Number(cleaned);
  if (isNaN(num)) return "";
  return num.toLocaleString("en-US");
}

/**
 * Converts a 3-digit chunk (0 to 999) to Persian words
 */
function convertThreeDigitChunk(n: number): string {
  if (n === 0) return "";
  const parts: string[] = [];

  const h = Math.floor(n / 100) * 100;
  const rem = n % 100;

  if (h > 0 && HUNDREDS[h]) {
    parts.push(HUNDREDS[h]);
  }

  if (rem >= 10 && rem <= 19) {
    if (TEENS[rem]) parts.push(TEENS[rem]);
  } else if (rem > 0) {
    const t = Math.floor(rem / 10) * 10;
    const o = rem % 10;

    if (t > 0 && TENS[t]) {
      parts.push(TENS[t]);
    }
    if (o > 0 && ONES[o]) {
      parts.push(ONES[o]);
    }
  }

  return parts.join(" و ");
}

/**
 * Converts any number to full Persian words with "تومان"
 * e.g. 12500000000 -> "دوازده میلیارد و پانصد میلیون تومان"
 */
export function numberToPersianWords(val: string | number): string {
  if (val === undefined || val === null || val === "") return "";
  const cleaned = normalizeDigits(String(val)).replace(/[^0-9]/g, "");
  if (!cleaned) return "";

  const num = Number(cleaned);
  if (isNaN(num) || num === 0) return "صفر تومان";
  if (!isFinite(num) || num > 999999999999999) return "مبلغ بسیار بزرگ";

  // Split into 3-digit chunks
  const chunks: number[] = [];
  let temp = num;
  while (temp > 0) {
    chunks.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const chunkWords: string[] = [];
  for (let i = chunks.length - 1; i >= 0; i--) {
    const chunkVal = chunks[i];
    if (chunkVal > 0) {
      const words = convertThreeDigitChunk(chunkVal);
      const scale = CHUNK_SCALES[i];
      if (scale) {
        chunkWords.push(`${words} ${scale}`);
      } else {
        chunkWords.push(words);
      }
    }
  }

  if (chunkWords.length === 0) return "صفر تومان";
  return `${chunkWords.join(" و ")} تومان`;
}

/**
 * Converts Persian words (or mixed digits + words) to an exact integer
 * e.g. "دوازده میلیارد و پانصد میلیون تومان" -> 12500000000
 * e.g. "12 میلیارد و 500 میلیون" -> 12500000000
 * e.g. "۱۵ میلیارد" -> 15000000000
 */
export function persianWordsToNumber(input: string): number | null {
  if (!input || !input.trim()) return null;

  let text = normalizeDigits(input.trim().toLowerCase());

  // Clean currency and punctuation
  text = text
    .replace(/تومان|تومن|ریال/g, "")
    .replace(/[\u200c]/g, " ") // replace half-space with space
    .replace(/[/،,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return null;

  // Direct numeric check
  const digitsOnly = text.replace(/[^0-9.]/g, "");
  if (digitsOnly && text.replace(/[0-9.\s]/g, "").length === 0) {
    const directNum = Number(digitsOnly);
    return !isNaN(directNum) && isFinite(directNum) && directNum >= 0 ? Math.round(directNum) : null;
  }

  const tokens = text.split(/\s+/).filter(t => t && t !== "و");
  if (tokens.length === 0) return null;

  let total = 0;
  let currentChunk = 0;

  for (const token of tokens) {
    if (WORD_SCALES[token]) {
      const scale = WORD_SCALES[token];
      if (currentChunk === 0) currentChunk = 1;
      total += currentChunk * scale;
      currentChunk = 0;
    } else if (WORD_HUNDREDS[token]) {
      currentChunk += WORD_HUNDREDS[token];
    } else if (WORD_TENS[token]) {
      currentChunk += WORD_TENS[token];
    } else if (WORD_TEENS[token]) {
      currentChunk += WORD_TEENS[token];
    } else if (WORD_ONES[token] !== undefined) {
      currentChunk += WORD_ONES[token];
    } else if (!isNaN(Number(token))) {
      currentChunk += Number(token);
    }
  }

  total += currentChunk;
  return total > 0 && isFinite(total) ? Math.round(total) : null;
}
