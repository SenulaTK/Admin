"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Lock, Unlock, Plus, X, CalendarRange } from "lucide-react";
import { getLocalIsoDate, addDaysToIsoDate, enumerateStayNights, isActiveBooking } from "../../utils/adminOperations";
import { CABANA_META } from "../../utils/adminAnalytics";
import { useLanguage } from "../../context/LanguageContext";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SHORT_TIER = { 1: "3P", 2: "3P", 3: "3P", 4: "3P", 5: "4P", 6: "6P" };
const MIN_LABEL_W = 54;
const MAX_LABEL_W = 200;

function parseDayMeta(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay();
  return {
    iso,
    dayNum: d,
    dayName: SHORT_DAYS[dow],
    monthName: SHORT_MONTHS[m - 1],
    isWeekend: dow === 5 || dow === 6 || dow === 0,
  };
}

export default function TapeChart({
  reservations = [],
  bookedData = {},
  isFullAdmin = false,
  savingCell = null,
  onSelectBooking,
  onToggleCellLock,
  onStartWalkIn,
}) {
  const { t } = useLanguage();
  const [startOffset, setStartOffset] = useState(0);
  const [spanDays, setSpanDays] = useState(14);
  const [popover, setPopover] = useState(null); // { cabanaId, dateIso, isBlocked }
  const [labelWidth, setLabelWidth] = useState(150);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const dragRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isSmall = window.innerWidth <= 700;
    setIsMobileViewport(isSmall);
    setLabelWidth(isSmall ? 58 : 150);
  }, []);

  const isCompactLabel = labelWidth < 105;

  const startResize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
    const startW = labelWidth;
    dragRef.current = { startX, startW };

    const onMove = (ev) => {
      const clientX = ev.clientX ?? ev.touches?.[0]?.clientX;
      if (clientX === undefined || !dragRef.current) return;
      const next = Math.min(MAX_LABEL_W, Math.max(MIN_LABEL_W, Math.round(dragRef.current.startW + (clientX - dragRef.current.startX))));
      setLabelWidth(next);
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const toggleLabelCompact = () => {
    setLabelWidth((prev) => (prev < 105 ? 156 : 58));
  };

  const todayIso = useMemo(() => getLocalIsoDate(), []);

  const dates = useMemo(() => {
    const startIso = addDaysToIsoDate(todayIso, startOffset);
    return Array.from({ length: spanDays }, (_, i) => parseDayMeta(addDaysToIsoDate(startIso, i)));
  }, [todayIso, startOffset, spanDays]);

  const dateIndexMap = useMemo(() => {
    const m = new Map();
    dates.forEach((d, idx) => m.set(d.iso, idx));
    return m;
  }, [dates]);

  // Build per-cabana reservation bars clipped to the visible window
  const barsByCabana = useMemo(() => {
    const map = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    const winStart = dates[0]?.iso;
    const winEnd = dates[dates.length - 1]?.iso;
    if (!winStart || !winEnd) return map;

    const active = reservations.filter((b) => isActiveBooking(b));
    for (const b of active) {
      const nights =
        Array.isArray(b.stay?.stayDates) && b.stay.stayDates.length > 0
          ? b.stay.stayDates
          : enumerateStayNights(b.stay?.checkIn, b.stay?.checkOut);
      if (nights.length === 0) continue;

      const visibleNights = nights.filter((n) => n >= winStart && n <= winEnd);
      if (visibleNights.length === 0) continue;

      const firstIdx = dateIndexMap.get(visibleNights[0]);
      const lastIdx = dateIndexMap.get(visibleNights[visibleNights.length - 1]);
      if (firstIdx === undefined || lastIdx === undefined) continue;

      const rooms = Array.isArray(b.allocatedRooms) && b.allocatedRooms.length > 0 ? b.allocatedRooms.map(Number) : [1];
      for (const rId of rooms) {
        if (!map[rId]) continue;
        map[rId].push({
          booking: b,
          startCol: firstIdx,
          spanCols: lastIdx - firstIdx + 1,
          clippedLeft: nights[0] < winStart,
          clippedRight: nights[nights.length - 1] > winEnd,
          totalNights: nights.length,
        });
      }
    }
    return map;
  }, [reservations, dates, dateIndexMap]);

  // Lookup set of (cabanaId-dateIso) covered by an active reservation so we distinguish admin locks from bookings
  const bookingCellSet = useMemo(() => {
    const set = new Set();
    for (const rId of [1, 2, 3, 4, 5, 6]) {
      for (const bar of barsByCabana[rId]) {
        for (let c = bar.startCol; c < bar.startCol + bar.spanCols; c++) {
          if (dates[c]) set.add(`${rId}-${dates[c].iso}`);
        }
      }
    }
    return set;
  }, [barsByCabana, dates]);

  return (
    <section className="pms-panel pms-tape-wrap">
      <div className="pms-panel-head" style={{ marginBottom: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <CalendarRange size={18} color="var(--color-gold)" />
          <div className="pms-legend">
            <span className="pms-legend-item">
              <i className="pms-dot pms-dot--confirmed" /> {t("admin.statusConfirmed", "Confirmed")}
            </span>
            <span className="pms-legend-item">
              <i className="pms-dot pms-dot--pending" /> {t("admin.statusPending", "Pending")}
            </span>
            <span className="pms-legend-item">
              <i className="pms-dot pms-dot--blocked" /> {t("admin.stateBlocked", "Admin Blocked")}
            </span>
          </div>
        </div>

        <div className="pms-tape-controls">
          <div className="admin-segment">
            <button type="button" className={spanDays === 14 ? "active" : ""} onClick={() => setSpanDays(14)}>
              {t("admin.days14", "14 Days")}
            </button>
            <button type="button" className={spanDays === 30 ? "active" : ""} onClick={() => setSpanDays(30)}>
              {t("admin.days30", "30 Days")}
            </button>
          </div>
          <div className="pms-tape-nav">
            <button type="button" onClick={() => setStartOffset((o) => o - 7)} aria-label={t("admin.prev7d", "Prev 7d")}>
              <ChevronLeft size={15} /> {t("admin.prev7d", "Prev 7d")}
            </button>
            <button type="button" className="is-today" onClick={() => setStartOffset(0)}>
              {t("admin.todayBtn", "Today")}
            </button>
            <button type="button" onClick={() => setStartOffset((o) => o + 7)} aria-label={t("admin.next7d", "Next 7d")}>
              {t("admin.next7d", "Next 7d")} <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Cell Action Popover */}
      {popover && (
        <div className="pms-cell-popover" role="region" aria-label="Cabana night action">
          <div>
            <strong>
              {CABANA_META[popover.cabanaId]?.name} · {popover.dateIso}
            </strong>
            <span style={{ color: "var(--color-text-muted)", fontSize: "0.78rem", marginLeft: "8px" }}>
              {popover.isBlocked ? t("admin.currentlyLocked", "Currently locked on availability calendar") : t("admin.availableNight", "Available night")}
            </span>
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            {isFullAdmin && !popover.isBlocked && (
              <button
                type="button"
                className="pms-act-btn pms-act-btn--gold"
                onClick={() => {
                  onStartWalkIn(popover.cabanaId, popover.dateIso);
                  setPopover(null);
                }}
              >
                <Plus size={13} /> {t("admin.bookWalkInBtn", "Book Walk-In")}
              </button>
            )}
            {isFullAdmin && (
              <button
                type="button"
                className="pms-act-btn"
                onClick={() => {
                  onToggleCellLock(popover.dateIso, popover.cabanaId);
                  setPopover(null);
                }}
              >
                {popover.isBlocked ? <Unlock size={13} /> : <Lock size={13} />}
                {popover.isBlocked ? t("admin.unlockNightBtn", "Unlock Night") : t("admin.lockNightBtn", "Lock Night")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPopover(null)}
              aria-label={t("admin.closeBtn", "Close")}
              className="pms-icon-btn"
              style={{ width: "28px", height: "28px" }}
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Gantt Grid */}
      <div className="pms-tape-scroll">
        <div
          className="pms-tape-grid"
          style={{
            "--tape-cols": spanDays,
            "--tape-label-w": `${labelWidth}px`,
            "--tape-day-w": `${isMobileViewport ? 50 : 64}px`,
            minWidth: `${labelWidth + spanDays * (isMobileViewport ? 50 : 64)}px`,
          }}
        >
          {/* Header Row */}
          <div className="pms-tape-corner">
            <span>{isCompactLabel ? "C#" : t("admin.colCabana", "Cabana")}</span>
            <button
              type="button"
              onClick={toggleLabelCompact}
              className="pms-tape-corner-toggle"
              title={isCompactLabel ? "Expand cabana names" : "Compact cabana column"}
              aria-label={isCompactLabel ? "Expand cabana column" : "Compact cabana column"}
            >
              {isCompactLabel ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
            </button>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Drag to resize cabana column"
              className="pms-tape-resizer"
              onPointerDown={startResize}
            />
          </div>
          {dates.map((d) => {
            const isToday = d.iso === todayIso;
            return (
              <div
                key={d.iso}
                className={`pms-tape-date ${d.isWeekend ? "is-weekend" : ""} ${isToday ? "is-today" : ""}`}
              >
                <span className="pms-tape-day">{d.dayName}</span>
                <span className="pms-tape-num">
                  {d.monthName} {d.dayNum}
                </span>
              </div>
            );
          })}

          {/* 6 Cabana Rows */}
          {[1, 2, 3, 4, 5, 6].map((rId) => {
            const meta = CABANA_META[rId];
            const bars = barsByCabana[rId] || [];
            return (
              <div key={rId} className="pms-tape-row-group">
                <div
                  className={`pms-tape-row-label ${isCompactLabel ? "is-compact" : ""}`}
                  title={`${meta.name} — ${meta.tier}`}
                >
                  <strong>{isCompactLabel ? `C${rId}` : meta.name}</strong>
                  <span>{isCompactLabel ? SHORT_TIER[rId] : meta.tier.split(" (")[0]}</span>
                </div>

                <div
                  className="pms-tape-track"
                  style={{ gridTemplateColumns: `repeat(${spanDays}, minmax(${isMobileViewport ? 50 : 64}px, 1fr))` }}
                >
                  {/* Background interactive cells */}
                  {dates.map((d) => {
                    const bookedRooms = bookedData?.[d.iso] || [];
                    const isLockedInData = bookedRooms.map(Number).includes(rId);
                    const hasBooking = bookingCellSet.has(`${rId}-${d.iso}`);
                    const isAdminBlocked = isLockedInData && !hasBooking;
                    const cellKey = `${d.iso}-${rId}`;
                    const isBusy = savingCell === cellKey;
                    const isSelected = popover?.cabanaId === rId && popover?.dateIso === d.iso;

                    return (
                      <button
                        key={d.iso}
                        type="button"
                        disabled={!isFullAdmin && !hasBooking}
                        onClick={() => {
                          if (!hasBooking) {
                            setPopover({ cabanaId: rId, dateIso: d.iso, isBlocked: isAdminBlocked });
                          }
                        }}
                        aria-label={`${meta.name} on ${d.iso}: ${isAdminBlocked ? "Admin Blocked" : hasBooking ? "Booked" : "Available"}`}
                        className={`pms-tape-cell ${d.isWeekend ? "is-weekend" : ""} ${d.iso === todayIso ? "is-today" : ""} ${
                          isAdminBlocked ? "is-blocked" : ""
                        } ${isSelected ? "is-selected" : ""}`}
                      >
                        {isBusy ? "…" : isAdminBlocked ? <Lock size={12} opacity={0.7} /> : null}
                      </button>
                    );
                  })}

                  {/* Overlay Reservation Bars */}
                  {bars.map((bar) => {
                    const status = String(bar.booking.status || "pending").toLowerCase();
                    const meal = bar.booking.package?.mealPlan || "BB";
                    const leftPct = (bar.startCol / spanDays) * 100;
                    const widthPct = (bar.spanCols / spanDays) * 100;
                    return (
                      <button
                        key={`${rId}-${bar.booking.id}`}
                        type="button"
                        onClick={() => onSelectBooking(bar.booking)}
                        title={`${bar.booking.guest?.fullName || "Guest"} · ${bar.booking.stay?.checkIn} → ${bar.booking.stay?.checkOut} · ${meal} · Rs. ${Number(bar.booking.pricing?.totalPrice ?? 0).toLocaleString()}`}
                        className={`pms-tape-bar pms-tape-bar--${status}`}
                        style={{
                          left: `calc(${leftPct}% + 3px)`,
                          width: `calc(${widthPct}% - 6px)`,
                        }}
                      >
                        <span className="pms-tape-bar-name">
                          {bar.booking.guest?.fullName || "Guest"}
                        </span>
                        <span className="pms-tape-bar-meta">
                          {bar.totalNights}N · {meal}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
