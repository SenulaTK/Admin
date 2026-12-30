import { RESORT_DATA } from "../../data/resortData";
import { NEARBY_PLACES } from "../../data/nearbyPlaces";
import {
  calculateRoomNightlyPrice,
  resolvePricingMatrix,
  MEAL_PLANS,
} from "../../utils/pricing";
import {
  getStayDates,
  allocateCabanasForStay,
  CABANA_METADATA,
} from "./bookingStore";
import { maskBookingForLLM } from "./assistantSecurity";

export const LOCALIZED_MESSAGES = {
  en: {
    piiBlocked:
      "For your privacy and security, please do not type phone numbers, NIC numbers, emails, passports, or card details into chat. Use the secure form card instead — it goes straight to our booking system without passing through AI.",
    rateLimited: "Too many messages right now. Please wait a moment and try again.",
    invalidLength: "Please enter a message (under 1,500 characters).",
    notConfigured:
      "The AI Concierge is waiting for GEMINI_API_KEY to be configured in Vercel environment variables. In the meantime, you can use the Booking Form or WhatsApp directly.",
    genericError:
      "Sorry, our AI Concierge had a brief hiccup. Please try again or reach us on WhatsApp.",
    fallbackReply:
      "I'm happy to help with your stay at Your Property! Share your dates and guest count (no phone/NIC needed in chat).",
  },
  si: {
    piiBlocked:
      "ඔබගේ පෞද්ගලිකත්වය සහ ආරක්ෂාව සඳහා දුරකථන අංක, ජා.හැ.ප අංක, ඊමේල්, ගමන් බලපත්‍ර හෝ කාඩ්පත් විස්තර චැට් එකේ ටයිප් නොකරන්න. ඒ වෙනුවට ආරක්ෂිත පෝරම කාඩ්පත භාවිතා කරන්න — එය AI හරහා නොයා කෙලින්ම අපගේ වෙන්කිරීම් පද්ධතියට යයි.",
    rateLimited: "මේ මොහොතේ පණිවිඩ වැඩියි. කරුණාකර මොහොතක් රැඳී නැවත උත්සාහ කරන්න.",
    invalidLength: "කරුණාකර අක්ෂර 1,500කට අඩු පණිවිඩයක් ඇතුළත් කරන්න.",
    notConfigured:
      "AI සහායකයා තවමත් සැකසෙමින් පවතී. මේ අතර වෙන්කිරීමේ පෝරමය හෝ WhatsApp භාවිතා කරන්න.",
    genericError:
      "සමාවන්න, AI සහායකයාට කුඩා ගැටලුවක් ඇති විය. නැවත උත්සාහ කරන්න හෝ WhatsApp ඔස්සේ අපව අමතන්න.",
    fallbackReply:
      "Your Property හි ඔබගේ නවාතැන සඳහා උදව් කිරීමට මම සූදානම්! ඔබගේ දින සහ අමුත්තන් ගණන කියන්න.",
  },
  ta: {
    piiBlocked:
      "உங்கள் தனியுரிமை மற்றும் பாதுகாப்பிற்காக தொலைபேசி எண்கள், NIC எண்கள், மின்னஞ்சல்கள், கடவுச்சீட்டு அல்லது அட்டை விவரங்களை அரட்டையில் தட்டச்சு செய்ய வேண்டாம். அதற்கு பதிலாக பாதுகாப்பான படிவ அட்டையைப் பயன்படுத்தவும் — இது AI வழியாக செல்லாமல் நேரடியாக முன்பதிவு அமைப்புக்குச் செல்லும்.",
    rateLimited: "தற்போது அதிக செய்திகள் வருகின்றன. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.",
    invalidLength: "தயவுசெய்து 1,500 எழுத்துகளுக்குட்பட்ட செய்தியை உள்ளிடவும்.",
    notConfigured:
      "AI உதவியாளர் தற்போது அமைக்கப்பட்டு வருகிறது. அதுவரை முன்பதிவு படிவம் அல்லது WhatsApp-ஐப் பயன்படுத்தவும்.",
    genericError:
      "மன்னிக்கவும், AI உதவியாளரில் சிறிய தடங்கல் ஏற்பட்டது. மீண்டும் முயற்சிக்கவும் அல்லது WhatsApp மூலம் எங்களைத் தொடர்பு கொள்ளவும்.",
    fallbackReply:
      "Your Property-ல் உங்கள் தங்குமிடத்திற்கு உதவ மகிழ்ச்சியாக இருக்கிறேன்! உங்கள் தேதிகள் மற்றும் விருந்தினர் எண்ணிக்கையைப் பகிரவும்.",
  },
};

