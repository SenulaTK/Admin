// @ts-check
/**
 * Pure operational helpers for the Admin Portal:
 * - Today's arrivals / departures / in-house / pending classification
 * - Pre-save cabana conflict detection (excluding the booking being edited)
 * - Before -> After change summary diff for Edit Stay
 * - Zero-safe monetary amount resolution (preserves Rs. 0 LKR for 100% Off stays)
 */

export function getLocalIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToIsoDate(isoDate, days) {
  const [y, m, d] = String(isoDate || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  const dt = new Date(y, m - 1, d + days);
  return getLocalIsoDate(dt);
}

export function enumerateStayNights(checkIn, checkOut) {
  if (!checkIn || !checkOut || checkOut <= checkIn) return [];
  const nights = [];
  let cursor = checkIn;
  let guard = 0;
  while (cursor < checkOut && guard < 60) {
    nights.push(cursor);
    cursor = addDaysToIsoDate(cursor, 1);
    guard += 1;
  }
  return nights;
}

export function isCancelledStatus(status) {
  const norm = String(status || "").trim().toLowerCase();
  return norm === "cancelled" || norm === "canceled" || norm.startsWith("cancel");
}

export function isActiveBooking(booking) {
  return !isCancelledStatus(booking?.status);
}

export function classifyTodayOperations(reservations = [], todayIso = getLocalIsoDate()) {
  let arrivalsToday = 0;
  let departuresToday = 0;
  let inHouseToday = 0;
  let pendingCount = 0;

  for (const booking of reservations) {
    if (!booking) continue;
    const status = String(booking.status || "pending").trim().toLowerCase();
    if (isCancelledStatus(status)) continue;
    if (status === "pending") pendingCount += 1;

    const checkIn = booking.stay?.checkIn || "";
    const checkOut = booking.stay?.checkOut || "";
    if (!checkIn || !checkOut) continue;

    if (checkIn === todayIso) arrivalsToday += 1;
    if (checkOut === todayIso) departuresToday += 1;
    if (checkIn <= todayIso && todayIso < checkOut) inHouseToday += 1;
  }

  return { arrivalsToday, departuresToday, inHouseToday, pendingCount };
}

export function matchesOperationFilter(booking, filterKey, todayIso = getLocalIsoDate()) {
  if (!filterKey || filterKey === "all") return true;
  if (isCancelledStatus(booking?.status)) return false;
  const checkIn = booking?.stay?.checkIn || "";
  const checkOut = booking?.stay?.checkOut || "";

  if (filterKey === "arrivals_today") {
    return checkIn === todayIso;
  }
  if (filterKey === "departures_today") {
    return checkOut === todayIso;
  }
  if (filterKey === "in_house") {
    return Boolean(checkIn && checkOut) && checkIn <= todayIso && todayIso < checkOut;
  }
  if (filterKey === "next_7_days") {
    const nextWeek = addDaysToIsoDate(todayIso, 7);
    return Boolean(checkIn) && checkIn >= todayIso && checkIn <= nextWeek;
  }
  return true;
}

/**
 * Detects overlapping cabana conflicts for a proposed stay before submission.
 * Excludes the booking currently being edited so its own allocated rooms are not flagged.
 */
export function detectStayConflicts({
  checkIn,
  checkOut,
  selectedRooms = [],
  allReservations = [],
  excludeBookingId = null,
}) {
  const nights = enumerateStayNights(checkIn, checkOut);
  const targetRoomSet = new Set((selectedRooms || []).map(Number).filter((r) => r >= 1 && r <= 6));
  if (nights.length === 0 || targetRoomSet.size === 0) return [];

  const excludeKey = excludeBookingId ? String(excludeBookingId).toLowerCase() : null;
  const conflicts = [];

  for (const booking of allReservations) {
    if (!booking || !isActiveBooking(booking)) continue;
    if (excludeKey && String(booking.id || "").toLowerCase() === excludeKey) continue;

    const bCheckIn = booking.stay?.checkIn || "";
    const bCheckOut = booking.stay?.checkOut || "";
    if (!bCheckIn || !bCheckOut || bCheckOut <= checkIn || bCheckIn >= checkOut) continue;

    const bRooms = Array.isArray(booking.allocatedRooms) ? booking.allocatedRooms.map(Number) : [];
    const overlappingRooms = bRooms.filter((r) => targetRoomSet.has(r));
    if (overlappingRooms.length === 0) continue;

    const bNights = new Set(enumerateStayNights(bCheckIn, bCheckOut));
    for (const night of nights) {
      if (!bNights.has(night)) continue;
      for (const cabanaId of overlappingRooms) {
        conflicts.push({
          date: night,
          cabanaId,
          conflictBookingId: booking.id || "Existing",
          conflictGuest: booking.guest?.fullName || "Guest",
        });
      }
    }
  }

  return conflicts;
}

/**
 * Computes a concise Before -> After diff list for the Edit Stay modal.
 */
export function buildStayChangeDiff(originalBooking, draft) {
  if (!originalBooking || !draft) return [];
  const diffs = [];

  if (draft.guestName !== undefined) {
    const origName = String(originalBooking.guest?.fullName || "").trim();
    const nextName = String(draft.guestName || "").trim();
    if (origName !== nextName) {
      diffs.push({ label: "Guest Name", before: origName || "—", after: nextName || "—" });
    }
  }

  if (draft.phone !== undefined) {
    const origPhone = String(originalBooking.guest?.phone || "").trim();
    const nextPhone = String(draft.phone || "").trim();
    if (origPhone !== nextPhone) {
      diffs.push({ label: "Phone", before: origPhone || "—", after: nextPhone || "—" });
    }
  }

  if (draft.email !== undefined) {
    const origEmail = String(originalBooking.guest?.email || "").trim();
    const nextEmail = String(draft.email || "").trim();
    if (origEmail !== nextEmail) {
      diffs.push({ label: "Email", before: origEmail || "—", after: nextEmail || "—" });
    }
  }

  if (draft.nic !== undefined) {
    const origNic = String(originalBooking.guest?.nic || "").trim();
    const nextNic = String(draft.nic || "").trim();
    if (origNic !== nextNic) {
      diffs.push({ label: "NIC / Passport", before: origNic || "—", after: nextNic || "—" });
    }
  }

  const origIn = originalBooking.stay?.checkIn || "";
  const origOut = originalBooking.stay?.checkOut || "";
  if (origIn !== draft.checkIn || origOut !== draft.checkOut) {
    diffs.push({
      label: "Dates",
      before: `${origIn} ➔ ${origOut}`,
      after: `${draft.checkIn} ➔ ${draft.checkOut}`,
    });
  }

  const origRooms = (Array.isArray(originalBooking.allocatedRooms) ? originalBooking.allocatedRooms : [1])
    .map(Number)
    .sort((a, b) => a - b)
    .join(", ");
  const nextRooms = (Array.isArray(draft.rooms) ? draft.rooms : [])
    .map(Number)
    .sort((a, b) => a - b)
    .join(", ");
  if (origRooms !== nextRooms) {
    diffs.push({
      label: "Cabanas",
      before: `Cabana ${origRooms}`,
      after: `Cabana ${nextRooms || "None"}`,
    });
  }

  const origPax = Number(originalBooking.stay?.totalPax) || 0;
  const nextPax = Number(draft.totalPax) || 0;
  if (origPax !== nextPax) {
    diffs.push({
      label: "Guests",
      before: `${origPax} Pax`,
      after: `${nextPax} Pax`,
    });
  }

  const origPlan = originalBooking.package?.mealPlan || "BB";
  const nextPlan = draft.mealPlan || "BB";
  if (origPlan !== nextPlan) {
    diffs.push({
      label: "Meal Plan",
      before: origPlan,
      after: nextPlan,
    });
  }

  if (draft.extraOption !== undefined) {
    const origExtra = originalBooking.package?.extraOption || "None";
    const nextExtra = draft.extraOption || "None";
    if (origExtra !== nextExtra) {
      diffs.push({ label: "Add-On", before: origExtra, after: nextExtra });
    }
  }

  const origPrice = Number(originalBooking.pricing?.totalPrice ?? 0);
  const nextPrice = Math.max(0, Number(draft.totalPrice ?? 0));
  if (origPrice !== nextPrice) {
    diffs.push({
      label: "Total Price",
      before: `Rs. ${origPrice.toLocaleString()} LKR`,
      after: `Rs. ${nextPrice.toLocaleString()} LKR`,
    });
  }

  return diffs;
}

/**
 * Resolves a monetary input while preserving 0 (for 100% Off / complimentary stays).
 */
export function resolveMonetaryAmount(inputValue, fallbackValue = 0) {
  if (inputValue !== "" && inputValue !== null && inputValue !== undefined) {
    const parsed = Number(inputValue);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  const fallback = Number(fallbackValue);
  return Number.isFinite(fallback) && fallback >= 0 ? fallback : 0;
}
