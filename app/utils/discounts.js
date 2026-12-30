// @ts-check
/**
 * Pure discount calculation, booking-note tag formatting, and Live Alert
 * price/note synchronization helpers shared across Admin booking workflows.
 */

const DISCOUNT_TAG_PATTERN =
  /\[(Friends & Family Discount|Special Discount|Complimentary):\s*(\d+(?:\.\d+)?)%[^\]]*\]/i;

const DISCOUNT_TAG_STRIP_PATTERN =
  /\[(Friends & Family Discount|Special Discount|Complimentary):[^\]]*\]\s*/gi;

export const DISCOUNT_PRESETS = Object.freeze([
  { label: "None", type: "none", pct: 0 },
  { label: "10% Off", type: "friends", pct: 10 },
  { label: "15% Friends", type: "friends", pct: 15 },
  { label: "20% Friends", type: "friends", pct: 20 },
  { label: "100% Off", type: "complimentary", pct: 100 },
  { label: "Custom", type: "custom", pct: 25 },
]);

/**
 * Clamps a numeric discount percentage to the inclusive [0, 100] range.
 */
export function clampDiscountPercentage(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue <= 0) return 0;
  return Math.min(100, numericValue);
}

/**
 * Applies a percentage discount to a base tariff without reverse-division drift.
 */
export function applyDiscountPercentage(basePrice, discountType, discountVal) {
  const safeBase = Math.max(0, Number(basePrice) || 0);
  if (discountType === "none") return Math.round(safeBase);
  const pct = clampDiscountPercentage(discountVal);
  return Math.max(0, Math.round(safeBase * (1 - pct / 100)));
}

/**
 * Removes any existing discount tags from a booking's specialRequests note.
 */
export function stripDiscountTags(note) {
  return String(note || "").replace(DISCOUNT_TAG_STRIP_PATTERN, "").trim();
}

/**
 * Parses an existing discount tag (if present) and returns the structured
 * discount state alongside the cleaned guest note.
 */
export function parseDiscountFromNote(note) {
  const rawNote = String(note || "");
  const cleanNote = stripDiscountTags(rawNote);
  const match = rawNote.match(DISCOUNT_TAG_PATTERN);

  if (!match) {
    return { type: "none", pct: 0, cleanNote };
  }

  const pct = clampDiscountPercentage(match[2]);
  const label = match[1];
  const type = /friends/i.test(label)
    ? "friends"
    : pct >= 100
    ? "complimentary"
    : "custom";

  return { type, pct, cleanNote };
}

/**
 * Formats a booking's specialRequests string with the active discount tag
 * prepended (if any) and no duplicate tags.
 */
export function formatDiscountNote(discountType, discountVal, note) {
  const cleanNote = stripDiscountTags(note);
  const pct = discountType !== "none" ? clampDiscountPercentage(discountVal) : 0;

  if (pct <= 0) return cleanNote;

  let discountTag;
  if (discountType === "complimentary" || pct >= 100) {
    discountTag = "[Complimentary: 100% Off applied]";
  } else if (discountType === "friends") {
    discountTag = `[Friends & Family Discount: ${pct}% applied]`;
  } else {
    discountTag = `[Special Discount: ${pct}% applied]`;
  }

  return cleanNote ? `${discountTag} ${cleanNote}` : discountTag;
}

/**
 * Replaces LKR price tokens in a Live Alert title or body with the booking's
 * authoritative total price.
 */
export function syncAlertPriceText(text, liveTotal) {
  if (liveTotal === null || liveTotal === undefined) return text;
  const numericTotal = Number(liveTotal);
  if (!Number.isFinite(numericTotal)) return text;
  return String(text || "").replace(
    /Rs\.\s*[\d,]+(?:\.\d+)?\s*LKR/g,
    `Rs. ${numericTotal.toLocaleString()} LKR`
  );
}

/**
 * Synchronizes the `📝 Note:` line in a Live Alert body with the booking's
 * authoritative specialRequests note.
 */
export function syncAlertNoteText(text, liveNote) {
  if (liveNote === null || liveNote === undefined) return text;
  const trimmedNote = String(liveNote).trim();
  const withoutExistingNote = String(text || "").replace(/\n?📝 Note:[^\n]*/, "");
  return trimmedNote ? `${withoutExistingNote}\n📝 Note: ${trimmedNote}` : withoutExistingNote;
}