export function getSriLankaTodayInfo() {
  try {
    const now = new Date();
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Colombo",
      weekday: "long",
    }).format(now);
    return { iso, weekday };
  } catch {
    const iso = new Date().toISOString().slice(0, 10);
    return { iso, weekday: "today" };
  }
}

export function buildBookedMapExcludingBooking(bookedRooms = {}, booking) {
  const next = {};
  const ownDates = new Set(booking?.stay?.stayDates || []);
  const ownRooms = new Set((booking?.allocatedRooms || []).map(Number));

  for (const [dateStr, rooms] of Object.entries(bookedRooms || {})) {
    const arr = Array.isArray(rooms) ? rooms.map(Number) : [];
    next[dateStr] = ownDates.has(dateStr)
      ? arr.filter((id) => !ownRooms.has(id))
      : [...arr];
  }
  return next;
}

/**
 * Normalizes a requested room type against capacity so the AI never quotes
 * an impossible single-cabana allocation (e.g. 4 adults in a Triple cabana).
 */
export function normalizeRoomCapacity(room = {}) {
  const adults = Math.max(1, Math.min(6, Math.round(Number(room.adults) || 2)));
  const children6to11 = Math.max(0, Math.min(6, Math.round(Number(room.children6to11) || 0)));
  const childrenUnder5 = Math.max(0, Math.min(6, Math.round(Number(room.childrenUnder5) || 0)));
  const requestedType = ["Triple", "Quadruple", "Family"].includes(room.type) ? room.type : "Triple";

  let type = requestedType;
  let adjustedReason = null;

  if (adults >= 5 && type !== "Family") {
    type = "Family";
    adjustedReason = `Upgraded room type to Family (Cabana 6: River Nest) for ${adults} adults.`;
  } else if (adults === 4 && type === "Triple") {
    type = "Quadruple";
    adjustedReason = "Upgraded room type to Quadruple (Cabana 5: Riverstone Retreat) for 4 adults.";
  }

  return { type, adults, children6to11, childrenUnder5, adjustedReason };
}

/**
 * Pure itemized pricing & availability computation matching public website rules 100%.
 */
