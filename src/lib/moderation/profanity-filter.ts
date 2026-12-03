/**
 * Bộ lọc từ nhạy cảm 3 tầng (Tiếng Việt + Tiếng Anh)
 * - Tầng 1: Unicode NFKC + xóa Zero-Width + chuẩn hóa Leetspeak + bỏ dấu + gộp ký tự lặp
 * - Tầng 2: Khớp theo ranh giới từ (Word Boundary) có Whitelist chống false-positive
 * - Tầng 3: Chạy đồng nhất cả Client (phản hồi tức thì) và Server Action/API
 */

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF\u00AD]/g;

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  "$": "s",
  "!": "i",
};

// Danh sách từ chặn đã chuẩn hóa không dấu (mở rộng dễ dàng qua config DB)
const BLOCKED_TERMS_NORMALIZED = [
  "dm",
  "dmm",
  "dcm",
  "dkm",
  "vcl",
  "vl",
  "vkl",
  "clm",
  "cc",
  "clgt",
  "lon",
  "cac",
  "buoi",
  "dit",
  "deo",
  "du ma",
  "du me",
  "con cac",
  "cai lon",
  "oc cho",
  "ngu vl",
  "mat day",
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "dick",
  "porn",
  "nigger",
];

// Whitelist các từ tiếng Việt hoàn toàn lành mạnh dễ bị nhầm khi bỏ dấu
const WHITELIST_TERMS = new Set([
  "lon", // "lớn" khi bỏ dấu (chỉ chặn "lồn" khi có dấu hoặc kết hợp thô tục)
  "cac", // "các" khi bỏ dấu
  "buoi", // "buổi" / "bưởi" khi bỏ dấu
]);

// Các biến thể có dấu chắc chắn thô tục (khớp trước khi bỏ dấu)
const BLOCKED_TERMS_ACCENTED = [
  "lồn",
  "cặc",
  "buồi",
  "địt",
  "đéo",
  "đụ",
  "đĩ",
  "đù má",
  "đụ má",
  "đụ mẹ",
  "vãi lồn",
  "óc chó",
  "mất dạy",
];

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function collapseRepeatedChars(input: string): string {
  return input.replace(/(.)\1{2,}/g, "$1");
}

function normalizeForCheck(input: string): { accented: string; plain: string; compact: string } {
  const cleaned = input
    .normalize("NFKC")
    .replace(ZERO_WIDTH_REGEX, "")
    .toLowerCase()
    .trim();

  const leetReplaced = cleaned.replace(/[013457@$!]/g, (ch) => LEET_MAP[ch] ?? ch);
  const accented = collapseRepeatedChars(leetReplaced.replace(/[._\-*+~`]+/g, " "))
    .replace(/\s+/g, " ")
    .trim();

  const plain = stripVietnameseDiacritics(accented);
  // Nối các ký tự đơn bị tách bởi khoảng trắng: "v c l" -> "vcl", "d m" -> "dm"
  const compact = plain.replace(/\b([a-z])\s+(?=[a-z]\b)/g, "$1");

  return { accented, plain, compact };
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(^|[^a-zà-ỹ0-9])${escaped}([^a-zà-ỹ0-9]|$)`, "i");
  return regex.test(haystack);
}

export interface ProfanityCheckResult {
  isClean: boolean;
  sanitized: string;
  matchedTerm?: string;
}

export function checkProfanity(rawInput: string): ProfanityCheckResult {
  const sanitized = rawInput
    .normalize("NFKC")
    .replace(ZERO_WIDTH_REGEX, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!sanitized) {
    return { isClean: true, sanitized: "" };
  }

  const { accented, plain, compact } = normalizeForCheck(sanitized);

  for (const term of BLOCKED_TERMS_ACCENTED) {
    if (containsWholePhrase(accented, term)) {
      return { isClean: false, sanitized, matchedTerm: term };
    }
  }

  for (const term of BLOCKED_TERMS_NORMALIZED) {
    if (WHITELIST_TERMS.has(term)) continue;
    if (containsWholePhrase(plain, term) || containsWholePhrase(compact, term)) {
      return { isClean: false, sanitized, matchedTerm: term };
    }
  }

  return { isClean: true, sanitized };
}
