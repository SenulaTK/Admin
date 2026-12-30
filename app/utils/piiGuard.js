// @ts-check
/**
 * Shared Zero-PII detector used on both client (ResortAssistant.js) and server
 * (/api/assistant/route.js) to prevent personal information from entering the AI model.
 *
 * Allows non-sensitive booking values like ISO dates (2026-12-30), guest counts (2),
 * and booking references (PRR-2026-4821).
 */

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i;

// Sri Lankan old NIC (9 digits + V/X) or new 12-digit NIC (starting 19xx or 20xx)
const SL_OLD_NIC_RE = /\b\d{9}[vVxX]\b/;
const SL_NEW_NIC_RE = /\b(?:19|20)\d{10}\b/;

// Sri Lankan & international phone patterns (9-15 digits with optional +, spaces, dashes, parens)
const INTL_PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?(?:0\d{1,2}[\s.-]?\d{3}[\s.-]?\d{4}|\d{3}[\s.-]\d{3}[\s.-]\d{4}|\d{2}[\s.-]\d{3}[\s.-]\d{4})/;
const CONTIGUOUS_PHONE_RE = /(?<!\d)(?:\+?\d{9,15})(?!\d)/;

// Passport-like tokens when accompanied by keyword or 1-2 uppercase letters + 6-9 digits
const PASSPORT_KEYWORD_RE = /\bpassport\s*(?:no|number|#|:)?\s*[A-Za-z0-9]{6,10}\b/i;
const SL_PASSPORT_RE = /\b[NMn]\d{7}\b/;

// Credit/debit card candidate (13-19 digits, optionally grouped by space/hyphen)
const CARD_CANDIDATE_RE = /(?<!\d)(?:\d[\s-]?){13,19}(?!\d)/g;

function passesLuhn(digits) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0;
}

/**
 * Masks ISO dates (YYYY-MM-DD) and PRR booking references (PRR-YYYY-XXXX)
 * before running digit-based PII checks so valid queries never false-positive.
 */
function stripAllowedTokens(text) {
  return String(text || "")
    .replace(/\bPRR-\d{4}-\d{3,6}\b/gi, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, " ");
}

/**
 * Detects whether a chat message contains sensitive personal information.
 * Returns { hasPII: boolean, types: string[] }.
 */
export function detectSensitivePII(rawText) {
  const text = String(rawText || "");
  if (!text.trim()) return { hasPII: false, types: [] };

  const types = new Set();
  const scrubbed = stripAllowedTokens(text);

  if (EMAIL_RE.test(text)) {
    types.add("email");
  }

  if (SL_OLD_NIC_RE.test(scrubbed) || SL_NEW_NIC_RE.test(scrubbed)) {
    types.add("nic");
  }

  const cardMatches = scrubbed.match(CARD_CANDIDATE_RE) || [];
  for (const m of cardMatches) {
    const digits = m.replace(/\D/g, "");
    if (passesLuhn(digits)) {
      types.add("card");
      break;
    }
  }

  if (PASSPORT_KEYWORD_RE.test(scrubbed) || SL_PASSPORT_RE.test(scrubbed)) {
    types.add("passport");
  }

  // Phone detection (avoid double-flagging an already detected 12-digit NIC or card)
  const phoneScrubbed = scrubbed
    .replace(SL_NEW_NIC_RE, " ")
    .replace(SL_OLD_NIC_RE, " ");
  if (INTL_PHONE_RE.test(phoneScrubbed) || CONTIGUOUS_PHONE_RE.test(phoneScrubbed)) {
    types.add("phone");
  }

  return {
    hasPII: types.size > 0,
    types: Array.from(types),
  };
}
