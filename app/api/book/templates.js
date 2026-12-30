/**
 * Shared HTML escaping and Live Alert formatting helpers for /api/book.
 */

export const escapeHtml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function formatBookingAlertTitle(guestName, totalPrice) {
  const safeName = String(guestName || "").replace(/[^\x00-\x7F]/g, "");
  return `New Booking: ${safeName} (Rs. ${Number(totalPrice || 0).toLocaleString()} LKR)`;
}

export function formatBookingAlertBody({
  bookingId,
  guestName,
  phone,
  nicOrPassport,
  checkIn,
  checkOut,
  nights,
  roomSummaryText,
  mealPlan,
  addonLabel,
  totalPrice,
  notes,
}) {
  const idSegment = nicOrPassport ? ` | ID: ${nicOrPassport}` : "";
  const noteSegment = notes ? `\n📝 Note: ${notes}` : "";
  return `📋 Ref: ${bookingId}\n👤 Guest: ${guestName} (${phone})${idSegment}\n📅 Stay: ${checkIn} ➔ ${checkOut} (${nights} nights)\n⛺ ${roomSummaryText}\n🍽️ Plan: ${mealPlan} | Addon: ${addonLabel}\n💰 Total: Rs. ${Number(totalPrice || 0).toLocaleString()} LKR${noteSegment}`;
}
