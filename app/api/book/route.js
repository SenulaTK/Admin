import { NextResponse } from "next/server";
import { sendResortEmail } from "../lib/emailService";
import {
  ALL_CABANA_IDS,
  CABANA_METADATA,
  getUnifiedStore,
  saveUnifiedStore,
  getStayDates,
  allocateCabanasForStay,
  buildDetailedAvailability,
} from "../lib/bookingStore";
import { verifyFullAdminPasscode, verifyAnyAdminPasscode, verifyAdminSessionToken, extractAdminCredential, checkRateLimit } from "../lib/adminAuth";
import { apiError, ErrorCodes } from "../lib/apiResponse";
import { readStoredResortSettings } from "../settings/route";
import { escapeHtml, formatBookingAlertTitle, formatBookingAlertBody } from "./templates";
import { calculateAdditionalAdultsNightlyPrice, calculateRoomNightlyPrice } from "../../utils/pricing";
import { censorBookingForVisitor } from "../../utils/visitorCensor";

export function calculateServerPrice({
  roomsConfig,
  roomCount,
  mealPlan = "BB",
  extraOption = "None",
  diffNights,
  pricingSettings = null,
  ignoreRoomMinimum = false,
  additionalAdults = 0,
}) {
  let totalPerNight = 0;
  let totalRoomBase = 0;
  let totalMealPlan = 0;
  let totalChildSupplements = 0;
  let totalBbqAddon = 0;

  const count = roomCount || (Array.isArray(roomsConfig) ? roomsConfig.length : 1);
  const rooms = Array.isArray(roomsConfig) && roomsConfig.length > 0
    ? roomsConfig.slice(0, count)
    : [{ type: "Triple", adults: 2 }];

  for (const room of rooms) {
    const res = calculateRoomNightlyPrice({
      roomType: room.type || "Triple",
      adults: Math.max(1, Number(room.adults) || 2),
      kids611: Math.max(0, Number(room.children6to11) || 0),
      mealPlan,
      extraOption,
      pricingSettings,
      ignoreRoomMinimum,
    });

    totalRoomBase += res.roomBase;
    totalMealPlan += res.adultMealAddon;
    totalChildSupplements += res.childSupplement;
    totalBbqAddon += res.bbqPerNight;
    totalPerNight += res.roomTotal;
  }

  const safeAdditionalAdults = Math.max(0, Math.floor(Number(additionalAdults) || 0));
  if (safeAdditionalAdults > 0) {
    const extraCalc = calculateAdditionalAdultsNightlyPrice({
      additionalAdults: safeAdditionalAdults,
      mealPlan,
      extraOption,
      pricingSettings,
    });
    totalMealPlan += extraCalc.mealPerNight;
    totalBbqAddon += extraCalc.bbqPerNight;
    totalPerNight += extraCalc.totalPerNight;
  }

  const nights = Math.max(1, diffNights);
  return {
    roomBaseTotal: totalRoomBase * nights,
    mealPlanTotal: totalMealPlan * nights,
    childSupplementsTotal: totalChildSupplements * nights,
    bbqAddonTotal: totalBbqAddon * nights,
    totalPrice: totalPerNight * nights,
    valueOf() {
      return this.totalPrice;
    },
    [Symbol.toPrimitive]() {
      return this.totalPrice;
    },
  };
}

