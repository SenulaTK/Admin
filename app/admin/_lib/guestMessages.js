// @ts-check
/**
 * Pure guest-facing message builders (WhatsApp / Email / Calendar) for the admin PMS.
 */

import { RESORT_DATA } from "../../data/resortData";
import { formatBookingCostBreakdown, resolveBookingRooms } from "../../utils/pricing";
import { formatNearbyPlacesWhatsApp } from "../../data/nearbyPlaces";
import { ALL_CABANA_IDS, isoDate } from "./cabanas";

// Parse booking metadata from notification message
export const parseBookingDetails = (message) => {
  if (!message) return null;

  const stayMatch =
    message.match(/Stay:\s*(\d{4}-\d{2}-\d{2})\s*(?:➔|->|to)\s*(\d{4}-\d{2}-\d{2})/i) ||
    message.match(/(\d{4}-\d{2}-\d{2})\s*(?:➔|->|to)\s*(\d{4}-\d{2}-\d{2})/);

  const refMatch = message.match(/Ref:\s*([A-Za-z0-9-_]+)/i);
  const guestMatch = message.match(/Guest:\s*([^(\n|]+)/i);
  const guestPhoneMatch = message.match(/Guest:[^(]*\(([^)]+)\)/i);
  const genericPhoneMatch = message.match(/\b(?:\+?94|0)?(?:7[0-9]|11|2[0-9]|3[0-9]|4[0-9]|5[0-9]|6[0-9]|8[0-9])[\d\s-]{6,12}\b/);
  const fallbackPhoneMatch = message.match(/\(([^)]+)\)/);
  const phone = guestPhoneMatch
    ? guestPhoneMatch[1].trim()
    : genericPhoneMatch
    ? genericPhoneMatch[0].trim()
    : fallbackPhoneMatch
    ? fallbackPhoneMatch[1].trim()
    : "";

  const priceMatch = message.match(/Rs\.\s*([\d,]+)/i);

  const cabanaMatches = [...message.matchAll(/(?:Cabana|Room)s?\s*(\d)/gi)];
  let bookedRooms = cabanaMatches.map((m) => Number(m[1])).filter((r) => r >= 1 && r <= 6);

  // Also check comma/space-separated format like "Cabana(s) 1, 2" or "Cabanas: 1, 2"
  const cabanaListMatch = message.match(/(?:Cabanas?|Rooms?)(?:\(s\))?:\s*([^\n\r|]+)/i);
  if (cabanaListMatch) {
    const numbers = cabanaListMatch[1].match(/\b([1-6])\b/g);
    if (numbers) {
      bookedRooms.push(...numbers.map(Number));
    }
  }
  bookedRooms = Array.from(new Set(bookedRooms));

  const isWholeResort =
    message.toLowerCase().includes("all 6 cabanas") ||
    message.toLowerCase().includes("whole resort") ||
    bookedRooms.length >= 6;

  const checkIn = stayMatch ? stayMatch[1] : null;
  const checkOut = stayMatch ? stayMatch[2] : null;

  return {
    ref: refMatch ? refMatch[1].trim() : null,
    guestName: guestMatch ? guestMatch[1].trim() : null,
    phone,
    totalPrice: priceMatch ? Number(priceMatch[1].replace(/,/g, "")) : 0,
    checkIn,
    checkOut,
    bookedRooms: bookedRooms.length > 0 ? bookedRooms : ALL_CABANA_IDS,
    isWholeResort,
  };
};

export const getStayDatesArray = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return [];
  const dates = [];
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  let curr = new Date(y1, m1 - 1, d1);
  const end = new Date(y2, m2 - 1, d2);

  while (curr < end) {
    dates.push(isoDate(curr));
    curr.setDate(curr.getDate() + 1);
  }
  if (dates.length === 0 && checkIn === checkOut) {
    dates.push(checkIn);
  }
  return dates;
};

