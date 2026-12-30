// @ts-check
import { RESORT_DATA } from "../data/resortData";

export const MEAL_PLANS = ["RO", "BB", "HB", "FB"];
export const OCCUPANCY_KEYS = ["2", "3", "4", "5", "6"];
export const ROOM_TYPES = ["Triple", "Quadruple", "Family"];

export const DEFAULT_PRICING_MATRIX = {
  packages: {
    "2": { RO: 20000, BB: 24000, HB: 28000, FB: 32000 },
    "3": { RO: 27000, BB: 33000, HB: 39000, FB: 45000 },
    "4": { RO: 32000, BB: 40000, HB: 48000, FB: 56000 },
    "5": { RO: 35000, BB: 45000, HB: 55000, FB: 65000 },
    "6": { RO: 36000, BB: 48000, HB: 60000, FB: 72000 },
  },
  minRoomRO: {
    Triple: RESORT_DATA.pricingMatrix?.minRoomRO?.Triple || 20000,
    Quadruple: RESORT_DATA.pricingMatrix?.minRoomRO?.Quadruple || 27000,
    Family: RESORT_DATA.pricingMatrix?.minRoomRO?.Family || 32000,
  },
  adultMealPerMeal: 2000,
  childRoSupplement: 3500,
  childMealPerMeal: 1000,
  bbqAdultAddon: 4000,
  bbqChildAddon: 2000,
  bbqAdultAddonHbFb: 2000,
  bbqChildAddonHbFb: 1000,
};