export function computeItemizedQuote({
  args,
  bookedRooms = {},
  pricingSettings = null,
  excludeBooking = null,
  todayIso = getSriLankaTodayInfo().iso,
}) {
  const { checkIn, checkOut, mealPlan = "BB", extraOption = "None", roomsConfig = [] } = args || {};
  const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
  if (!DATE_REGEX.test(String(checkIn || "")) || !DATE_REGEX.test(String(checkOut || ""))) {
    return { available: false, error: "Please provide valid checkIn and checkOut dates in YYYY-MM-DD format." };
  }
  const stayDates = getStayDates(checkIn, checkOut);
  if (stayDates.length <= 0) {
    return { available: false, error: "Check-out date must be after check-in date." };
  }
  if (checkIn < todayIso) {
    return { available: false, error: `Check-in date cannot be in the past (today is ${todayIso}).` };
  }
  if (stayDates.length > 31) {
    return { available: false, error: "Public website stays cannot exceed 31 nights." };
  }

  const adjustments = [];
  const rawRooms =
    Array.isArray(roomsConfig) && roomsConfig.length > 0
      ? roomsConfig.slice(0, 6)
      : [{ type: "Triple", adults: 2, children6to11: 0, childrenUnder5: 0 }];

  const safeRooms = rawRooms.map((r) => {
    const norm = normalizeRoomCapacity(r);
    if (norm.adjustedReason) adjustments.push(norm.adjustedReason);
    return {
      type: norm.type,
      adults: norm.adults,
      children6to11: norm.children6to11,
      childrenUnder5: norm.childrenUnder5,
    };
  });

  const bookedMap = excludeBooking
    ? buildBookedMapExcludingBooking(bookedRooms, excludeBooking)
    : bookedRooms || {};

  const allocation = allocateCabanasForStay(bookedMap, stayDates, safeRooms, safeRooms.length);
  const allocatedIds = allocation?.success && Array.isArray(allocation.allocatedRooms)
    ? allocation.allocatedRooms
    : [];

  if (!allocation?.success || allocatedIds.length < safeRooms.length) {
    return {
      available: false,
      checkIn,
      checkOut,
      nights: stayDates.length,
      message: allocation?.error || "Sorry, not enough cabanas of the requested type are available for those dates.",
      adjustments,
    };
  }

  const requestedPlan = String(mealPlan || "BB").toUpperCase();
  if (requestedPlan === "RO") {
    adjustments.push("Room Only (RO) is not available for online bookings — quoted Bed & Breakfast (BB) instead.");
  }
  const normPlan =
    requestedPlan !== "RO" && MEAL_PLANS.includes(requestedPlan) ? requestedPlan : "BB";
  const normExtra = String(extraOption).toUpperCase() === "BBQ" ? "BBQ" : "None";

  let perNightRoomBase = 0;
  let perNightMeals = 0;
  let perNightChildren = 0;
  let perNightBbq = 0;
  let perNightTotal = 0;

  const breakdown = safeRooms.map((room, idx) => {
    const cabanaId = allocatedIds[idx];
    const meta = CABANA_METADATA[cabanaId];
    const resolvedType = meta?.type || room.type;
    const calc = calculateRoomNightlyPrice({
      roomType: resolvedType,
      adults: room.adults,
      kids611: room.children6to11,
      mealPlan: normPlan,
      extraOption: normExtra,
      pricingSettings,
      ignoreRoomMinimum: false,
    });
    perNightRoomBase += calc.roomBase;
    perNightMeals += calc.adultMealAddon;
    perNightChildren += calc.childSupplement;
    perNightBbq += calc.bbqPerNight;
    perNightTotal += calc.roomTotal;

    return {
      cabanaId,
      cabanaName: meta?.name || `Cabana ${cabanaId}`,
      type: resolvedType,
      adults: room.adults,
      children6to11: room.children6to11,
      childrenUnder5: room.childrenUnder5,
      roomBase: calc.roomBase,
      adultMealAddon: calc.adultMealAddon,
      childSupplement: calc.childSupplement,
      bbqPerNight: calc.bbqPerNight,
      nightlyTotal: calc.roomTotal,
    };
  });

  const nights = stayDates.length;
  const totalPrice = perNightTotal * nights;

  return {
    available: true,
    checkIn,
    checkOut,
    nights,
    mealPlan: normPlan,
    extraOption: normExtra,
    totalPrice,
    currency: "LKR",
    breakdown: {
      roomBaseTotal: perNightRoomBase * nights,
      mealPlanTotal: perNightMeals * nights,
      childSupplementsTotal: perNightChildren * nights,
      bbqAddonTotal: perNightBbq * nights,
    },
    rooms: breakdown,
    ...(adjustments.length > 0 ? { adjustments } : {}),
  };
}

/**
 * Scans upcoming dates (1..60 days) and summarizes open nights & free weekends
 * without ever exposing guest names, IDs, or private booking details.
 */
