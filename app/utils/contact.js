import { RESORT_DATA } from "../data/resortData";

const DEFAULT_URBAN_EATS_WHATSAPP = "94742841842";

/**
 * Strips non-digit characters from a phone number, falling back to Urban Eats HQ's
 * configured WhatsApp contact number when the input is empty.
 */
export function normalizePhoneDigits(phone, fallback = RESORT_DATA.contact?.whatsappNumber || DEFAULT_URBAN_EATS_WHATSAPP) {
  const candidate = String(phone || "").replace(/\D/g, "");
  if (candidate) return candidate;
  return String(fallback || DEFAULT_URBAN_EATS_WHATSAPP).replace(/\D/g, "");
}

/**
 * Builds a wa.me link with an optional pre-filled inquiry message.
 */
export function buildWhatsAppUrl(phone, message = "") {
  const digits = normalizePhoneDigits(phone);
  if (!message) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
