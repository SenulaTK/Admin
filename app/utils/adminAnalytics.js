// @ts-check
/**
 * Pure hospitality analytics & yield-intelligence engine for the Admin Portal.
 * Computes RevPAR, ADR, Occupancy %, 60-day Pace Forecast, Weekday vs. Weekend split,
 * Cabana 1-6 Leaderboard, Meal Plan & Channel mix, Discount Leakage, GM Insights, and CSV export.
 */

import { enumerateStayNights, getLocalIsoDate, addDaysToIsoDate, isCancelledStatus } from "./adminOperations";

export const TOTAL_CABANAS = 6;

export const CABANA_META = {
  1: { name: "Cabana 1", tier: "Cascade Hideaway (Double)" },
  2: { name: "Cabana 2", tier: "Cascade Hideaway (Double)" },
  3: { name: "Cabana 3", tier: "Cascade Hideaway (Double)" },
  4: { name: "Cabana 4", tier: "Cascade Hideaway (Double)" },
  5: { name: "Cabana 5", tier: "Riverstone Retreat (Quad)" },
  6: { name: "Cabana 6", tier: "River Nest (Family 6)" },
};

/** @type {Intl.DateTimeFormatOptions} */
const MONTH_FMT = { month: "short", year: "2-digit" };

function monthKey(dateStr) {
  return typeof dateStr === "string" && /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : null;
}

function daysInMonth(key) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

function getDayOfWeek(isoDate) {
  const [y, m, d] = String(isoDate || "").split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).getDay(); // 0=Sun, 5=Fri, 6=Sat
}

function isWeekendNight(isoDate) {
  const dow = getDayOfWeek(isoDate);
  return dow === 5 || dow === 6 || dow === 0; // Fri, Sat, Sun
}

function getBookingRooms(booking) {
  if (Array.isArray(booking?.allocatedRooms) && booking.allocatedRooms.length > 0) {
    return booking.allocatedRooms.map(Number).filter((r) => r >= 1 && r <= TOTAL_CABANAS);
  }
  if (Array.isArray(booking?.rooms) && booking.rooms.length > 0) {
    return booking.rooms.map((r) => Number(r?.cabanaId)).filter((r) => r >= 1 && r <= TOTAL_CABANAS);
  }
  return [1];
}

function getBookingNightsList(booking) {
  if (Array.isArray(booking?.stay?.stayDates) && booking.stay.stayDates.length > 0) {
    return booking.stay.stayDates;
  }
  if (booking?.stay?.checkIn && booking?.stay?.checkOut) {
    const enumerated = enumerateStayNights(booking.stay.checkIn, booking.stay.checkOut);
    if (enumerated.length > 0) return enumerated;
  }
  return [];
}

