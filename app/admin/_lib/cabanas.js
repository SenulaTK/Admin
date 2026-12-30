// @ts-check
/**
 * Shared cabana constants & occupancy helpers for the admin PMS.
 */

export const CABANA_NAMES = {
  1: "Crew A (Wedding / Full Buffet)",
  2: "Crew B (Corporate & Tea Tables)",
  3: "Crew C (Dane / Alms-Giving)",
  4: "Crew D (Urgent / Funeral)",
  5: "Grab N Go (Lunch & Dinner)",
  6: "Urban Life (Cakes & Gifts)",
};

export const CABANA_SHORT_TYPES = {
  1: "Crew A • Full Event",
  2: "Crew B • Corporate/Tea",
  3: "Crew C • Dane/Cultural",
  4: "Crew D • Urgent/Funeral",
  5: "Grab N Go • Takeout",
  6: "Urban Life • Add-ons",
};

export const ALL_CABANA_IDS = [1, 2, 3, 4, 5, 6];

export const getCabanaType = (roomId) => (Number(roomId) === 6 ? "Family" : Number(roomId) === 5 ? "Quadruple" : "Triple");
export const getCabanaMaxCapacity = (roomId) => (Number(roomId) === 6 ? 6 : Number(roomId) === 5 ? 4 : 3);
export const getRoomsMaxPax = (roomsList) =>
  (Array.isArray(roomsList) && roomsList.length > 0 ? roomsList : [1]).reduce(
    (sum, id) => sum + getCabanaMaxCapacity(id),
    0
  );

// Validate per-cabana occupancy:
// - Triple (baseCap=3): up to 3 adults, max 4 occupants with children (e.g. 3A+1C, 2A+2C), never 4 adults.
// - Quadruple (baseCap=4): up to 4 adults, max 5 occupants with children (e.g. 4A+1C, 3A+2C), never 5 adults.
// - Family (baseCap=6): up to 6 adults, max 7 occupants with children, never 7 adults.
export const checkAdminRoomOccupancy = (room) => {
  if (!room) return { valid: false, reason: "No room specified" };
  const type = room.type || getCabanaType(room.cabanaId);
  const baseCap = type === "Family" ? 6 : type === "Quadruple" ? 4 : 3;
  const adults = Number(room.adults || 0);
  const c611 = Number(room.children6to11 || 0);
  const c05 = Number(room.childrenUnder5 || 0);
  const totalChildren = c611 + c05;

  if (adults < 1) {
    return { valid: false, reason: "At least 1 adult required per cabana" };
  }
  if (adults > baseCap) {
    return { valid: false, reason: `Maximum ${baseCap} adults in ${type} Cabana` };
  }

  const stdSpots = Math.max(0, baseCap - adults);
  const totalExtras = Math.max(0, totalChildren - stdSpots);

  if (totalExtras > 1) {
    return {
      valid: false,
      reason: `Maximum 1 additional child allowed beyond standard capacity (${baseCap} guests)`,
    };
  }

  return { valid: true };
};

export const syncAdminRoomsConfig = (roomIds, prevConfig = []) => {
  const prevList = Array.isArray(prevConfig) ? prevConfig : [];
  const claimed = new Set();
  const matched = new Array(roomIds.length).fill(null);

  // Pass 1: exact cabanaId match
  roomIds.forEach((roomId, idx) => {
    const numId = Number(roomId);
    const srcIdx = prevList.findIndex((r, i) => !claimed.has(i) && Number(r?.cabanaId) === numId);
    if (srcIdx !== -1) {
      matched[idx] = prevList[srcIdx];
      claimed.add(srcIdx);
    }
  });

  // Pass 2a: unclaimed entries of the same tier
  roomIds.forEach((roomId, idx) => {
    if (matched[idx]) return;
    const targetType = getCabanaType(Number(roomId));
    const srcIdx = prevList.findIndex(
      (r, i) => !claimed.has(i) && (r?.type || getCabanaType(r?.cabanaId)) === targetType
    );
    if (srcIdx !== -1) {
      matched[idx] = prevList[srcIdx];
      claimed.add(srcIdx);
    }
  });

  // Pass 2b: remaining unclaimed entries in order (only when replacing, i.e., same length)
  if (prevList.length === roomIds.length) {
    roomIds.forEach((_, idx) => {
      if (matched[idx]) return;
      const srcIdx = prevList.findIndex((__, i) => !claimed.has(i));
      if (srcIdx !== -1) {
        matched[idx] = prevList[srcIdx];
        claimed.add(srcIdx);
      }
    });
  }

  return roomIds.map((roomId, idx) => {
    const numId = Number(roomId);
    const type = getCabanaType(numId);
    const baseCap = getCabanaMaxCapacity(numId);
    const defaultAdults = type === "Family" ? 4 : type === "Quadruple" ? 3 : 2;
    const prev = matched[idx] || {};
    let adults = Math.min(baseCap, Math.max(1, Number(prev.adults) || defaultAdults));
    let children6to11 = Math.max(0, Number(prev.children6to11) || 0);
    let childrenUnder5 = Math.max(0, Number(prev.childrenUnder5) || 0);

    while (!checkAdminRoomOccupancy({ cabanaId: numId, type, adults, children6to11, childrenUnder5 }).valid) {
      if (childrenUnder5 > 0) childrenUnder5--;
      else if (children6to11 > 0) children6to11--;
      else if (adults > baseCap) adults--;
      else break;
    }

    return {
      cabanaId: numId,
      cabanaName: CABANA_NAMES[numId] || `Cabana ${numId}`,
      type,
      adults,
      children6to11,
      childrenUnder5,
    };
  });
};

export function isoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
