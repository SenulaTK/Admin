import { NextResponse } from "next/server";
import {
  getUnifiedStore,
  saveUnifiedStore,
  getStayDates,
  allocateCabanasForStay,
  CABANA_METADATA,
} from "../../lib/bookingStore";
import {
  verifyFullAdminPasscode,
  verifyAnyAdminPasscode,
  verifyAdminSessionToken,
  extractAdminCredential,
} from "../../lib/adminAuth";
import { readStoredResortSettings } from "../../settings/route";
import { calculateRoomNightlyPrice, MEAL_PLANS } from "../../../utils/pricing";
import { sendResortEmail } from "../../lib/emailService";
import {
  verifyVerificationToken,
  maskBookingForLLM,
  saveAiChangeRequest,
  listAiChangeRequests,
  getAiChangeRequestById,
  updateAiChangeRequestStatus,
} from "../../lib/assistantSecurity";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function getIpHint(request) {
  const raw =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  return raw.slice(0, 64);
}

/**
 * Computes a bookedRooms map excluding a specific booking's own room locks
 * so date-extension or meal-plan edits don't falsely conflict with themselves.
 */
function buildBookedMapExcludingBooking(bookedRooms = {}, booking) {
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
 * Computes server-side public pricing for a proposed booking modification.
 */
function computeProposedModifyQuote({ booking, changes, bookedRooms, pricingSettings }) {
  const checkIn = changes.checkIn || booking.stay?.checkIn;
  const checkOut = changes.checkOut || booking.stay?.checkOut;
  if (!DATE_RE.test(String(checkIn || "")) || !DATE_RE.test(String(checkOut || ""))) {
    return { valid: false, error: "Invalid dates. Please use YYYY-MM-DD format." };
  }
  const stayDates = getStayDates(checkIn, checkOut);
  if (stayDates.length <= 0) {
    return { valid: false, error: "Check-out date must be after check-in date." };
  }
  if (stayDates.length > 31) {
    return { valid: false, error: "Public stays cannot exceed 31 nights." };
  }

  const mealPlan = MEAL_PLANS.includes(String(changes.mealPlan || booking.package?.mealPlan || "BB").toUpperCase())
    ? String(changes.mealPlan || booking.package?.mealPlan || "BB").toUpperCase()
    : "BB";
  const extraOption =
    changes.extraOption !== undefined
      ? String(changes.extraOption).toUpperCase() === "BBQ"
        ? "BBQ"
        : "None"
      : booking.package?.extraOption || "None";

  const roomsConfig =
    Array.isArray(changes.roomsConfig) && changes.roomsConfig.length > 0
      ? changes.roomsConfig.slice(0, 6).map((r) => ({
          type: ["Triple", "Quadruple", "Family"].includes(r.type) ? r.type : "Triple",
          adults: Math.max(1, Number(r.adults) || 2),
          children6to11: Math.max(0, Number(r.children6to11) || 0),
          childrenUnder5: Math.max(0, Number(r.childrenUnder5) || 0),
        }))
      : Array.isArray(booking.rooms) && booking.rooms.length > 0
      ? booking.rooms.map((r) => ({
          type: ["Triple", "Quadruple", "Family"].includes(r.type) ? r.type : "Triple",
          adults: Math.max(1, Number(r.adults) || 2),
          children6to11: Math.max(0, Number(r.children6to11) || 0),
          childrenUnder5: Math.max(0, Number(r.childrenUnder5) || 0),
        }))
      : [{ type: "Triple", adults: 2, children6to11: 0, childrenUnder5: 0 }];

  const mapWithoutSelf = buildBookedMapExcludingBooking(bookedRooms, booking);
  const allocation = allocateCabanasForStay(mapWithoutSelf, stayDates, roomsConfig, roomsConfig.length);
  const allocatedIds = allocation?.success && Array.isArray(allocation.allocatedRooms)
    ? allocation.allocatedRooms
    : [];
  if (!allocation?.success || allocatedIds.length < roomsConfig.length) {
    return {
      valid: false,
      error: allocation?.error || "The requested cabanas are not available for those new dates.",
    };
  }

  let roomBaseTotal = 0;
  let mealPlanTotal = 0;
  let childSupplementsTotal = 0;
  let bbqAddonTotal = 0;
  let perNightTotal = 0;

  const normalizedRooms = roomsConfig.map((room, idx) => {
    const cabanaId = allocatedIds[idx];
    const resolvedType = CABANA_METADATA[cabanaId]?.type || room.type;
    const calc = calculateRoomNightlyPrice({
      roomType: resolvedType,
      adults: room.adults,
      kids611: room.children6to11,
      mealPlan,
      extraOption,
      pricingSettings,
      ignoreRoomMinimum: false,
    });
    roomBaseTotal += calc.roomBase;
    mealPlanTotal += calc.adultMealAddon;
    childSupplementsTotal += calc.childSupplement;
    bbqAddonTotal += calc.bbqPerNight;
    perNightTotal += calc.roomTotal;
    return {
      cabanaId,
      type: resolvedType,
      adults: room.adults,
      children6to11: room.children6to11,
      childrenUnder5: room.childrenUnder5,
    };
  });

  const nights = stayDates.length;
  const totalPrice = perNightTotal * nights;
  const totalPax = normalizedRooms.reduce(
    (s, r) => s + r.adults + r.children6to11 + r.childrenUnder5,
    0
  );

  return {
    valid: true,
    checkIn,
    checkOut,
    nights,
    stayDates,
    mealPlan,
    extraOption,
    totalPax,
    allocatedRooms: allocatedIds,
    rooms: normalizedRooms,
    pricing: {
      roomBaseTotal: roomBaseTotal * nights,
      mealPlanTotal: mealPlanTotal * nights,
      childSupplementsTotal: childSupplementsTotal * nights,
      ...(bbqAddonTotal > 0 ? { bbqAddonTotal: bbqAddonTotal * nights } : {}),
      totalPrice,
      currency: "LKR",
    },
    specialRequests:
      changes.specialRequests !== undefined
        ? String(changes.specialRequests).slice(0, 500)
        : booking.package?.specialRequests || "",
  };
}

/**
 * POST /api/assistant/change-request
 * Submits a guest's verified change or cancellation request into the pending admin review queue.
 * NEVER mutates prr_bookings or prr_booked_dates directly.
 */
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const {
      verificationToken,
      requestType = "modify",
      requestedChanges = {},
      guestReason = "",
    } = body;

    if (!["modify", "cancel", "uncancel"].includes(requestType)) {
      return NextResponse.json(
        { success: false, error: "Invalid request type. Must be 'modify', 'cancel', or 'uncancel'." },
        { status: 400 }
      );
    }

    const tokenCheck = verifyVerificationToken(verificationToken);
    if (!tokenCheck.valid) {
      return NextResponse.json(
        { success: false, error: tokenCheck.error || "Verification required." },
        { status: 401 }
      );
    }

    const store = await getUnifiedStore({ forceRefresh: true });
    const booking = (store.bookings || []).find(
      (b) => String(b?.id || "").trim().toUpperCase() === tokenCheck.bookingId
    );
    if (!booking) {
      return NextResponse.json(
        { success: false, error: "Booking not found." },
        { status: 404 }
      );
    }

    const statusLower = String(booking.status || "").toLowerCase();
    if (requestType !== "uncancel" && statusLower === "cancelled") {
      return NextResponse.json(
        { success: false, error: "This booking is already cancelled." },
        { status: 409 }
      );
    }
    if (requestType === "uncancel" && statusLower !== "cancelled") {
      return NextResponse.json(
        { success: false, error: "This booking is already active and not cancelled." },
        { status: 409 }
      );
    }

    const currentSnapshot = maskBookingForLLM(booking);
    let storedRequestedChanges = {};
    let priceDelta = 0;

    if (requestType === "modify") {
      const storedSettings = await readStoredResortSettings().catch(() => null);
      const quote = computeProposedModifyQuote({
        booking,
        changes: requestedChanges,
        bookedRooms: store.bookedRooms || {},
        pricingSettings: storedSettings?.pricing || null,
      });
      if (!quote.valid) {
        return NextResponse.json(
          { success: false, error: quote.error },
          { status: 409 }
        );
      }
      storedRequestedChanges = {
        checkIn: quote.checkIn,
        checkOut: quote.checkOut,
        nights: quote.nights,
        mealPlan: quote.mealPlan,
        extraOption: quote.extraOption,
        totalPax: quote.totalPax,
        allocatedRooms: quote.allocatedRooms,
        rooms: quote.rooms,
        totalPrice: quote.pricing.totalPrice,
        specialRequests: quote.specialRequests,
      };
      priceDelta = quote.pricing.totalPrice - Number(booking.pricing?.totalPrice || 0);
    } else if (requestType === "uncancel") {
      const checkIn = booking.stay?.checkIn;
      const checkOut = booking.stay?.checkOut;
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Colombo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      if (checkIn && checkIn < today) {
        return NextResponse.json(
          { success: false, error: `Cannot restore a stay with a past check-in date (${checkIn}). Please make a new reservation request instead.` },
          { status: 409 }
        );
      }
      const stayDates = getStayDates(checkIn, checkOut);
      if (stayDates.length <= 0) {
        return NextResponse.json(
          { success: false, error: "Original booking dates are invalid." },
          { status: 409 }
        );
      }
      const roomsConfig =
        Array.isArray(booking.rooms) && booking.rooms.length > 0
          ? booking.rooms.map((r) => ({
              type: ["Triple", "Quadruple", "Family"].includes(r.type) ? r.type : "Triple",
              adults: Math.max(1, Number(r.adults) || 2),
              children6to11: Math.max(0, Number(r.children6to11) || 0),
              childrenUnder5: Math.max(0, Number(r.childrenUnder5) || 0),
            }))
          : [{ type: "Triple", adults: 2, children6to11: 0, childrenUnder5: 0 }];
      const mapWithoutSelf = buildBookedMapExcludingBooking(store.bookedRooms || {}, booking);
      const allocation = allocateCabanasForStay(mapWithoutSelf, stayDates, roomsConfig, roomsConfig.length);
      const allocatedIds = allocation?.success && Array.isArray(allocation.allocatedRooms)
        ? allocation.allocatedRooms
        : [];
      if (!allocation?.success || allocatedIds.length < roomsConfig.length) {
        return NextResponse.json(
          { success: false, error: allocation?.error || "Sorry, cabanas are no longer available for your original dates. Please contact us on WhatsApp or request new dates." },
          { status: 409 }
        );
      }
      storedRequestedChanges = {
        action: "uncancel",
        targetStatus: "pending",
        checkIn,
        checkOut,
        nights: stayDates.length,
        allocatedRooms: allocatedIds,
        totalPrice: Number(booking.pricing?.totalPrice || 0),
      };
      priceDelta = 0;
    } else {
      storedRequestedChanges = { action: "cancel", targetStatus: "cancelled" };
      priceDelta = 0;
    }

    const reqId = `REQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const record = {
      id: reqId,
      bookingId: booking.id,
      requestType,
      status: "pending_review",
      currentSnapshot,
      requestedChanges: storedRequestedChanges,
      priceDelta,
      guestReason: String(guestReason || "").slice(0, 500),
      verificationMethod: tokenCheck.method || "id_name_phone4",
      requesterIpHint: getIpHint(request),
      createdAt: new Date().toISOString(),
    };

    await saveAiChangeRequest(record);

    // Queue an admin alert notification without altering prr_bookings
    const alertTitle =
      requestType === "cancel"
        ? `🚨 Cancellation Request [${booking.id}] (${reqId})`
        : requestType === "uncancel"
        ? `♻️ Restore (Un-cancel) Request [${booking.id}] (${reqId})`
        : `✏️ Booking Change Request [${booking.id}] (${reqId})`;
    const alertMessage =
      requestType === "cancel"
        ? `Guest ${currentSnapshot.firstName} requested to CANCEL booking ${booking.id} (${currentSnapshot.checkIn} → ${currentSnapshot.checkOut}). Reason: ${record.guestReason || "Not specified"}. Awaiting admin_prr approval.`
        : requestType === "uncancel"
        ? `Guest ${currentSnapshot.firstName} requested to RESTORE (un-cancel) booking ${booking.id} (${currentSnapshot.checkIn} → ${currentSnapshot.checkOut}) as Pending. Reason: ${record.guestReason || "Not specified"}. Awaiting admin_prr approval.`
        : `Guest ${currentSnapshot.firstName} requested changes to ${booking.id}: ${storedRequestedChanges.checkIn} → ${storedRequestedChanges.checkOut} (${storedRequestedChanges.mealPlan}, Rs. ${storedRequestedChanges.totalPrice.toLocaleString()}). Price delta: ${priceDelta >= 0 ? "+" : ""}Rs. ${priceDelta.toLocaleString()}. Awaiting admin_prr approval.`;

    try {
      const notifId = `notif_ai_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const nextNotifications = [
        {
          id: notifId,
          title: alertTitle,
          message: alertMessage,
          priority: "urgent",
          tags: ["ai-request", requestType, booking.id],
          createdAt: new Date().toISOString(),
          isRead: false,
          isConfirmed: false,
          isDismissed: false,
          bookingId: booking.id,
        },
        ...(store.notifications || []),
      ];
      await saveUnifiedStore({
        ...store,
        notifications: nextNotifications,
      });
    } catch (notifErr) {
      console.warn("[AI ChangeRequest] Notification warning:", notifErr?.message || notifErr);
    }

    // Best-effort email alert to resort management
    const notifyEmail = process.env.NOTIFY_EMAIL || process.env.SMTP_USER || "admin@example.com";
    sendResortEmail({
      to: notifyEmail,
      subject: alertTitle,
      text: alertMessage,
      html: `<div style="font-family:sans-serif;padding:20px;background:#0b1c14;color:#fff;border-radius:12px;">
        <h2 style="color:#e2b970;margin-top:0;">${alertTitle}</h2>
        <p>${alertMessage}</p>
        <p style="color:#9ca3af;font-size:12px;">Review and approve/reject this request in your Admin Portal → Alerts tab.</p>
      </div>`,
      timeoutMs: 5000,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      requestId: reqId,
      bookingId: booking.id,
      requestType,
      status: "pending_review",
      message:
        requestType === "cancel"
          ? "Your cancellation request has been sent to our team for review. Your booking remains unchanged until our team confirms."
          : requestType === "uncancel"
          ? "Your restore (un-cancel) request has been sent to our team for review. Once approved, your booking will reopen as Pending."
          : "Your change request has been sent to our team for review. Your booking remains unchanged until our team approves the update.",
    });
  } catch (err) {
    console.error("[AI ChangeRequest] POST error:", err?.message || err);
    return NextResponse.json(
      { success: false, error: "Could not submit your request. Please try again or contact us on WhatsApp." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/assistant/change-request
 * Authenticated admin_prr or viewer_prr only (visitors denied).
 */
export async function GET(request) {
  const credential = extractAdminCredential(request);
  const session = verifyAdminSessionToken(credential);
  if (!verifyAnyAdminPasscode(credential) || session?.role === "visitor") {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      { status: 401 }
    );
  }
  const requests = await listAiChangeRequests();
  return NextResponse.json({ success: true, requests });
}

/**
 * PATCH /api/assistant/change-request
 * Authenticated admin_prr (full admin) ONLY.
 * Approves (atomically updating prr_bookings & prr_booked_dates) or rejects a guest request.
 */
export async function PATCH(request) {
  const body = (await request.json().catch(() => null)) || {};
  const credential = extractAdminCredential(request, body);
  if (!verifyFullAdminPasscode(credential)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Full admin (admin_prr) privileges required." },
      { status: 401 }
    );
  }

  const session = verifyAdminSessionToken(credential);
  const reviewer = session?.username || "admin_prr";
  const { requestId, action, adminNote = "" } = body;

  if (!requestId || !["approve", "reject"].includes(action)) {
    return NextResponse.json(
      { success: false, error: "requestId and action ('approve' | 'reject') are required." },
      { status: 400 }
    );
  }

  const reqRecord = await getAiChangeRequestById(requestId);
  if (!reqRecord) {
    return NextResponse.json(
      { success: false, error: "Change request not found." },
      { status: 404 }
    );
  }
  if (reqRecord.status !== "pending_review") {
    return NextResponse.json(
      { success: false, error: `Request is already ${reqRecord.status}.` },
      { status: 409 }
    );
  }

  if (action === "reject") {
    const updated = await updateAiChangeRequestStatus(requestId, {
      status: "rejected",
      reviewedBy: reviewer,
      adminNote: String(adminNote || "").slice(0, 500),
    });
    return NextResponse.json({
      success: true,
      request: updated,
      message: "Request rejected. Booking was not changed.",
    });
  }

  // action === "approve": atomically re-validate and apply to store
  const store = await getUnifiedStore({ forceRefresh: true });
  const bookings = Array.isArray(store.bookings) ? [...store.bookings] : [];
  const idx = bookings.findIndex((b) => b.id === reqRecord.bookingId);
  if (idx === -1) {
    return NextResponse.json(
      { success: false, error: "Associated booking no longer exists." },
      { status: 404 }
    );
  }

  const booking = bookings[idx];
  const bookedWithoutSelf = buildBookedMapExcludingBooking(store.bookedRooms || {}, booking);
  let updatedBooking;
  let updatedBookedRooms = bookedWithoutSelf;

  if (reqRecord.requestType === "cancel") {
    updatedBooking = {
      ...booking,
      status: "cancelled",
      updatedAt: new Date().toISOString(),
    };
  } else if (reqRecord.requestType === "uncancel") {
    if (String(booking.status || "").toLowerCase() !== "cancelled") {
      return NextResponse.json(
        { success: false, error: "Booking is no longer cancelled." },
        { status: 409 }
      );
    }
    const checkIn = booking.stay?.checkIn;
    const checkOut = booking.stay?.checkOut;
    const stayDates = getStayDates(checkIn, checkOut);
    if (stayDates.length <= 0) {
      return NextResponse.json(
        { success: false, error: "Cannot approve: original booking dates are invalid." },
        { status: 409 }
      );
    }
    const roomsConfig =
      Array.isArray(booking.rooms) && booking.rooms.length > 0
        ? booking.rooms.map((r) => ({
            type: ["Triple", "Quadruple", "Family"].includes(r.type) ? r.type : "Triple",
            adults: Math.max(1, Number(r.adults) || 2),
            children6to11: Math.max(0, Number(r.children6to11) || 0),
            childrenUnder5: Math.max(0, Number(r.childrenUnder5) || 0),
          }))
        : [{ type: "Triple", adults: 2, children6to11: 0, childrenUnder5: 0 }];
    const allocation = allocateCabanasForStay(bookedWithoutSelf, stayDates, roomsConfig, roomsConfig.length);
    const allocatedIds = allocation?.success && Array.isArray(allocation.allocatedRooms)
      ? allocation.allocatedRooms
      : [];
    if (!allocation?.success || allocatedIds.length < roomsConfig.length) {
      return NextResponse.json(
        { success: false, error: allocation?.error || "Cannot approve: cabanas are no longer available for the original dates." },
        { status: 409 }
      );
    }

    // NEVER restore directly to 'confirmed' — always reopen as 'pending'
    updatedBooking = {
      ...booking,
      status: "pending",
      allocatedRooms: allocatedIds,
      updatedAt: new Date().toISOString(),
    };
    for (const d of stayDates) {
      const set = new Set(updatedBookedRooms[d] || []);
      allocatedIds.forEach((id) => set.add(id));
      updatedBookedRooms[d] = Array.from(set).sort((a, b) => a - b);
    }
  } else {
    const storedSettings = await readStoredResortSettings().catch(() => null);
    const quote = computeProposedModifyQuote({
      booking,
      changes: reqRecord.requestedChanges,
      bookedRooms: store.bookedRooms || {},
      pricingSettings: storedSettings?.pricing || null,
    });
    if (!quote.valid) {
      return NextResponse.json(
        { success: false, error: `Cannot approve: ${quote.error}` },
        { status: 409 }
      );
    }

    updatedBooking = {
      ...booking,
      updatedAt: new Date().toISOString(),
      stay: {
        ...booking.stay,
        checkIn: quote.checkIn,
        checkOut: quote.checkOut,
        nights: quote.nights,
        stayDates: quote.stayDates,
        totalPax: quote.totalPax,
      },
      allocatedRooms: quote.allocatedRooms,
      rooms: quote.rooms,
      package: {
        ...booking.package,
        mealPlan: quote.mealPlan,
        extraOption: quote.extraOption,
        specialRequests: quote.specialRequests,
      },
      pricing: {
        ...booking.pricing,
        ...quote.pricing,
      },
    };

    if (String(updatedBooking.status || "").toLowerCase() !== "cancelled") {
      for (const d of quote.stayDates) {
        const set = new Set(updatedBookedRooms[d] || []);
        quote.allocatedRooms.forEach((id) => set.add(id));
        updatedBookedRooms[d] = Array.from(set).sort((a, b) => a - b);
      }
    }
  }

  bookings[idx] = updatedBooking;
  await saveUnifiedStore({
    ...store,
    bookings,
    bookedRooms: updatedBookedRooms,
  });

  const updatedReq = await updateAiChangeRequestStatus(requestId, {
    status: "approved",
    reviewedBy: reviewer,
    adminNote: String(adminNote || "").slice(0, 500),
  });

  return NextResponse.json({
    success: true,
    request: updatedReq,
    booking: updatedBooking,
    message:
      reqRecord.requestType === "cancel"
        ? `Booking ${booking.id} cancelled and cabanas released.`
        : reqRecord.requestType === "uncancel"
        ? `Booking ${booking.id} restored as Pending and cabanas re-reserved.`
        : `Booking ${booking.id} updated successfully.`,
  });
}