export function extractAdminPasscode(request, payload) {
  return extractAdminCredential(request, payload);
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/book - Retrieve structured bookings & analytics (Admin / Viewer required)
export async function GET(request) {
  try {
    const adminPasscode = extractAdminPasscode(request);
    if (!verifyAnyAdminPasscode(adminPasscode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Admin authentication required to view bookings.",
        401
      );
    }

    const store = await getUnifiedStore({ forceRefresh: true });
    const detailed = buildDetailedAvailability(store.bookedRooms);

    let bookings = store.bookings || [];
    let pagination = null;

    if (request && typeof request.url === "string") {
      try {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const fromParam = searchParams.get("from");
        const toParam = searchParams.get("to");
        const limitParam = searchParams.get("limit");
        const pageParam = searchParams.get("page");

        if (statusParam && statusParam !== "all") {
          bookings = bookings.filter((b) => b.status === statusParam);
        }
        if (fromParam) {
          bookings = bookings.filter((b) => (b.stay?.checkOut || b.stay?.checkIn || "") >= fromParam);
        }
        if (toParam) {
          bookings = bookings.filter((b) => (b.stay?.checkIn || "") <= toParam);
        }
        if (limitParam) {
          const limit = Math.max(1, Math.min(200, Number(limitParam) || 50));
          const total = bookings.length;
          const totalPages = Math.max(1, Math.ceil(total / limit));
          const page = Math.max(1, Math.min(totalPages, Number(pageParam) || 1));
          const start = (page - 1) * limit;
          bookings = bookings.slice(start, start + limit);
          pagination = { page, limit, total, totalPages };
        }
      } catch {
        // Ignore malformed URL in unit tests
      }
    }

    const session = verifyAdminSessionToken(adminPasscode);
    const isVisitor = session?.role === "visitor";
    const safeBookings = isVisitor ? bookings.map(censorBookingForVisitor) : bookings;

    return NextResponse.json(
      {
        success: true,
        bookings: safeBookings,
        ...(pagination ? { pagination } : {}),
        bookedData: detailed.bookedData,
        blockedDates: detailed.blockedDates,
        dateAvailabilityByType: detailed.dateAvailabilityByType,
        adminBlocks: store.adminBlocks || {},
        confirmedNotifications: isVisitor ? [] : store.confirmedNotifications || [],
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err) {
    console.error("Bookings GET Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to load bookings.", 500);
  }
}

// POST /api/book - Create a new guest or manual admin reservation
export async function POST(request) {
  try {
    const clientIp =
      request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request?.headers?.get("x-real-ip") ||
      "unknown";
    const rl = checkRateLimit(`book_post:${clientIp}`, 30, 60_000);
    if (!rl.allowed) {
      return apiError(
        ErrorCodes.RATE_LIMITED,
        "Too many booking requests. Please wait a minute and try again.",
        429
      );
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      payload = null;
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json(
        { success: false, error: "Invalid or empty request payload" },
        { status: 400 }
      );
    }
    const {
      bookingId: rawBookingId,
      fullName,
      phone,
      email,
      nicOrPassport,
      checkIn,
      checkOut,
      totalNights: rawTotalNights,
      totalPax,
      roomCount,
      mealPlan,
      extraOption,
      specialRequests,
      totalPrice,
      roomsConfig,
      assignedRooms, // Optional explicit cabana IDs [1..6]
      additionalAdults, // Admin-only: extra adults charged meals-only (sharing existing beds)
      source, // "website" | "admin_manual" | "whatsapp"
      initialStatus, // Optional: "confirmed" when created by admin
    } = payload;

    const adminPasscode = extractAdminPasscode(request, payload);
    const isAuthorizedAdmin = verifyFullAdminPasscode(adminPasscode);
    const safeAdditionalAdults = isAuthorizedAdmin
      ? Math.min(30, Math.max(0, Math.floor(Number(additionalAdults) || 0)))
      : 0;

    if (source === "admin_manual" && !isAuthorizedAdmin) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Valid management passcode required for manual admin bookings.",
        401
      );
    }

    const bookingId =
      isAuthorizedAdmin && rawBookingId
        ? String(rawBookingId).trim()
        : `PRR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    if (!fullName || !String(fullName).trim() || !phone || !String(phone).trim()) {
      return apiError(
        ErrorCodes.MISSING_GUEST_INFO,
        "Guest full name and phone number are required.",
        400
      );
    }

    if (!checkIn || !checkOut) {
      return apiError(
        ErrorCodes.INVALID_DATES,
        "Check-in and check-out dates are required.",
        400
      );
    }

    const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
    if (!DATE_REGEX.test(checkIn) || !DATE_REGEX.test(checkOut)) {
      return apiError(
        ErrorCodes.INVALID_DATES,
        "Dates must be in valid ISO format (YYYY-MM-DD).",
        400
      );
    }

    const [y1, m1, d1] = checkIn.split("-").map(Number);
    const [y2, m2, d2] = checkOut.split("-").map(Number);
    const sDateObj = new Date(Date.UTC(y1, m1 - 1, d1));
    const eDateObj = new Date(Date.UTC(y2, m2 - 1, d2));

    if (
      sDateObj.getUTCFullYear() !== y1 ||
      sDateObj.getUTCMonth() !== m1 - 1 ||
      sDateObj.getUTCDate() !== d1 ||
      eDateObj.getUTCFullYear() !== y2 ||
      eDateObj.getUTCMonth() !== m2 - 1 ||
      eDateObj.getUTCDate() !== d2
    ) {
      return apiError(
        ErrorCodes.INVALID_DATES,
        "Invalid calendar date provided (calendar rollover detected).",
        400
      );
    }

    const sDate = sDateObj.getTime();
    const eDate = eDateObj.getTime();

    if (eDate <= sDate) {
      return apiError(
        ErrorCodes.INVALID_DATE_RANGE,
        "Check-out date must be after check-in date.",
        400
      );
    }

    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

    if (sDate < todayUtc && source !== "admin_manual") {
      return apiError(
        ErrorCodes.INVALID_DATES,
        "Check-in date cannot be in the past.",
        400
      );
    }

    const maxAdvanceUtc = Date.UTC(now.getUTCFullYear() + 1, now.getUTCMonth(), now.getUTCDate());
    if (sDate > maxAdvanceUtc && source !== "admin_manual") {
      return apiError(
        ErrorCodes.BOOKING_HORIZON_EXCEEDED,
        "Reservations can only be made up to 1 year in advance.",
        400
      );
    }

    const stayDates = getStayDates(checkIn, checkOut);
    const diffNights = stayDates.length;
    if (diffNights > 31 && source !== "admin_manual") {
      return apiError(
        ErrorCodes.MAX_STAY_EXCEEDED,
        `Stay period cannot exceed 1 month (31 nights). Requested: ${diffNights} nights.`,
        400
      );
    }

    // Guest headcount and room validation
    const effectiveRoomCount = roomCount || (Array.isArray(roomsConfig) ? roomsConfig.length : 1);
    if (effectiveRoomCount > 6 || (Array.isArray(roomsConfig) && roomsConfig.length > 6)) {
      return apiError(
        ErrorCodes.INVALID_OCCUPANCY,
        "The resort has a maximum of 6 cabanas.",
        400
      );
    }

    let calculatedTotalPax = 0;

    if (Array.isArray(roomsConfig)) {
      for (let idx = 0; idx < roomsConfig.length; idx++) {
        const rc = roomsConfig[idx];
        const adults = Number(rc.adults);
        const c6to11 = Number(rc.children6to11 || 0);
        const cUnder5 = Number(rc.childrenUnder5 || 0);
        const children = Number(rc.children || 0);

        if (rc.adults !== undefined && (isNaN(adults) || adults <= 0)) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            "Each room must have at least 1 adult guest.",
            400
          );
        }
        if (adults < 0 || c6to11 < 0 || cUnder5 < 0 || children < 0) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            "Guest headcount cannot be negative.",
            400
          );
        }

        const explicitRoomId = Array.isArray(assignedRooms) ? Number(assignedRooms[idx]) : NaN;
        const explicitMetaType = CABANA_METADATA[explicitRoomId]?.type;
        const roomType = (!isAuthorizedAdmin && explicitMetaType) ? explicitMetaType : (rc.type || explicitMetaType || "Triple");
        const totalChildren = c6to11 + cUnder5 + children;
        const roomOccupants = (adults || 0) + totalChildren;

        const baseCap = roomType === "Family" ? 6 : roomType === "Quadruple" ? 4 : 3;

        if (adults > baseCap) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            `${roomType} Cabana cannot accommodate more than ${baseCap} adults.`,
            400
          );
        }

        const stdSpots = Math.max(0, baseCap - adults);
        const totalExtras = Math.max(0, totalChildren - stdSpots);

        if (totalExtras > 1) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            `${roomType} Cabana allows at most 1 additional child beyond standard capacity (${baseCap} occupants).`,
            400
          );
        }

        calculatedTotalPax += roomOccupants;
      }
    }

    if (totalPax !== undefined) {
      const parsedPax = Number(totalPax);
      if (isNaN(parsedPax) || parsedPax <= 0) {
        return apiError(
          ErrorCodes.INVALID_OCCUPANCY,
          "Total guests must be greater than zero.",
          400
        );
      }
      if (parsedPax > 22 + safeAdditionalAdults) {
        return apiError(
          ErrorCodes.INVALID_OCCUPANCY,
          "Total resort occupancy cannot exceed 22 guests.",
          400
        );
      }
      if (!Array.isArray(roomsConfig) && Array.isArray(assignedRooms) && assignedRooms.length > 0) {
        const assignedMaxPax = assignedRooms.reduce(
          (sum, id) => sum + (CABANA_METADATA[Number(id)]?.maxPax || 3),
          0
        );
        if (parsedPax > assignedMaxPax + safeAdditionalAdults) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            `Selected cabana(s) can accommodate a maximum of ${assignedMaxPax} guests (requested ${parsedPax}).`,
            400
          );
        }
      }
    }

    if (calculatedTotalPax > 22) {
      return apiError(
        ErrorCodes.INVALID_OCCUPANCY,
        "Total resort occupancy cannot exceed 22 guests across all cabanas.",
        400
      );
    }

    const store = await getUnifiedStore({ forceRefresh: true });
    const currentBooked = store.bookedRooms || {};

    // Allocate specific Cabana IDs matching requested room types
    const allocation = allocateCabanasForStay(
      currentBooked,
      stayDates,
      roomsConfig,
      roomCount,
      assignedRooms
    );

    if (!allocation.success) {
      return apiError(
        ErrorCodes.ROOMS_UNAVAILABLE,
        allocation.error || "Selected cabanas are unavailable for these dates.",
        409,
        null,
        {
          conflicts: allocation.conflicts,
          failedType: allocation.failedType,
        }
      );
    }

    const allocatedCabanaIds = allocation.allocatedRooms;
    const allocatedRoomAssignments = allocation.roomAssignments || allocatedCabanaIds.map((id) => ({
      cabanaId: id,
      cabanaName: CABANA_METADATA[id]?.name || `Cabana ${id}`,
      type: CABANA_METADATA[id]?.type || "Triple",
      adults: 2,
      children6to11: 0,
      childrenUnder5: 0,
    }));

    // Server-side price verification and recalculation
    const storedSettings = await readStoredResortSettings().catch(() => null);
    const normalizedMealPlan = String(mealPlan || "BB").toUpperCase();
    if (!isAuthorizedAdmin && normalizedMealPlan === "RO") {
      return NextResponse.json(
        {
          success: false,
          error: "Room Only (RO) is not available for online bookings. Please select Bed & Breakfast (BB), Half Board (HB), or Full Board (FB).",
        },
        { status: 400 }
      );
    }
    const serverCalculatedPrice = calculateServerPrice({
      roomsConfig,
      roomCount: effectiveRoomCount,
      mealPlan: normalizedMealPlan,
      extraOption,
      diffNights,
      pricingSettings: storedSettings?.pricing || null,
      ignoreRoomMinimum: Boolean(isAuthorizedAdmin),
      additionalAdults: safeAdditionalAdults,
    });

    let finalPrice;
    if (source === "admin_manual" && isAuthorizedAdmin) {
      const customPrice = Number(totalPrice);
      finalPrice = !isNaN(customPrice) && customPrice >= 0 ? customPrice : serverCalculatedPrice.totalPrice;
    } else {
      finalPrice = serverCalculatedPrice.totalPrice;
    }

    const resolvedStatus =
      isAuthorizedAdmin && initialStatus
        ? initialStatus
        : source === "admin_manual"
        ? "confirmed"
        : "pending";

    // Lock the allocated cabanas across all stayDates unless created as cancelled
    const updatedBookedRooms = { ...currentBooked };
    if (resolvedStatus !== "cancelled") {
      for (const dateStr of stayDates) {
        const existingRooms = new Set(updatedBookedRooms[dateStr] || []);
        allocatedCabanaIds.forEach((id) => existingRooms.add(id));
        updatedBookedRooms[dateStr] = Array.from(existingRooms)
          .filter((r) => r >= 1 && r <= 6)
          .sort((a, b) => a - b);
      }
    }

    // Create structured booking record
    const newBookingRecord = {
      id: bookingId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: resolvedStatus,
      source: source || "website",
      ...(safeAdditionalAdults > 0 ? { additionalAdults: safeAdditionalAdults } : {}),
      guest: {
        fullName: String(fullName).trim(),
        phone: String(phone).trim(),
        email: email ? String(email).trim() : "",
        nicOrPassport: nicOrPassport ? String(nicOrPassport).trim() : "",
      },
      stay: {
        checkIn,
        checkOut,
        nights: diffNights,
        stayDates,
        totalPax:
          calculatedTotalPax > 0
            ? calculatedTotalPax + safeAdditionalAdults
            : Number(totalPax) ||
              allocatedRoomAssignments.reduce(
                (acc, r) => acc + (r.adults || 0) + (r.children6to11 || 0) + (r.childrenUnder5 || 0),
                0
              ) + safeAdditionalAdults,
      },
      allocatedRooms: allocatedCabanaIds,
      rooms: allocatedRoomAssignments,
      package: {
        mealPlan: normalizedMealPlan,
        extraOption: extraOption || "None",
        specialRequests: specialRequests || "",
      },
      pricing: {
        roomBaseTotal: serverCalculatedPrice.roomBaseTotal,
        mealPlanTotal: serverCalculatedPrice.mealPlanTotal,
        childSupplementsTotal: serverCalculatedPrice.childSupplementsTotal,
        ...(serverCalculatedPrice.bbqAddonTotal > 0 ? { bbqAddonTotal: serverCalculatedPrice.bbqAddonTotal } : {}),
        totalPrice: finalPrice,
        currency: "LKR",
      },
    };

    const updatedBookings = [
      newBookingRecord,
      ...(store.bookings || []).filter((b) => b.id !== bookingId),
    ];

    const targetEmail = process.env.NOTIFY_EMAIL || process.env.SMTP_USER || "admin@example.com";

    const roomSummaryLines = allocatedRoomAssignments.map((r, idx) => {
      const totalPeople =
        Number(r.adults || 0) + Number(r.children6to11 || 0) + Number(r.childrenUnder5 || 0);
      const occLabel =
        r.type === "Triple" || r.type === "Double" || !r.type
          ? totalPeople <= 2
            ? "Double"
            : "Triple"
          : r.type;
      const baseCap = r.type === "Family" ? 6 : r.type === "Quadruple" ? 4 : 3;
      const isBedSharing = totalPeople > baseCap;
      return `Cabana ${idx + 1} (${occLabel}): ${r.adults} Adults${
        r.children6to11 ? `, ${r.children6to11} Kids 6-11` : ""
      }${r.childrenUnder5 ? `, ${r.childrenUnder5} Kids 0-5` : ""}${
        isBedSharing ? " (Additional child shares bed with parents)" : ""
      }`;
    });
    const roomSummaryText = `Cabana(s): ${allocatedRoomAssignments.length}\n${roomSummaryLines.join("\n")}`;
    const roomSummaryHtml = `<strong>Cabana(s): ${allocatedRoomAssignments.length}</strong><br/>${roomSummaryLines.map(escapeHtml).join("<br/>")}`;

    const emailSubject = `🌿 New Reservation Alert [${bookingId}] - ${fullName} (Rs. ${finalPrice.toLocaleString()} LKR)`;

    const htmlEmail = `
      <div style="font-family: Arial, sans-serif; background-color: #0b1c14; color: #ffffff; padding: 24px; border-radius: 12px; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #e2b970; border-bottom: 2px solid #e2b970; padding-bottom: 8px;">🌿 Your Property - New Booking Alert</h2>
        <p style="font-size: 15px; line-height: 1.6;">A new reservation has been recorded (${source === "admin_manual" ? "Admin Manual Entry" : "Website Booking Engine"}).</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 16px; color: #ffffff; font-size: 14px;">
          <tr style="background: rgba(226, 185, 112, 0.15);">
            <td style="padding: 10px; font-weight: bold; width: 40%; border-bottom: 1px solid rgba(255,255,255,0.1);">Booking Reference ID</td>
            <td style="padding: 10px; color: #e2b970; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(bookingId)}</td>
          </tr>
          <tr>
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">Primary Guest</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(fullName)}</td>
          </tr>
          <tr style="background: rgba(255,255,255,0.03);">
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">WhatsApp / Phone</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);"><a href="tel:${escapeHtml(phone)}" style="color: #4ade80; text-decoration: none;">${escapeHtml(phone)}</a></td>
          </tr>
          <tr>
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">Guest Email</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(email || "Not specified")}</td>
          </tr>
          ${nicOrPassport ? `<tr style="background: rgba(255,255,255,0.03);">
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">NIC / Passport</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(nicOrPassport)}</td>
          </tr>` : ""}
          <tr style="background: rgba(255,255,255,0.03);">
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">Stay Dates</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(checkIn)} to ${escapeHtml(checkOut)} (${diffNights} Night${diffNights > 1 ? "s" : ""})</td>
          </tr>
          <tr>
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1); vertical-align: top;">Cabana(s)</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1); line-height: 1.6;">${roomSummaryHtml}</td>
          </tr>
          <tr style="background: rgba(255,255,255,0.03);">
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">Meal Plan</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(normalizedMealPlan)}</td>
          </tr>
          <tr>
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">Culinary Add-on</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${extraOption === "BBQ" ? "Riverside Charcoal BBQ Night" : "Standard Traditional"}</td>
          </tr>
          <tr style="background: rgba(255,255,255,0.03);">
            <td style="padding: 10px; font-weight: bold; border-bottom: 1px solid rgba(255,255,255,0.1);">Special Requests</td>
            <td style="padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);">${escapeHtml(specialRequests || "None")}</td>
          </tr>
          <tr style="background: rgba(226, 185, 112, 0.25);">
            <td style="padding: 12px; font-weight: bold; font-size: 16px;">Total Estimated Cost</td>
            <td style="padding: 12px; color: #e2b970; font-weight: bold; font-size: 16px;">Rs. ${finalPrice.toLocaleString()} LKR</td>
          </tr>
        </table>
      </div>
    `;

    let emailDispatched = false;

    // Execute cloud store persistence and external notifications in parallel for sub-300ms response time
    const storeSavePromise = saveUnifiedStore(
      {
        bookedRooms: updatedBookedRooms,
        bookings: updatedBookings,
      },
      store
    );

    const ntfyPromise = (async () => {
      try {
        const cleanPhone = (phone || "").replace(/\D/g, "");
        const alertTitle = formatBookingAlertTitle(fullName, finalPrice);
        const alertBody = formatBookingAlertBody({
          bookingId,
          guestName: fullName,
          phone,
          nicOrPassport,
          checkIn,
          checkOut,
          nights: diffNights,
          roomSummaryText,
          mealPlan: normalizedMealPlan,
          addonLabel: extraOption === "BBQ" ? "Riverside BBQ" : "Standard",
          totalPrice: finalPrice,
          notes: specialRequests,
        });

        // 1. Always store alert permanently in Neon Postgres
        try {
          const { getDb, isNeonConfigured, initNeonSchema } = await import("../lib/neonClient");
          if (isNeonConfigured()) {
            await initNeonSchema();
            const sql = getDb();
            if (sql) {
              const notifId = `notif_${bookingId}_${Date.now()}`;
              await sql`
                INSERT INTO prr_notifications (
                  id,
                  booking_id,
                  title,
                  message,
                  priority,
                  tags,
                  actions,
                  is_read,
                  is_confirmed,
                  is_dismissed,
                  raw_payload
                ) VALUES (
                  ${notifId},
                  ${bookingId},
                  ${alertTitle},
                  ${alertBody},
                  'urgent',
                  ${JSON.stringify(["bell", "hotel", "loudspeaker"])}::jsonb,
                  ${JSON.stringify([
                    { label: "WhatsApp Guest", url: `https://wa.me/${cleanPhone}` },
                    { label: "Open Admin", url: "https://example.com/admin" }
                  ])}::jsonb,
                  false,
                  ${newBookingRecord.status === "confirmed"},
                  false,
                  ${JSON.stringify(newBookingRecord)}::jsonb
                )
                ON CONFLICT (id) DO NOTHING;
              `;
            }
          }
        } catch (dbNotifErr) {
          console.warn("Neon alert persist warning:", dbNotifErr);
        }

        // 2. Dispatch real-time push alert to subscribed admin phones (Web Push PWA + ntfy)
        try {
          const { dispatchAdminPushAlert } = await import("../lib/pushService");
          await dispatchAdminPushAlert({
            title: alertTitle,
            message: alertBody,
            url: "/admin",
            tag: `booking_${bookingId}`,
            actions: [
              { label: "Open Admin", title: "Open Admin", url: "/admin", action: "open_admin" },
            ],
          });
        } catch (pushErr) {
          console.warn("Admin push dispatch warning:", pushErr?.message || pushErr);
        }
      } catch (alertErr) {
        console.warn("Notification Alert Warning:", alertErr?.message || alertErr);
      }
    })();

    const emailPromise = (async () => {
      if (source === "admin_manual") return;
      try {
        const emailResult = await sendResortEmail({
          to: targetEmail,
          replyTo: email || targetEmail,
          subject: emailSubject,
          html: htmlEmail,
          text: `Booking Reference: ${bookingId}\nGuest: ${fullName}\nPhone: ${phone}\n${roomSummaryText}\nTotal Estimated Cost: Rs. ${finalPrice}`,
          formSubmitPayload: {
            _template: "table",
            "Booking Reference ID": bookingId,
            "Guest Full Name": fullName,
            "Phone / WhatsApp": phone,
            "Guest Email": email || "Not specified",
            "NIC / Passport": nicOrPassport || "Not specified",
            "Check-In Date": checkIn,
            "Check-Out Date": checkOut,
            Duration: `${diffNights} Night(s)`,
            "Total Guests": `${newBookingRecord.stay.totalPax || 2} Guests`,
            "Allocated Cabanas": `Cabana(s) ${allocatedCabanaIds.join(", ")}`,
            "Cabana Details": roomSummaryText,
            "Meal Plan": mealPlan || "BB",
            "Culinary Add-on": extraOption === "BBQ" ? "Riverside Charcoal BBQ Night" : "Standard Traditional",
            "Special Requests": specialRequests || "None",
            "Total Estimated Cost": `Rs. ${finalPrice.toLocaleString()} LKR`,
          },
          timeoutMs: 7000,
        });
        if (emailResult.sent) {
          emailDispatched = true;
        }
      } catch (err) {
        console.warn("Reservation alert email error:", err?.message || err);
      }
    })();

    await Promise.allSettled([storeSavePromise, ntfyPromise, emailPromise]);

    const detailed = buildDetailedAvailability(updatedBookedRooms);

    return NextResponse.json({
      success: true,
      bookingId,
      booking: newBookingRecord,
      allocatedRooms: allocatedCabanaIds,
      emailSent: emailDispatched,
      recipient: targetEmail,
      bookedData: detailed.bookedData,
      blockedDates: detailed.blockedDates,
      dateAvailabilityByType: detailed.dateAvailabilityByType,
      message: `Reservation confirmed for Cabana(s) ${allocatedCabanaIds.join(", ")}`,
    });
  } catch (error) {
    console.error("Booking API Error:", error);
    return apiError(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      "Failed to process booking request.",
      500
    );
  }
}

// PATCH /api/book - Update booking status, rooms, or details from Admin portal (Single or Bulk)
export async function PATCH(request) {
  try {
    const body = await request.json();
    const {
      bookingId,
      bookingIds, // Optional array of booking IDs for bulk status update
      notifId,
      status, // "pending" | "confirmed" | "cancelled" | "completed"
      rooms, // Optional override rooms array [1..6]
      lockAllRooms, // If true, locks all 6 rooms on those dates
      checkIn,
      checkOut,
      guestName,
      phone,
      email,
      nic,
      totalPrice,
      discountAmount,
      totalPax,
      pax,
      mealPlan,
      extraOption,
      specialRequests,
      force,
    } = body;

    const adminPasscode = extractAdminPasscode(request, body);
    if (!verifyFullAdminPasscode(adminPasscode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Invalid management passcode or View-Only account cannot modify bookings.",
        401
      );
    }

    const VALID_STATUSES = ["pending", "confirmed", "completed", "cancelled"];
    if (status !== undefined && status !== null && !VALID_STATUSES.includes(status)) {
      return apiError(
        ErrorCodes.INVALID_PAYLOAD,
        `Invalid booking status "${status}". Must be one of: ${VALID_STATUSES.join(", ")}.`,
        400
      );
    }

    const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
    if ((checkIn && !DATE_REGEX.test(checkIn)) || (checkOut && !DATE_REGEX.test(checkOut))) {
      return apiError(ErrorCodes.INVALID_DATES, "Dates must be in valid ISO format (YYYY-MM-DD).", 400);
    }
    if (checkIn && checkOut && checkOut <= checkIn) {
      return apiError(ErrorCodes.INVALID_DATE_RANGE, "Check-out date must be after check-in date.", 400);
    }

    // Validate per-cabana occupancy if roomsConfig or totalPax is supplied
    if (Array.isArray(body.roomsConfig) && body.roomsConfig.length > 0) {
      if (body.roomsConfig.length > 6) {
        return apiError(ErrorCodes.INVALID_OCCUPANCY, "The resort has a maximum of 6 cabanas.", 400);
      }
      let patchTotalPax = 0;
      for (let idx = 0; idx < body.roomsConfig.length; idx++) {
        const rc = body.roomsConfig[idx];
        const adults = Number(rc?.adults);
        const c6to11 = Number(rc?.children6to11 || 0);
        const cUnder5 = Number(rc?.childrenUnder5 || 0);
        const children = Number(rc?.children || 0);

        if (isNaN(adults) || adults < 1) {
          return apiError(ErrorCodes.INVALID_OCCUPANCY, "Each room must have at least 1 adult guest.", 400);
        }
        if (c6to11 < 0 || cUnder5 < 0 || children < 0) {
          return apiError(ErrorCodes.INVALID_OCCUPANCY, "Guest headcount cannot be negative.", 400);
        }

        const explicitRoomId = Number(rc?.cabanaId ?? (Array.isArray(rooms) ? rooms[idx] : NaN));
        const roomType = CABANA_METADATA[explicitRoomId]?.type || rc?.type || "Triple";
        const baseCap = roomType === "Family" ? 6 : roomType === "Quadruple" ? 4 : 3;
        if (adults > baseCap) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            `${roomType} Cabana cannot accommodate more than ${baseCap} adults.`,
            400
          );
        }

        const totalChildren = c6to11 + cUnder5 + children;
        const stdSpots = Math.max(0, baseCap - adults);
        const totalExtras = Math.max(0, totalChildren - stdSpots);
        if (totalExtras > 1) {
          return apiError(
            ErrorCodes.INVALID_OCCUPANCY,
            `${roomType} Cabana allows at most 1 additional child beyond standard capacity (${baseCap} occupants).`,
            400
          );
        }
        patchTotalPax += adults + totalChildren;
      }
      if (patchTotalPax > 22) {
        return apiError(ErrorCodes.INVALID_OCCUPANCY, "Total resort occupancy cannot exceed 22 guests.", 400);
      }
    }

    const explicitPax = totalPax !== undefined ? totalPax : pax;
    if (explicitPax !== undefined && explicitPax !== null) {
      const parsedPax = Number(explicitPax);
      if (isNaN(parsedPax) || parsedPax <= 0 || parsedPax > 22) {
        return apiError(ErrorCodes.INVALID_OCCUPANCY, "Total guests must be between 1 and 22.", 400);
      }
    }

    const store = await getUnifiedStore({ forceRefresh: true });
    const updatedBookings = [...(store.bookings || [])];
    const updatedBookedRooms = { ...(store.bookedRooms || {}) };
    const confirmedSet = new Set(store.confirmedNotifications || []);

    const targetIds = Array.isArray(bookingIds) && bookingIds.length > 0
      ? bookingIds.filter(Boolean)
      : [bookingId].filter(Boolean);

    if (targetIds.length === 0 && !notifId && !(checkIn && checkOut)) {
      return apiError(ErrorCodes.MISSING_REQUIRED_FIELD, "No bookingId or bookingIds specified.", 400);
    }

    // Check for room/date conflicts when reassigning rooms or changing stay dates on active bookings
    if (!lockAllRooms && !force && status !== "cancelled") {
      for (const curId of targetIds) {
        const targetBooking = updatedBookings.find((b) => b.id === curId);
        if (!targetBooking || (status === undefined && targetBooking.status === "cancelled")) continue;

        const prevRooms = (targetBooking.allocatedRooms || [1]).map(Number);
        const nextRooms = Array.isArray(rooms) && rooms.length > 0
          ? rooms.map(Number).filter((r) => r >= 1 && r <= 6)
          : prevRooms;
        const roomsChanged = nextRooms.length !== prevRooms.length || nextRooms.some((r) => !prevRooms.includes(r));

        const nextCheckIn = checkIn || targetBooking.stay?.checkIn;
        const nextCheckOut = checkOut || targetBooking.stay?.checkOut;
        const datesChanged = Boolean(
          (checkIn && checkIn !== targetBooking.stay?.checkIn) ||
          (checkOut && checkOut !== targetBooking.stay?.checkOut)
        );

        if (roomsChanged || datesChanged) {
          const prevStayDates = targetBooking.stay?.stayDates || getStayDates(targetBooking.stay?.checkIn, targetBooking.stay?.checkOut);
          const nextStayDates = datesChanged ? getStayDates(nextCheckIn, nextCheckOut) : prevStayDates;

          const conflicts = [];
          for (const d of nextStayDates) {
            const occupiedByOther = new Set(store.adminBlocks?.[d]?.rooms || []);
            for (const other of updatedBookings) {
              if (other.id !== targetBooking.id && other.status !== "cancelled") {
                const otherDates = other.stay?.stayDates || getStayDates(other.stay?.checkIn, other.stay?.checkOut);
                if (otherDates.includes(d)) {
                  (other.allocatedRooms || []).forEach((r) => occupiedByOther.add(Number(r)));
                }
              }
            }
            const conflictingRooms = nextRooms.filter((r) => occupiedByOther.has(r));
            if (conflictingRooms.length > 0) {
              conflicts.push({ date: d, rooms: conflictingRooms });
            }
          }

          if (conflicts.length > 0) {
            return apiError(
              ErrorCodes.ROOMS_UNAVAILABLE,
              `Cannot update booking ${curId}: Cabana(s) already occupied on ${conflicts[0].date}.`,
              409,
              null,
              { conflicts }
            );
          }
        }
      }
    }

    const processedBookings = [];

    // Helper to apply status, rooms, and calendar lock to a booking
    const applyBookingUpdate = (targetBooking, opts = {}) => {
      const {
        overrideStatus = status,
        overrideRooms = rooms,
        overrideRoomsConfig = body.roomsConfig,
        overrideLockAll = lockAllRooms,
        overrideCheckIn = checkIn,
        overrideCheckOut = checkOut,
        overrideNotifId = notifId,
        overrideGuestName = guestName,
        overridePhone = phone,
        overrideTotalPrice = totalPrice,
        overrideTotalPax = totalPax !== undefined ? totalPax : pax,
      } = opts;

      const prevRooms = targetBooking.allocatedRooms || [1];
      const prevStayDates =
        targetBooking.stay?.stayDates ||
        getStayDates(targetBooking.stay?.checkIn, targetBooking.stay?.checkOut);

      const nextCheckIn = overrideCheckIn || targetBooking.stay?.checkIn;
      const nextCheckOut = overrideCheckOut || targetBooking.stay?.checkOut;
      const datesChanged = Boolean(
        (overrideCheckIn && overrideCheckIn !== targetBooking.stay?.checkIn) ||
        (overrideCheckOut && overrideCheckOut !== targetBooking.stay?.checkOut)
      );
      const nextStayDates = datesChanged ? getStayDates(nextCheckIn, nextCheckOut) : prevStayDates;

      const newRooms = overrideLockAll
        ? ALL_CABANA_IDS
        : Array.isArray(overrideRooms) && overrideRooms.length > 0
        ? overrideRooms.map(Number).filter((r) => r >= 1 && r <= 6)
        : prevRooms;

      // 1. Always release prevRooms from prevStayDates first (to accurately reallocate or cancel)
      for (const d of prevStayDates) {
        const existing = new Set(updatedBookedRooms[d] || []);
        prevRooms.forEach((r) => existing.delete(Number(r)));

        // Re-assert rooms held by any OTHER active (non-cancelled) booking on date d
        updatedBookings.forEach((other) => {
          if (other.id !== targetBooking.id && other.status !== "cancelled") {
            const otherDates =
              other.stay?.stayDates ||
              getStayDates(other.stay?.checkIn, other.stay?.checkOut);
            if (otherDates.includes(d)) {
              (other.allocatedRooms || []).forEach((r) => existing.add(Number(r)));
            }
          }
        });

        // Re-assert rooms explicitly blocked by admin on date d
        (store.adminBlocks?.[d]?.rooms || []).forEach((r) => existing.add(Number(r)));

        if (existing.size === 0) {
          delete updatedBookedRooms[d];
        } else {
          updatedBookedRooms[d] = Array.from(existing).sort((a, b) => a - b);
        }
      }

      // 2. If booking is still active (not cancelled, e.g. confirmed OR pending OR completed), re-lock newRooms across nextStayDates
      const effectiveStatus = overrideStatus || targetBooking.status;
      if (effectiveStatus !== "cancelled") {
        for (const d of nextStayDates) {
          const existing = new Set(updatedBookedRooms[d] || []);
          newRooms.forEach((r) => existing.add(Number(r)));
          updatedBookedRooms[d] = Array.from(existing).sort((a, b) => a - b);
        }
      }

      targetBooking.status = overrideStatus || targetBooking.status;
      targetBooking.allocatedRooms = newRooms;
      const existingRoomsArray = Array.isArray(targetBooking.rooms) ? targetBooking.rooms : [];
      const existingRoomsMap = new Map(
        existingRoomsArray.map((rm) => [Number(rm.cabanaId), rm])
      );
      const explicitConfigMap = new Map(
        Array.isArray(overrideRoomsConfig)
          ? overrideRoomsConfig
              .filter((rm) => rm && rm.cabanaId !== undefined)
              .map((rm) => [Number(rm.cabanaId), rm])
          : []
      );

      targetBooking.rooms = newRooms.map((id, idx) => {
        const numId = Number(id);
        const explicitById = explicitConfigMap.get(numId);
        const explicitByIdx =
          Array.isArray(overrideRoomsConfig) && overrideRoomsConfig.length === newRooms.length
            ? overrideRoomsConfig[idx]
            : null;
        const explicitRoom = explicitById || explicitByIdx;
        const byId = existingRoomsMap.get(numId);
        const byIndex = existingRoomsArray.length === newRooms.length ? existingRoomsArray[idx] : null;
        const baseRoom = explicitRoom || byId || byIndex;
        const targetType = CABANA_METADATA[numId]?.type || "Triple";
        const defaultAdults = targetType === "Family" ? 4 : targetType === "Quadruple" ? 3 : 2;
        return {
          ...(byId || byIndex || {}),
          ...(explicitRoom || {}),
          cabanaId: numId,
          cabanaName: CABANA_METADATA[numId]?.name || `Cabana ${numId}`,
          type: targetType,
          adults: Math.max(1, Number(baseRoom?.adults) || defaultAdults),
          children6to11: Math.max(0, Number(baseRoom?.children6to11) || 0),
          childrenUnder5: Math.max(0, Number(baseRoom?.childrenUnder5) || 0),
        };
      });

      if (overrideNotifId && !targetBooking.notifId) targetBooking.notifId = overrideNotifId;
      if (!targetBooking.guest) targetBooking.guest = {};
      if (overrideGuestName !== undefined && overrideGuestName !== null && String(overrideGuestName).trim()) {
        targetBooking.guest.fullName = String(overrideGuestName).trim();
      }
      if (overridePhone !== undefined && overridePhone !== null) {
        targetBooking.guest.phone = String(overridePhone).trim();
      }
      if (email !== undefined && email !== null) {
        targetBooking.guest.email = String(email).trim();
      }
      if (nic !== undefined && nic !== null) {
        targetBooking.guest.nic = String(nic).trim();
      }
      if (overrideTotalPrice !== undefined && overrideTotalPrice !== null) {
        if (!targetBooking.pricing) targetBooking.pricing = { currency: "LKR" };
        targetBooking.pricing.totalPrice = Math.max(0, Number(overrideTotalPrice) || 0);
      }
      if (discountAmount !== undefined && discountAmount !== null) {
        if (!targetBooking.pricing) targetBooking.pricing = { currency: "LKR" };
        targetBooking.pricing.discountAmount = Math.max(0, Number(discountAmount) || 0);
      }
      if (mealPlan && ["RO", "BB", "HB", "FB"].includes(String(mealPlan).toUpperCase())) {
        if (!targetBooking.package) targetBooking.package = { mealPlan: "BB", extraOption: "None", specialRequests: "" };
        targetBooking.package.mealPlan = String(mealPlan).toUpperCase();
      }
      if (extraOption !== undefined && extraOption !== null) {
        if (!targetBooking.package) targetBooking.package = { mealPlan: "BB", extraOption: "None", specialRequests: "" };
        targetBooking.package.extraOption = String(extraOption).trim() || "None";
      }
      if (specialRequests !== undefined && specialRequests !== null) {
        if (!targetBooking.package) targetBooking.package = { mealPlan: "BB", extraOption: "None", specialRequests: "" };
        targetBooking.package.specialRequests = String(specialRequests);
      }
      if (!targetBooking.stay) targetBooking.stay = {};
      if (datesChanged) {
        targetBooking.stay.checkIn = nextCheckIn;
        targetBooking.stay.checkOut = nextCheckOut;
        targetBooking.stay.nights = nextStayDates.length;
        targetBooking.stay.stayDates = nextStayDates;
      }

      if (Array.isArray(overrideRoomsConfig) && overrideRoomsConfig.length > 0) {
        const computedPax = targetBooking.rooms.reduce(
          (sum, rm) =>
            sum +
            (Number(rm.adults) || 0) +
            (Number(rm.children6to11) || 0) +
            (Number(rm.childrenUnder5) || 0),
          0
        );
        targetBooking.stay.totalPax = Math.max(1, computedPax);
      } else if (overrideTotalPax !== undefined && overrideTotalPax !== null) {
        const parsedPax = Math.min(22, Math.max(1, Number(overrideTotalPax) || 0));
        if (parsedPax > 0) {
          targetBooking.stay.totalPax = parsedPax;
          if (Array.isArray(targetBooking.rooms) && targetBooking.rooms.length > 0) {
            let remaining = parsedPax;
            const rCount = targetBooking.rooms.length;
            targetBooking.rooms.forEach((rm, i) => {
              const rLeft = rCount - i;
              const avg = Math.ceil(remaining / rLeft);
              const maxC = rm.type === "Family" ? 6 : rm.type === "Quadruple" ? 4 : 3;
              const assigned = Math.min(maxC, Math.max(1, avg));
              rm.adults = assigned;
              rm.children6to11 = 0;
              rm.childrenUnder5 = 0;
              remaining = Math.max(0, remaining - assigned);
            });
          }
        }
      }
      targetBooking.updatedAt = new Date().toISOString();

      // Track confirmed vs pending vs cancelled in confirmedSet
      const idsForThis = [targetBooking.id, targetBooking.notifId, overrideNotifId].filter(Boolean);
      if (overrideStatus === "confirmed" || overrideStatus === "completed") {
        idsForThis.forEach((id) => confirmedSet.add(id));
      } else if (overrideStatus === "pending" || overrideStatus === "cancelled") {
        idsForThis.forEach((id) => confirmedSet.delete(id));
      }

      processedBookings.push(targetBooking);
    };

    // Process each target ID
    for (const curId of targetIds) {
      let bRecord = updatedBookings.find((b) => b.id === curId);
      if (bRecord) {
        applyBookingUpdate(bRecord);
      }
    }

    // If single target wasn't found in `bookings` yet (e.g. confirming from older notification), synthesize record
    if (processedBookings.length === 0 && (bookingId || notifId) && checkIn && checkOut) {
      const stayDates = getStayDates(checkIn, checkOut);
      const targetRooms = lockAllRooms
        ? ALL_CABANA_IDS
        : Array.isArray(rooms) && rooms.length > 0
        ? rooms.map(Number).filter((r) => r >= 1 && r <= 6)
        : ALL_CABANA_IDS;

      const newBooking = {
        id: bookingId || `PRR-SYNC-${Date.now().toString().slice(-4)}`,
        notifId: notifId || undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: status || "confirmed",
        source: "notification_sync",
        guest: {
          fullName: guestName || "Resort Guest",
          phone: phone || "",
          email: "",
          nicOrPassport: "",
        },
        stay: {
          checkIn,
          checkOut,
          nights: stayDates.length,
          stayDates,
          totalPax: Number(totalPax || pax) || targetRooms.length * 2,
        },
        allocatedRooms: targetRooms,
        rooms: targetRooms.map((id) => ({
          cabanaId: id,
          cabanaName: CABANA_METADATA[id]?.name || `Cabana ${id}`,
          type: CABANA_METADATA[id]?.type || "Triple",
          adults: 2,
        })),
        package: { mealPlan: "BB", extraOption: "None", specialRequests: "" },
        pricing: { totalPrice: Number(totalPrice) || 0, currency: "LKR" },
      };
      updatedBookings.unshift(newBooking);
      applyBookingUpdate(newBooking);
    } else if (processedBookings.length === 0 && notifId) {
      // Notification-only tracking update if no bookings matched
      if (status === "confirmed" || status === "completed") {
        confirmedSet.add(notifId);
      } else if (status === "pending" || status === "cancelled") {
        confirmedSet.delete(notifId);
      }
    }

    const saved = await saveUnifiedStore(
      {
        bookings: updatedBookings,
        bookedRooms: updatedBookedRooms,
        confirmedNotifications: Array.from(confirmedSet),
      },
      store
    );

    // Sync notification confirmation status, title, and message in Neon prr_notifications so Live Alerts & Bookings stay 100% identical
    try {
      const { getDb, isNeonConfigured } = await import("../lib/neonClient");
      if (isNeonConfigured()) {
        const sql = getDb();
        if (sql) {
          for (const b of processedBookings) {
            const isConf = b.status === "confirmed" || b.status === "completed";
            const bFullName = String(b.guest?.fullName || "Guest");
            const bPhone = String(b.guest?.phone || "");
            const bNic = b.guest?.nicOrPassport ? String(b.guest.nicOrPassport) : "";
            const bCheckIn = b.stay?.checkIn || "";
            const bCheckOut = b.stay?.checkOut || "";
            const bNights = Number(b.stay?.nights) || 1;
            const bPlan = String(b.package?.mealPlan || "BB").toUpperCase();
            const bExtra = b.package?.extraOption === "BBQ" ? "Riverside BBQ" : "Standard";
            const bPrice = Math.max(0, Number(b.pricing?.totalPrice ?? 0));
            const bNotes = b.package?.specialRequests ? String(b.package.specialRequests) : "";
            const rawRooms = Array.isArray(b.rooms) && b.rooms.length > 0 ? b.rooms : [];
            const roomLines = rawRooms.map((r, idx) => {
              const totalPeople =
                Number(r.adults || 0) + Number(r.children6to11 || 0) + Number(r.childrenUnder5 || 0);
              const occLabel =
                r.type === "Triple" || r.type === "Double" || !r.type
                  ? totalPeople <= 2
                    ? "Double"
                    : "Triple"
                  : r.type;
              const baseCap = r.type === "Family" ? 6 : r.type === "Quadruple" ? 4 : 3;
              const isBedSharing = totalPeople > baseCap;
              return `Cabana ${idx + 1} (${occLabel}): ${r.adults} Adults${
                r.children6to11 ? `, ${r.children6to11} Kids 6-11` : ""
              }${r.childrenUnder5 ? `, ${r.childrenUnder5} Kids 0-5` : ""}${
                isBedSharing ? " (Additional child shares bed with parents)" : ""
              }`;
            });
            const roomBlock = `Cabana(s): ${roomLines.length || (b.allocatedRooms || [1]).length}\n${roomLines.join("\n")}`;
            const syncedTitle = formatBookingAlertTitle(bFullName, bPrice);
            const syncedBody = formatBookingAlertBody({
              bookingId: b.id,
              guestName: bFullName,
              phone: bPhone,
              nicOrPassport: bNic,
              checkIn: bCheckIn,
              checkOut: bCheckOut,
              nights: bNights,
              roomSummaryText: roomBlock,
              mealPlan: bPlan,
              addonLabel: bExtra,
              totalPrice: bPrice,
              notes: bNotes,
            });

            if (b.id) {
              await sql`
                UPDATE prr_notifications
                SET
                  is_confirmed = ${isConf},
                  is_read = true,
                  title = ${syncedTitle},
                  message = ${syncedBody},
                  raw_payload = ${JSON.stringify(b)}::jsonb
                WHERE booking_id = ${b.id} OR id = ${b.id};
              `;
            }
            if (b.notifId) {
              await sql`
                UPDATE prr_notifications
                SET
                  is_confirmed = ${isConf},
                  is_read = true,
                  title = ${syncedTitle},
                  message = ${syncedBody},
                  raw_payload = ${JSON.stringify(b)}::jsonb
                WHERE id = ${b.notifId};
              `;
            }
          }
          if (notifId && processedBookings.length === 0) {
            const isConf = status === "confirmed" || status === "completed";
            const nextNotifStatus = status ? String(status) : isConf ? "confirmed" : "pending";
            await sql`
              UPDATE prr_notifications
              SET
                is_confirmed = ${isConf},
                is_read = true,
                raw_payload = jsonb_set(COALESCE(raw_payload, '{}'::jsonb), '{status}', to_jsonb(${nextNotifStatus}::text), true)
              WHERE id = ${notifId} OR booking_id = ${bookingId || notifId};
            `;
          }
        }
      }
    } catch (notifSyncErr) {
      console.warn("Neon notification PATCH sync warning:", notifSyncErr);
    }

    const detailed = buildDetailedAvailability(saved.bookedRooms);

    return NextResponse.json({
      success: true,
      booking: processedBookings[0] || null,
      updatedCount: processedBookings.length,
      bookings: saved.bookings,
      bookedData: detailed.bookedData,
      blockedDates: detailed.blockedDates,
      dateAvailabilityByType: detailed.dateAvailabilityByType,
      confirmedNotifications: saved.confirmedNotifications,
    });
  } catch (err) {
    console.error("Booking PATCH Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to update booking.", 500);
  }
}

// DELETE /api/book - Delete a booking record (and optionally release its dates)
export async function DELETE(request) {
  try {
    const body = await request.json();
    const { bookingId, releaseDates = true, passcode } = body;

    const adminPasscode = extractAdminPasscode(request, body);
    if (!verifyFullAdminPasscode(adminPasscode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Invalid management passcode or View-Only account cannot delete bookings.",
        401
      );
    }

    const store = await getUnifiedStore({ forceRefresh: true });
    const targetBooking = (store.bookings || []).find((b) => b.id === bookingId);
    const remainingBookings = (store.bookings || []).filter((b) => b.id !== bookingId);
    const updatedBookedRooms = { ...(store.bookedRooms || {}) };
    const remainingConfirmed = (store.confirmedNotifications || []).filter(
      (id) => id !== bookingId && (!targetBooking || id !== targetBooking.notifId)
    );
    const dismissedSet = new Set(store.dismissedNotifications || []);
    if (bookingId) {
      dismissedSet.add(bookingId);
      dismissedSet.add(`notif_${bookingId}`);
      dismissedSet.add(`book_notif_${bookingId}`);
    }
    if (targetBooking?.notifId) {
      dismissedSet.add(targetBooking.notifId);
    }

    if (targetBooking && releaseDates) {
      const stayDates =
        targetBooking.stay?.stayDates ||
        getStayDates(targetBooking.stay?.checkIn, targetBooking.stay?.checkOut);
      const heldRooms = targetBooking.allocatedRooms || [];

      for (const d of stayDates) {
        const existing = new Set(updatedBookedRooms[d] || []);
        heldRooms.forEach((r) => existing.delete(Number(r)));

        // Re-assert rooms held by any remaining non-cancelled bookings on that date
        remainingBookings.forEach((other) => {
          if (other.status !== "cancelled") {
            const otherDates =
              other.stay?.stayDates ||
              getStayDates(other.stay?.checkIn, other.stay?.checkOut);
            if (otherDates.includes(d)) {
              (other.allocatedRooms || []).forEach((r) => existing.add(Number(r)));
            }
          }
        });

        // Re-assert rooms explicitly blocked by admin on date d
        (store.adminBlocks?.[d]?.rooms || []).forEach((r) => existing.add(Number(r)));

        if (existing.size === 0) {
          delete updatedBookedRooms[d];
        } else {
          updatedBookedRooms[d] = Array.from(existing).sort((a, b) => a - b);
        }
      }
    }

    const saved = await saveUnifiedStore(
      {
        bookings: remainingBookings,
        bookedRooms: updatedBookedRooms,
        confirmedNotifications: remainingConfirmed,
        dismissedNotifications: Array.from(dismissedSet),
        deletedBookingId: bookingId,
        releaseDates,
      },
      store
    );

    const detailed = buildDetailedAvailability(saved.bookedRooms);

    return NextResponse.json(
      {
        success: true,
        bookings: saved.bookings,
        bookedData: detailed.bookedData,
        blockedDates: detailed.blockedDates,
        dateAvailabilityByType: detailed.dateAvailabilityByType,
        confirmedNotifications: saved.confirmedNotifications,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err) {
    console.error("Booking DELETE Error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to delete booking.", 500);
  }
}