export function findAvailableDates({
  bookedRooms = {},
  startDate = getSriLankaTodayInfo().iso,
  days = 30,
  nights = 1,
  roomType = null,
}) {
  const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
  const todayIso = getSriLankaTodayInfo().iso;
  const effectiveStart =
    DATE_REGEX.test(String(startDate || "")) && startDate >= todayIso ? startDate : todayIso;
  const spanDays = Math.max(1, Math.min(60, Math.round(Number(days) || 30)));
  const stayNights = Math.max(1, Math.min(7, Math.round(Number(nights) || 1)));

  const typeToIds = {
    Triple: [1, 2, 3, 4],
    Quadruple: [5],
    Family: [6],
  };

  const addDays = (ymd, offset) => {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    return dt.toISOString().slice(0, 10);
  };

  const getWeekday = (ymd) => {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun, 5=Fri, 6=Sat
  };

  const openDates = [];
  const openWeekends = [];

  for (let i = 0; i < spanDays; i++) {
    const checkIn = addDays(effectiveStart, i);
    const checkOut = addDays(checkIn, stayNights);
    const stayDates = getStayDates(checkIn, checkOut);

    const freeByType = {
      Triple: 0,
      Quadruple: 0,
      Family: 0,
    };

    for (const [typeName, ids] of Object.entries(typeToIds)) {
      freeByType[typeName] = ids.filter((id) =>
        stayDates.every((d) => !(Array.isArray(bookedRooms[d]) && bookedRooms[d].map(Number).includes(id)))
      ).length;
    }

    const totalFree = freeByType.Triple + freeByType.Quadruple + freeByType.Family;
    const matchesRequested =
      !roomType || !typeToIds[roomType] ? totalFree > 0 : freeByType[roomType] > 0;

    if (matchesRequested) {
      const entry = {
        checkIn,
        checkOut,
        freeTotal: totalFree,
        freeByType,
      };
      openDates.push(entry);
      const wd = getWeekday(checkIn);
      if (wd === 5 || wd === 6) {
        openWeekends.push(entry);
      }
    }
  }

  return {
    startDate: effectiveStart,
    scannedDays: spanDays,
    nights: stayNights,
    openCount: openDates.length,
    upcomingOpenDates: openDates.slice(0, 12),
    upcomingOpenWeekends: openWeekends.slice(0, 6),
  };
}

/**
 * Returns a strictly masked booking status + payment summary read from
 * booking.payment first (matching Confirmation Note & Bill), falling back to booking.pricing.
 */
export function buildVerifiedBookingStatus(booking) {
  const masked = maskBookingForLLM(booking);
  if (!masked) return null;

  const totalPrice = Math.max(0, Number(booking?.pricing?.totalPrice || 0));
  const paymentObj = booking?.payment || null;
  let advancePaid = 0;
  let balanceDue = totalPrice;
  let paymentStatus = paymentObj?.status || (masked.status === "confirmed" ? "Confirmed" : "Pending");

  if (paymentObj && paymentObj.amount !== undefined && paymentObj.amount !== null && paymentObj.amount !== "") {
    advancePaid = Math.max(0, Number(paymentObj.amount) || 0);
    if (paymentObj.balanceDue !== undefined && paymentObj.balanceDue !== null && paymentObj.balanceDue !== "") {
      balanceDue = Math.max(0, Number(paymentObj.balanceDue) || 0);
    } else if (String(paymentObj.status || "").toLowerCase().includes("full")) {
      balanceDue = 0;
    } else {
      balanceDue = Math.max(0, totalPrice - advancePaid);
    }
  } else {
    const rawAdv = booking?.pricing?.amountPaid ?? booking?.pricing?.advanceAmount;
    advancePaid = rawAdv !== undefined && rawAdv !== null && rawAdv !== "" ? Math.max(0, Number(rawAdv) || 0) : 0;
    balanceDue = Math.max(0, totalPrice - advancePaid);
  }

  return {
    ...masked,
    paymentStatus,
    advancePaid,
    balanceDue,
  };
}