// Build standardized Inquiry / Pending Reservation Note text (for pending walk-ins & inquiry dispatch)
export const buildPendingInquiryNoteText = (booking, { pricingSettings = null } = {}) => {
  if (!booking) return "";
  const guestName = booking.guest?.fullName || "Valued Guest";
  const ref = booking.id || "PRR-PENDING";
  const checkIn = booking.stay?.checkIn || "";
  const checkOut = booking.stay?.checkOut || "";
  const nights = Number(booking.stay?.nights || 1);
  const totalPax = Number(booking.stay?.totalPax || 2);
  const cabanaLines = formatBookingCabanaLines(booking);
  const mealPlanCode = booking.package?.mealPlan || "BB";
  const mealPlanLabel = RESORT_DATA.mealPlanLabels?.[mealPlanCode] || mealPlanCode;
  const isBbq = booking.package?.extraOption === "BBQ";
  const totalAmount = Math.max(0, Number(booking.pricing?.totalPrice || 0));
  const specialNotes = booking.package?.specialRequests || "";
  const costBreakdown = formatBookingCostBreakdown({
    booking,
    nights,
    mealPlan: mealPlanCode,
    includeBbq: isBbq,
    finalTotal: totalAmount,
    pricingSettings,
    ignoreRoomMinimum: true,
  });

  const extraAdults = Math.max(0, Math.floor(Number(booking.additionalAdults) || 0));
  const extraAdultsPaxNote =
    extraAdults > 0
      ? ` (includes ${extraAdults} Additional Adult${extraAdults !== 1 ? "s" : ""} — Meals Only, sharing existing beds)`
      : "";

  return (
    `🌿 *YOUR PROPERTY - BOOKING INQUIRY & PROVISIONAL HOLD*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `Hello *${guestName}*,\n` +
    `Thank you for inquiring with Your Property! We have provisionally held your selected cabana(s) as *Pending*. Here are your inquiry details:\n\n` +
    `🆔 *Booking Ref*: ${ref}\n` +
    `👤 *Primary Guest*: ${guestName}\n` +
    `📞 *Phone / WhatsApp*: ${booking.guest?.phone || "Not specified"}\n` +
    `📧 *Email*: ${booking.guest?.email || "Not specified"}${
      booking.guest?.nicOrPassport ? `\n🪪 *NIC / Passport*: ${booking.guest.nicOrPassport}` : ""
    }\n\n` +
    `📅 *Check-In*: ${checkIn} (2:00 PM)\n` +
    `📅 *Check-Out*: ${checkOut} (12:00 Noon)\n` +
    `🌙 *Duration*: ${nights} Night(s)\n` +
    `👥 *Total Pax*: ${totalPax} Guests${extraAdultsPaxNote}\n` +
    `⛺ *Cabana(s)*: ${cabanaLines.length}\n` +
    `${cabanaLines.join("\n")}\n\n` +
    `🍽️ *Meal Plan*: ${mealPlanLabel}${isBbq ? " + Riverside Charcoal BBQ Night 🔥" : ""}\n` +
    (specialNotes ? `📝 *Special Notes*: ${specialNotes}\n` : "") +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    (costBreakdown ? `${costBreakdown}\n\n` : "") +
    `💰 *Total Estimated Cost*: Rs. ${totalAmount.toLocaleString()} (LKR)\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `Please confirm your stay and complete the advance deposit to finalize your reservation.\n\n` +
    `📍 *Location:* Your Area, Your Town, Your City\n` +
    `📞 *Resort Contact / WhatsApp:* +1 555 010 0000\n` +
    `*Thank you,*\n` +
    `*PRR Management*`
  );
};

// Format a booking's cabanas in sequential numerical order (Cabana 1, Cabana 2, ..., Cabana N)
export const formatBookingCabanaLines = (booking, overrideRooms = null) => {
  const resolvedRooms = resolveBookingRooms(booking, overrideRooms);
  return resolvedRooms.map((r, idx) => {
    const adults = r.adults;
    const kids6to11 = r.children6to11;
    const kidsUnder5 = r.childrenUnder5;
    const baseCap = r.type === "Family" ? 6 : r.type === "Quadruple" ? 4 : 3;
    const isBedSharing = (adults + kids6to11 + kidsUnder5) > baseCap;
    return `Cabana ${idx + 1} (${r.occLabel}): ${adults} Adults${
      kids6to11 ? `, ${kids6to11} Kids 6-11` : ""
    }${kidsUnder5 ? `, ${kidsUnder5} Kids 0-5` : ""}${
      isBedSharing ? " (Additional child shares bed with parents)" : ""
    }`;
  });
};

