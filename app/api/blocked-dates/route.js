import { NextResponse } from "next/server";
import {
  ALL_CABANA_IDS,
  CABANA_METADATA,
  CABANA_IDS_BY_TYPE,
  getUnifiedStore,
  saveUnifiedStore,
  getStayDates,
  buildDetailedAvailability,
} from "../lib/bookingStore";

// Exported helpers for backwards compatibility across routes
export async function getBookedRoomsData() {
  const store = await getUnifiedStore({ forceRefresh: true });
  return store.bookedRooms;
}

export async function saveBookedRoomsData(dataObj) {
  await saveUnifiedStore({ bookedRooms: dataObj });
  return true;
}

// Force dynamic execution for Next.js app router
import { verifyFullAdminPasscode, verifyAnyAdminPasscode, extractAdminCredential } from "../lib/adminAuth";
import { apiError, ErrorCodes } from "../lib/apiResponse";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/blocked-dates
export async function GET(request) {
  try {
    const isAdmin = request ? verifyAnyAdminPasscode(extractAdminCredential(request)) : false;
    const store = await getUnifiedStore({ forceRefresh: true });
    const detailed = buildDetailedAvailability(store.bookedRooms);

    const rawAdminBlocks = store.adminBlocks || {};
    const safeAdminBlocks = isAdmin
      ? rawAdminBlocks
      : Object.fromEntries(
          Object.entries(rawAdminBlocks).map(([d, b]) => [
            d,
            { rooms: Array.isArray(b?.rooms) ? b.rooms : [] },
          ])
        );

    return NextResponse.json(
      {
        success: true,
        bookedData: detailed.bookedData, // Map of { "YYYY-MM-DD": [1, 2, ...] }
        blockedDates: detailed.blockedDates, // Array of "YYYY-MM-DD" that are 100% fully booked
        dateAvailabilityByType: detailed.dateAvailabilityByType,
        adminBlocks: safeAdminBlocks,
        cabanaMetadata: CABANA_METADATA,
        cabanaIdsByType: CABANA_IDS_BY_TYPE,
        totalCabanas: 6,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err) {
    console.error("Blocked dates GET error:", err);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to load blocked dates.", 500);
  }
}

// POST /api/blocked-dates (Admin & booking engine updates)
export async function POST(request) {
  try {
    const body = (await request.json().catch(() => null)) || {};
    const {
      date,
      startDate,
      endDate,
      dates,
      action,
      rooms, // Optional: array of room numbers, e.g. [1, 2]. If omitted or 'all', targets all 6 rooms
      reason, // Optional admin note/reason for blocking
    } = body;
    const passcode = extractAdminCredential(request, body);

    if (!verifyFullAdminPasscode(passcode)) {
      return apiError(
        ErrorCodes.UNAUTHORIZED,
        "Unauthorized: Invalid administration passcode or View-Only account cannot modify rooms.",
        401
      );
    }

    if (!action) {
      return apiError(
        ErrorCodes.MISSING_REQUIRED_FIELD,
        "Missing required field: action.",
        400
      );
    }

    // Determine target dates to process
    let targetDates = [];
    if (Array.isArray(dates) && dates.length > 0) {
      targetDates = dates;
    } else if (startDate && endDate) {
      const [y1, m1, d1] = startDate.split("-").map(Number);
      const [y2, m2, d2] = endDate.split("-").map(Number);
      const start = new Date(y1, m1 - 1, d1, 12, 0, 0);
      const end = new Date(y2, m2 - 1, d2, 12, 0, 0);
      if (end < start) {
        return apiError(
          ErrorCodes.INVALID_DATE_RANGE,
          "End date cannot be earlier than start date.",
          400
        );
      }
      let curr = new Date(start);
      while (curr <= end) {
        const y = curr.getFullYear();
        const m = String(curr.getMonth() + 1).padStart(2, "0");
        const d = String(curr.getDate()).padStart(2, "0");
        targetDates.push(`${y}-${m}-${d}`);
        curr.setDate(curr.getDate() + 1);
      }
    } else if (date) {
      targetDates = [date];
    } else {
      return apiError(
        ErrorCodes.INVALID_DATES,
        "Please specify a date, date range, or array of dates.",
        400
      );
    }

    // Target rooms
    let targetRooms = ALL_CABANA_IDS;
    if (Array.isArray(rooms) && rooms.length > 0) {
      targetRooms = rooms.map(Number).filter((r) => r >= 1 && r <= 6);
      if (targetRooms.length === 0) targetRooms = ALL_CABANA_IDS;
    }

    const store = await getUnifiedStore({ forceRefresh: true });
    const updated = { ...store.bookedRooms };
    const updatedAdminBlocks = { ...(store.adminBlocks || {}) };
    const updatedBookings = [...(store.bookings || [])];

    for (const d of targetDates) {
      const existingRooms = new Set(updated[d] || []);

      if (action === "block") {
        targetRooms.forEach((r) => existingRooms.add(r));
        const prevBlockRooms = new Set((updatedAdminBlocks[d]?.rooms || []).map(Number));
        targetRooms.forEach((r) => prevBlockRooms.add(r));
        updatedAdminBlocks[d] = {
          rooms: Array.from(prevBlockRooms).sort((a, b) => a - b),
          reason: reason !== undefined ? String(reason).trim() : (updatedAdminBlocks[d]?.reason || ""),
          updatedAt: new Date().toISOString(),
        };
      } else if (action === "unblock") {
        targetRooms.forEach((r) => existingRooms.delete(r));
        if (updatedAdminBlocks[d]) {
          const remainingAdminRooms = (updatedAdminBlocks[d].rooms || [])
            .map(Number)
            .filter((r) => !targetRooms.includes(r));
          if (remainingAdminRooms.length === 0 || existingRooms.size === 0) {
            delete updatedAdminBlocks[d];
          } else {
            updatedAdminBlocks[d] = {
              ...updatedAdminBlocks[d],
              rooms: remainingAdminRooms.sort((a, b) => a - b),
              updatedAt: new Date().toISOString(),
            };
          }
        }

        // Also synchronize active bookings that cover date `d` so unblocked rooms aren't resurrected later
        for (let i = 0; i < updatedBookings.length; i++) {
          const b = updatedBookings[i];
          if (b.status === "cancelled") continue;
          const bDates = b.stay?.stayDates || getStayDates(b.stay?.checkIn, b.stay?.checkOut);
          if (bDates.includes(d)) {
            const remainingRooms = (b.allocatedRooms || []).filter(
              (r) => !targetRooms.includes(Number(r))
            );
            if (remainingRooms.length !== (b.allocatedRooms || []).length) {
              if (remainingRooms.length === 0) {
                const nextStayDates = bDates.filter((bd) => bd !== d);
                if (nextStayDates.length === 0) {
                  updatedBookings[i] = {
                    ...b,
                    status: "cancelled",
                    updatedAt: new Date().toISOString(),
                  };
                } else {
                  const scaledPrice =
                    b.pricing?.totalPrice && bDates.length > 0
                      ? Math.round((Number(b.pricing.totalPrice) / bDates.length) * nextStayDates.length)
                      : b.pricing?.totalPrice;
                  updatedBookings[i] = {
                    ...b,
                    stay: {
                      ...b.stay,
                      stayDates: nextStayDates,
                      nights: nextStayDates.length,
                    },
                    ...(b.pricing ? { pricing: { ...b.pricing, totalPrice: scaledPrice } } : {}),
                    updatedAt: new Date().toISOString(),
                  };
                }
              } else {
                updatedBookings[i] = {
                  ...b,
                  allocatedRooms: remainingRooms,
                  rooms: Array.isArray(b.rooms)
                    ? b.rooms.filter((rm) => remainingRooms.includes(Number(rm.cabanaId)))
                    : b.rooms,
                  updatedAt: new Date().toISOString(),
                };
              }
            }
          }
        }
      }

      if (existingRooms.size === 0) {
        delete updated[d];
      } else {
        updated[d] = Array.from(existingRooms).sort((a, b) => a - b);
      }
    }

    const saved = await saveUnifiedStore(
      {
        bookedRooms: updated,
        adminBlocks: updatedAdminBlocks,
        bookings: updatedBookings,
      },
      store
    );
    const detailed = buildDetailedAvailability(saved.bookedRooms);

    return NextResponse.json({
      success: true,
      message: `${targetDates.length} date(s) updated for ${targetRooms.length === 6 ? "all rooms" : `Room(s) ${targetRooms.join(", ")}`}.`,
      affectedDates: targetDates,
      affectedRooms: targetRooms,
      bookedData: detailed.bookedData,
      blockedDates: detailed.blockedDates,
      dateAvailabilityByType: detailed.dateAvailabilityByType,
      adminBlocks: saved.adminBlocks,
      bookings: saved.bookings,
    });
  } catch (error) {
    console.error("Error updating room booking dates:", error);
    return apiError(ErrorCodes.INTERNAL_SERVER_ERROR, "Failed to update room booking dates.", 500);
  }
}