function pctDelta(current, previous) {
  if (!previous || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function computeAnalyticsOverview(
  reservations = [],
  bookedData = {},
  { rangeMonths = 6, referenceDate = new Date() } = {}
) {
  const now = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const todayIso = getLocalIsoDate(now);
  const months = [];

  for (let i = -(rangeMonths - 1); i <= 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const availableCabanaNights = daysInMonth(key) * TOTAL_CABANAS;
    months.push({
      key,
      label: d.toLocaleString("en-US", MONTH_FMT),
      isFuture: i > 0,
      isCurrent: i === 0,
      revenue: 0,
      bookings: 0,
      roomNights: 0,
      availableCabanaNights,
      occupancy: 0,
      revpar: 0,
    });
  }
  const byKey = Object.fromEntries(months.map((m) => [m.key, m]));

  const validList = Array.isArray(reservations) ? reservations.filter(Boolean) : [];
  const active = validList.filter((b) => !isCancelledStatus(b.status));
  const cancelledCount = validList.length - active.length;

  const channelMix = {
    website: { revenue: 0, count: 0 },
    admin_manual: { revenue: 0, count: 0 },
  };
  const mealPlanMix = {
    RO: { count: 0, revenue: 0 },
    BB: { count: 0, revenue: 0 },
    HB: { count: 0, revenue: 0 },
    FB: { count: 0, revenue: 0 },
  };
  const roomStats = {};
  for (let id = 1; id <= TOTAL_CABANAS; id++) {
    roomStats[id] = { id, ...CABANA_META[id], revenue: 0, nights: 0, bookings: 0 };
  }

  let totalRevenue = 0;
  let totalCabanaNights = 0;
  let totalStayNights = 0;
  let totalDiscountGranted = 0;
  let totalGrossBeforeDiscount = 0;
  let leadTimeSum = 0;
  let leadTimeCount = 0;

  let weekdayCabanaNights = 0;
  let weekendCabanaNights = 0;
  let weekdayRevenue = 0;
  let weekendRevenue = 0;

  let pendingNearCount = 0;
  let pendingNearValue = 0;
  const plus48h = addDaysToIsoDate(todayIso, 2);

  for (const b of active) {
    const price = Math.max(0, Number(b.pricing?.totalPrice ?? 0) || 0);
    const discountAmount = Math.max(0, Number(b.pricing?.discountAmount ?? 0) || 0);
    const rooms = getBookingRooms(b);
    const roomCount = Math.max(1, rooms.length);
    const nightsList = getBookingNightsList(b);
    const stayNights = nightsList.length > 0 ? nightsList.length : Math.max(1, Number(b.stay?.nights) || 1);

    totalRevenue += price;
    totalDiscountGranted += discountAmount;
    totalGrossBeforeDiscount += price + discountAmount;
    totalCabanaNights += stayNights * roomCount;
    totalStayNights += stayNights;

    const src = b.source === "admin_manual" ? "admin_manual" : "website";
    channelMix[src].revenue += price;
    channelMix[src].count += 1;

    const meal = String(b.package?.mealPlan || "BB").toUpperCase();
    if (!mealPlanMix[meal]) mealPlanMix[meal] = { count: 0, revenue: 0 };
    mealPlanMix[meal].count += 1;
    mealPlanMix[meal].revenue += price;

    for (const rId of rooms) {
      if (roomStats[rId]) {
        roomStats[rId].revenue += price / roomCount;
        roomStats[rId].nights += stayNights;
        roomStats[rId].bookings += 1;
      }
    }

    const checkIn = b.stay?.checkIn || "";
    const checkInMk = monthKey(checkIn);
    if (checkInMk && byKey[checkInMk]) {
      byKey[checkInMk].bookings += 1;
    }

    if (String(b.status || "pending").toLowerCase() === "pending" && checkIn && checkIn >= todayIso && checkIn <= plus48h) {
      pendingNearCount += 1;
      pendingNearValue += price;
    }

    if (b.createdAt && checkIn) {
      const createdDt = new Date(b.createdAt);
      const [cy, cm, cd] = checkIn.split("-").map(Number);
      if (!Number.isNaN(createdDt.getTime()) && cy && cm && cd) {
        const checkInDt = new Date(cy, cm - 1, cd);
        const diffDays = Math.round((checkInDt.getTime() - createdDt.getTime()) / 86400000);
        if (diffDays >= 0 && diffDays <= 365) {
          leadTimeSum += diffDays;
          leadTimeCount += 1;
        }
      }
    }

    if (nightsList.length > 0) {
      const nightlyRev = price / nightsList.length;
      for (const ds of nightsList) {
        const mk = monthKey(ds);
        if (mk && byKey[mk]) {
          byKey[mk].revenue += nightlyRev;
          byKey[mk].roomNights += roomCount;
        }
        if (isWeekendNight(ds)) {
          weekendCabanaNights += roomCount;
          weekendRevenue += nightlyRev;
        } else {
          weekdayCabanaNights += roomCount;
          weekdayRevenue += nightlyRev;
        }
      }
    } else if (checkInMk && byKey[checkInMk]) {
      byKey[checkInMk].revenue += price;
      byKey[checkInMk].roomNights += stayNights * roomCount;
    }
  }

  // Fallback occupancy from bookedData only if there are no active reservations with stayDates
  if (active.length === 0 && bookedData && typeof bookedData === "object") {
    for (const [ds, rooms] of Object.entries(bookedData)) {
      const mk = monthKey(ds);
      if (mk && byKey[mk]) byKey[mk].roomNights += Array.isArray(rooms) ? rooms.length : 0;
    }
  }

  for (const m of months) {
    m.revenue = Math.round(m.revenue);
    m.occupancy = Math.min(100, Math.round((m.roomNights / Math.max(1, m.availableCabanaNights)) * 100));
    m.revpar = Math.round(m.revenue / Math.max(1, m.availableCabanaNights));
  }

  // Next 14 days forward mid-week vs weekend occupancy snapshot
  let next14WeekdayBooked = 0;
  let next14WeekdayTotal = 0;
  let next14WeekendBooked = 0;
  let next14WeekendTotal = 0;
  for (let offset = 0; offset < 14; offset++) {
    const ds = addDaysToIsoDate(todayIso, offset);
    const bookedCount = Array.isArray(bookedData?.[ds]) ? new Set(bookedData[ds]).size : 0;
    if (isWeekendNight(ds)) {
      next14WeekendBooked += Math.min(TOTAL_CABANAS, bookedCount);
      next14WeekendTotal += TOTAL_CABANAS;
    } else {
      next14WeekdayBooked += Math.min(TOTAL_CABANAS, bookedCount);
      next14WeekdayTotal += TOTAL_CABANAS;
    }
  }

  const currentIdx = months.findIndex((m) => m.isCurrent);
  const current = currentIdx >= 0 ? months[currentIdx] : months[0];
  const prev = currentIdx > 0 ? months[currentIdx - 1] : null;

  const forward60Revenue = months.filter((m) => m.isFuture).slice(0, 2).reduce((sum, m) => sum + m.revenue, 0);
  const forward60Nights = months.filter((m) => m.isFuture).slice(0, 2).reduce((sum, m) => sum + m.roomNights, 0);
  const forward60Available = months.filter((m) => m.isFuture).slice(0, 2).reduce((sum, m) => sum + m.availableCabanaNights, 0);
  const forward60OccupancyPct = forward60Available > 0 ? Math.min(100, Math.round((forward60Nights / forward60Available) * 100)) : 0;

  const totalRangeDays = months.reduce((sum, m) => sum + daysInMonth(m.key), 0);
  const cabanaLeaderboard = Object.values(roomStats)
    .map((r) => ({
      ...r,
      revenue: Math.round(r.revenue),
      occupancyPct: Math.min(100, Math.round((r.nights / Math.max(1, totalRangeDays)) * 100)),
      sharePct: totalRevenue > 0 ? Math.round((r.revenue / totalRevenue) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const cancellationRate = validList.length > 0 ? Number(((cancelledCount / validList.length) * 100).toFixed(1)) : 0;
  const discountLeakagePct =
    totalGrossBeforeDiscount > 0 ? Number(((totalDiscountGranted / totalGrossBeforeDiscount) * 100).toFixed(1)) : 0;

  const weekdayVsWeekend = {
    weekdayNights: weekdayCabanaNights,
    weekendNights: weekendCabanaNights,
    weekdayAdr: weekdayCabanaNights > 0 ? Math.round(weekdayRevenue / weekdayCabanaNights) : 0,
    weekendAdr: weekendCabanaNights > 0 ? Math.round(weekendRevenue / weekendCabanaNights) : 0,
    next14WeekdayOccupancyPct:
      next14WeekdayTotal > 0 ? Math.round((next14WeekdayBooked / next14WeekdayTotal) * 100) : 0,
    next14WeekendOccupancyPct:
      next14WeekendTotal > 0 ? Math.round((next14WeekendBooked / next14WeekendTotal) * 100) : 0,
    next14WeekdayOpenNights: Math.max(0, next14WeekdayTotal - next14WeekdayBooked),
  };

  // Actionable GM Insights
  const gmInsights = [];
  if (pendingNearCount > 0) {
    gmInsights.push({
      id: "pending-urgent",
      severity: "warning",
      title: `${pendingNearCount} Urgent Pending ${pendingNearCount === 1 ? "Booking" : "Bookings"}`,
      detail: `Checking in within 48h worth Rs. ${Math.round(pendingNearValue).toLocaleString()} LKR — confirm to lock cabanas.`,
      actionTab: "bookings",
      actionFilter: "pending",
    });
  }
  if (weekdayVsWeekend.next14WeekdayOpenNights > 0 && weekdayVsWeekend.next14WeekdayOccupancyPct < 60) {
    gmInsights.push({
      id: "midweek-gap",
      severity: "info",
      title: `Mid-Week Opportunity (${weekdayVsWeekend.next14WeekdayOccupancyPct}% Occ)`,
      detail: `${weekdayVsWeekend.next14WeekdayOpenNights} open Mon–Thu cabana-nights in the next 14 days vs ${weekdayVsWeekend.next14WeekendOccupancyPct}% on weekends.`,
      actionTab: "matrix",
    });
  }
  if (cabanaLeaderboard[0]?.revenue > 0) {
    gmInsights.push({
      id: "top-cabana",
      severity: "positive",
      title: `Top Performer: ${cabanaLeaderboard[0].name}`,
      detail: `${cabanaLeaderboard[0].tier} generated Rs. ${cabanaLeaderboard[0].revenue.toLocaleString()} (${cabanaLeaderboard[0].sharePct}% of total).`,
      actionTab: "bookings",
    });
  }
  if (totalDiscountGranted > 0) {
    gmInsights.push({
      id: "discount-leakage",
      severity: discountLeakagePct > 12 ? "warning" : "info",
      title: `Discount Impact: ${discountLeakagePct}% of Gross`,
      detail: `Rs. ${Math.round(totalDiscountGranted).toLocaleString()} LKR granted across active reservations.`,
      actionTab: "bookings",
    });
  }

  return {
    timeline: months,
    kpis: {
      thisMonthRevenue: current?.revenue || 0,
      revenueDeltaPct: pctDelta(current?.revenue || 0, prev?.revenue || 0),
      occupancyPct: current?.occupancy || 0,
      occupancyDeltaPct: pctDelta(current?.occupancy || 0, prev?.occupancy || 0),
      revpar: current?.revpar || 0,
      revparDeltaPct: pctDelta(current?.revpar || 0, prev?.revpar || 0),
      adr: totalCabanaNights > 0 ? Math.round(totalRevenue / totalCabanaNights) : 0,
      avgBookingValue: active.length > 0 ? Math.round(totalRevenue / active.length) : 0,
      cancellationRate,
      avgLengthOfStay: active.length > 0 ? Number((totalStayNights / active.length).toFixed(1)) : 0,
      avgLeadTimeDays: leadTimeCount > 0 ? Math.round(leadTimeSum / leadTimeCount) : 0,
      totalRevenue: Math.round(totalRevenue),
      totalDiscountGranted: Math.round(totalDiscountGranted),
      discountLeakagePct,
      activeCount: active.length,
      cancelledCount,
      forward60Revenue: Math.round(forward60Revenue),
      forward60OccupancyPct,
    },
    weekdayVsWeekend,
    cabanaLeaderboard,
    mealPlanMix,
    channelMix,
    gmInsights,
  };
}

function csvEscape(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildBookingsCsv(reservations = []) {
  const headers = [
    "Booking ID",
    "Status",
    "Guest Name",
    "Phone",
    "Email",
    "Check-In",
    "Check-Out",
    "Nights",
    "Cabanas",
    "Guests",
    "Meal Plan",
    "Source",
    "Discount (LKR)",
    "Total (LKR)",
  ];
  const rows = (Array.isArray(reservations) ? reservations : [])
    .filter((b) => b && !isCancelledStatus(b.status))
    .map((b) => {
    const rooms = getBookingRooms(b).join(" / ");
    return [
      b.id || "",
      b.status || "pending",
      b.guest?.fullName || "",
      b.guest?.phone || "",
      b.guest?.email || "",
      b.stay?.checkIn || "",
      b.stay?.checkOut || "",
      b.stay?.nights || getBookingNightsList(b).length || 1,
      rooms,
      b.stay?.totalPax || "",
      b.package?.mealPlan || "BB",
      b.source === "admin_manual" ? "Walk-In / Admin" : "Website",
      Number(b.pricing?.discountAmount ?? 0),
      Number(b.pricing?.totalPrice ?? 0),
    ]
      .map(csvEscape)
      .join(",");
  });
  return [headers.map(csvEscape).join(","), ...rows].join("\n");
}