// Build 1-click WhatsApp confirmation URL for a guest
export const buildGuestWhatsAppConfirmationUrl = (booking) => {
  const cleanPhone = String(booking.guest?.phone || "").replace(/\D/g, "");
  let formattedPhone = cleanPhone;
  if (formattedPhone.startsWith("0")) {
    formattedPhone = `94${formattedPhone.slice(1)}`;
  } else if (formattedPhone.length === 9 && formattedPhone.startsWith("7")) {
    formattedPhone = `94${formattedPhone}`;
  }

  const cabanaLines = formatBookingCabanaLines(booking);
  const cabanaBlock = `Cabana(s): ${cabanaLines.length}\n${cabanaLines.join("\n")}`;
  const mealPlanCode = booking.package?.mealPlan || "BB";
  const mealPlanLabel = RESORT_DATA.mealPlanLabels?.[mealPlanCode] || mealPlanCode;

  const msg =
    `🌿 *YOUR PROPERTY - RESERVATION CONFIRMED*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `Hello *${booking.guest?.fullName || "Guest"}*,\n` +
    `We are delighted to confirm your reservation at Your Property!\n\n` +
    `🆔 *Booking Ref:* ${booking.id}\n` +
    `📅 *Check-In:* ${booking.stay?.checkIn} (2:00 PM)\n` +
    `📅 *Check-Out:* ${booking.stay?.checkOut} (12:00 Noon)\n` +
    `🌙 *Duration:* ${booking.stay?.nights || 1} Night(s)\n` +
    `⛺ ${cabanaBlock}\n` +
    `👥 *Guests:* ${booking.stay?.totalPax || 2} Pax\n` +
    `🍽️ *Meal Plan:* ${mealPlanLabel}${
      booking.package?.extraOption === "BBQ" ? " + Riverside BBQ Night" : ""
    }\n` +
    `💰 *Total Amount:* Rs. ${Number(booking.pricing?.totalPrice || 0).toLocaleString()} LKR\n\n` +
    `📍 *Directions:* Your Area, Your Town, Your City\n` +
    `📞 *Resort Contact:* +1 555 010 0000\n` +
    `We look forward to welcoming you by the river! 🌊`;

  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
};

// Format phone number for WhatsApp wa.me links (country code + digits, e.g. 15550100000)
export const formatPhoneForWhatsApp = (rawPhone) => {
  const clean = String(rawPhone || "").replace(/\D/g, "");
  if (!clean) return "";
  if (clean.startsWith("0")) {
    return `94${clean.slice(1)}`;
  }
  if (clean.length === 9 && clean.startsWith("7")) {
    return `94${clean}`;
  }
  return clean;
};

// Format YYYY-MM-DD date string into a warm, readable format (e.g. "06th of October 2026")
export const formatFriendlyConfirmationDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== "string") return "Flexible";
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  if (monthIdx < 0 || monthIdx > 11) return dateStr;
  const mod100 = day % 100;
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? "th"
      : day % 10 === 1
      ? "st"
      : day % 10 === 2
      ? "nd"
      : day % 10 === 3
      ? "rd"
      : "th";
  return `${String(day).padStart(2, "0")}${suffix} of ${months[monthIdx]} ${year}`;
};

// Generate standardized payment & reservation confirmation note text
/**
 * @param {object} booking
 * @param {object} options  explicit per-call overrides
 * @param {object} defaults fallback values (typically the Confirmation Modal's live state)
 */
export const buildConfirmationNoteText = (booking, options = {}, defaults = {}) => {
  if (!booking) return "";
  const guestName = booking.guest?.fullName || "Valued Guest";
  const ref = booking.id || "PRR-RESORT";
  const checkIn = formatFriendlyConfirmationDate(booking.stay?.checkIn);
  const checkOut = formatFriendlyConfirmationDate(booking.stay?.checkOut);
  const nights = Number(booking.stay?.nights || 1);
  const overrideRooms = options.allocatedRooms || null;
  const cabanaLines = formatBookingCabanaLines(booking, overrideRooms);
  const pax = Number(booking.stay?.totalPax || 2);

  const roomList = resolveBookingRooms(booking, overrideRooms);
  const totalAdults = roomList.reduce((sum, r) => sum + Number(r?.adults || 0), 0);
  const totalKids = roomList.reduce(
    (sum, r) => sum + Number(r?.children6to11 || 0) + Number(r?.childrenUnder5 || 0),
    0
  );
  const extraAdults = Math.max(0, Math.floor(Number(booking.additionalAdults) || 0));
  const guestBreakdown =
    totalAdults > 0
      ? `${totalAdults} Adult${totalAdults > 1 ? "s" : ""}${
          extraAdults > 0
            ? `, ${extraAdults} Additional Adult${extraAdults > 1 ? "s" : ""} (Meals Only, sharing existing beds)`
            : ""
        }${
          totalKids > 0 ? `, ${totalKids} Child${totalKids > 1 ? "ren" : ""}` : ""
        }`
      : `${pax} Guest${pax > 1 ? "s" : ""}`;

  const mealPlanCode = booking.package?.mealPlan || "BB";
  const mealPlanLabel = RESORT_DATA.mealPlanLabels?.[mealPlanCode] || mealPlanCode;

  const payStatus = options.paymentStatus || defaults.paymentStatus || "Advance Deposit Received (50%)";
  const isBbq = options.includeBbq !== undefined ? options.includeBbq : defaults.includeBbq;
  const bbqCost = options.bbqPrice !== undefined ? options.bbqPrice : defaults.bbqPrice;
  const totalAmount = Math.max(
    0,
    Number(options.amount !== undefined ? options.amount : booking.pricing?.totalPrice || 0)
  );
  const showAdvanceBalance =
    options.showAdvanceBalance !== undefined
      ? options.showAdvanceBalance
      : defaults.showAdvanceBalance;
  const advanceAmt = Math.max(
    0,
    Number(
      options.advanceAmount !== undefined
        ? options.advanceAmount
        : defaults.advanceAmount || Math.round(totalAmount * 0.5)
    )
  );
  const balanceAmt = Math.max(0, totalAmount - advanceAmt);

  const costBreakdown = formatBookingCostBreakdown({
    booking,
    nights,
    mealPlan: mealPlanCode,
    includeBbq: isBbq,
    bbqOverride: bbqCost,
    overrideRooms,
    finalTotal: totalAmount,
    pricingSettings: defaults.pricingSettings,
    ignoreRoomMinimum: true,
  });

  const paymentSection = showAdvanceBalance
    ? `💰 *Total Amount:* Rs. ${totalAmount.toLocaleString()}\n` +
      `✅ *Advance Payment Received:* Rs. ${advanceAmt.toLocaleString()}\n` +
      `💳 *Balance Amount Due:* Rs. ${balanceAmt.toLocaleString()}\n` +
      `_The balance amount can conveniently be paid by Cash, Credit/Debit Card, or Bank Transfer._`
    : `💰 *Total Amount:* Rs. ${totalAmount.toLocaleString()}\n` +
      `✅ *Payment Status:* ${payStatus}`;

  return (
    `🌿 *YOUR PROPERTY — RESERVATION CONFIRMED*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `Hello *${guestName}*,\n` +
    `We are delighted to confirm your reservation with us at Your Property! Here are your stay details:\n\n` +
    `🆔 *Booking Ref:* ${ref}\n` +
    `📅 *Check-In:* ${checkIn} (from 2:00 p.m.)\n` +
    `📅 *Check-Out:* ${checkOut} (by 12:00 noon)\n` +
    `🌙 *Duration:* ${nights} Night${nights > 1 ? "s" : ""}\n` +
    `⛺ *Cabana(s):* ${cabanaLines.length}\n` +
    `${cabanaLines.join("\n")}\n` +
    `👥 *Guests:* ${guestBreakdown}\n` +
    `🍽️ *Meal Plan:* ${mealPlanLabel}${isBbq ? " + Riverside Charcoal BBQ Night 🔥" : ""}\n` +
    (isBbq
      ? `🔥 *Culinary Add-on:* Riverside Starlit Charcoal BBQ Night (Included${
          bbqCost > 0 ? ` • Rs. ${bbqCost.toLocaleString()}` : ""
        })\n`
      : "") +
    (costBreakdown ? `\n${costBreakdown}\n` : "") +
    `\n${paymentSection}\n\n` +
    `⏰ *Check-In & Check-Out:*\n` +
    `Check-in time is *2:00 p.m.* and check-out time is *12:00 noon*.\n\n` +
    `📋 *Resort Policy & Helpful Guidelines:*\n` +
    `• Please avoid keeping food inside the tented rooms.\n` +
    `• Any damage to the tented room will be charged starting from Rs. 15,000.\n` +
    `• Our kitchen closes at *10:30 p.m.* — please contact our kitchen staff in advance for your meals and snacks.\n` +
    `• Please keep your valuable belongings in the room safe and keep your room keys with you at all times.\n` +
    `• Driver meals will be charged at Rs. 1,000 per meal.\n` +
    `• *Cancellation:* Full refund only if cancelled at least 14 days before arrival. No refund for cancellations less than 14 days.\n` +
    `• *Late Check-Out:* Late check-out without prior approval will be charged Rs. 5,000 per hour, per room.\n\n` +
    `📍 *Location:* Your Area, Your Town, Your City\n` +
    `📞 *Contact / WhatsApp:* +1 555 010 0000\n` +
    `We look forward to welcoming you for a wonderful stay by the river! 🌊🍃\n\n` +
    `*Thank you,*\n` +
    `*PRR Management*\n` +
    `Your Property`
  );
};