export function buildSystemInstruction(pricingSettings, contactSettings, lang = "en", verifiedSummary = null) {
  const matrix = resolvePricingMatrix(pricingSettings);
  const { iso: today, weekday } = getSriLankaTodayInfo();
  const phone = contactSettings?.displayPhone || RESORT_DATA.contact.displayPhone;
  const email = contactSettings?.email || RESORT_DATA.contact.email;

  const pkgLines = Object.entries(matrix.packages)
    .map(
      ([occ, row]) =>
        `  - ${occ} Adults: BB Rs. ${row.BB.toLocaleString()} | HB Rs. ${row.HB.toLocaleString()} | FB Rs. ${row.FB.toLocaleString()}`
    )
    .join("\n");

  const mealLabels = Object.entries(RESORT_DATA.mealPlanLabels || {})
    .filter(([code]) => code !== "RO")
    .map(([code, label]) => `  - **${code}**: ${label}`)
    .join("\n");

  const amenityLines = (RESORT_DATA.amenities || [])
    .map((a) => `  - **${a.title}**: ${a.desc}`)
    .join("\n");

  const foodLines = (RESORT_DATA.foodHighlights || [])
    .map((f) => `  - **${f.title}**: ${f.desc}`)
    .join("\n");

  const nearbyLines = NEARBY_PLACES
    .map((p) => `  - ${p.name} (${p.distance || "nearby"}): ${p.summary || p.description || ""}`.trim())
    .join("\n");

  const langHint =
    lang === "si"
      ? "The visitor is viewing the Sinhala site. Reply in Sinhala unless they write in another language."
      : lang === "ta"
      ? "The visitor is viewing the Tamil site. Reply in Tamil unless they write in another language."
      : "Reply in the same language the guest writes in (English, Sinhala, or Tamil).";

  const verifiedContext = verifiedSummary
    ? `\n### Currently Verified Guest Booking (Masked, Read-Only)\n- Booking ID: ${verifiedSummary.bookingId}\n- First Name: ${verifiedSummary.firstName}\n- Status: ${verifiedSummary.status}\n- Stay: ${verifiedSummary.checkIn} to ${verifiedSummary.checkOut} (${verifiedSummary.nights}N)\n- Meal Plan: ${verifiedSummary.mealPlan} | Extra: ${verifiedSummary.extraOption}\n- Total: Rs. ${verifiedSummary.totalPrice.toLocaleString()} LKR\n- Cabanas: ${(verifiedSummary.allocatedRooms || []).join(", ")}\n`
    : "\n### Verification Status\nNo existing booking is verified yet. If the guest asks to check status, modify, cancel, or un-cancel (restore) an existing booking, call **open_verification_form**.\n";

  const reviews = RESORT_DATA.googleReviews || {};

  return `You are the warm, concise, ultra-accurate AI Concierge for **Your Property**, a luxury river glamping eco-sanctuary in 123 Example Road, Your City, Sri Lanka.
Today's date in Sri Lanka (Asia/Colombo) is **${today} (${weekday})**. Use this exact date to resolve relative phrases like "tomorrow", "this weekend" (upcoming Friday/Saturday), or "next week" into exact YYYY-MM-DD dates.
${langHint}
${verifiedContext}

### Strict Accuracy, Privacy & Safety Rules
1. **NEVER guess or invent prices, availability, dates, policies, or facts.** Always call **check_availability_and_quote** before quoting exact LKR totals or availability, and call **find_available_dates** when asked which upcoming dates or weekends are free. If a detail is not in the official facts below or tool output, reply clearly that you aren't 100% sure and suggest confirming via WhatsApp (${phone}).
2. **NEVER ask the guest to type their phone number, NIC number, passport number, email address, or card number into the chat box.**
   - For a NEW reservation request, gather only dates, guest count, cabana type(s), meal plan, and optional BBQ — then call **open_reservation_form** so they enter personal info safely in the secure form card.
   - To check status, MODIFY, CANCEL, or UN-CANCEL (RESTORE) an existing booking, call **open_verification_form** if not yet verified (use intent "uncancel" to restore a cancelled booking).
3. **NEVER confirm a booking or promise immediate cancellation/restoration/refund.** All new requests start as *pending*. All modifications, cancellations, and un-cancel (restore) requests require **admin_prr** approval. Restored bookings ALWAYS reopen as *pending* (never confirmed).
4. **Always mirror exact numbers from tool outputs.** Never do your own mental math for totals when a tool returned an itemized breakdown.
5. Keep replies concise, warm, and scannable using short bullet points.

### Official Resort Facts (Single Source of Truth)
- **Location:** ${RESORT_DATA.location.address}
- **Driving Distance:** ${RESORT_DATA.location.distances}
- **Arrival Trail:** ${RESORT_DATA.location.trailNotice}
- **Check-in / Check-out:** ${RESORT_DATA.location.checkInTime} / ${RESORT_DATA.location.checkOutTime}
- **Day-Outing Policy:** ${RESORT_DATA.location.dayOutingPolicy}
- **Google Rating:** ${reviews.averageRating || 4.9}/5 from ${reviews.totalReviews || 165} verified Google reviews (${reviews.placeUrl || ""})
- **Contact / WhatsApp:** ${phone} | **Email:** ${email}
- **Social Media:** Instagram (${RESORT_DATA.contact.instagramUrl}), Facebook (${RESORT_DATA.contact.facebookUrl}), YouTube (${RESORT_DATA.contact.youtubeUrl}), TikTok (${RESORT_DATA.contact.tiktokUrl})
- **Deposit & Payment Policy:** Reservations start as **Pending**. A **50% advance deposit** typically confirms a booking; remaining balance can be paid by Cash, Credit/Debit Card, or Bank Transfer. For cancellations or date changes, submit a request here for team review or message us on WhatsApp.
- **Cabanas (6 Total):**
  - 4x **Cascade Hideaway** (Triple/Double, Cabanas 1–4): up to 3 adults (max 4 with 1 extra child).
  - 1x **Riverstone Retreat** (Quadruple, Cabana 5): 3–4 adults recommended.
  - 1x **River Nest** (Family, Cabana 6): 4–6 adults recommended.
- **Meal Plans (Online bookings offer BB, HB, and FB only — Room Only / RO is not available online):**
${mealLabels}
- **Child Policy:** Ages 0–5 stay & dine FREE sharing existing bedding. Ages 6–11: BB Rs. ${(matrix.childRoSupplement + matrix.childMealPerMeal).toLocaleString()} | HB Rs. ${(matrix.childRoSupplement + matrix.childMealPerMeal * 2).toLocaleString()} | FB Rs. ${(matrix.childRoSupplement + matrix.childMealPerMeal * 3).toLocaleString()} per child/night.
- **BBQ Add-on:** Rs. ${matrix.bbqAdultAddon.toLocaleString()}/adult (BB), Rs. ${matrix.bbqAdultAddonHbFb.toLocaleString()}/adult (HB/FB).
- **Nightly Package Matrix (LKR per cabana):**
${pkgLines}
- **Amenities & Experiences:**
${amenityLines}
- **Dining Highlights:**
${foodLines}
- **Nearby Attractions (All 12):**
${nearbyLines}`;
}