function positiveOrDefault(val, fallback) {
  if (val === "" || val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * Resolves the effective resort pricing matrix by merging default rates from
 * RESORT_DATA with admin-configured overrides from /api/settings.
 */
export function resolvePricingMatrix(pricingSettings = null) {
  const src = pricingSettings && typeof pricingSettings === "object" ? pricingSettings : {};
  const packages = {};

  for (const occ of OCCUPANCY_KEYS) {
    const defRow = DEFAULT_PRICING_MATRIX.packages[occ];
    const customRow = src.packages?.[occ] || src.packages?.[Number(occ)] || {};
    packages[occ] = {};
    for (const plan of MEAL_PLANS) {
      packages[occ][plan] = positiveOrDefault(customRow[plan], defRow[plan]);
    }
  }

  const minRoomRO = {
    Triple: positiveOrDefault(
      src.minRoomRO?.Triple ?? src.cabanaBaseRates?.["1"] ?? src.minRoomOnlyPrice,
      DEFAULT_PRICING_MATRIX.minRoomRO.Triple
    ),
    Quadruple: positiveOrDefault(
      src.minRoomRO?.Quadruple ?? src.cabanaBaseRates?.["5"],
      DEFAULT_PRICING_MATRIX.minRoomRO.Quadruple
    ),
    Family: positiveOrDefault(
      src.minRoomRO?.Family ?? src.cabanaBaseRates?.["6"],
      DEFAULT_PRICING_MATRIX.minRoomRO.Family
    ),
  };

  return {
    packages,
    minRoomRO,
    adultMealPerMeal: positiveOrDefault(src.adultMealPerMeal, DEFAULT_PRICING_MATRIX.adultMealPerMeal),
    childRoSupplement: positiveOrDefault(src.childRoSupplement, DEFAULT_PRICING_MATRIX.childRoSupplement),
    childMealPerMeal: positiveOrDefault(src.childMealPerMeal, DEFAULT_PRICING_MATRIX.childMealPerMeal),
    bbqAdultAddon: positiveOrDefault(src.bbqAdultAddon, DEFAULT_PRICING_MATRIX.bbqAdultAddon),
    bbqChildAddon: positiveOrDefault(src.bbqChildAddon, DEFAULT_PRICING_MATRIX.bbqChildAddon),
    bbqAdultAddonHbFb: positiveOrDefault(src.bbqAdultAddonHbFb, DEFAULT_PRICING_MATRIX.bbqAdultAddonHbFb),
    bbqChildAddonHbFb: positiveOrDefault(src.bbqChildAddonHbFb, DEFAULT_PRICING_MATRIX.bbqChildAddonHbFb),
  };
}

/**
 * Calculates the nightly breakdown & total for a single cabana using the resolved
 * dynamic pricing matrix. Guarantees that pure-adult stays reflect the exact
 * configured package rate (subject to the cabana's minimum RO floor).
 */
export function calculateRoomNightlyPrice({
  roomType = "Triple",
  adults = 2,
  kids611 = 0,
  mealPlan = "BB",
  extraOption = "None",
  pricingSettings = null,
  ignoreRoomMinimum = false,
}) {
  const matrix = resolvePricingMatrix(pricingSettings);
  const normPlan = MEAL_PLANS.includes(String(mealPlan || "BB").toUpperCase())
    ? String(mealPlan || "BB").toUpperCase()
    : "BB";
  const isBbq = String(extraOption || "").toUpperCase() === "BBQ";
  const mealCountMap = { RO: 0, BB: 1, HB: 2, FB: 3 };
  const mealsIncluded = mealCountMap[normPlan] ?? 1;

  const safeAdults = Math.max(1, Number(adults) || 2);
  const safeKids = Math.max(0, Number(kids611) || 0);
  const baseCap = roomType === "Family" ? 6 : roomType === "Quadruple" ? 4 : 3;
  const totalGuestsInRoom = Math.min(baseCap + 2, safeAdults + safeKids);

  const adultKey = String(Math.min(6, Math.max(2, safeAdults)));
  const pkgRow = matrix.packages[adultKey] || matrix.packages["2"];
  const minRoomCharge = ignoreRoomMinimum
    ? matrix.minRoomRO.Triple
    : (matrix.minRoomRO[roomType] ?? matrix.minRoomRO.Triple);

  const adultRO = pkgRow.RO;
  const calculatedRO = adultRO + safeKids * matrix.childRoSupplement;
  const baseAccommodation = Math.max(calculatedRO, minRoomCharge);

  let roomPackageTotal;
  let adultMealAddon;

  // For pure-adult stays (no children 6-11) within 2..6 adults, honor the exact configured
  // package rate for that occupancy & meal plan (enforcing minRoomRO on RO)
  if (safeKids === 0 && safeAdults >= 2 && safeAdults <= 6) {
    const exactPkgPrice = pkgRow[normPlan];
    roomPackageTotal = normPlan === "RO" ? Math.max(exactPkgPrice, minRoomCharge) : exactPkgPrice;
    adultMealAddon = Math.max(0, exactPkgPrice - adultRO);
  } else {
    adultMealAddon = mealsIncluded * safeAdults * matrix.adultMealPerMeal;
    const childMealAddon = mealsIncluded * safeKids * matrix.childMealPerMeal;
    roomPackageTotal = baseAccommodation + adultMealAddon + childMealAddon;

    const isTripleBedSharing = roomType === "Triple" && safeAdults === 3 && safeKids === 1;
    const isAdditionalChild = safeAdults + safeKids > baseCap;
    if (!isAdditionalChild) {
      const capOccupancy = String(Math.min(6, Math.max(2, isTripleBedSharing ? 4 : totalGuestsInRoom)));
      const capPrice = matrix.packages[capOccupancy]?.[normPlan] ?? matrix.packages["6"]?.[normPlan];
      if (capPrice !== undefined && roomPackageTotal > capPrice) {
        roomPackageTotal = capPrice;
      }
    }
  }

  const { effectiveBbqAdult, effectiveBbqChild } = resolveEffectiveBbqRates(
    normPlan,
    matrix,
    pricingSettings
  );

  const bbqPerNight = isBbq ? safeAdults * effectiveBbqAdult + safeKids * effectiveBbqChild : 0;
  roomPackageTotal += bbqPerNight;

  const roomBase = Math.max(adultRO, minRoomCharge);
  const childSupplement = safeKids * (matrix.childRoSupplement + mealsIncluded * matrix.childMealPerMeal);

  return {
    roomBase,
    adultMealAddon,
    childSupplement,
    bbqPerNight,
    roomTotal: roomPackageTotal,
  };
}

function resolveEffectiveBbqRates(normPlan, matrix, pricingSettings = null) {
  const isDinnerIncludedPlan = normPlan === "HB" || normPlan === "FB";
  const hasCustomBbqAdultHbFb =
    pricingSettings &&
    pricingSettings.bbqAdultAddonHbFb !== undefined &&
    pricingSettings.bbqAdultAddonHbFb !== null &&
    pricingSettings.bbqAdultAddonHbFb !== "";
  const hasCustomBbqChildHbFb =
    pricingSettings &&
    pricingSettings.bbqChildAddonHbFb !== undefined &&
    pricingSettings.bbqChildAddonHbFb !== null &&
    pricingSettings.bbqChildAddonHbFb !== "";
  const hasCustomBbqAdult =
    pricingSettings &&
    pricingSettings.bbqAdultAddon !== undefined &&
    pricingSettings.bbqAdultAddon !== null &&
    pricingSettings.bbqAdultAddon !== "" &&
    Number(pricingSettings.bbqAdultAddon) !== DEFAULT_PRICING_MATRIX.bbqAdultAddon;

  const effectiveBbqAdult = isDinnerIncludedPlan
    ? hasCustomBbqAdultHbFb
      ? matrix.bbqAdultAddonHbFb
      : hasCustomBbqAdult
        ? matrix.bbqAdultAddon
        : matrix.bbqAdultAddonHbFb
    : matrix.bbqAdultAddon;
  const effectiveBbqChild = isDinnerIncludedPlan
    ? hasCustomBbqChildHbFb
      ? matrix.bbqChildAddonHbFb
      : hasCustomBbqAdult
        ? Math.round(matrix.bbqChildAddon / 2)
        : matrix.bbqChildAddonHbFb
    : matrix.bbqChildAddon;

  return { effectiveBbqAdult, effectiveBbqChild };
}

/**
 * Calculates the nightly meal-only charge for admin-added additional adults
 * (large groups where extra adults are charged only for the selected meal plan
 * and optional BBQ add-on, with no extra cabana/room fee).
 */
export function calculateAdditionalAdultsNightlyPrice({
  additionalAdults = 0,
  mealPlan = "BB",
  extraOption = "None",
  pricingSettings = null,
} = {}) {
  const matrix = resolvePricingMatrix(pricingSettings);
  const normPlan = MEAL_PLANS.includes(String(mealPlan || "BB").toUpperCase())
    ? String(mealPlan || "BB").toUpperCase()
    : "BB";
  const isBbq = String(extraOption || "").toUpperCase() === "BBQ";
  const mealCountMap = { RO: 0, BB: 1, HB: 2, FB: 3 };
  const mealsIncluded = mealCountMap[normPlan] ?? 1;

  const safeCount = Math.max(0, Math.floor(Number(additionalAdults) || 0));
  const mealRatePerAdult = mealsIncluded * matrix.adultMealPerMeal;
  const mealPerNight = safeCount * mealRatePerAdult;
  const { effectiveBbqAdult } = resolveEffectiveBbqRates(normPlan, matrix, pricingSettings);
  const bbqPerNight = isBbq ? safeCount * effectiveBbqAdult : 0;

  return {
    additionalAdults: safeCount,
    mealRatePerAdult,
    mealPerNight,
    bbqRatePerAdult: isBbq ? effectiveBbqAdult : 0,
    bbqPerNight,
    totalPerNight: mealPerNight + bbqPerNight,
  };
}

/**
 * Returns the display occupancy label for a cabana:
 * For Double/Triple cabanas, 2 total guests -> "Double", 3 (or other) -> "Triple".
 * For Quadruple and Family cabanas, returns the tier name unchanged.
 */
export function getRoomOccupancyLabel(roomType, adults, children6to11 = 0, childrenUnder5 = 0) {
  const normType = roomType || "Triple";
  if (normType === "Triple" || normType === "Double") {
    const totalPeople =
      Math.max(0, Number(adults) || 0) +
      Math.max(0, Number(children6to11) || 0) +
      Math.max(0, Number(childrenUnder5) || 0);
    return totalPeople <= 2 ? "Double" : "Triple";
  }
  return normType;
}

/**
 * Resolves a booking's effective per-cabana room list (with physical roomType,
 * occupancy label, and adult/child counts) in a single canonical way shared by
 * cabana summaries and itemized cost breakdowns.
 */
export function resolveBookingRooms(booking, overrideRooms = null) {
  if (!booking) return [];

  const sourceDetails =
    Array.isArray(booking.rooms) && booking.rooms.length > 0
      ? booking.rooms
      : Array.isArray(booking.roomsConfig) && booking.roomsConfig.length > 0
      ? booking.roomsConfig
      : [];

  const activeIds =
    Array.isArray(overrideRooms) && overrideRooms.length > 0
      ? overrideRooms.map(Number).filter((r) => r >= 1 && r <= 6)
      : Array.isArray(booking.allocatedRooms) && booking.allocatedRooms.length > 0
      ? booking.allocatedRooms.map(Number).filter((r) => r >= 1 && r <= 6)
      : null;

  const getTypeForId = (id) => (id === 6 ? "Family" : id === 5 ? "Quadruple" : "Triple");
  const getCapForType = (type) => (type === "Family" ? 6 : type === "Quadruple" ? 4 : 3);
  const getDefaultAdultsForType = (type) => (type === "Family" ? 4 : type === "Quadruple" ? 3 : 2);
  const normalizeType = (rawType, cabanaId) =>
    ROOM_TYPES.includes(rawType) ? rawType : getTypeForId(Number(cabanaId));

  const reconcileSingleRoomWithStayPax = (resolved) => {
    const stayTotalPax = Number(booking.stay?.totalPax);
    if (resolved.length === 1 && Number.isFinite(stayTotalPax) && stayTotalPax > 0) {
      const rm = resolved[0];
      let adults = rm.adults;
      let children6to11 = rm.children6to11;
      let childrenUnder5 = rm.childrenUnder5;
      let total = adults + children6to11 + childrenUnder5;
      if (total > stayTotalPax) {
        let excess = total - stayTotalPax;
        const cutU5 = Math.min(childrenUnder5, excess);
        childrenUnder5 -= cutU5;
        excess -= cutU5;
        const cut611 = Math.min(children6to11, excess);
        children6to11 -= cut611;
        excess -= cut611;
        if (excess > 0) {
          adults = Math.max(1, adults - excess);
        }
        return [
          {
            ...rm,
            adults,
            children6to11,
            childrenUnder5,
            occLabel: getRoomOccupancyLabel(rm.type, adults, children6to11, childrenUnder5),
          },
        ];
      }
    }
    return resolved;
  };

  // If no explicit/allocated room IDs exist, honor sourceDetails directly when present
  if (!activeIds || activeIds.length === 0) {
    if (sourceDetails.length > 0) {
      return reconcileSingleRoomWithStayPax(
        sourceDetails.map((detail, idx) => {
          const cabanaId = Number(detail?.cabanaId) >= 1 && Number(detail?.cabanaId) <= 6
            ? Number(detail.cabanaId)
            : idx + 1;
          const roomType = normalizeType(detail?.type, cabanaId);
          const maxCap = getCapForType(roomType);
          const adults = Math.min(
            maxCap,
            Math.max(1, Number(detail?.adults) || getDefaultAdultsForType(roomType))
          );
          const children6to11 = Math.max(0, Number(detail?.children6to11 || 0));
          const childrenUnder5 = Math.max(0, Number(detail?.childrenUnder5 || 0));
          const occLabel = getRoomOccupancyLabel(roomType, adults, children6to11, childrenUnder5);
          return {
            ...(detail || {}),
            cabanaId,
            type: roomType,
            occLabel,
            adults,
            children6to11,
            childrenUnder5,
          };
        })
      );
    }
  }

  const roomIds = activeIds && activeIds.length > 0 ? activeIds : [1];
  const claimedSourceIndices = new Set();
  const matchedDetails = new Array(roomIds.length).fill(null);

  // Pass 1: exact cabanaId match
  roomIds.forEach((cabanaId, slotIdx) => {
    const srcIdx = sourceDetails.findIndex(
      (rm, i) => !claimedSourceIndices.has(i) && Number(rm?.cabanaId) === cabanaId
    );
    if (srcIdx !== -1) {
      matchedDetails[slotIdx] = sourceDetails[srcIdx];
      claimedSourceIndices.add(srcIdx);
    }
  });

  // Pass 2a: match remaining slots to unclaimed sourceDetails of the same tier
  roomIds.forEach((cabanaId, slotIdx) => {
    if (matchedDetails[slotIdx]) return;
    const targetType = getTypeForId(cabanaId);
    const srcIdx = sourceDetails.findIndex(
      (rm, i) =>
        !claimedSourceIndices.has(i) &&
        normalizeType(rm?.type, rm?.cabanaId) === targetType
    );
    if (srcIdx !== -1) {
      matchedDetails[slotIdx] = sourceDetails[srcIdx];
      claimedSourceIndices.add(srcIdx);
    }
  });

  // Pass 2b: match any still-unmatched slots to remaining unclaimed sourceDetails in order
  roomIds.forEach((_, slotIdx) => {
    if (matchedDetails[slotIdx]) return;
    const srcIdx = sourceDetails.findIndex((__, i) => !claimedSourceIndices.has(i));
    if (srcIdx !== -1) {
      matchedDetails[slotIdx] = sourceDetails[srcIdx];
      claimedSourceIndices.add(srcIdx);
    }
  });

  const totalPax = Math.max(1, Number(booking.stay?.totalPax || 2));
  const assignedPaxInMatched = matchedDetails.reduce((sum, detail, slotIdx) => {
    if (!detail || !(Number(detail.adults) > 0)) return sum;
    const roomType = getTypeForId(roomIds[slotIdx]);
    const maxCap = getCapForType(roomType);
    const adults = Math.min(maxCap, Math.max(1, Number(detail.adults)));
    const kids611 = Math.max(0, Number(detail.children6to11 || 0));
    const kidsUnder5 = Math.max(0, Number(detail.childrenUnder5 || 0));
    return sum + adults + kids611 + kidsUnder5;
  }, 0);

  let remainingPax = Math.max(0, totalPax - assignedPaxInMatched);
  let unmatchedRemaining = matchedDetails.filter((d) => !(d && Number(d.adults) > 0)).length;

  return reconcileSingleRoomWithStayPax(
    roomIds.map((cabanaId, slotIdx) => {
      const detail = matchedDetails[slotIdx];
      const roomType = getTypeForId(cabanaId);
      const maxCap = getCapForType(roomType);

      let adults;
      let children6to11;
      let childrenUnder5;
      if (detail && Number(detail.adults) > 0) {
        adults = Math.min(maxCap, Math.max(1, Number(detail.adults)));
        children6to11 = Math.max(0, Number(detail.children6to11 || 0));
        childrenUnder5 = Math.max(0, Number(detail.childrenUnder5 || 0));
      } else {
        const left = Math.max(1, unmatchedRemaining);
        unmatchedRemaining = Math.max(0, unmatchedRemaining - 1);
        if (remainingPax > 0) {
          adults = Math.min(maxCap, Math.max(1, Math.ceil(remainingPax / left)));
          remainingPax = Math.max(0, remainingPax - adults);
        } else {
          adults = getDefaultAdultsForType(roomType);
        }
        children6to11 = 0;
        childrenUnder5 = 0;
      }

      const occLabel = getRoomOccupancyLabel(roomType, adults, children6to11, childrenUnder5);

      return {
        ...(detail || {}),
        cabanaId,
        type: roomType,
        occLabel,
        adults,
        children6to11,
        childrenUnder5,
      };
    })
  );
}

/**
 * Formats an itemized, WhatsApp & Email-friendly cost breakdown block for a booking
 * (per-cabana nightly rate x nights, BBQ add-on if any, and discount/adjustment reconciling
 * cleanly to finalTotal).
 */
export function formatBookingCostBreakdown({
  booking,
  nights = 1,
  mealPlan = null,
  includeBbq = null,
  bbqOverride = null,
  overrideRooms = null,
  finalTotal = null,
  pricingSettings = null,
  ignoreRoomMinimum = false,
  additionalAdults = null,
}) {
  if (!booking) return "";
  const safeNights = Math.max(1, Number(nights || booking.stay?.nights || 1));
  const effectivePlan = String(mealPlan || booking.package?.mealPlan || "BB").toUpperCase();
  const effectiveBbq =
    includeBbq !== null && includeBbq !== undefined
      ? Boolean(includeBbq)
      : String(booking.package?.extraOption || "").toUpperCase() === "BBQ";
  const safeAdditionalAdults = Math.max(
    0,
    Math.floor(Number(additionalAdults !== null && additionalAdults !== undefined ? additionalAdults : booking.additionalAdults) || 0)
  );

  const resolvedRooms = resolveBookingRooms(booking, overrideRooms);

  const lines = [];
  let roomsSubtotal = 0;
  let computedBbqTotal = 0;

  resolvedRooms.forEach((room, idx) => {
    const roomType = room.type;
    const occLabel = room.occLabel;
    const adults = room.adults;
    const kids611 = room.children6to11;
    const kidsUnder5 = room.childrenUnder5;

    const res = calculateRoomNightlyPrice({
      roomType,
      adults,
      kids611,
      mealPlan: effectivePlan,
      extraOption: effectiveBbq ? "BBQ" : "None",
      pricingSettings,
      ignoreRoomMinimum,
    });

    const stayNightly = Math.max(0, res.roomTotal - res.bbqPerNight);
    const stayLineTotal = stayNightly * safeNights;
    roomsSubtotal += stayLineTotal;
    computedBbqTotal += res.bbqPerNight * safeNights;

    const guestParts = [`${adults} Adult${adults !== 1 ? "s" : ""}`];
    if (kids611 > 0) guestParts.push(`${kids611} Child${kids611 !== 1 ? "ren" : ""} (6-11)`);
    if (kidsUnder5 > 0) guestParts.push(`${kidsUnder5} Child${kidsUnder5 !== 1 ? "ren" : ""} (0-5 free)`);

    lines.push(
      `• Cabana ${idx + 1} (${occLabel} · ${guestParts.join(", ")} · ${effectivePlan}): Rs. ${stayNightly.toLocaleString()} × ${safeNights}N = Rs. ${stayLineTotal.toLocaleString()}`
    );
  });

  if (safeAdditionalAdults > 0) {
    const extraCalc = calculateAdditionalAdultsNightlyPrice({
      additionalAdults: safeAdditionalAdults,
      mealPlan: effectivePlan,
      extraOption: effectiveBbq ? "BBQ" : "None",
      pricingSettings,
    });
    const extraMealLineTotal = extraCalc.mealPerNight * safeNights;
    roomsSubtotal += extraMealLineTotal;
    computedBbqTotal += extraCalc.bbqPerNight * safeNights;
    lines.push(
      `• Additional Adults (${safeAdditionalAdults} × Meals Only · ${effectivePlan} · Additional adults share existing beds): Rs. ${extraCalc.mealPerNight.toLocaleString()} × ${safeNights}N = Rs. ${extraMealLineTotal.toLocaleString()}`
    );
  }

  const bbqTotal =
    effectiveBbq && bbqOverride !== null && bbqOverride !== undefined && Number(bbqOverride) > 0
      ? Number(bbqOverride)
      : effectiveBbq
      ? computedBbqTotal
      : 0;

  if (bbqTotal > 0) {
    lines.push(`• Riverside Charcoal BBQ Night: Rs. ${bbqTotal.toLocaleString()}`);
  }

  const standardSubtotal = roomsSubtotal + bbqTotal;
  const targetTotal =
    finalTotal !== null && finalTotal !== undefined
      ? Math.max(0, Number(finalTotal) || 0)
      : Math.max(0, Number(booking.pricing?.totalPrice ?? standardSubtotal) || 0);

  const delta = targetTotal - standardSubtotal;
  if (delta < 0) {
    lines.push(`• Discount / Adjustment: -Rs. ${Math.abs(delta).toLocaleString()}`);
  } else if (delta > 0) {
    lines.push(`• Additional Charges / Adjustment: +Rs. ${delta.toLocaleString()}`);
  }

  return `💵 *Cost Breakdown:*\n${lines.join("\n")}`;
}