// Build stay guide / activity messages based on template type
export const buildGuideMessageText = (booking, templateType = "pre_stay_2_weeks") => {
  if (!booking) return "";
  const guestName = booking.guest?.fullName || "Valued Guest";
  const ref = booking.id || "N/A";
  const checkIn = booking.stay?.checkIn || "Your Check-In Date";
  const checkOut = booking.stay?.checkOut || "Your Check-Out Date";
  const nights = Number(booking.stay?.nights || 1);

  // Determine if the booking was created on the same day the guide is sent
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);

  let isCreatedToday = false;
  if (booking.createdAt) {
    const createdDate = new Date(booking.createdAt);
    if (!Number.isNaN(createdDate.getTime())) {
      isCreatedToday =
        createdDate.getFullYear() === todayDate.getFullYear() &&
        createdDate.getMonth() === todayDate.getMonth() &&
        createdDate.getDate() === todayDate.getDate();
    }
  }

  // Dynamically calculate remaining time until check-in (no static presets)
  let introLine =
    "It is now time for your stay with us! We are looking forward to welcoming you to Your Property.";
  try {
    if (!isCreatedToday && checkIn && /^\d{4}-\d{2}-\d{2}$/.test(checkIn.trim())) {
      const [y, m, d] = checkIn.trim().split("-").map(Number);
      const checkInDate = new Date(y, m - 1, d);
      const diffMs = checkInDate.getTime() - todayDate.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays > 0) {
        const timeNotice =
          diffDays >= 7 && diffDays % 7 === 0
            ? `${diffDays / 7} ${diffDays / 7 === 1 ? "week" : "weeks"}`
            : `${diffDays} ${diffDays === 1 ? "day" : "days"}`;
        introLine = `It is now ${timeNotice} until your stay with us! We are looking forward to welcoming you to Your Property.`;
      }
    }
  } catch {
    // Keep neutral same-day introLine
  }

  if (templateType === "pre_stay_2_weeks") {
    return (
      `Hello ${guestName},\n\n` +
      `${introLine}\n\n` +
      `📍 *IMPORTANT: Arrival & Directions*\n` +
      `• *Google Maps Link:* https://example.com/map\n` +
      `• *Road Access:* Any type of vehicle can reach the resort.\n` +
      `• *Arrival Assistance:* Please call *Rajitha* on *+94 76 362 6092 / +94 76 070 0969* 10 minutes before your arrival. He will assist you at the resort.\n` +
      `• *Group Travel:* Kindly share this message with your group members if they are arriving separately.\n\n` +
      `📋 *Your Reservation Summary:*\n` +
      `• Booking Reference: ${ref}\n` +
      `• Check-In: ${checkIn} (2:00 PM)\n` +
      `• Check-Out: ${checkOut} (12:00 Noon)\n` +
      `• Stay Length: ${nights} Night(s)\n\n` +
      `🌊 *Curated Activities & Highlights for Your Stay:*\n` +
      `• 🏊 *6 Crystal Natural Pools:* Dip into our pristine, cascading mountain river pools right outside your cabana.\n` +
      `• 🥾 *Tea Plantation Walk to Sri Pada Viewpoint:* Enjoy peaceful walks through our own tea plantation to a scenic viewpoint overlooking Sri Pada (Adam's Peak).\n` +
      `• 🔥 *Riverside Starlit BBQ:* Savor freshly grilled chicken, sausages, corn, garlic bread, and fresh salad right beside the soothing river rapids. (Additional charges applicable)\n` +
      `• 🍃 *Riverside & Veranda Relaxation:* Relax on your private cabana veranda with gentle river breezes and sounds of cascading water.\n\n` +
      `🗺️ *Places to Visit Nearby:*\n` +
      `${formatNearbyPlacesWhatsApp()}\n\n` +
      `🎒 *Helpful Tips For Your Stay:*\n` +
      `• Bring swimwear, flip-flops, light cotton wear, and walking shoes for estate strolls.\n` +
      `• If you have any dietary preferences or special celebration requests, simply reply to this message.\n\n` +
      `Thank you,\n` +
      `*Your Property Management*\n` +
      `📞 +1 555 010 0000 | ✉️ admin@example.com\n` +
      `🌐 https://example.com`
    );
  }

  if (templateType === "during_stay_activities") {
    return (
      `🌿 *YOUR PROPERTY - RESORT ACTIVITIES & EXPERIENCE GUIDE*\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `Hello ${guestName},\n\n` +
      `We hope you are having a serene and rejuvenating stay at Your Property!\n\n` +
      `For our long-stay guests, we have put together a dedicated guide of activities, excursions, and special experiences you can enjoy around the resort:\n\n` +
      `🏊 *1. Natural River Bathing & 6 Natural Pools:*\n` +
      `Our river features six calm, naturally carved rock pools of varying depths. The best time for a dip is early morning or around 3:30 PM when the sunlight filters through the bamboo canopy.\n\n` +
      `🥾 *2. Guided Tea Estate & Jungle Trails:*\n` +
      `Take a 45-minute scenic trek through neighboring tea fields and rubber plantations. Our staff can show you scenic vantage points with sweeping mountain valley views.\n\n` +
      `🔥 *3. Evening Riverside Charcoal BBQ:*\n` +
      `Let our team light a riverside campfire or prepare an outdoor BBQ dinner under the stars with fresh spices and warm garlic bread.\n\n` +
      `🗺️ *4. Places to Visit Nearby:*\n` +
      `${formatNearbyPlacesWhatsApp()}\n\n` +
      `🍽️ *5. Dining & Special Requests:*\n` +
      `Let our team know your preferred meal times and any dietary preferences.\n\n` +
      `Please reach out to our front desk anytime if you would like us to arrange any of these activities or assist you in any way!\n\n` +
      `Warm regards,\n` +
      `*The Your Property Team*\n` +
      `📞 Front Desk: +1 555 010 0000`
    );
  }

  // Custom
  return (
    `🌿 *YOUR PROPERTY*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `Hello ${guestName},\n\n` +
    `We look forward to welcoming you to Your Property! We hope you're getting excited for your upcoming stay.\n\n` +
    `To ensure that your experience meets your expectations, please find important information about your stay:\n\n` +
    `Booking Reference: ${ref}\n` +
    `Stay Dates: ${checkIn} to ${checkOut} (${nights} Night${nights > 1 ? "s" : ""})\n\n` +
    `Please let us know if you need anything arranged before your arrival!\n\n` +
    `Warm regards,\n` +
    `*Your Property Management*`
  );
};