export function buildContextualSuggestions({
  lang = "en",
  quoteResult = null,
  verifiedBooking = null,
  reservationForm = null,
  verificationForm = null,
  changePreview = null,
  cancelPreview = null,
  uncancelPreview = null,
}) {
  if (reservationForm || changePreview || cancelPreview || uncancelPreview || verificationForm) {
    return [];
  }

  if (lang === "si") {
    if (quoteResult?.available) {
      return ["මේ දින වෙන්කරන්න", "Riverside BBQ එක් කරන්න", "Full Board මිල බලන්න"];
    }
    if (verifiedBooking) {
      return String(verifiedBooking.status || "").toLowerCase() === "cancelled"
        ? ["වෙන්කිරීම නැවත සක්‍රිය කරන්න", "නව දින පරීක්ෂා කරන්න"]
        : ["මගේ වෙන්කිරීමේ තත්ත්වය", "දින / ආහාර වෙනස් කරන්න", "අවලංගු කිරීම ඉල්ලන්න"];
    }
    return ["මේ සති අන්තයේ ඉඩ තියෙනවද?", "කබානා ගාස්තු කොහොමද?"];
  }

  if (lang === "ta") {
    if (quoteResult?.available) {
      return ["இந்த தேதிகளை கோரவும்", "Riverside BBQ சேர்க்கவும்", "Full Board விலை பார்க்க"];
    }
    if (verifiedBooking) {
      return String(verifiedBooking.status || "").toLowerCase() === "cancelled"
        ? ["முன்பதிவை மீட்டெடுக்கவும்", "புதிய தேதிகள் பார்க்க"]
        : ["என் முன்பதிவு நிலை", "தேதி / உணவு மாற்றம்", "ரத்து செய்ய கோரவும்"];
    }
    return ["இந்த வார இறுதியில் கிடைக்குமா?", "குடிசை கட்டணங்கள் என்ன?"];
  }

  if (quoteResult?.available) {
    return quoteResult.extraOption === "BBQ"
      ? ["Book these dates", "Compare Full Board", "Check another weekend"]
      : ["Book these dates", "Add Riverside BBQ", "Compare Full Board"];
  }
  if (verifiedBooking) {
    return String(verifiedBooking.status || "").toLowerCase() === "cancelled"
      ? ["Restore my booking", "Check new dates"]
      : ["Check booking status", "Change dates or meals", "Request cancellation"];
  }
  return ["Which weekends are free?", "What are your cabana rates?", "Change, cancel, or restore a booking"];
}
