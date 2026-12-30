"use client";

import { useState, useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

// Helper to format Date to YYYY-MM-DD
function formatYYYYMMDD(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatNice(str) {
  if (!str) return null;
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function nightsBetween(a, b) {
  if (!a || !b) return 0;
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}

export default function InteractiveCalendar({
  checkIn,
  checkOut,
  onSelectDates,
  blockedDates = [],
  bookedData = {},
  onBlockedDateClick,
  activeField: externalActiveField,
  onActiveFieldChange,
}) {
  const { t } = useLanguage();
  const initialDate = useMemo(() => {
    if (checkIn) {
      const [y, m, d] = checkIn.split("-").map(Number);
      if (y && m && d) return new Date(y, m - 1, d);
    }
    return new Date();
  }, [checkIn]);

  const [viewYear, setViewYear] = useState(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialDate.getMonth()); // 0-indexed

  // Active target field: 'checkIn' | 'checkOut' | null
  const [internalActiveTarget, setInternalActiveTarget] = useState(null);

  // If externalActiveField is provided, use it; otherwise determine active target based on user toggle or current date state
  const activeTarget = useMemo(() => {
    if (externalActiveField !== undefined) return externalActiveField;
    if (internalActiveTarget !== null) return internalActiveTarget;
    if (!checkIn) return "checkIn";
    if (!checkOut) return "checkOut";
    return null;
  }, [externalActiveField, internalActiveTarget, checkIn, checkOut]);

  const setActiveTarget = (target) => {
    setInternalActiveTarget(target);
    onActiveFieldChange?.(target);
  };

  // Pure click-to-range hover preview state
  const [hoverDate, setHoverDate] = useState(null);

  // Sync calendar view if checkIn date changes externally
  useEffect(() => {
    if (checkIn) {
      const parts = checkIn.split("-");
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(y) && !isNaN(m)) {
          setViewYear(y);
          setViewMonth(m);
        }
      }
    }
  }, [checkIn]);

  // Blocked dates lookup set
  const blockedSet = useMemo(() => new Set(blockedDates), [blockedDates]);

  const todayDate = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => formatYYYYMMDD(todayDate), [todayDate]);
  const maxDateStr = useMemo(() => {
    const d = new Date(todayDate);
    d.setFullYear(d.getFullYear() + 1);
    return formatYYYYMMDD(d);
  }, [todayDate]);

  // Check if any date strictly between startStr and endStr is blocked
  const checkHasBlockedBetween = (startStr, endStr) => {
    const [y1, m1, d1] = startStr.split("-").map(Number);
    const [y2, m2, d2] = endStr.split("-").map(Number);
    const startDate = new Date(y1, m1 - 1, d1);
    const endDate = new Date(y2, m2 - 1, d2);

    let curr = new Date(startDate);
    curr.setDate(curr.getDate() + 1);
    while (curr < endDate) {
      const ds = formatYYYYMMDD(curr);
      if (blockedSet.has(ds)) return ds;
      curr.setDate(curr.getDate() + 1);
    }
    return null;
  };

  // Month navigation
  const isAtMinMonth = viewYear < todayDate.getFullYear() || (viewYear === todayDate.getFullYear() && viewMonth <= todayDate.getMonth());

  const handlePrevMonth = () => {
    if (isAtMinMonth) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const oneYearFromToday = useMemo(() => {
    const d = new Date(todayDate);
    d.setFullYear(d.getFullYear() + 1);
    return d;
  }, [todayDate]);

  const isAtMaxMonth =
    viewYear > oneYearFromToday.getFullYear() ||
    (viewYear === oneYearFromToday.getFullYear() && viewMonth >= oneYearFromToday.getMonth());

  const handleNextMonth = () => {
    if (isAtMaxMonth) return;

    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Click-to-select range handler
  const handleDayClick = (dateStr) => {
    if (dateStr < todayStr) return;
    if (dateStr > maxDateStr) {
      if (onBlockedDateClick) {
        onBlockedDateClick(`Reservations can only be made up to 1 year in advance (until ${maxDateStr}).`, false);
      }
      return;
    }

    const isExplicitCheckIn = activeTarget === "checkIn";
    const isExplicitCheckOut = activeTarget === "checkOut";

    // 1. Explicit Check-out Mode
    if (isExplicitCheckOut) {
      if (checkIn && dateStr > checkIn) {
        const diffDays = nightsBetween(checkIn, dateStr);
        if (diffDays > 31) {
          if (onBlockedDateClick) {
            onBlockedDateClick(`Selection of ${diffDays} nights exceeds maximum stay period of 31 nights.`, false);
          }
          return;
        }
        const blockedDateInBetween = checkHasBlockedBetween(checkIn, dateStr);
        if (blockedDateInBetween) {
          if (onBlockedDateClick) onBlockedDateClick(blockedDateInBetween, true);
          return;
        }
        onSelectDates(checkIn, dateStr);
        setHoverDate(null);
        setActiveTarget(null);
        return;
      }

      // If clicked on or before checkIn while in checkout mode, treat as re-selecting check-in date
      if (blockedSet.has(dateStr)) {
        if (onBlockedDateClick) onBlockedDateClick(dateStr);
        return;
      }
      const [y, m, d] = dateStr.split("-").map(Number);
      const nextDayStr = formatYYYYMMDD(new Date(y, m - 1, d + 1));
      onSelectDates(dateStr, nextDayStr);
      setHoverDate(null);
      setActiveTarget("checkOut");
      return;
    }

    // 2. Explicit Check-in Mode
    if (isExplicitCheckIn) {
      if (blockedSet.has(dateStr)) {
        if (onBlockedDateClick) onBlockedDateClick(dateStr);
        return;
      }
      // If current checkOut is valid and after dateStr, keep it; otherwise set checkOut = dateStr + 1
      if (
        checkOut &&
        checkOut > dateStr &&
        nightsBetween(dateStr, checkOut) <= 31 &&
        !checkHasBlockedBetween(dateStr, checkOut)
      ) {
        onSelectDates(dateStr, checkOut);
        setHoverDate(null);
        setActiveTarget(null);
      } else {
        const [y, m, d] = dateStr.split("-").map(Number);
        const nextDayStr = formatYYYYMMDD(new Date(y, m - 1, d + 1));
        onSelectDates(dateStr, nextDayStr);
        setHoverDate(null);
        setActiveTarget("checkOut");
      }
      return;
    }

    // 3. Auto / Adaptive Mode (when no explicit tab is active)
    if (!checkIn) {
      if (blockedSet.has(dateStr)) {
        if (onBlockedDateClick) onBlockedDateClick(dateStr);
        return;
      }
      const [y, m, d] = dateStr.split("-").map(Number);
      const nextDayStr = formatYYYYMMDD(new Date(y, m - 1, d + 1));
      onSelectDates(dateStr, nextDayStr);
      setHoverDate(null);
      setActiveTarget("checkOut");
      return;
    }

    if (checkIn && !checkOut) {
      if (dateStr > checkIn) {
        const diffDays = nightsBetween(checkIn, dateStr);
        if (diffDays > 31) {
          if (onBlockedDateClick) {
            onBlockedDateClick(`Selection of ${diffDays} nights exceeds maximum stay period of 31 nights.`, false);
          }
          return;
        }
        const blockedDateInBetween = checkHasBlockedBetween(checkIn, dateStr);
        if (blockedDateInBetween) {
          if (onBlockedDateClick) onBlockedDateClick(blockedDateInBetween, true);
          return;
        }
        onSelectDates(checkIn, dateStr);
        setHoverDate(null);
        setActiveTarget(null);
        return;
      } else {
        if (blockedSet.has(dateStr)) {
          if (onBlockedDateClick) onBlockedDateClick(dateStr);
          return;
        }
        const [y, m, d] = dateStr.split("-").map(Number);
        const nextDayStr = formatYYYYMMDD(new Date(y, m - 1, d + 1));
        onSelectDates(dateStr, nextDayStr);
        setHoverDate(null);
        setActiveTarget("checkOut");
        return;
      }
    }

    // Both checkIn and checkOut exist
    if (checkIn && checkOut) {
      if (dateStr > checkIn) {
        // User clicks after check-in -> adjust Check-out
        const diffDays = nightsBetween(checkIn, dateStr);
        if (diffDays > 31) {
          if (onBlockedDateClick) {
            onBlockedDateClick(`Selection of ${diffDays} nights exceeds maximum stay period of 31 nights.`, false);
          }
          return;
        }
        const blockedDateInBetween = checkHasBlockedBetween(checkIn, dateStr);
        if (blockedDateInBetween) {
          if (onBlockedDateClick) onBlockedDateClick(blockedDateInBetween, true);
          return;
        }
        onSelectDates(checkIn, dateStr);
        setHoverDate(null);
        setActiveTarget(null);
        return;
      }

      if (dateStr < checkIn) {
        // User clicks before check-in -> update Check-in
        if (blockedSet.has(dateStr)) {
          if (onBlockedDateClick) onBlockedDateClick(dateStr);
          return;
        }
        if (
          checkOut > dateStr &&
          nightsBetween(dateStr, checkOut) <= 31 &&
          !checkHasBlockedBetween(dateStr, checkOut)
        ) {
          onSelectDates(dateStr, checkOut);
          setHoverDate(null);
          setActiveTarget(null);
        } else {
          const [y, m, d] = dateStr.split("-").map(Number);
          const nextDayStr = formatYYYYMMDD(new Date(y, m - 1, d + 1));
          onSelectDates(dateStr, nextDayStr);
          setHoverDate(null);
          setActiveTarget("checkOut");
        }
        return;
      }

      // If clicked exactly on checkIn date -> switch to picking checkOut
      setActiveTarget("checkOut");
    }
  };

  const isTargetingCheckout = activeTarget === "checkOut" || (checkIn && (!checkOut || activeTarget !== "checkIn"));

  const handleCellHover = (dateStr) => {
    if (checkIn && isTargetingCheckout) {
      setHoverDate(dateStr);
    }
  };

  // Compute preview end date when hovering after check-in
  let previewEnd = null;
  if (
    checkIn &&
    isTargetingCheckout &&
    hoverDate &&
    hoverDate > checkIn &&
    hoverDate <= maxDateStr &&
    !checkHasBlockedBetween(checkIn, hoverDate) &&
    nightsBetween(checkIn, hoverDate) <= 31
  ) {
    previewEnd = hoverDate;
  }

  const rangeEnd = checkOut || previewEnd;
  const nights = checkIn && rangeEnd ? nightsBetween(checkIn, rangeEnd) : 0;

  // Generate calendar days for viewMonth
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // Helper to find next open consecutive nights starting from a preference (or today)
  const applyQuickPreset = (nightsCount, weekendOnly = false) => {
    let cursor = new Date(todayDate);
    for (let offset = 0; offset < 330; offset++) {
      if (weekendOnly) {
        // Friday (5) or Saturday (6)
        const dow = cursor.getDay();
        if (dow !== 5 && dow !== 6) {
          cursor.setDate(cursor.getDate() + 1);
          continue;
        }
      }
      let allOpen = true;
      for (let n = 0; n < nightsCount; n++) {
        const testD = new Date(cursor);
        testD.setDate(testD.getDate() + n);
        if (blockedSet.has(formatYYYYMMDD(testD))) {
          allOpen = false;
          break;
        }
      }
      if (allOpen) {
        const startStr = formatYYYYMMDD(cursor);
        const outD = new Date(cursor);
        outD.setDate(outD.getDate() + nightsCount);
        const endStr = formatYYYYMMDD(outD);
        onSelectDates(startStr, endStr);
        setHoverDate(null);
        setActiveTarget(null);
        return;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  };

  return (
    <div
      onMouseLeave={() => setHoverDate(null)}
      style={{
        background: "rgba(10, 24, 17, 0.96)",
        border: "1px solid var(--border-glass)",
        borderRadius: "16px",
        padding: "1.2rem",
        boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      {/* Quick Stay Preset Chips */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          flexWrap: "wrap",
          marginBottom: "0.9rem",
          paddingBottom: "0.75rem",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <span style={{ fontSize: "0.7rem", color: "var(--color-text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginRight: "4px" }}>
          {t("booking.quickStay", "Quick Stay:")}
        </span>
        {[
          { label: t("booking.presetNextOpen", "⚡ Next Open (1N)"), nights: 1, weekend: false },
          { label: t("booking.preset2Night", "🌙 2-Night Escape"), nights: 2, weekend: false },
          { label: t("booking.presetWeekend", "🌿 Next Weekend (2N)"), nights: 2, weekend: true },
          { label: t("booking.preset3Night", "✨ 3-Night Retreat"), nights: 3, weekend: false },
        ].map((preset, idx) => {
          const isMatched = nights === preset.nights && Boolean(checkIn && checkOut) && !preset.weekend;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => applyQuickPreset(preset.nights, preset.weekend)}
              style={{
                background: isMatched ? "rgba(226, 185, 112, 0.22)" : "rgba(255, 255, 255, 0.05)",
                border: isMatched ? "1px solid var(--color-gold)" : "1px solid var(--border-glass)",
                color: isMatched ? "var(--color-gold)" : "#e2e8f0",
                borderRadius: "999px",
                padding: "4px 10px",
                fontSize: "0.73rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Month Navigation Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "0.85rem",
        }}
      >
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={isAtMinMonth}
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid var(--border-glass)",
            color: "#fff",
            borderRadius: "8px",
            width: "32px",
            height: "32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: isAtMinMonth ? "not-allowed" : "pointer",
            opacity: isAtMinMonth ? 0.35 : 1,
          }}
          aria-label="Previous month"
        >
          <ChevronLeft size={18} />
        </button>

        <div style={{ textAlign: "center", flex: 1, minWidth: 0, minHeight: "2.6rem" }}>
          <span style={{ fontSize: "1.05rem", fontWeight: 700, color: "#fff", letterSpacing: "0.02em", display: "block" }}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          <span
            style={{
              fontSize: "0.74rem",
              display: "block",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: activeTarget === "checkIn" ? "var(--color-gold)" : activeTarget === "checkOut" ? "#38bdf8" : "#4ade80",
            }}
          >
            {activeTarget === "checkIn" || !checkIn
              ? t("booking.calHintCheckIn", "① Click or tap your check-in date")
              : activeTarget === "checkOut" || !checkOut
              ? t("booking.calHintCheckOut", "② Click or tap your check-out date")
              : t("booking.calHintDone", "✓ Dates selected (tap Check-in or Check-out to adjust)")}
          </span>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          disabled={isAtMaxMonth}
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid var(--border-glass)",
            color: "#fff",
            borderRadius: "8px",
            width: "32px",
            height: "32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: isAtMaxMonth ? "not-allowed" : "pointer",
            opacity: isAtMaxMonth ? 0.35 : 1,
          }}
          aria-label="Next month"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Selection Summary Banner - Interactive Mode Tabs for Desktop & Mobile */}
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "stretch", marginBottom: "0.75rem" }}>
        <button
          type="button"
          onClick={() => setActiveTarget("checkIn")}
          aria-label={`Check-in date: ${formatNice(checkIn) || "Select arrival date"}`}
          aria-pressed={activeTarget === "checkIn"}
          style={{
            flex: 1,
            padding: "0.55rem 0.75rem",
            borderRadius: "10px",
            background: activeTarget === "checkIn" ? "rgba(226,185,112,0.18)" : "rgba(255,255,255,0.03)",
            border: activeTarget === "checkIn" ? "1.5px solid var(--color-gold)" : "1px solid var(--border-glass)",
            boxShadow: activeTarget === "checkIn" ? "0 0 12px rgba(226,185,112,0.22)" : "none",
            transition: "all 0.2s ease",
            textAlign: "left",
            cursor: "pointer",
            outline: "none",
            minHeight: "48px",
            color: "#fff",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.62rem", textTransform: "uppercase", letterSpacing: "0.08em", color: activeTarget === "checkIn" ? "var(--color-gold)" : "var(--color-text-muted)", fontWeight: 600 }}>
              {t("booking.checkInLabel", "Check-in").replace(":", "")}
            </span>
            {activeTarget === "checkIn" && (
              <span style={{ fontSize: "0.58rem", color: "var(--color-gold)", textTransform: "uppercase", fontWeight: 700 }}>
                Active
              </span>
            )}
          </div>
          <div style={{ fontSize: "0.92rem", fontWeight: 700, color: checkIn ? "#fff" : "rgba(255,255,255,0.35)", marginTop: "2px" }}>
            {formatNice(checkIn) || "Select date"}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTarget("checkOut")}
          aria-label={`Check-out date: ${formatNice(rangeEnd) || "Select departure date"}`}
          aria-pressed={activeTarget === "checkOut"}
          style={{
            flex: 1,
            padding: "0.55rem 0.75rem",
            borderRadius: "10px",
            background: activeTarget === "checkOut" ? "rgba(56,189,248,0.18)" : "rgba(255,255,255,0.03)",
            border: activeTarget === "checkOut" ? "1.5px solid #38bdf8" : "1px solid var(--border-glass)",
            boxShadow: activeTarget === "checkOut" ? "0 0 12px rgba(56,189,248,0.22)" : "none",
            transition: "all 0.2s ease",
            textAlign: "left",
            cursor: "pointer",
            outline: "none",
            minHeight: "48px",
            color: "#fff",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.62rem", textTransform: "uppercase", letterSpacing: "0.08em", color: activeTarget === "checkOut" ? "#38bdf8" : "var(--color-text-muted)", fontWeight: 600 }}>
              {t("booking.checkOutLabel", "Check-out").replace(":", "")}
            </span>
            {activeTarget === "checkOut" && (
              <span style={{ fontSize: "0.58rem", color: "#38bdf8", textTransform: "uppercase", fontWeight: 700 }}>
                Active
              </span>
            )}
          </div>
          <div style={{ fontSize: "0.92rem", fontWeight: 700, color: rangeEnd ? "#fff" : "rgba(255,255,255,0.35)", marginTop: "2px" }}>
            {formatNice(rangeEnd) || (checkIn ? "Choose date" : "Select date")}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectDates("", "");
            setHoverDate(null);
            setActiveTarget("checkIn");
          }}
          aria-label="Clear selected dates"
          disabled={!(checkIn || checkOut)}
          style={{
            background: "transparent",
            border: "1px solid var(--border-glass)",
            color: "var(--color-text-muted)",
            borderRadius: "10px",
            padding: "0 0.85rem",
            fontSize: "0.74rem",
            fontWeight: 600,
            cursor: checkIn || checkOut ? "pointer" : "default",
            visibility: checkIn || checkOut ? "visible" : "hidden",
            transition: "all 0.15s ease",
            minHeight: "48px",
          }}
        >
          {t("booking.reset", "Reset")}
        </button>
      </div>

      {/* Nights Indicator Slot */}
      <div
        style={{
          height: "1.2rem",
          lineHeight: "1.2rem",
          textAlign: "center",
          fontSize: "0.78rem",
          color: "var(--color-gold)",
          marginBottom: "0.6rem",
          fontWeight: 600,
        }}
      >
        {nights > 0 ? `${nights} ${nights === 1 ? "night" : "nights"}${!checkOut ? " (preview)" : ""}` : "\u00a0"}
      </div>

      {/* Days of Week Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, 1fr)",
          gap: "4px",
          textAlign: "center",
          marginBottom: "6px",
        }}
      >
        {DAYS_SHORT.map((day) => (
          <div
            key={day}
            style={{
              fontSize: "0.74rem",
              fontWeight: 600,
              color: "var(--color-text-muted)",
              padding: "4px 0",
            }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Days Grid (Strict 42-cell structure) */}
      <div className="cal-grid">
        {/* Leading empty cells */}
        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
          <div key={`empty-${i}`} className="cal-day-cell cal-past" style={{ visibility: "hidden" }} />
        ))}

        {/* Month Day Cells */}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNum = i + 1;
          const dateObj = new Date(viewYear, viewMonth, dayNum);
          const dateStr = formatYYYYMMDD(dateObj);

          const isPast = dateStr < todayStr;
          const isBeyondYear = dateStr > maxDateStr;
          const isBlocked = blockedSet.has(dateStr); // Fully Booked (Admin locked or 6/6 rooms)
          const bookedRoomsForDate = bookedData[dateStr] || [];
          const bookedRoomsCount = bookedRoomsForDate.length;
          const isPartiallyBooked = !isBlocked && bookedRoomsCount > 0 && !isBeyondYear && !isPast;

          const isToday = dateStr === todayStr;
          const isStart = checkIn === dateStr;
          const isEnd = checkOut === dateStr;
          const isBetween = checkIn && checkOut && dateStr > checkIn && dateStr < checkOut;

          const isPreviewing = checkIn && isTargetingCheckout && previewEnd;
          const isPreviewBetween = isPreviewing && dateStr > checkIn && dateStr < previewEnd;
          const isPreviewEnd = isPreviewing && dateStr === previewEnd;

          // A blocked date can still be selected as a morning check-out if checkIn is set and no nights in between are blocked
          const isValidCheckoutTarget = Boolean(
            checkIn &&
              dateStr > checkIn &&
              !isPast &&
              !isBeyondYear &&
              !checkHasBlockedBetween(checkIn, dateStr)
          );

          // Assemble class names
          const classNames = ["cal-day-cell"];
          if (isToday) classNames.push("cal-today");
          if (isStart) classNames.push("cal-start");
          if (isEnd) classNames.push("cal-end");
          if (isBetween) classNames.push("cal-between");
          if (isPreviewBetween) classNames.push("cal-preview");
          if (isPreviewEnd) classNames.push("cal-preview-end");
          if (isBlocked && !isEnd && !isPreviewEnd && !isValidCheckoutTarget) {
            classNames.push("cal-blocked");
          } else if (isPartiallyBooked || (isBlocked && isValidCheckoutTarget && !isPreviewEnd)) {
            classNames.push("cal-partially-booked");
          }
          if (isPast) classNames.push("cal-past");
          if (isBeyondYear) classNames.push("cal-beyond");

          let tooltip = dateStr;
          if (isPast) tooltip = `${dateStr} (Past date)`;
          else if (isBeyondYear) tooltip = `⚠️ ${dateStr} is beyond the 1-year booking limit`;
          else if (isEnd && isBlocked) tooltip = `✅ ${dateStr}: Selected for Morning Check-Out (12:00 Noon)`;
          else if (isBlocked && isValidCheckoutTarget) tooltip = `✅ ${dateStr}: Available for Morning Check-Out (Booked for evening check-in)`;
          else if (isBlocked) tooltip = `🔒 ${dateStr} is Fully Booked (Management Reserved / Sold Out)`;
          else if (isPartiallyBooked) tooltip = `ℹ️ ${dateStr}: ${bookedRoomsCount} of 6 cabanas reserved (${6 - bookedRoomsCount} available)`;

          return (
            <button
              key={dateStr}
              type="button"
              data-date={dateStr}
              className={classNames.join(" ")}
              onClick={() => handleDayClick(dateStr)}
              onMouseEnter={() => handleCellHover(dateStr)}
              disabled={isPast || isBeyondYear}
              title={tooltip}
              aria-label={tooltip}
            >
              <span style={{ lineHeight: 1 }}>{dayNum}</span>

              {/* Status pill inside day cell */}
              {isStart || isEnd ? (
                <span
                  style={{
                    fontSize: "0.62rem",
                    fontWeight: 800,
                    textTransform: "uppercase",
                    lineHeight: 1,
                    marginTop: "2px",
                  }}
                >
                  {isStart ? "In" : "Out"}
                </span>
              ) : isBlocked && isValidCheckoutTarget ? (
                <span
                  style={{
                    fontSize: "0.6rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    color: "#eab308",
                    lineHeight: 1,
                    marginTop: "2px",
                  }}
                >
                  AM Out
                </span>
              ) : isBlocked ? (
                <span
                  style={{
                    fontSize: "0.6rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    color: "#f87171",
                    lineHeight: 1,
                    marginTop: "2px",
                    display: "flex",
                    alignItems: "center",
                    gap: "1px",
                  }}
                >
                  <Lock size={9} /> Full
                </span>
              ) : isPartiallyBooked && !isBetween && !isPreviewBetween ? (
                <span
                  style={{
                    fontSize: "0.6rem",
                    fontWeight: 600,
                    color: "#eab308",
                    lineHeight: 1,
                    marginTop: "2px",
                  }}
                >
                  {6 - bookedRoomsCount} left
                </span>
              ) : isToday && !isBetween && !isPreviewBetween ? (
                <span
                  style={{
                    fontSize: "0.6rem",
                    lineHeight: 1,
                    marginTop: "2px",
                    color: "rgba(255,255,255,0.6)",
                  }}
                >
                  Today
                </span>
              ) : null}
            </button>
          );
        })}

        {/* Trailing empty cells so the grid always has exactly 42 slots */}
        {Array.from({ length: Math.max(0, 42 - firstDayOfWeek - daysInMonth) }).map((_, i) => (
          <div key={`tail-${i}`} className="cal-day-cell cal-past" style={{ visibility: "hidden" }} />
        ))}
      </div>

      {/* Legend & Instructions */}
      <div
        style={{
          display: "flex",
          gap: "1rem",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: "1rem",
          paddingTop: "0.8rem",
          borderTop: "1px solid var(--border-glass)",
          fontSize: "0.75rem",
          color: "var(--color-text-muted)",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "3px",
                background: "linear-gradient(135deg, #e2b970 0%, #b8860b 100%)",
              }}
            />
            <span>Selected Dates</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "3px",
                background: "rgba(239, 68, 68, 0.25)",
                border: "1px solid #ef4444",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Lock size={8} color="#f87171" />
            </div>
            <span>Fully Booked</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "3px",
                background: "rgba(234, 179, 8, 0.2)",
                border: "1px solid #eab308",
              }}
            />
            <span>Partially Booked</span>
          </div>
        </div>
        <div style={{ color: "var(--color-gold)", fontStyle: "italic", fontSize: "0.72rem" }}>
          💡 Click arrival date, then click departure date
        </div>
      </div>
    </div>
  );
}