/**
 * Builds a copyable WhatsApp / Email rate quote & itemized cost breakdown
 * for the admin Calculations / Rates tool (no dates or booking status required).
 * @param {{
 *   roomsConfig?: Array<{ cabanaId: number, type?: string, adults?: number, children6to11?: number, childrenUnder5?: number }>,
 *   nights?: number,
 *   mealPlan?: string,
 *   extraOption?: string,
 *   totalPrice?: number,
 *   discountType?: string,
 *   discountVal?: number,
 *   notes?: string,
 *   pricingSettings?: Record<string, any> | null,
 * }} params
 */
export const buildRateCalculationQuoteText = ({
  roomsConfig = [],
  additionalAdults = 0,
  nights = 1,
  mealPlan = "BB",
  extraOption = "Normal",
  totalPrice = 0,
  discountType = "none",
  discountVal = 0,
  notes = "",
  pricingSettings = null,
} = {}) => {
  const safeNights = Math.max(1, Number(nights) || 1);
  const safeAdditionalAdults = Math.max(0, Math.floor(Number(additionalAdults) || 0));
  const activeRooms =
    Array.isArray(roomsConfig) && roomsConfig.length > 0
      ? roomsConfig
      : [{ cabanaId: 1, type: "Triple", adults: 2, children6to11: 0, childrenUnder5: 0 }];

  const totalAdults = activeRooms.reduce((s, r) => s + (Number(r.adults) || 0), 0);
  const totalKids611 = activeRooms.reduce((s, r) => s + (Number(r.children6to11) || 0), 0);
  const totalKids05 = activeRooms.reduce((s, r) => s + (Number(r.childrenUnder5) || 0), 0);
  const totalPax = Math.max(1, totalAdults + safeAdditionalAdults + totalKids611 + totalKids05);

  const syntheticBooking = {
    allocatedRooms: activeRooms.map((r) => Number(r.cabanaId)),
    rooms: activeRooms,
    additionalAdults: safeAdditionalAdults,
    stay: { nights: safeNights, totalPax },
    package: { mealPlan, extraOption },
    pricing: { totalPrice: Math.max(0, Number(totalPrice) || 0) },
  };

  const cabanaLines = formatBookingCabanaLines(syntheticBooking);
  const mealPlanLabel = RESORT_DATA.mealPlanLabels?.[mealPlan] || mealPlan;
  const isBbq = String(extraOption || "").toUpperCase() === "BBQ";
  const finalAmount = Math.max(0, Number(totalPrice) || 0);
  const trimmedNotes = String(notes || "").trim();
  const hasDiscount = discountType !== "none" && Number(discountVal) > 0;

  const costBreakdown = formatBookingCostBreakdown({
    booking: syntheticBooking,
    nights: safeNights,
    mealPlan,
    includeBbq: isBbq,
    finalTotal: finalAmount,
    pricingSettings,
    ignoreRoomMinimum: true,
    additionalAdults: safeAdditionalAdults,
  });

  const guestSummaryParts = [`${totalAdults} Adult${totalAdults !== 1 ? "s" : ""}`];
  if (safeAdditionalAdults > 0) {
    guestSummaryParts.push(
      `${safeAdditionalAdults} Additional Adult${safeAdditionalAdults !== 1 ? "s" : ""} (Meals Only, sharing existing beds)`
    );
  }
  if (totalKids611 > 0) guestSummaryParts.push(`${totalKids611} Child${totalKids611 !== 1 ? "ren" : ""} (6–11)`);
  if (totalKids05 > 0) guestSummaryParts.push(`${totalKids05} Child${totalKids05 !== 1 ? "ren" : ""} (0–5 free)`);

  return (
    `🌿 *YOUR PROPERTY - RATE & COST BREAKDOWN*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `🌙 *Duration*: ${safeNights} Night${safeNights !== 1 ? "s" : ""}\n` +
    `👥 *Total Guests*: ${totalPax} (${guestSummaryParts.join(", ")})\n` +
    `⛺ *Cabana(s)*: ${cabanaLines.length}\n` +
    `${cabanaLines.join("\n")}\n\n` +
    `🍽️ *Meal Plan*: ${mealPlanLabel}${isBbq ? " + Riverside Charcoal BBQ Night 🔥" : ""}\n` +
    (hasDiscount ? `🏷️ *Friends & Family Discount*: ${Number(discountVal)}% Off\n` : "") +
    (trimmedNotes ? `📝 *Notes*: ${trimmedNotes}\n` : "") +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    (costBreakdown ? `${costBreakdown}\n\n` : "") +
    `💰 *Total Estimated Cost*: Rs. ${finalAmount.toLocaleString()} (LKR)\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `📍 *Location:* Your Area, Your Town, Your City\n` +
    `📞 *Resort Contact / WhatsApp:* +1 555 010 0000\n` +
    `*PRR Management*`
  );
};

