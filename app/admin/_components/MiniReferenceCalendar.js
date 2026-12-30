"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, Bed, Lock, Plus, Phone, Calendar, Users } from "lucide-react";
import { isActiveBooking } from "../../utils/adminOperations";
import { ALL_CABANA_IDS, CABANA_SHORT_TYPES } from "../_lib/cabanas";
import { useLanguage } from "../../context/LanguageContext";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatYMD(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function bookingCoversNight(booking, dateStr) {
  if (!booking) return false;
  if (Array.isArray(booking.stay?.stayDates) && booking.stay.stayDates.length > 0) {
    return booking.stay.stayDates.includes(dateStr);
  }
  const checkIn = booking.stay?.checkIn;
  const checkOut = booking.stay?.checkOut;
  if (!checkIn || !checkOut) return false;
  return checkIn <= dateStr && dateStr < checkOut;
}

export default function MiniReferenceCalendar({
  className = "",
  blockedDates = [],
  bookedData = {},
  reservations = [],
  isFullAdmin = false,
  onSelectBooking,
  onStartWalkInForDate,
}) {
  const { t } = useLanguage();
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(null);

  const blockedSet = useMemo(() => new Set(blockedDates || []), [blockedDates]);

  useEffect(() => {
    if (!selectedDate) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedDate(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedDate]);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const grid = [];
    for (let i = 0; i < firstDay; i += 1) {
      grid.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      grid.push(d);
    }
    return grid;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const resetToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  const isCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();
  const todayDate = today.getDate();

  // Compute detailed per-cabana breakdown for the clicked date
  const selectedDayDetails = useMemo(() => {
    if (!selectedDate) return null;

    const activeReservations = (reservations || []).filter((b) => isActiveBooking(b));
    const dayBlockedRooms = new Set((bookedData?.[selectedDate] || []).map(Number));
    const isFullDayBlocked = blockedSet.has(selectedDate);

    const cabanas = ALL_CABANA_IDS.map((cabanaId) => {
      const stayingBooking = activeReservations.find(
        (b) =>
          bookingCoversNight(b, selectedDate) &&
          (b.allocatedRooms || []).map(Number).includes(cabanaId)
      );
      const departingBooking = activeReservations.find(
        (b) =>
          b.stay?.checkOut === selectedDate &&
          (b.allocatedRooms || []).map(Number).includes(cabanaId)
      );

      let state = "available";
      if (stayingBooking) {
        state = stayingBooking.status === "pending" ? "pending" : "booked";
      } else if (isFullDayBlocked || dayBlockedRooms.has(cabanaId)) {
        state = "blocked";
      }

      return {
        cabanaId,
        label: CABANA_SHORT_TYPES[cabanaId] || `Cabana ${cabanaId}`,
        state,
        stayingBooking,
        departingBooking,
      };
    });

    const bookedCount = cabanas.filter((c) => c.state === "booked" || c.state === "pending").length;
    const blockedCount = cabanas.filter((c) => c.state === "blocked").length;
    const availableCount = cabanas.filter((c) => c.state === "available").length;

    return {
      dateStr: selectedDate,
      readableDate: formatReadableDate(selectedDate),
      cabanas,
      bookedCount,
      blockedCount,
      availableCount,
    };
  }, [selectedDate, reservations, bookedData, blockedSet]);

  const modalContent =
    selectedDayDetails && typeof document !== "undefined"
      ? createPortal(
          <div
            className="pms-day-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${t("admin.dailyRoomBreakdown", "Daily Room Breakdown")} — ${selectedDayDetails.readableDate}`}
            onClick={() => setSelectedDate(null)}
          >
            <div className="pms-day-modal" onClick={(e) => e.stopPropagation()}>
              <div className="pms-day-modal-head">
                <div>
                  <div className="pms-day-modal-eyebrow">
                    <Calendar size={13} />
                    <span>{t("admin.dailyRoomBreakdown", "Daily Room Breakdown")}</span>
                  </div>
                  <h3 className="pms-day-modal-title">{selectedDayDetails.readableDate}</h3>
                </div>
                <button
                  type="button"
                  className="pms-day-modal-close"
                  aria-label={t("admin.closeBtn", "Close")}
                  onClick={() => setSelectedDate(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="pms-day-modal-summary">
                <span className="pms-day-sum-pill is-booked">
                  {selectedDayDetails.bookedCount} {t("admin.statusBooked", "Booked")}
                </span>
                {selectedDayDetails.blockedCount > 0 && (
                  <span className="pms-day-sum-pill is-blocked">
                    {selectedDayDetails.blockedCount} {t("admin.statusBlocked", "Blocked")}
                  </span>
                )}
                <span className="pms-day-sum-pill is-available">
                  {selectedDayDetails.availableCount} {t("admin.statusAvailable", "Available")}
                </span>
              </div>

              <div className="pms-day-modal-list">
                {selectedDayDetails.cabanas.map((item) => {
                  const b = item.stayingBooking;
                  const dep = item.departingBooking;
                  const guestName = b?.guest?.fullName || b?.guestName || t("admin.colGuest", "Guest");
                  const phone = b?.guest?.whatsapp || b?.guest?.phone || "";
                  const mealPlan = b?.package?.mealPlan || "BB";
                  const adults = Number(b?.package?.adults || 0);
                  const children =
                    Number(b?.package?.children6to11 || 0) +
                    Number(b?.package?.childrenUnder5 || 0);
                  const paxLabel =
                    adults > 0
                      ? `${adults}A${children > 0 ? ` + ${children}C` : ""}`
                      : null;
                  const isArriving = b?.stay?.checkIn === selectedDayDetails.dateStr;

                  return (
                    <div
                      key={item.cabanaId}
                      className={`pms-day-room-card is-${item.state}`}
                    >
                      <div className="pms-day-room-top">
                        <div className="pms-day-room-name">
                          <Bed size={14} />
                          <span>{item.label}</span>
                        </div>
                        <span className={`pms-day-room-badge is-${item.state}`}>
                          {item.state === "booked"
                            ? isArriving
                              ? t("admin.statusArriving", "Arriving")
                              : t("admin.statusConfirmed", "Confirmed")
                            : item.state === "pending"
                            ? t("admin.statusPending", "Pending")
                            : item.state === "blocked"
                            ? t("admin.stateBlocked", "Admin Blocked")
                            : t("admin.statusAvailable", "Available")}
                        </span>
                      </div>

                      {b ? (
                        <div className="pms-day-room-body">
                          <div className="pms-day-guest-row">
                            <strong className="pms-day-guest-name">{guestName}</strong>
                            <span className="pms-day-plan-tag">{mealPlan}</span>
                          </div>
                          <div className="pms-day-meta-row">
                            <span>
                              {b.stay?.checkIn} → {b.stay?.checkOut}
                            </span>
                            {paxLabel && (
                              <span className="pms-day-meta-chip">
                                <Users size={11} />
                                {paxLabel}
                              </span>
                            )}
                            {phone && (
                              <span className="pms-day-meta-chip">
                                <Phone size={11} />
                                {phone}
                              </span>
                            )}
                          </div>
                          {onSelectBooking && (
                            <div className="pms-day-room-actions">
                              <button
                                type="button"
                                className="pms-act-btn pms-act-btn--gold"
                                onClick={() => {
                                  setSelectedDate(null);
                                  onSelectBooking(b);
                                }}
                              >
                                {t("admin.viewEditStay", "View / Edit Stay")}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : item.state === "blocked" ? (
                        <div className="pms-day-room-body">
                          <div className="pms-day-meta-row">
                            <span className="pms-day-meta-chip">
                              <Lock size={11} />
                              {t("admin.lockedOnCal", "Locked on availability calendar")}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="pms-day-room-body pms-day-room-body--avail">
                          <span className="pms-day-avail-text">{t("admin.openForBooking", "Open for booking")}</span>
                          {isFullAdmin && onStartWalkInForDate && (
                            <button
                              type="button"
                              className="pms-act-btn pms-act-btn--gold"
                              onClick={() => {
                                const d = selectedDayDetails.dateStr;
                                setSelectedDate(null);
                                onStartWalkInForDate(item.cabanaId, d);
                              }}
                            >
                              <Plus size={12} />
                              {t("admin.walkInShort", "Walk-In")}
                            </button>
                          )}
                        </div>
                      )}

                      {dep && dep.id !== b?.id && (
                        <div className="pms-day-checkout-note">
                          {t("admin.checkoutBy11amColon", "Checkout by 11:00 AM:")}{" "}
                          <strong>{dep.guest?.fullName || dep.guestName || t("admin.colGuest", "Guest")}</strong>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        className={`pms-mini-cal ${className}`.trim()}
        aria-label={t("admin.referenceCalendar", "Reference calendar")}
      >
        <div className="pms-mini-cal-head">
          <button
            type="button"
            onClick={prevMonth}
            aria-label={t("admin.prevMonth", "Previous month")}
            className="pms-mini-cal-nav"
          >
            <ChevronLeft size={12} />
          </button>
          <button
            type="button"
            onClick={resetToday}
            title={t("admin.jumpCurrentMonth", "Jump to current month")}
            className="pms-mini-cal-title"
          >
            {MONTHS_SHORT[viewMonth]} {viewYear}
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label={t("admin.nextMonth", "Next month")}
            className="pms-mini-cal-nav"
          >
            <ChevronRight size={12} />
          </button>
        </div>

        <div className="pms-mini-cal-grid">
          {WEEKDAYS.map((w, idx) => (
            <span
              key={`${w}-${idx}`}
              className={`pms-mini-cal-wd ${idx === 0 || idx === 6 ? "is-wknd" : ""}`}
            >
              {w}
            </span>
          ))}
          {cells.map((day, idx) => {
            if (day === null) {
              return <span key={`empty-${idx}`} className="pms-mini-cal-day is-empty" />;
            }
            const dateStr = formatYMD(viewYear, viewMonth, day);
            const bookedCount = Array.isArray(bookedData?.[dateStr])
              ? new Set(bookedData[dateStr]).size
              : 0;
            const isFullyBooked = blockedSet.has(dateStr) || bookedCount >= 6;
            const isPartiallyBooked = !isFullyBooked && bookedCount > 0;
            const isToday = isCurrentMonth && day === todayDate;
            const isSelected = selectedDate === dateStr;

            const classes = ["pms-mini-cal-day"];
            if (isFullyBooked) classes.push("is-blocked");
            else if (isPartiallyBooked) classes.push("is-partially-booked");
            if (isToday) classes.push("is-today");
            if (isSelected) classes.push("is-selected");

            const titleText = isFullyBooked
              ? `${dateStr}: ${t("admin.fullLabel", "Full")}`
              : isPartiallyBooked
              ? `${dateStr}: ${bookedCount}/6 ${t("admin.statusBooked", "Booked")}`
              : `${dateStr}: ${t("admin.statusAvailable", "Available")}`;

            return (
              <button
                key={`day-${day}`}
                type="button"
                title={titleText}
                aria-label={titleText}
                onClick={() => setSelectedDate(dateStr)}
                className={classes.join(" ")}
              >
                {day}
              </button>
            );
          })}
        </div>

        <div className="pms-mini-cal-legend" aria-hidden="true">
          <span><i className="pms-mini-cal-dot is-partial" />{t("admin.partialLabel", "Partial")}</span>
          <span><i className="pms-mini-cal-dot is-full" />{t("admin.fullLabel", "Full")}</span>
        </div>
      </div>

      {modalContent}
    </>
  );
}