export const GOOGLE_MAPS_REVIEW_URL =
  RESORT_DATA.googleReviews?.placeUrl || "https://example.com/reviews";

/**
 * Returns true when a booking represents a completed stay eligible for a Google Maps review invite:
 * - Not cancelled and not pending
 * - Either explicitly marked completed/checked_out, or check-out date is today or earlier
 */
export const isBookingStayCompleted = (booking, referenceDate = new Date()) => {
  if (!booking) return false;
  const status = String(booking.status || "").toLowerCase();
  if (status === "cancelled" || status === "pending") return false;
  if (status === "completed" || status === "checked_out") return true;
  const checkOut = String(booking.stay?.checkOut || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return false;
  return checkOut <= isoDate(referenceDate);
};

/**
 * Returns the effective status of a booking: confirmed stays that have passed
 * their check-out date are automatically classified as "completed".
 */
export const getEffectiveBookingStatus = (booking, referenceDate = new Date()) => {
  if (!booking) return "pending";
  const rawStatus = String(booking.status || "pending").trim().toLowerCase();
  if (rawStatus === "cancelled" || rawStatus === "pending") return rawStatus;
  if (isBookingStayCompleted(booking, referenceDate)) return "completed";
  return rawStatus;
};

/**
 * Build warm post-stay WhatsApp / Email message inviting the guest to leave a Google Maps review.
 */
export const buildGoogleReviewRequestText = (booking) => {
  const guestName = booking?.guest?.fullName || "Valued Guest";
  const checkIn = booking?.stay?.checkIn || "";
  const checkOut = booking?.stay?.checkOut || "";
  const stayLine = checkIn && checkOut ? ` (${checkIn} → ${checkOut})` : "";
  const reviewUrl = GOOGLE_MAPS_REVIEW_URL;

  return (
    `Ayubowan ${guestName}! 🌿\n\n` +
    `Thank you so much for staying with us at *Your Property*${stayLine}. We truly loved hosting you by the river and hope you left with wonderful memories of our cabanas, natural rock pools, and waterfalls!\n\n` +
    `Could you spare 30 seconds to share your experience on Google Maps? Your review means the world to our team and helps fellow nature lovers discover our hidden sanctuary:\n` +
    `⭐ *Leave a Google Maps Review:*\n${reviewUrl}\n\n` +
    `We hope to welcome you, your family, and friends back to the river again soon!\n\n` +
    `Warm regards,\n` +
    `*Your Property*\n` +
    `📍 Your Area, Your Town, Your City\n` +
    `📞 +1 555 010 0000\n` +
    `🌐 https://example.com`
  );
};


